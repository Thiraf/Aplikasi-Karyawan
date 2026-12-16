# Aplikasi Absensi WFH & Monitoring Karyawan

Jawaban technical test **Fullstack Developer**. Aplikasi ini punya dua bagian:

1. **Absensi WFH Karyawan**: karyawan login, lalu absen (check-in / check-out). Tanggal dan jam dicatat oleh server, dan karyawan mengunggah foto sebagai bukti sedang bekerja di rumah.
2. **Monitoring Karyawan (Admin HRD)**: HRD menambah dan mengubah data master karyawan, lalu memantau absensi yang sudah disubmit (hanya bisa dilihat, tidak bisa diubah).

| Lapisan  | Teknologi |
|----------|-----------|
| Backend  | NestJS 11 (TypeScript), **4 microservice** yang berkomunikasi lewat TCP (`@nestjs/microservices`) |
| Auth     | **Better Auth** (email & password, plugin `bearer` + `admin`) |
| Database | **MySQL 8** (TypeORM untuk data domain, mysql2 untuk Better Auth) |
| Frontend | **React 19** + Vite + TypeScript, React Router, `better-auth/react`, Axios |

---

## Arsitektur

```
                         ┌──────────────────────────────┐
  React (Vite :5173) ──► │  API Gateway  (HTTP :3000)   │  validasi DTO, guard sesi & role,
   /api, /uploads        │  /api/docs (Swagger)         │  upload foto, API composition
                         └──┬───────────┬───────────┬───┘
         proxy /api/auth/*  │           │ TCP       │ TCP
                ┌───────────▼──┐  ┌─────▼──────┐  ┌─▼────────────────┐
                │ auth-service │  │ employee-  │  │ attendance-      │
                │ Better Auth  │◄─┤ service    │  │ service          │
                │ HTTP :3004   │  │ TCP :3002  │  │ TCP :3003        │
                │ TCP  :3001   │  └─────┬──────┘  └────────┬─────────┘
                └──────┬───────┘        │                  │
                       ▼                ▼                  ▼
                 auth_* tables      employees          attendances      (MySQL: dexa_wfh)
```

| Service | Tanggung jawab | Tabel yang dimiliki |
|---------|----------------|---------------------|
| **api-gateway** | Satu-satunya pintu HTTP untuk client. Validasi input, autentikasi (`SessionAuthGuard`), otorisasi role (`RolesGuard`), upload foto (multer), orkestrasi lintas service | – |
| **auth-service** | Host Better Auth. HTTP internal untuk endpoint Better Auth (login, logout, sesi, ganti password), TCP untuk verifikasi sesi dan manajemen akun oleh service lain | `auth_users`, `auth_sessions`, `auth_accounts`, `auth_verifications` |
| **employee-service** | Data master karyawan dan seeding admin HRD default | `employees` |
| **attendance-service** | Pencatatan absensi dan aturan bisnisnya, riwayat, statistik harian | `attendances` |

Beberapa keputusan desain:
- **Waktu absen diambil dari server**, bukan dari client, supaya tidak bisa dimanipulasi. Tanggal kerja dihitung dalam zona `APP_TIMEZONE` (default `Asia/Jakarta`). Semua `DATETIME` disimpan dalam UTC.
- **Aturan absensi**: maksimal 1× check-in dan 1× check-out per hari, dan check-out baru bisa dilakukan setelah check-in. Aturan ini dijaga di service sekaligus oleh *unique index* di database.
- **Better Auth**
  - Pendaftaran mandiri dimatikan (`disableSignUp`), jadi akun hanya bisa dibuat oleh HRD.
  - Karyawan yang dinonaktifkan akan di-*ban* lewat plugin admin. Login-nya ditolak dan semua sesi aktifnya langsung dicabut.
  - Operasi admin (buat/ubah/hapus user, reset password) dijalankan dengan token sesi milik HRD yang meminta, sehingga hak aksesnya tetap diperiksa oleh Better Auth.
- **Orkestrasi lintas service (saga sederhana)**: membuat karyawan berarti membuat akun di Better Auth, lalu membuat profil di employee-service. Kalau langkah kedua gagal, akun yang sudah dibuat dihapus lagi (kompensasi).
- **API composition**: daftar absensi untuk HRD digabungkan dengan data karyawan di gateway, sehingga attendance-service tidak perlu membaca tabel milik service lain.
- Foto disimpan di `backend/uploads/attendance/YYYY-MM/<uuid>.<ext>` (JPG/PNG/WEBP, maksimal 5 MB). Kalau penyimpanan absensi gagal, file foto ikut dihapus.

## Struktur database

```
auth_users 1──1 employees 1──N attendances
     │1
     ├──N auth_sessions
     └──N auth_accounts   (hash password, provider 'credential')
```

DDL lengkap ada di [`backend/database/schema.sql`](backend/database/schema.sql). Tabel `auth_*` di-generate dari konfigurasi Better Auth (`getMigrations`), lalu dirapikan: foreign key ditulis eksplisit dan tipe waktu memakai `DATETIME(3)`.

- `employees.user_id` merujuk `auth_users.id` dengan `ON DELETE RESTRICT`. Akun login tidak bisa dihapus selama data karyawannya masih ada.
- `attendances.employee_id` merujuk `employees.id` dengan `ON DELETE CASCADE`.
- `UNIQUE (employee_id, attendance_date, type)` membatasi absensi menjadi satu check-in dan satu check-out per hari.

