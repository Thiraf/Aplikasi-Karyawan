import { BadRequestException, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { mkdirSync } from 'fs';
import { diskStorage } from 'multer';
import { join } from 'path';
import { AttendancesController } from './attendances.controller';

/** Tipe yang diizinkan beserta ekstensi file (ekstensi TIDAK diambil dari nama file client). */
const ALLOWED: Record<string, string> = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

@Module({
  imports: [
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const root = config.get<string>('UPLOAD_DIR', 'uploads');
        const maxMb = Number(config.get('MAX_UPLOAD_MB', 5));
        return {
          storage: diskStorage({
            // simpan per bulan: uploads/attendance/2026-12/<uuid>.jpg
            destination: (_req, _file, cb) => {
              const dir = join(root, 'attendance', new Date().toISOString().slice(0, 7));
              mkdirSync(dir, { recursive: true });
              cb(null, dir);
            },
            filename: (_req, file, cb) => cb(null, `${randomUUID()}${ALLOWED[file.mimetype]}`),
          }),
          limits: { fileSize: maxMb * 1024 * 1024, files: 1, fields: 5, fieldSize: 1024 },
          fileFilter: (_req, file, cb) => {
            if (ALLOWED[file.mimetype]) return cb(null, true);
            cb(new BadRequestException('Foto harus berformat JPG, PNG, atau WEBP'), false);
          },
        };
      },
    }),
  ],
  controllers: [AttendancesController],
})
export class AttendancesModule {}
