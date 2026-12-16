import { ForbiddenException, Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { promises as fs } from 'fs';
import { resolve, sep } from 'path';
import { AuthCredentials, SESSION_COOKIE_PREFIX } from '@app/common';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Ambil kredensial sesi dari request: header Authorization, atau cookie sesi Better Auth saja. */
export function extractCredentials(req: Request): AuthCredentials | null {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ') && auth.length > 7) return { authorization: auth };

  const sessionCookies = (req.headers.cookie ?? '')
    .split(';')
    .map((c) => c.trim())
    .filter((c) => c.startsWith(`${SESSION_COOKIE_PREFIX}.`) || c.startsWith(`__Secure-${SESSION_COOKIE_PREFIX}.`));
  return sessionCookies.length ? { cookie: sessionCookies.join('; ') } : null;
}

/**
 * Proteksi CSRF: request yang mengubah data dan diautentikasi dengan cookie wajib
 * berasal dari origin frontend yang terdaftar (header Origin / Referer).
 * Request dengan Bearer token tidak rentan CSRF sehingga dilewati.
 */
export function csrfOriginGuard(allowedOrigins: string[]) {
  const logger = new Logger('CSRF');
  return (req: Request, _res: Response, next: NextFunction) => {
    if (SAFE_METHODS.has(req.method)) return next();
    const creds = extractCredentials(req);
    if (!creds?.cookie) return next();

    const origin = req.headers.origin ?? safeOrigin(req.headers.referer);
    if (origin && allowedOrigins.includes(origin)) return next();

    logger.warn(`Request ${req.method} ${req.originalUrl} ditolak: origin tidak dikenal (${origin ?? '-'})`);
    next(new ForbiddenException('Permintaan ditolak (origin tidak valid)'));
  };
}

function safeOrigin(url?: string): string | undefined {
  try {
    return url ? new URL(url).origin : undefined;
  } catch {
    return undefined;
  }
}

/** Tanda tangan biner (magic bytes) format gambar yang diizinkan. */
const SIGNATURES: Record<string, (b: Buffer) => boolean> = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/webp': (b) => b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP',
};

/**
 * Pastikan isi file benar-benar gambar sesuai tipenya (bukan sekadar ekstensi /
 * Content-Type yang bisa dipalsukan client).
 */
export async function isGenuineImage(path: string, mimetype: string): Promise<boolean> {
  const check = SIGNATURES[mimetype];
  if (!check) return false;
  const handle = await fs.open(path, 'r');
  try {
    const buf = Buffer.alloc(12);
    const { bytesRead } = await handle.read(buf, 0, 12, 0);
    return bytesRead === 12 && check(buf);
  } finally {
    await handle.close();
  }
}

/**
 * Ubah path foto yang tersimpan (mis. "/uploads/attendance/2026-12/x.jpg") menjadi
 * path absolut, dan pastikan tetap berada di dalam folder upload (anti path traversal).
 */
export function resolvePhotoPath(stored: string, uploadDir: string): string {
  const root = resolve(uploadDir);
  const full = resolve(stored.replace(/^\/+/, ''));
  if (!full.startsWith(root + sep)) throw new ForbiddenException('Path foto tidak valid');
  return full;
}

export async function deleteFiles(paths: string[]) {
  await Promise.all(paths.map((p) => fs.unlink(p).catch(() => undefined)));
}