---

## Menjalankan aplikasi

**Prasyarat:** Node.js ≥ 22.12 (Better Auth 1.7 adalah paket ESM yang di-`require` dari CommonJS) dan MySQL 8.

### 1. Database
Gunakan MySQL lokal, atau jalankan `docker compose up -d` (MySQL 8, password root: `root`).

> Jalankan perintah di bawah **satu per baris**. Windows PowerShell 5.1 tidak mendukung `&&`.

### 2. Backend
```powershell
cd backend
npm install
copy .env.example .env      # HANYA jika backend/.env belum ada; lalu isi DB_* dan BETTER_AUTH_SECRET
npm run db:init             # membuat database dexa_wfh dan semua tabel (cukup sekali)
npm run start:dev           # menjalankan ke-4 service sekaligus (watch mode)
```
`BETTER_AUTH_SECRET` bisa dibuat dengan: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`
Untuk mode produksi: `npm run build && npm run start:prod`.

Pada start pertama, akun **Admin HRD default** dibuat otomatis:

| Email | Password |
|-------|----------|
| `admin@dexa.local` | `Admin123!` |

Akun ini bisa diubah lewat `SEED_ADMIN_EMAIL` dan `SEED_ADMIN_PASSWORD`.

### 3. Frontend (di terminal terpisah)
```powershell
cd frontend
npm install
npm run dev                 # http://localhost:5173  (/api & /uploads di-proxy ke gateway :3000)
```

Dokumentasi API (Swagger): **http://localhost:3000/api/docs**

---

## Endpoint API (melalui gateway `:3000`)

| Method | Path | Akses | Keterangan |
|--------|------|-------|------------|
| POST | `/api/auth/sign-in/email` | publik | Login dengan Better Auth, mengembalikan `token` |
| POST | `/api/auth/sign-out` | login | Logout |
| GET | `/api/auth/get-session` | login | Sesi aktif |
| POST | `/api/auth/change-password` | login | Ganti password sendiri |
| GET | `/api/me` | login | Profil karyawan yang sedang login |
| POST | `/api/attendances` | login | Absen (`multipart`: `type`=`CHECK_IN`/`CHECK_OUT`, `photo`, `notes?`) |
| GET | `/api/attendances/today` | login | Status absen hari ini |
| GET | `/api/attendances/me` | login | Riwayat absen sendiri (`from`, `to`, `type`, `page`, `limit`) |
| GET | `/api/attendances` | HRD | Monitoring semua absensi (`from`, `to`, `employeeId`, `type`, paginasi) |
| GET | `/api/attendances/stats` | HRD | Ringkasan kehadiran harian |
| GET | `/api/employees` | HRD | Daftar karyawan (`search`, `isActive`, paginasi) |
| GET | `/api/employees/:id` | HRD | Detail karyawan |
| POST | `/api/employees` | HRD | Tambah karyawan beserta akun login |
| PATCH | `/api/employees/:id` | HRD | Ubah data, status aktif, role, atau reset password |
| DELETE | `/api/employees/:id` | HRD | Hapus karyawan, akun, dan riwayat absensinya |

Semua endpoint yang butuh login memakai header `Authorization: Bearer <token>`.

## Fitur frontend

- **Login**: memakai client `better-auth/react`. Pesan error ditampilkan dalam Bahasa Indonesia.
- **Absen Hari Ini**: jam live (WIB), status check-in dan check-out, serta komponen **PhotoCapture**. Foto bisa diambil dari kamera dengan *watermark* tanggal, jam, dan nama, atau diunggah dari file (drag & drop).
- **Riwayat Absensi**: filter tanggal dan jenis, paginasi, foto bisa diperbesar.
- **Profil**: lihat data diri dan ganti password (sesi di perangkat lain ikut dicabut).
- **Admin HRD**
  - **Dashboard**: statistik kehadiran hari ini.
  - **Data Karyawan**: CRUD lengkap dengan pencarian, filter status, validasi form, konfirmasi hapus, serta mengaktifkan dan menonaktifkan karyawan.
  - **Monitoring Absensi**: hanya bisa dilihat, dengan filter rentang tanggal, karyawan, dan jenis.
- Komponen custom (`frontend/src/components`): `Button`, `TextField`/`SelectField`/`TextAreaField`/`Switch`, `Modal`/`ConfirmDialog`, `DataTable`, `Pagination`, `StatCard`, `Badge`, `Avatar`, `LiveClock`, `PhotoCapture`, `PhotoThumb`, `Toast`, `ProtectedRoute`, `Layout`.
- Tampilan responsif, termasuk sidebar yang bisa dibuka-tutup di mobile.

## Struktur folder

```
backend/
  apps/
    api-gateway/         # HTTP gateway: auth guard, employees, attendances, profile, proxy Better Auth
    auth-service/        # Better Auth (better-auth.config.ts) + handler TCP
    employee-service/    # entity Employee, CRUD, seeding admin
    attendance-service/  # entity Attendance, aturan absensi, statistik
  libs/common/           # kontrak bersama: message pattern, enum, interface, helper RPC
  database/schema.sql    # DDL MySQL
  scripts/db-init.js
frontend/
  src/components/        # komponen custom
  src/pages/             # Login, employee/*, admin/*, Profile
  src/context/           # AuthContext (sesi Better Auth + profil)
  src/lib/               # auth-client, api (axios), format waktu, tipe
```
