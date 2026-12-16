import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';

/** Konfigurasi koneksi MySQL yang dipakai bersama oleh service yang punya tabel. */
export function mysqlConfig(config: ConfigService, entities: Function[]): TypeOrmModuleOptions {
  return {
    type: 'mysql',
    host: config.get<string>('DB_HOST', 'localhost'),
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
  };
}
