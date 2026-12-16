-- Migrasi: menambah hak akses SUPER_ADMIN.
-- Dijalankan OTOMATIS oleh employee-service saat start (idempoten); file ini untuk dokumentasi /
-- dijalankan manual bila diperlukan. Database baru dari schema.sql sudah memuat perubahan ini.

ALTER TABLE employees
  MODIFY role ENUM('SUPER_ADMIN','ADMIN','EMPLOYEE') NOT NULL DEFAULT 'EMPLOYEE'
  COMMENT 'Cermin auth_users.role (sumber kebenaran otorisasi)';

-- Admin HRD default (SEED_ADMIN_EMAIL) dinaikkan menjadi Super Admin otomatis oleh
-- employee-service bila belum ada Super Admin. Padanan manualnya:
--   UPDATE auth_users SET role = 'superadmin' WHERE email = 'admin@dexa.local';
--   UPDATE employees  SET role = 'SUPER_ADMIN' WHERE email = 'admin@dexa.local';
