# MIK Apps — Manajemen Investasi Kemitraan

Aplikasi web progresif (PWA) berbasis **React + Vite**, **Node.js + Express**, dan **MySQL** untuk pengelolaan investasi kemitraan lintas peran (**Admin**, **Manager**, **Investor**, dan **Mitra**), dilengkapi penyimpanan lokal **IndexedDB** dan antrean sinkronisasi offline berbasis *idempotency key* serta deteksi konflik data.

---

## Arsitektur Sistem

1. **Frontend (React + TypeScript + Vite + Tailwind CSS + Chart.js)**
   - Halaman publik (*landing page*) dengan statistik teragregasi, feed aktivitas, modal login, modal pendaftaran, serta tombol **Install App** (Android/Desktop Chromium & panduan iOS Safari).
   - Dashboard multi-peran (*role-based*) yang mempertahankan seluruh bagian analitik, alokasi Pasar Uang (maksimum 30% dari total modal bersih), setoran, dividen, kepemilikan aset, rekap mitra, operasional, manajemen pengguna, lapak/inventori, dokumen, laporan, pengaturan, profil, ubah kata sandi, dan 2FA TOTP.
2. **Backend (`server.ts`, `server/db.ts`, `server/routes.ts`, `server/security.ts`, `server/seed.ts`)**
   - Satu-satunya lapisan yang berkomunikasi dengan **MySQL** menggunakan `mysql2/promise` (*parameterized queries*).
   - Browser tidak pernah mengakses MySQL secara langsung maupun menyimpan kredensial database.
   - Sesi login dikelola sebagai *Bearer token* yang di-hash (SHA-256) di tabel `sessions`, disimpan di memori JavaScript klien (bukan `localStorage`), dan dapat dicabut (*logout* / *revoke*).
   - Kata sandi di-hash menggunakan `crypto.scrypt` dengan salt acak 16-byte per pengguna.
   - Mendukung **2FA TOTP** (RFC 6238), rate limiter pada login/pendaftaran/bootstrap, serta pencatatan **audit log** untuk tindakan sensitif.
   - Transaksi keuangan (setoran & biaya operasional) tidak dihapus secara diam-diam; sistem menggunakan alur **koreksi / reversal** berpasangan yang tercatat permanen.
3. **Offline & PWA (`vite-plugin-pwa`, `src/lib/offlineDb.ts`, `src/components/common/SyncQueueModal.tsx`)**
   - Service Worker menyimpan shell dan aset aplikasi dengan Workbox (`navigateFallbackDenylist: [/^\/api\//]` agar rute API tidak pernah tertukar ke halaman HTML).
   - **IndexedDB** (`mik_apps_offline_db`) menyimpan snapshot tampilan per pengguna (`snapshots`) serta antrean mutasi offline (`sync_queue`).
   - Mutasi yang dibuat saat offline diberi ID unik, status lokal `offline-pending` (`menunggu sinkron`), dan header `X-Idempotency-Key` agar percobaan ulang tidak menggandakan transaksi.
   - Jika status data di server sudah berubah sebelum antrean disinkronkan (verifikasi, pelunasan, reversal, pembaruan stok produk, atau penghapusan), server mengembalikan `409 Conflict` dan antrean ditandai untuk ditinjau pengguna melalui modal **Status Sinkronisasi & Antrean Offline** tanpa menimpa data server secara diam-diam.

---

## Prasyarat

- **Node.js** versi `22.x` atau lebih baru (`tsx` digunakan untuk mode development; Node.js 22+ juga mendukung eksekusi `server.ts` pada mode produksi).
- **MySQL 8.x** atau **MariaDB 10.6+** yang dapat diakses dari server Node.js.
- **npm** (atau **bun**) untuk instalasi dependensi.

---

## Konfigurasi Environment Variables

Salin berkas `.env.example` menjadi `.env` di direktori root proyek, lalu isi konfigurasi database MySQL Anda:

```bash
cp .env.example .env
```

Daftar variabel di `.env`:

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `MYSQL_HOST` | Ya | Hostname atau IP server MySQL (contoh: `127.0.0.1`). |
| `MYSQL_PORT` | Opsional | Port MySQL (default: `3306`). |
| `MYSQL_USER` | Ya | Username database MySQL. |
| `MYSQL_PASSWORD` | Ya | Password database MySQL. |
| `MYSQL_DATABASE` | Ya | Nama schema/database MySQL (default: `mik_apps`). Pastikan database sudah dibuat. |
| `MYSQL_SSL` | Opsional | Set `true` jika koneksi MySQL mewajibkan SSL/TLS (contoh: database cloud). |
| `MIK_BOOTSTRAP_ADMIN_PASSWORD` | Opsional | Kata sandi awal untuk akun `admin-dev`. Jika dikosongkan, admin awal dapat diklaim satu kali langsung melalui form login UI saat pengguna pertama kali masuk. |
| `MIK_SEED_DEV` | Opsional | Set `true` (hanya saat `NODE_ENV !== 'production'`) untuk menyemai data contoh development. Set `false` pada lingkungan produksi. |
| `PORT` | Opsional | Port HTTP server (default: `3000`). |

