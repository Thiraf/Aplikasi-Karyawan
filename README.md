# Aplikasi Absensi WFH & Monitoring Karyawan

Jawaban technical test **Fullstack Developer**. Aplikasi ini punya dua bagian:

1. **Absensi WFH Karyawan**: karyawan login, lalu absen (check-in / check-out). Tanggal dan jam dicatat oleh server, dan karyawan mengunggah foto sebagai bukti sedang bekerja di rumah.
2. **Monitoring Karyawan (Admin HRD)**: HRD menambah dan mengubah data master karyawan, lalu memantau absensi yang sudah disubmit (hanya bisa dilihat, tidak bisa diubah).

| Lapisan  | Teknologi |
|----------|-----------|
| Backend  | NestJS 11 (TypeScript), **4 microservice** yang berkomunikasi lewat TCP (`@nestjs/microservices`) |
| Auth     | **Better Auth** (email & password, sesi cookie httpOnly, plugin `admin` + `bearer`) |
| Database | **MySQL 8** (TypeORM untuk data domain, mysql2 untuk Better Auth) |
| Frontend | **React 19** + Vite + TypeScript, React Router, `better-auth/react`, Axios |

---

## Arsitektur

```
                         ┌──────────────────────────────┐
  React (Vite :5173) ──► │  API Gateway  (HTTP :3000)   │  validasi DTO, guard sesi & role,
   /api (same-origin)    │  /api/docs (Swagger)         │  upload foto, API composition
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
| **employee-service** | Data master karyawan dan seeding akun Super Admin default | `employees` |
| **attendance-service** | Pencatatan absensi dan aturan bisnisnya, riwayat, statistik harian | `attendances` |

Beberapa keputusan desain:
- **Waktu absen diambil dari server**, bukan dari client, supaya tidak bisa dimanipulasi. Tanggal kerja dihitung dalam zona `APP_TIMEZONE` (default `Asia/Jakarta`). Semua `DATETIME` disimpan dalam UTC.
- **Aturan absensi**: maksimal 1× check-in dan 1× check-out per hari, dan check-out baru bisa dilakukan setelah check-in. Aturan ini dijaga di service sekaligus oleh *unique index* di database.
- **Better Auth**
  - Pendaftaran mandiri dimatikan (`disableSignUp`), jadi akun hanya bisa dibuat oleh HRD.
  - Karyawan yang dinonaktifkan akan di-*ban* lewat plugin admin. Login-nya ditolak dan semua sesi aktifnya langsung dicabut.
  - Operasi admin (buat/ubah/hapus user, reset password) dijalankan dengan token sesi milik HRD yang meminta, sehingga hak aksesnya tetap diperiksa oleh Better Auth.
  - Endpoint plugin admin (`/api/auth/admin/*`) tidak dibuka ke publik. Hierarki role juga ditegakkan di dalam Better Auth (hook `enforceRoleHierarchy`), jadi aturannya tidak bisa dilewati walaupun auth-service dipanggil langsung.
- **Orkestrasi lintas service (saga sederhana)**: membuat karyawan berarti membuat akun di Better Auth, lalu membuat profil di employee-service. Kalau langkah kedua gagal, akun yang sudah dibuat dihapus lagi (kompensasi).
- **API composition**: daftar absensi untuk HRD digabungkan dengan data karyawan di gateway, sehingga attendance-service tidak perlu membaca tabel milik service lain. Begitu juga filter hak akses di Monitoring: gateway mengambil ID karyawan per hak akses dari employee-service, lalu meminta absensinya ke attendance-service.
- Foto disimpan di `backend/uploads/attendance/YYYY-MM/<uuid>.<ext>` (JPG/PNG/WEBP, maksimal 5 MB). Folder ini **tidak** disajikan secara publik: foto hanya bisa dibuka lewat `GET /api/attendances/:id/photo` oleh pemiliknya atau HRD. Kalau penyimpanan absensi gagal, file foto ikut dihapus.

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
Pastikan MySQL **sudah menyala** sebelum menjalankan aplikasi. Pilih salah satu:
- MySQL lokal (mis. XAMPP: klik **Start** pada MySQL di XAMPP Control Panel), atau
- `docker compose up -d` (MySQL 8, password root `root`, jadi isi `DB_PASSWORD=root` di `backend/.env`). Matikan MySQL XAMPP dulu karena keduanya memakai port 3306. Saat pertama kali dibuat, container butuh ±30 detik sampai siap.

MySQL 8 memakai metode login `caching_sha2_password`. Untuk koneksi ke `localhost` (termasuk Docker), aplikasi otomatis mengizinkan pengambilan kunci publik server (`allowPublicKeyRetrieval`). Ini aman karena koneksinya tidak melewati jaringan. Untuk server database jarak jauh, opsi ini mati kecuali `DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true`.

### 2. Jalankan (cukup dari folder root)
Jalankan **satu per baris** (Windows PowerShell 5.1 tidak mendukung `&&`):

```powershell
npm run setup               # install dependensi root, backend, dan frontend (cukup sekali)
copy backend\.env.example backend\.env   # HANYA jika backend\.env belum ada; lalu isi DB_* dan BETTER_AUTH_SECRET
npm run db:init             # membuat database dexa_wfh dan semua tabel (cukup sekali)
npm run dev                 # backend (4 service) + frontend sekaligus, mode watch
```

Buka **http://localhost:5173**. Untuk berhenti, tekan `Ctrl+C` sekali; backend dan frontend ikut berhenti bersamaan.

Untuk pemakaian sehari-hari cukup: **nyalakan MySQL → `npm run dev` → buka localhost:5173**.

> Jika log menampilkan `ECONNREFUSED ...:3306` atau data karyawan/absensi gagal dimuat, berarti MySQL belum menyala. Nyalakan MySQL, lalu hentikan (`Ctrl+C`) dan jalankan ulang `npm run dev`.

`BETTER_AUTH_SECRET` bisa dibuat dengan: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`

| Perintah (di root) | Fungsi |
|---|---|
| `npm run setup` | Install semua dependensi |
| `npm run db:init` | Membuat database & tabel |
| `npm run dev` | Menjalankan backend + frontend (development) |
| `npm run build` | Build backend + frontend |
| `npm start` | Menjalankan hasil build (backend + preview frontend di :4173) |

Backend dan frontend tetap bisa dijalankan terpisah: `cd backend` lalu `npm run start:dev`, dan `cd frontend` lalu `npm run dev`.

Pada start pertama, akun **Super Admin default** dibuat otomatis. Pada database lama, akun admin default dengan email yang sama otomatis dinaikkan menjadi Super Admin, dan kolom `employees.role` dimigrasikan sendiri oleh employee-service ([`002_super_admin.sql`](backend/database/migrations/002_super_admin.sql)):

| Email | Password |
|-------|----------|
| `admin@dexa.local` | `Admin123!` |

Akun ini bisa diubah lewat `SEED_ADMIN_EMAIL` dan `SEED_ADMIN_PASSWORD`.

Dokumentasi API (Swagger): **http://localhost:3000/api/docs** (aktif di development; di production hanya jika `SWAGGER_ENABLED=true`).

---

## Endpoint API (melalui gateway `:3000`)

| Method | Path | Akses | Keterangan |
|--------|------|-------|------------|
| POST | `/api/auth/sign-in/email` | publik | Login dengan Better Auth, menyetel cookie sesi `dexa-wfh.session_token` |
| POST | `/api/auth/sign-out` | login | Logout |
| GET | `/api/auth/get-session` | login | Sesi aktif |
| POST | `/api/auth/change-password` | login | Ganti password sendiri |
| GET | `/api/me` | login | Profil karyawan yang sedang login |
| PATCH | `/api/me` | login | Ubah nomor telepon sendiri (`{ "phone" }`). Field lain ditolak |
| POST | `/api/attendances` | login | Absen (`multipart`: `type`=`CHECK_IN`/`CHECK_OUT`, `photo`, `notes?`) |
| GET | `/api/attendances/:id/photo` | pemilik / HRD | Foto bukti absen (tidak di-cache publik) |
| GET | `/api/attendances/today` | login | Status absen hari ini |
| GET | `/api/attendances/me` | login | Riwayat absen sendiri (`from`, `to`, `type`, `page`, `limit`) |
| GET | `/api/attendances` | HRD | Monitoring semua absensi (`from`, `to`, `role`=`SUPER_ADMIN`/`ADMIN`/`EMPLOYEE`, `employeeId`, `type`, paginasi) |
| GET | `/api/attendances/stats` | HRD | Ringkasan kehadiran harian |
| GET | `/api/employees` | HRD | Daftar karyawan (`search`, `isActive`, paginasi) |
| GET | `/api/employees/:id` | HRD | Detail karyawan |
| POST | `/api/employees` | HRD | Tambah karyawan beserta akun login |
| PATCH | `/api/employees/:id` | HRD | Ubah data, status aktif, role, atau reset password |
| DELETE | `/api/employees/:id` | HRD | Hapus karyawan, akun, dan riwayat absensinya |

Browser memakai cookie sesi (httpOnly, `SameSite=Lax`). Request yang mengubah data (POST/PATCH/DELETE) wajib membawa header `Origin` yang terdaftar di `CORS_ORIGIN`. Client non-browser (mis. Postman) bisa memakai header `Authorization: Bearer <token>` dari respons login.

## Fitur frontend

- **Login**: memakai client `better-auth/react`. Pesan error ditampilkan dalam Bahasa Indonesia.
- **Absen Hari Ini**: jam live (WIB), status check-in dan check-out, dan form absen yang muat satu layar di PC. Foto bukti diambil lewat **modal** (`PhotoField` + `PhotoCapture`): kamera langsung menyala dengan *watermark* tanggal, jam, dan nama, atau unggah file (drag & drop). Setelah dipilih, pratinjau kecil tampil di form dengan tombol Ganti/Hapus.
- **Riwayat Absensi**: filter tanggal dan jenis, tombol Reset, paginasi, foto bisa diperbesar.
- **Profil**: lihat data diri, ubah nomor telepon sendiri, dan ganti password (sesi di perangkat lain ikut dicabut). Data master lainnya (NIK, nama, email, jabatan, hak akses) hanya bisa diubah HRD.
- **Admin HRD**
  - **Dashboard**: statistik kehadiran hari ini.
  - **Data Karyawan**: CRUD lengkap dengan pencarian, filter status, validasi form, konfirmasi hapus, serta mengaktifkan dan menonaktifkan karyawan.
  - **Monitoring Absensi**: hanya bisa dilihat, dengan filter rentang tanggal, hak akses (Super Admin / Admin HRD / Karyawan), dan jenis, kolom Akses, serta 15 data per halaman (terbaru di atas).
- **Tabel** (di PC/laptop/tablet): kartu tabel selalu setinggi sisa layar, sehingga rapi walau datanya sedikit. Judul kartu dan judul kolom tetap terlihat; hanya baris data yang di-scroll.
- Komponen custom (`frontend/src/components`): `Button`, `TextField`/`SelectField`/`TextAreaField`/`Switch`, `PasswordField`, `Modal`/`ConfirmDialog`, `DataTable`, `Pagination`, `StatCard`, `Badge`, `RoleBadge`, `Avatar`, `LiveClock`, `PhotoField`, `PhotoCapture`, `PhotoThumb`, `Toast`, `ProtectedRoute`, `Layout`.
- **Responsif untuk smartphone, tablet, dan PC/laptop** (diuji di 360, 390, 768, 1024, 1280, 1440, dan 1920 px):
  - Sidebar punya 3 mode: lebar di desktop (bisa diramping-kan, pilihan disimpan), ramping berisi ikon + tooltip di tablet/laptop kecil, dan laci geser dengan top bar di smartphone.
  - Di smartphone, tabel tampil sebagai kartu berlabel (tanpa geser ke samping), form tampil sebagai *bottom sheet*, dan tombol dibuat selebar layar.
  - Ukuran teks input 16px agar iPhone tidak zoom otomatis, dan target sentuh minimal 44px.

## Hak akses

| Hak akses | Akun karyawan | Akun Admin HRD | Akun Super Admin | Akun sendiri |
|-----------|---------------|----------------|------------------|--------------|
| **Super Admin** (hanya 1 akun) | tambah, ubah, hapus | tambah, ubah, hapus | – (dirinya sendiri) | ubah data saja |
| **Admin HRD** | tambah, ubah, hapus | lihat saja | lihat saja | ubah data saja |
| **Karyawan** | – | – | – | profil & ganti password |

- "Ubah data saja" berarti nama, kontak, jabatan, dan password boleh diubah. Akun sendiri **tidak bisa** dihapus, dinonaktifkan, atau diubah hak aksesnya, supaya tidak ada yang terkunci dari sistem.
- Admin HRD hanya bisa memberikan hak akses Karyawan. Hanya Super Admin yang bisa menjadikan seseorang Admin HRD.
- **Super Admin hanya satu akun.** Akun ini dibuat otomatis dari `SEED_ADMIN_EMAIL`, dan hak akses Super Admin tidak bisa dipilih saat menambah atau mengubah akun mana pun. Super Admin juga tidak bisa menghapus, menonaktifkan, atau menurunkan dirinya sendiri, jadi jumlahnya selalu tepat satu.
- Alasannya: sesama Admin tidak boleh saling menghapus atau menonaktifkan. Kalau satu akun Admin diretas atau disalahgunakan, akun itu tidak bisa mengunci rekan HRD lainnya.
- Aturan ini didefinisikan sekali di [`libs/common/src/access.ts`](backend/libs/common/src/access.ts) dan diperiksa di gateway, di Better Auth, serta di tampilan (tombol yang tidak diizinkan tidak muncul).

## Identitas visual Dexa Group

- Warna mengikuti dexagroup.com: merah Dexa `#e30613` / `#c8102e` (tombol, link, status aktif), merah tua `#a52823`, aksen oranye `#f7941d`, dan sidebar arang `#262628`. Semua token ada di bagian atas `frontend/src/styles.css`.
- Logo resmi (wordmark putih) di `frontend/public/brand/`, dipakai lewat komponen `BrandLogo`. Favicon, ikon aplikasi di HP (apple-touch-icon), dan logo sidebar ramping memakai logo bulat "d" resmi dari dexagroup.com.
- Font **Open Sans** di-host sendiri (`@fontsource-variable/open-sans`), tanpa request ke Google Fonts.

## Aksesibilitas & kemudahan pakai (WCAG 2.2 AA)

Diuji otomatis dengan **axe-core**: 0 pelanggaran WCAG 2.2 AA di halaman login, dashboard, data karyawan, form, monitoring, absen, riwayat, dan tampilan mobile.

- Kontras warna teks minimal 4.5:1, dan fokus keyboard selalu terlihat (`:focus-visible`).
- Tautan "Lewati ke konten utama", landmark (`header`/`nav`/`main`), judul tab per halaman, dan fokus dipindah ke konten saat berpindah halaman.
- Form: label yang jelas, field wajib ditandai `*`, pesan error dibacakan pembaca layar (`role="alert"`, `aria-describedby`), fokus otomatis ke field pertama yang salah, dan checklist syarat password.
- Dialog: fokus terkunci di dalam dialog, tombol Esc untuk menutup, dan fokus kembali ke tombol asal. Konfirmasi hapus memakai `alertdialog` dengan tombol **Batal** sebagai pilihan pertama.
- Tabel memiliki `caption` dan header `scope="col"`. Notifikasi memakai *live region*.
- Mendukung `prefers-reduced-motion`, mode kontras tinggi Windows (`forced-colors`), dan target sentuh minimal 44px.
- Langkah absen ditampilkan berurutan (1 foto → 2 catatan → 3 kirim). Bahasa yang dipakai sederhana dan konsisten.

## Keamanan

| Area | Penerapan |
|------|-----------|
| Sesi | Cookie `httpOnly` + `SameSite=Lax` (`Secure` di production), sehingga token tidak bisa dicuri lewat JavaScript. Sesi berakhir otomatis setelah 8 jam, dan frontend logout otomatis setelah 30 menit tidak aktif. |
| Password | Minimal 8 karakter dengan huruf besar, huruf kecil, dan angka. Aturan ini diperiksa di frontend, gateway, dan hook Better Auth. Reset password oleh HRD mencabut semua sesi karyawan tersebut. |
| Brute force | Login dan ganti password dibatasi 5×/menit per IP (Better Auth). API dibatasi 120 request/menit dan absen 10×/menit (`@nestjs/throttler`). |
| CSRF | Request cookie yang mengubah data wajib membawa `Origin`/`Referer` yang terdaftar. Selain itu dilindungi `SameSite=Lax`. |
| Upload | Hanya JPG/PNG/WEBP ≤ 5 MB. Isi file dicek dengan *magic bytes*, dan ekstensi ditentukan server. Nama file memakai UUID acak, dan ada proteksi *path traversal*. |
| Data pribadi | Foto absen hanya bisa diakses pemilik dan HRD (`Cache-Control: private`). Saat karyawan dihapus, fotonya ikut dihapus (prinsip minimisasi data UU PDP No. 27/2022). |
| Header HTTP | `helmet` (CSP, HSTS, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, CORP). `x-powered-by` dimatikan, dan frontend production memakai CSP ketat. Contoh Nginx ada di [`deploy/nginx.conf.example`](deploy/nginx.conf.example). |
| Otorisasi | Setiap request diverifikasi ke Better Auth. Karyawan nonaktif ditolak walaupun sesinya masih ada. Role diperiksa oleh `RolesGuard`, dan hierarki Super Admin / Admin / Karyawan ditegakkan di gateway dan Better Auth. Fitur *impersonate* dimatikan. |
| Error & log | Error 5xx tidak membocorkan detail internal. Aksi penting (tambah/ubah/hapus karyawan, absen) dicatat sebagai *audit log* JSON. |
| Konfigurasi | Service menolak start jika `BETTER_AUTH_SECRET` < 32 karakter atau masih contoh. Di production, password admin default dan `CORS_ORIGIN` non-HTTPS juga ditolak. Swagger mati di production, dan source map tidak dipublikasikan. |

**Checklist deploy production:** set `NODE_ENV=production`, isi `BETTER_AUTH_SECRET` acak, ganti `SEED_ADMIN_PASSWORD`, pakai HTTPS untuk `BETTER_AUTH_URL`/`CORS_ORIGIN`, lalu sajikan frontend dan `/api` dari satu domain di belakang Nginx (lihat contoh). Kalau proxy-nya bukan di mesin yang sama, sesuaikan `TRUST_PROXY`.

## Struktur folder

```
package.json             # perintah gabungan: setup, db:init, dev, build, start
docker-compose.yml       # MySQL 8 opsional untuk development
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
  src/lib/               # auth-client, api (axios), aturan password, format waktu, tipe
  public/brand/          # logo Dexa Group
deploy/nginx.conf.example  # contoh reverse proxy HTTPS + security headers
```
