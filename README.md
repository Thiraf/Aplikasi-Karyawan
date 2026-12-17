# Aplikasi Absensi WFH & Monitoring Karyawan

Jawaban technical test **Fullstack Developer – Dexa Group**. Aplikasi ini terdiri dari dua bagian:

1. **Absensi WFH**: karyawan login, lalu check-in dan check-out dengan foto bukti bekerja dari rumah. Tanggal dan jam dicatat otomatis oleh server.
2. **Monitoring Karyawan (HRD)**: HRD mengelola data karyawan (tambah, ubah, hapus) dan memantau absensi yang sudah masuk (hanya lihat).

**Teknologi:** NestJS (4 microservice) · React · MySQL · Better Auth

---

## Cara menjalankan

**Prasyarat:** Node.js ≥ 22.12 dan MySQL 8 (XAMPP, MySQL lokal, atau Docker).

### Pertama kali
Jalankan dari folder proyek, satu per baris:

```powershell
npm run setup
copy backend\.env.example backend\.env
```

Lalu buka `backend\.env` dan isi:
- `DB_PASSWORD`: password MySQL (kosong untuk XAMPP, `root` untuk Docker).
- `BETTER_AUTH_SECRET`: teks acak minimal 32 karakter. Bisa dibuat dengan:
  `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`

Nyalakan MySQL, lalu buat database:

```powershell
npm run db:init
```

### Setiap kali dipakai
1. Nyalakan MySQL (XAMPP: **Start** pada MySQL, atau Docker: `docker compose up -d`).
2. Jalankan `npm run dev`.
3. Buka **http://localhost:5173**.

Untuk berhenti, tekan `Ctrl+C`.

### Akun awal

| Email | Password | Hak akses |
|-------|----------|-----------|
| `admin@dexa.local` | `Admin123!` | Super Admin |

Akun ini dibuat otomatis saat aplikasi pertama kali dijalankan. Akun Admin HRD dan Karyawan lainnya dibuat lewat menu **Data Karyawan**.

### Jika ada kendala
- **Data tidak muncul / `ECONNREFUSED ...:3306`**: MySQL belum menyala. Nyalakan MySQL, lalu jalankan ulang `npm run dev`.
- **Memakai Docker**: matikan MySQL XAMPP dulu (sama-sama memakai port 3306), dan tunggu ±30 detik setelah `docker compose up -d` sebelum `npm run db:init`.

---

## Fitur

### Karyawan
- **Absen Hari Ini**: check-in dan check-out dengan foto (kamera atau unggah file) dan catatan. Maksimal satu check-in dan satu check-out per hari.
- **Riwayat Absensi**: daftar absensi sendiri dengan filter tanggal dan jenis.
- **Profil**: lihat data diri, ubah nomor telepon, dan ganti password.

### Admin HRD
- **Dashboard**: ringkasan kehadiran hari ini (sudah/belum check-in, sudah check-out).
- **Data Karyawan**: tambah, ubah, hapus, aktifkan/nonaktifkan karyawan, beserta akun login-nya.
- **Monitoring Absensi**: lihat semua absensi beserta fotonya, dengan filter tanggal, hak akses, dan jenis. Data tidak bisa diubah.

## Arsitektur & database

Backend terdiri dari 4 microservice NestJS. Frontend hanya berkomunikasi dengan API Gateway, dan service lain dipanggil oleh gateway lewat TCP. Setiap service hanya mengelola tabelnya sendiri.

| Service | Tugas | Tabel |
|---------|-------|-------|
| **api-gateway** (:3000) | Pintu masuk API: validasi, cek login & hak akses, upload foto | – |
| **auth-service** (:3001) | Login, sesi, dan akun (Better Auth) | `auth_users`, `auth_sessions`, `auth_accounts`, `auth_verifications` |
| **employee-service** (:3002) | Data master karyawan | `employees` |
| **attendance-service** (:3003) | Absensi dan aturannya | `attendances` |

```
auth_users 1──1 employees 1──N attendances
```

Struktur lengkap ada di [`backend/database/schema.sql`](backend/database/schema.sql). Relasinya dijaga dengan foreign key, dan *unique index* membatasi absensi menjadi satu check-in dan satu check-out per hari.

## Hak akses

| Hak akses | Bisa mengelola |
|-----------|----------------|
| **Super Admin** (hanya 1 akun) | Semua akun Admin HRD dan Karyawan |
| **Admin HRD** | Akun Karyawan |
| **Karyawan** | Profil sendiri |

Akun sendiri tidak bisa dihapus, dinonaktifkan, atau diubah hak aksesnya, supaya tidak ada yang terkunci dari sistem.

---

Dokumentasi API lengkap tersedia di **http://localhost:3000/api/docs** saat aplikasi berjalan.
