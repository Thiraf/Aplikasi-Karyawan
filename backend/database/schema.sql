-- =====================================================================
--  Skema database Aplikasi Absensi WFH & Monitoring Karyawan
--  DBMS : MySQL 8.x  |  Charset : utf8mb4  |  Semua DATETIME disimpan dalam UTC
--
--  Kepemilikan tabel per microservice:
--    auth_*      -> auth-service      (tabel Better Auth: identitas, password, sesi)
--    employees   -> employee-service  (data master karyawan)
--    attendances -> attendance-service (absensi WFH + bukti foto)
--
--  Relasi:
--    auth_users 1 ── 1 employees 1 ── N attendances
-- =====================================================================

SET NAMES utf8mb4;

-- ---------------------------------------------------------------------
--  Better Auth (dihasilkan dari konfigurasi auth-service via getMigrations,
--  lalu dirapikan: FK eksplisit & DATETIME(3))
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS auth_users (
  id              VARCHAR(36)   NOT NULL,
  name            VARCHAR(255)  NOT NULL,
  email           VARCHAR(255)  NOT NULL,
  email_verified  BOOLEAN       NOT NULL DEFAULT FALSE,
  image           TEXT          NULL,
  role            VARCHAR(20)   NULL DEFAULT 'user' COMMENT 'superadmin = Super Admin, admin = Admin HRD, user = karyawan (plugin admin)',
  banned          BOOLEAN       NULL DEFAULT FALSE COMMENT 'TRUE = karyawan nonaktif, tidak bisa login',
  ban_reason      TEXT          NULL,
  ban_expires     DATETIME(3)   NULL,
  created_at      DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at      DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_auth_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS auth_sessions (
  id               VARCHAR(36)   NOT NULL,
  user_id          VARCHAR(36)   NOT NULL,
  token            VARCHAR(255)  NOT NULL COMMENT 'Bearer token sesi',
  expires_at       DATETIME(3)   NOT NULL,
  ip_address       TEXT          NULL,
  user_agent       TEXT          NULL,
  impersonated_by  TEXT          NULL,
  created_at       DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at       DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_auth_sessions_token (token),
  KEY auth_sessions_user_id_idx (user_id),
  CONSTRAINT fk_auth_sessions_user FOREIGN KEY (user_id) REFERENCES auth_users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS auth_accounts (
  id                        VARCHAR(36)  NOT NULL,
  user_id                   VARCHAR(36)  NOT NULL,
  account_id                TEXT         NOT NULL,
  provider_id               TEXT         NOT NULL COMMENT "'credential' = email & password",
  password                  TEXT         NULL COMMENT 'Hash password (scrypt) oleh Better Auth',
  access_token              TEXT         NULL,
  refresh_token             TEXT         NULL,
  id_token                  TEXT         NULL,
  access_token_expires_at   DATETIME(3)  NULL,
  refresh_token_expires_at  DATETIME(3)  NULL,
  scope                     TEXT         NULL,
  created_at                DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at                DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY auth_accounts_user_id_idx (user_id),
  CONSTRAINT fk_auth_accounts_user FOREIGN KEY (user_id) REFERENCES auth_users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS auth_verifications (
  id          VARCHAR(36)   NOT NULL,
  identifier  VARCHAR(255)  NOT NULL,
  value       TEXT          NOT NULL,
  expires_at  DATETIME(3)   NOT NULL,
  created_at  DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at  DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY auth_verifications_identifier_idx (identifier)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
--  Data master karyawan
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS employees (
  id             INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  user_id        VARCHAR(36)   NOT NULL COMMENT 'Akun login (auth_users.id)',
  employee_code  VARCHAR(20)   NOT NULL COMMENT 'NIK / nomor induk karyawan',
  full_name      VARCHAR(100)  NOT NULL,
  email          VARCHAR(100)  NOT NULL COMMENT 'Disinkronkan dengan auth_users.email',
  phone          VARCHAR(20)   NULL,
  department     VARCHAR(100)  NULL,
  position       VARCHAR(100)  NULL,
  role           ENUM('SUPER_ADMIN','ADMIN','EMPLOYEE') NOT NULL DEFAULT 'EMPLOYEE' COMMENT 'Cermin auth_users.role (sumber kebenaran otorisasi)',
  is_active      BOOLEAN       NOT NULL DEFAULT TRUE COMMENT 'FALSE => auth_users.banned = TRUE',
  join_date      DATE          NULL,
  created_at     DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at     DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_employees_user  (user_id),
  UNIQUE KEY uq_employees_code  (employee_code),
  UNIQUE KEY uq_employees_email (email),
  KEY idx_employees_role_active (role, is_active),
  -- RESTRICT: akun login tidak boleh dihapus selama data karyawannya masih ada
  CONSTRAINT fk_employees_user FOREIGN KEY (user_id) REFERENCES auth_users (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
--  Absensi WFH
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS attendances (
  id               BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
  employee_id      INT UNSIGNED     NOT NULL,
  attendance_date  DATE             NOT NULL COMMENT 'Tanggal kerja (zona waktu APP_TIMEZONE)',
  type             ENUM('CHECK_IN','CHECK_OUT') NOT NULL,
  attended_at      DATETIME(3)      NOT NULL COMMENT 'Waktu absen (UTC), dicatat oleh server',
  photo_url        VARCHAR(255)     NOT NULL COMMENT 'Path foto bukti WFH',
  notes            VARCHAR(255)     NULL,
  created_at       DATETIME(3)      NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  -- satu karyawan hanya boleh check-in & check-out sekali per hari
  UNIQUE KEY uq_attendance_per_day (employee_id, attendance_date, type),
  KEY idx_attendances_date (attendance_date),
  CONSTRAINT fk_attendances_employee FOREIGN KEY (employee_id) REFERENCES employees (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
