/**
 * Membuat database (jika belum ada) lalu menjalankan database/schema.sql.
 * Pemakaian: npm run db:init
 */
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mysql = require('mysql2/promise');

/** Sama dengan allowPublicKeyRetrieval() di libs/common/src/database.ts (MySQL 8, caching_sha2_password). */
function allowPublicKeyRetrieval(host, flag) {
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  return ['localhost', '127.0.0.1', '::1'].includes(host.trim().toLowerCase());
}

(async () => {
  const dbName = process.env.DB_DATABASE || 'dexa_wfh';
  const host = process.env.DB_HOST || 'localhost';
  const conn = await mysql.createConnection({
    host,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USERNAME || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
    allowPublicKeyRetrieval: allowPublicKeyRetrieval(host, process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL),
  });
  try {
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
    await conn.query(`USE \`${dbName}\``);
    const sql = fs.readFileSync(path.join(__dirname, '..', 'database', 'schema.sql'), 'utf8');
    await conn.query(sql);
    console.log(`Database "${dbName}" siap. Tabel: auth_users, auth_sessions, auth_accounts, auth_verifications, employees, attendances.`);
    console.log('Akun Super Admin default dibuat otomatis saat service pertama kali dijalankan.');
  } finally {
    await conn.end();
  }
})().catch((err) => {
  console.error('Gagal inisialisasi database:', err.message);
  process.exit(1);
});