> **Keamanan:** Jangan pernah menambahkan prefix `VITE_` pada kredensial database atau rahasia server agar nilai tersebut tidak ikut ter-bundle ke kode browser.

---

## Cara Menjalankan Secara Lokal / Server Mandiri

### 1. Siapkan Database MySQL

Buat database kosong pada server MySQL Anda:

```sql
CREATE DATABASE IF NOT EXISTS mik_apps
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

Tabel-tabel aplikasi (termasuk `users`, `sessions`, `audit_logs`, `deposits`, `operational_expenses`, `targets`, `products`, `documents`, `idempotency_keys`, dan lainnya) akan dibuat otomatis oleh `ensureSchema()` saat server pertama kali terhubung ke MySQL.

### 2. Instal Dependensi

```bash
npm install
```

### 3. Mode Development

```bash
npm run dev
```

Server berjalan di `http://localhost:3000` dengan Express melayani rute `/api/*` dan Vite melayani frontend beserta *dev Service Worker* PWA.

### 4. Build & Mode Produksi

```bash
npm run build
NODE_ENV=production npm start
```

- `npm run build` mengompilasi frontend ke direktori `dist/` sekaligus menghasilkan `dist/manifest.webmanifest` dan `dist/sw.js`.
- `npm start` menjalankan `node server.ts` yang melayani aset statis `dist/` serta seluruh endpoint `/api/*` pada port `3000` (atau `process.env.PORT`).

### 5. Pemeriksaan Tipe & Audit Dependensi

```bash
npm run lint
```

---

## Autentikasi Awal & Peran Pengguna

- **Tanpa Fallback Demo:** Jika server tidak dapat terhubung ke MySQL, proses login/registrasi dan mutasi akan menolak permintaan dengan pesan status koneksi yang jelas (HTTP `503`), bukan meloloskan login dummy.
- **Bootstrap Admin Awal:**
  - Jika `MIK_BOOTSTRAP_ADMIN_PASSWORD` diisi di `.env`, gunakan username `admin-dev` dan kata sandi tersebut untuk masuk.
  - Jika `MIK_BOOTSTRAP_ADMIN_PASSWORD` kosong, pilih login sebagai `admin-dev` dan ikuti panel klaim kata sandi admin satu kali pada modal Login.
- **Peran Baseline:**
  - `admin` — Akses penuh, pengelolaan pengguna & peran, pengaturan sistem, koreksi/reversal transaksi, dokumen, dan audit log.
  - `manager` — Pengelolaan operasional, target bisnis, verifikasi setoran/pembayaran, alokasi pasar uang, lapak/inventori, dan laporan.
  - `investor` — Pemantauan portofolio, pengajuan setoran, dividen, kepemilikan aset, dan laporan (identitas sensitif pengguna lain tetap dianonimkan di backend).
  - `mitra` — Pemantauan lapak, inventori/stok produk, operasional terkait mitra, dan dokumen kemitraan.

---

## Panduan Pengujian PWA & Mode Offline

1. **Verifikasi Manifest & Service Worker:**
   - Buka aplikasi di browser berbasis Chromium (`Chrome`/`Edge`), buka **DevTools -> Application -> Manifest** dan **Service Workers** untuk memastikan manifest dan worker aktif.
   - Klik tombol **Install App** di navbar halaman publik atau header dashboard untuk memasang aplikasi ke perangkat (di iOS Safari, tombol akan menampilkan panduan *Add to Home Screen*).
2. **Pengujian Offline & Antrean Sinkronisasi:**
   - Login saat online agar snapshot data tersimpan ke **IndexedDB**.
   - Aktifkan mode **Offline** di tab Network DevTools (atau putus jaringan).
   - Aplikasi akan menampilkan indikator `Offline` beserta banner pengingat bahwa perubahan masuk ke antrean sinkronisasi lokal.
   - Catat setoran atau biaya operasional baru: entri tampil dengan badge **menunggu sinkron** (`offline-pending`), tidak pernah ditandai `verified`, dan tercatat di modal **Antrean Sinkronisasi**.
   - Aktifkan kembali jaringan (*Online*): sistem otomatis mengirim ulang antrean secara berurutan dengan `X-Idempotency-Key`.
   - Jika terjadi bentrokan status di server (`409 Conflict`), item ditandai **Konflik** di modal antrean agar Anda dapat meninjau atau membatalkannya tanpa menimpa data server secara diam-diam.
