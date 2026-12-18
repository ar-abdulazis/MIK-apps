# MIK Apps — Manajemen Investasi Kemitraan

Aplikasi web progresif (PWA) berbasis **React + Vite**, **Node.js + Express**, dan **MySQL** untuk pengelolaan investasi kemitraan lintas peran (**Admin**, **Manager**, **Investor**, dan **Mitra**), dilengkapi penyimpanan lokal **IndexedDB** dan antrean sinkronisasi offline berbasis *idempotency key* serta deteksi konflik data.

---

## Arsitektur Sistem

1. **Frontend (React + TypeScript + Vite + Tailwind CSS + Chart.js)**
   - Halaman publik (*landing page*) dengan statistik teragregasi, feed aktivitas, modal login, modal pendaftaran, serta tombol **Install App** (Android/Desktop Chromium & panduan iOS Safari).
   - Dashboard multi-peran (*role-based*) dengan seluruh bagian analitik, alokasi Pasar Uang (maksimum 30% dari total modal bersih), setoran, dividen, kepemilikan aset, rekap mitra, operasional, manajemen pengguna, lapak/inventori, dokumen, laporan, pengaturan, profil, ubah kata sandi, dan 2FA TOTP.
2. **Backend (`server.ts`, `server/db.ts`, `server/migrations.ts`, `server/migrate.ts`, `server/routes.ts`, `server/security.ts`, `server/seed.ts`)**
   - Satu-satunya lapisan yang berkomunikasi dengan **MySQL** menggunakan `mysql2/promise` (*parameterized queries*).
   - Browser tidak pernah terhubung langsung ke MySQL maupun menyimpan kredensial database.
   - Pesan status koneksi database disanitasi berdasarkan kode kesalahan agar tidak membocorkan username, password, hostname, atau URI koneksi.
   - Migrasi skema berversi (`schema_migrations`) membuat tabel `roles`, `users`, `system_state`, `sessions`, serta seluruh tabel bisnis secara otomatis saat server terhubung maupun secara manual melalui `npm run db:migrate`.
   - Sesi login dikelola sebagai *Bearer token* yang di-hash (SHA-256) di tabel `sessions`, disimpan di memori JavaScript klien (bukan `localStorage`), dan dapat dicabut (*logout* / *revoke*).
   - Kata sandi di-hash menggunakan `crypto.scrypt` dengan salt acak 16-byte per pengguna.
   - Tidak ada fallback login demo ketika database belum tersedia: seluruh endpoint login dan bisnis menolak permintaan dengan HTTP `503`.
3. **Bootstrap Admin Awal (`admin-dev`)**
   - Akun administrator awal **`admin-dev`** hanya dibuat satu kali oleh bootstrap backend menggunakan secret environment `MIK_BOOTSTRAP_ADMIN_PASSWORD`.
   - Klaim admin melalui browser tanpa autentikasi dinonaktifkan.
   - Kata sandi awal disimpan sebagai hash `scrypt` dengan penanda `must_change_password = 1`. Pada login pertama, backend memblokir seluruh endpoint bisnis (HTTP `403`, kode `PASSWORD_CHANGE_REQUIRED`) dan UI menampilkan layar wajib ganti kata sandi sampai pengguna mengganti kata sandi awal dengan kata sandi baru yang berbeda.
4. **Offline & PWA (`vite-plugin-pwa`, `src/lib/offlineDb.ts`, `src/components/common/SyncQueueModal.tsx`)**
   - Service Worker menyimpan shell dan aset aplikasi dengan Workbox (`navigateFallbackDenylist: [/^\/api\//]`).
   - **IndexedDB** (`mik_apps_offline_db`) menyimpan snapshot tampilan per pengguna (`snapshots`) dan antrean mutasi offline (`sync_queue`).
   - Mutasi saat offline diberi ID unik, status lokal `offline-pending` (`menunggu sinkron`), dan `idempotencyKey`. Konflik status server mengembalikan `409 Conflict` untuk ditinjau pengguna tanpa menimpa data secara diam-diam.

---

## Prasyarat

- **Node.js** versi `22.x` atau lebih baru.
- **MySQL 8.x** atau **MariaDB 10.6+** yang dapat dijangkau oleh server Node.js.
- **npm** (atau **bun**) untuk instalasi dependensi.

---

## Variabel Konfigurasi Backend (Environment / Secrets)

Salin `.env.example` menjadi `.env` (untuk lingkungan lokal/server mandiri) atau atur melalui panel **Secrets** pada lingkungan hosting:

```bash
cp .env.example .env
```

Backend mendukung **Opsi A** (`MYSQL_URL`) **atau** **Opsi B** (variabel terpisah). Jika `MYSQL_URL` terisi, nilai tersebut diprioritaskan.

