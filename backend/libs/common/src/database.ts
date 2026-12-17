import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

/**
 * MySQL 8 memakai `caching_sha2_password`: saat login pertama dengan password, client
 * perlu mengambil kunci publik RSA server. mysql2 menolaknya secara default karena di
 * jaringan kunci itu bisa ditukar penyerang (MITM). Pada koneksi ke mesin sendiri
 * (localhost, termasuk MySQL di Docker yang port-nya diteruskan ke localhost) tidak ada
 * jalur jaringan yang bisa disadap, jadi diizinkan. Host lain hanya jika
 * DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true; di production sebaiknya pakai TLS.
 */
export function allowPublicKeyRetrieval(host: string, flag?: string): boolean {
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  return LOOPBACK_HOSTS.has(host.trim().toLowerCase());
}

/** Konfigurasi koneksi MySQL yang dipakai bersama oleh service yang punya tabel. */
export function mysqlConfig(config: ConfigService, entities: Function[]): TypeOrmModuleOptions {
  const host = config.get<string>('DB_HOST', 'localhost');
  return {
    type: 'mysql',
    host,
    port: Number(config.get('DB_PORT', 3306)),
    username: config.get<string>('DB_USERNAME', 'root'),
    password: config.get<string>('DB_PASSWORD', ''),
    database: config.get<string>('DB_DATABASE', 'dexa_wfh'),
    entities,
    timezone: 'Z', // simpan & baca DATETIME sebagai UTC
    dateStrings: ['DATE'], // kolom DATE dikembalikan sebagai string 'YYYY-MM-DD'
    synchronize: false, // struktur tabel dikelola oleh database/schema.sql
    retryAttempts: 5,
    retryDelay: 3000,
    extra: { allowPublicKeyRetrieval: allowPublicKeyRetrieval(host, config.get('DB_ALLOW_PUBLIC_KEY_RETRIEVAL')) },
  };
}