| Variabel | Wajib | Format / Nilai | Keterangan |
| --- | --- | --- | --- |
| `MYSQL_URL` | Opsi A | `mysql://<USER>:<PASSWORD>@<HOST>:<PORT>/<DATABASE>` | URI koneksi MySQL tunggal. Jangan masukkan nilai asli ke repository atau dokumentasi. |
| `MYSQL_HOST` | Opsi B | Hostname atau IP (contoh: `127.0.0.1` atau host cloud) | Alamat server MySQL. |
| `MYSQL_PORT` | Opsional | Integer `1`–`65535` (default: `3306`) | Port TCP layanan MySQL. |
| `MYSQL_USER` | Opsi B | Nama pengguna MySQL | Username dengan izin baca/tulis/DDL ke database tujuan. |
| `MYSQL_PASSWORD` | Opsi B | String secret | Kata sandi pengguna MySQL. Simpan hanya di secret backend. |
| `MYSQL_DATABASE` | Opsi B | Nama schema (contoh: `mik_apps`) | Pastikan database sudah dibuat sebelum migrasi. |
| `MYSQL_SSL` | Opsional | `true` atau `false` (default: `false`) | Set `true` jika server MySQL mewajibkan koneksi TLS/SSL. |
| `MIK_BOOTSTRAP_ADMIN_PASSWORD` | Untuk bootstrap awal | String min. 8 karakter (huruf & angka) | Kata sandi awal satu kali untuk `admin-dev`. Wajib diganti pada login pertama. |
| `MIK_SEED_DEV` | Opsional | `true` atau `false` | Hanya aktif jika `NODE_ENV !== 'production'`. Set `false` pada produksi. |
| `PORT` | Opsional | Integer (default: `3000`) | Port HTTP Express server. |

> **Keamanan:** Jangan pernah menaruh kredensial MySQL atau `MIK_BOOTSTRAP_ADMIN_PASSWORD` di kode frontend, file HTML, log, dokumentasi, maupun variabel berprefix `VITE_`.

---

## Langkah Menjalankan Database, Migrasi, Secret, dan Login Lokal

### 1. Jalankan MySQL & Buat Database

Pastikan layanan MySQL aktif di mesin lokal atau server cloud Anda, lalu buat database kosong:

```sql
CREATE DATABASE IF NOT EXISTS mik_apps
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

### 2. Instal Dependensi

```bash
npm install
```

### 3. Atur Secret Backend

- **Lokal / Server Mandiri:** Isi `.env` dengan `MYSQL_URL` (atau `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE`, `MYSQL_SSL`) serta `MIK_BOOTSTRAP_ADMIN_PASSWORD`. Jangan pernah meng-commit `.env`.
- **AI Studio / Hosting Cloud:** Masukkan variabel yang sama pada panel **Settings -> Secrets**, lalu mulai ulang server pratinjau agar variabel terbaca oleh `process.env`.

### 4. Terapkan Migrasi & Bootstrap `admin-dev`

Jalankan skrip migrasi berversi:

```bash
npm run db:migrate
```

Perintah ini akan:
1. Memeriksa koneksi MySQL secara aman tanpa menampilkan kredensial.
2. Membuat tabel `schema_migrations` dan menerapkan migrasi `001` serta `002` (termasuk tabel `roles`, `users`, `system_state`, `sessions`, dan seluruh tabel bisnis).
3. Membuat akun `admin-dev` satu kali dari `MIK_BOOTSTRAP_ADMIN_PASSWORD` sebagai hash `scrypt` dengan flag wajib ganti kata sandi (`must_change_password = 1`).
4. Memuat data contoh *development* apabila `NODE_ENV !== 'production'` dan `MIK_SEED_DEV=true`.

> Migrasi dan bootstrap juga berjalan otomatis saat server pertama kali berhasil terhubung ke MySQL.

### 5. Jalankan Aplikasi

- **Mode Development:**
  ```bash
  npm run dev
  ```
- **Build & Mode Produksi:**
  ```bash
  npm run build
  NODE_ENV=production npm start
  ```

### 6. Login Pertama sebagai `admin-dev`

1. Buka `http://localhost:3000` dan periksa status koneksi via `/api/health` (pastikan `mysqlConnected: true`).
2. Klik **Login**, masukkan ID akun **`admin-dev`**, dan gunakan kata sandi yang Anda simpan pada secret `MIK_BOOTSTRAP_ADMIN_PASSWORD` (jangan bagikan atau tulis nilainya di kode).
3. Sistem akan langsung mengarahkan Anda ke layar **Wajib Ganti Kata Sandi Awal**. Seluruh menu dan endpoint bisnis tetap terkunci sampai Anda menetapkan kata sandi baru yang berbeda dari kata sandi bootstrap.
4. Setelah kata sandi diperbarui, seluruh sesi lama dicabut, `must_change_password` dinonaktifkan, dan dashboard terbuka penuh.

---

## Pemeriksaan Tipe & Pengujian PWA Offline

```bash
npm run lint
```

- **Install App:** Klik tombol **Install App** di navbar halaman publik atau header dashboard (di iOS Safari akan muncul panduan *Add to Home Screen*).
- **Mode Offline:** Login saat online agar snapshot tersimpan ke IndexedDB. Saat koneksi terputus, perubahan setoran atau biaya operasional berstatus **menunggu sinkron** (`offline-pending`), tidak pernah ditandai `verified`, dan otomatis dikirim ulang dengan *idempotency key* saat kembali online. Konflik (`409 Conflict`) dapat ditinjau melalui modal **Antrean Sinkronisasi**.
