# MIK Apps

**Dokumen Kebutuhan Produk (PRD)**

| Informasi | Keterangan |
|---|---|
| Status | Draf untuk ditinjau |
| Tanggal | 18 Desember 2026 |
| Sumber kebutuhan | index.html dan dashboard.html yang tersedia |
| Platform sasaran | PWA responsif untuk desktop dan perangkat mobile |
| Mode operasi | Online dan offline dengan sinkronisasi |
| Basis data pusat | MySQL melalui backend API |
| Penyimpanan lokal PWA | IndexedDB |

> Dokumen ini menyempurnakan kebutuhan dari berkas yang diberikan. Fitur yang telah ada dipertahankan; implementasi memperbaiki perilaku yang belum tersambung, bukan menghapus atau mengganti fungsi tanpa persetujuan pemilik.

## 1. Ringkasan Produk

**MIK Apps (Manajemen Investasi Kemitraan)** adalah aplikasi untuk menyajikan informasi dan mengelola investasi/kemitraan. Pengunjung memahami layanan dari halaman publik, mendaftar atau masuk, lalu memakai dashboard sesuai peran: Administrator, Manager, Investor, atau Mitra Operasional.

MIK Apps harus dapat dipasang sebagai PWA, menampilkan data tersimpan saat offline, menerima perubahan offline yang aman, dan menyinkronkannya saat online. Data bersama disimpan pada MySQL melalui backend; browser PWA tidak terhubung langsung ke MySQL.

## 2. Inventaris Fitur dari Berkas Saat Ini

### 2.1 Halaman publik — index.html

Pertahankan:

- Navbar, menu desktop/mobile, nama/logo MIK Apps, tombol masuk dan daftar.
- Hero/CTA, statistik publik, daftar fitur, cara kerja, feed aktivitas, CTA tambahan, footer.
- Tombol CTA mengambang, tombol kembali ke atas, modal login dan pendaftaran.
- Form pendaftaran: nama, email, nomor telepon, jenis pengguna, kata sandi, konfirmasi, dan persetujuan.
- Loading, validasi, dan tata letak responsif.

### 2.2 Dashboard — dashboard.html

Pertahankan semua halaman, menu, interaksi, dan peran yang sudah ditampilkan:

- Sidebar responsif, profil ringkas, menu sesuai role, header, pencarian, dan area konten.
- KPI, grafik, filter periode/kategori, alert, target terbaik, transaksi terbaru, ringkasan bulanan, aksi cepat, capaian tahunan, refresh, ekspor.
- Katalog/peluang bisnis.
- Kelola target, alokasi dana pasar uang, dan tautkan target dengan peluang.
- Setoran modal, dividen, verifikasi setoran, keuntungan pasar uang, dan batas 30% yang tampil pada formulir.
- Kepemilikan aset dan kalkulasi kepemilikan.
- Rekap dan verifikasi mitra.
- Biaya operasional, status pembayaran, dan pencatat pembayaran.
- Manajemen pengguna, persetujuan, edit, nonaktifkan, dan hapus sesuai izin.
- Lapak, produk, kategori, harga, stok, dan status.
- Dokumen: unggah, kategori, status, lihat, unduh, hapus.
- Laporan: buat/generate, pratinjau, lihat, unduh, ekspor, hapus.
- Pengaturan perusahaan, zona waktu, format tanggal/mata uang, jumlah item, notifikasi, backup, log aktivitas, preferensi.
- Profil, edit profil, ubah kata sandi, pengaturan 2FA, logout.
- Dialog konfirmasi, notifikasi, keadaan kosong, akses ditolak, dan tampilan mobile.

### 2.3 Batas prototipe yang harus diselesaikan

- URL GAS masih placeholder dan mode DEV aktif.
- Fallback demo login dapat meloloskan login tanpa verifikasi nyata.
- Status login dan role berasal dari localStorage; ini tidak boleh menjadi pengamanan produksi.
- Banyak data hanya berada di memori browser sehingga perubahan hilang saat reload.
- Beberapa handler masih berupa placeholder/notifikasi, termasuk ekspor, filter, detail, perubahan profil/kata sandi, pengaturan, dan beberapa laporan.
- Hak role baru diperiksa di frontend; server harus memeriksa ulang seluruh permintaan.

Status saat ini adalah **prototipe UI dengan interaksi demo**, belum aplikasi multi-pengguna dengan data produksi.

## 3. Tujuan dan Ukuran Keberhasilan

| Tujuan | Ukuran keberhasilan |
|---|---|
| Mempertahankan kemampuan yang ada | Semua menu, form, dan aksi pada inventaris tetap tersedia |
| Mencegah kehilangan data | Online tersimpan di MySQL; perubahan offline tersimpan lokal sampai sinkron |
| Hak sesuai role | Backend menolak operasi tanpa izin; role browser tidak menaikkan akses |
| Menjaga integritas keuangan | Rumus, batas, verifikasi, dan transaksi divalidasi server |
| Tetap berguna offline | Shell dan data yang telah disimpan dapat dibuka; perubahan antrean terlihat |
| Bebas dari ketergantungan AI Studio | Kode dapat diunduh/disinkronkan dan dijalankan dari panduan lokal |

## 4. Pengguna dan Peran

- **Administrator:** mengelola akun, role, persetujuan, konfigurasi, audit, dan operasi sesuai hak.
- **Manager:** menjalankan aktivitas operasional yang ditugaskan, melihat laporan, dan mencatat transaksi yang diizinkan.
- **Investor:** melihat peluang, target, transaksi, laporan, rekap, dan kepemilikan yang berhubungan dengan akunnya.
- **Mitra Operasional:** mencatat operasional/setoran sesuai penugasan dan melihat laporan yang diizinkan.

Role dan menu pada prototipe menjadi titik awal, bukan keputusan final. Tetapkan matriks izin akhir bersama pemilik produk. Terapkan izin di backend, bukan hanya dengan menyembunyikan menu.

## 5. Persyaratan Fungsional

### 5.1 Akun dan autentikasi

- Pendaftaran, login, logout, validasi email, status akun, persetujuan, dan pemulihan kata sandi.
- Form login menerima email untuk pengguna biasa dan ID akun untuk administrator utama.
- Akun utama/bootstrap: ID login `admin-dev`, role Administrator, dapat mengelola seluruh fitur MIK Apps sesuai audit.
- Buat akun utama hanya sekali melalui proses bootstrap server. Kata sandi awal dibaca dari environment secret `MIK_BOOTSTRAP_ADMIN_PASSWORD`, di-hash sebelum disimpan, dan tidak ditulis ke source code, prompt, log, atau repository.
- Pada login pertama, arahkan akun `admin-dev` ke halaman wajib ganti kata sandi sebelum menggunakan dashboard. Pengguna dapat mengganti kata sandi berikutnya dari halaman Profil/Keamanan.
- Proses bootstrap tidak boleh mereset kata sandi atau mengambil alih akun yang sudah dibuat; perubahan kredensial setelah aktivasi harus melalui alur perubahan/pemulihan akun.
- Gunakan hashing kata sandi yang sesuai; jangan mengirim kata sandi melalui URL/query string atau mencatatnya.
- Sesi memiliki masa berlaku dan dapat dicabut.
- Batasi percobaan login; tampilkan kesalahan yang aman.
- Akun nonaktif tidak dapat memakai endpoint terlindungi.

### 5.2 Halaman publik

Pertahankan pengenalan, statistik publik, fitur, cara kerja, feed aktivitas, CTA, footer, navigasi mobile, dan modal login/daftar. Statistik publik harus berasal dari data yang aman dipublikasikan dan tidak mengungkap identitas atau transaksi pribadi.

### 5.3 Dashboard, grafik, dan ringkasan

- KPI dan grafik dihitung dari data tersimpan, bukan nilai hard-coded.
- Filter periode/kategori memperbarui seluruh angka dan daftar terkait secara konsisten.
- Alert menyampaikan keadaan nyata: transaksi menunggu verifikasi, target mendekati tenggat, atau data yang belum tersinkron.
- Label real-time hanya digunakan jika memang ada pembaruan langsung.
- Refresh mengambil data terbaru; ekspor hanya memuat data yang boleh dilihat role tersebut.

### 5.4 Peluang bisnis dan target

- Daftar, detail, pencarian/filter, deskripsi, kebutuhan modal, estimasi ROI, durasi, dan status peluang.
- Role berwenang dapat menambah, mengubah, menerbitkan, atau mengarsipkan peluang.
- Target memiliki nilai sasaran, nilai terkumpul, tenggat, status, dan progres.
- Pertahankan alokasi pasar uang dan tautan target-peluang.
- Hitung progres dari transaksi yang sah dan cegah penghitungan ganda.

### 5.5 Setoran, dividen, dan keuntungan pasar uang

- Catat setoran/dividen dengan tanggal, target, investor, jumlah, catatan, dan bukti bila perlu.
- Status minimal: draft/offline-pending, menunggu verifikasi, verified/posted, rejected, reversed.
- Role berwenang dapat memverifikasi atau menolak dengan alasan.
- Validasi batas keuntungan 30% di server dan sepakati dasar rumusnya sebelum produksi.
- Transaksi yang sudah diposting tidak dihapus diam-diam; koreksi dilakukan melalui reversal/koreksi tercatat.

### 5.6 Kepemilikan, mitra, dan operasional

- Hitung kepemilikan dari transaksi dan aturan pembagian yang disetujui.
- Rekap mitra memuat pencarian/filter, status verifikasi, total investasi, dan ekspor sesuai izin.
- Operasional mencatat kategori, jumlah, tanggal, deskripsi, status, pengaju, dan pihak pembayar.
- Perubahan status mitra, pembayaran, dan kepemilikan tercatat di audit.

### 5.7 Manajemen pengguna

- Cari/filter pengguna, lihat data profil yang sesuai izin, role, status, tanggal bergabung, dan aktivitas relevan.
- Buat/edit akun sesuai kebijakan, setujui/tolak pendaftaran, nonaktifkan, dan pulihkan akun.
- Perubahan role hanya untuk admin yang berwenang dan tercatat.
- Jangan menampilkan atau menyimpan kata sandi di tabel pengguna.
- Simpan ID `admin-dev` sebagai akun administrator utama; jangan sediakan pembuatan role admin dari pendaftaran publik.

### 5.8 Lapak dan inventori

- Kelola produk, kategori, harga, stok, status, penjualan, dan pendapatan.
- Perubahan stok diproses atomik di backend agar tidak terjadi stok negatif atau transaksi ganda saat sync.

### 5.9 Dokumen

- Unggah, kategorikan, beri deskripsi, tinjau/verifikasi, lihat, unduh, dan hapus/arsip.
- Simpan metadata di MySQL dan file di penyimpanan file yang sesuai.
- Validasi tipe/ukuran file dan terapkan izin akses.
- Offline hanya untuk file yang secara eksplisit diunduh dan diizinkan.

### 5.10 Laporan, pengaturan, dan profil

- Laporan dapat dibuat, dipratinjau, dilihat, diunduh, diekspor, dan diarsipkan.
- Laporan menunjukkan rentang waktu dan sumber data.
- Pengaturan meliputi profil perusahaan, IDR, Asia/Jakarta, format tanggal, bahasa, jumlah item, notifikasi, backup, dan log aktivitas.
- Profil dapat diedit; perubahan kata sandi dan 2FA bekerja jika mekanismenya benar-benar tersedia.
- Backup/export hanya untuk role berwenang dan memberi peringatan bahwa data bersifat sensitif.

## 6. PWA dan Arsitektur Offline

### 6.1 Rekomendasi basis data

Gunakan **MySQL sebagai database pusat + IndexedDB sebagai database lokal PWA**:

- MySQL menjadi sumber data bersama untuk banyak role/perangkat saat server tersedia.
- IndexedDB menyimpan data terstruktur untuk dibaca atau diubah saat offline.
- Service worker dan Cache API menyimpan shell aplikasi serta aset statis.
- PWA berkomunikasi dengan backend Node.js melalui API HTTPS; backend mengakses MySQL. Jangan meletakkan kredensial database di browser.
- Perubahan offline masuk antrean lokal dengan ID unik, waktu, pengguna, tipe operasi, dan status.
- Saat online kembali, backend memvalidasi role/data dan memproses operasi secara idempoten.

IndexedDB mendukung data terstruktur di browser dan penggunaan tanpa jaringan, tetapi sinkronisasi ke server harus dibuat aplikasi sendiri dan browser dapat membatasi atau menghapus data lokal. MySQL adalah server yang menerima koneksi client melalui jaringan, bukan database yang berjalan langsung di browser. [IndexedDB untuk penggunaan offline](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB) · [Cara kerja MySQL Server](https://dev.mysql.com/doc/refman/8.4/en/mysqld.html)

### 6.2 Sinkronisasi dan konflik

- Tampilkan status Online, Offline, Menunggu sinkronisasi, Tersinkron, dan Perlu ditinjau.
- Gunakan idempotency key agar retry tidak membuat transaksi ganda.
- Konflik pengaturan sederhana mengikuti aturan versi dan audit yang ditetapkan.
- Transaksi, pembayaran, verifikasi, stok, dan penghapusan tidak boleh memakai “perubahan terakhir menang” tanpa aturan; tandai konflik dan minta penyelesaian role berwenang.
- Perubahan finansial offline tetap pending sampai divalidasi server.
- Penghapusan offline memakai tombstone agar data tidak muncul kembali setelah sync.
- Sediakan retry, detail kegagalan, dan pemulihan antrean tanpa menghilangkan data.
- Lindungi cache data sensitif pada perangkat bersama dan sediakan logout/kunci lokal.

### 6.3 Jika hanya satu perangkat

Jika hanya satu orang memakai satu perangkat dan data tidak perlu dibagi, IndexedDB dapat menjadi penyimpanan utama MVP. Untuk role Admin/Manager/Investor/Mitra dan data bersama, MySQL pusat lebih sesuai. MySQL offline di satu laptop tetap membutuhkan server MySQL dan backend Node.js yang berjalan lokal; perangkat lain perlu jaringan yang dapat menjangkau server itu.

## 7. Pengembangan dari Google AI Studio dan Lokal

- AI Studio dapat dipakai untuk membuat/menyempurnakan aplikasi full-stack. Default web menggunakan frontend React dan runtime Node.js.
- Unggah index.html dan dashboard.html sebagai berkas rujukan. Minta AI memetakan semua fitur terlebih dahulu dan tidak menghapus fungsinya.
- Unduh kode sebagai ZIP atau sinkronkan ke GitHub, lalu lanjutkan dengan editor lokal.
- Sertakan README untuk instalasi, konfigurasi, migrasi MySQL, menjalankan backend/frontend, backup, dan penggunaan offline.
- Sertakan .env.example tanpa kredensial nyata; secret disimpan pada environment lokal/hosting, bukan source.
- Setelah runtime dan dependencies terpasang, pengembangan kode dapat dilakukan tanpa AI Studio. Pengujian backend lokal memerlukan MySQL dan server Node berjalan.
- Untuk file dokumen, gunakan penyimpanan file; MySQL hanya menyimpan metadata dan referensi file.

Google AI Studio mendokumentasikan runtime Node.js untuk aplikasi web, unduhan ZIP, sinkronisasi GitHub, dan pengembangan lanjutan di editor lokal. [Google AI Studio Build mode](https://aistudio.google.com/docs/aistudio-build-mode)

### 7.1 Entitas data minimum

Users, Roles, Targets, Opportunities, Deposits/Transactions, Dividends, Mitra, OperationalExpenses, Products/Inventory, Documents, Reports, CompanySettings, AuditLogs, dan SyncOperations.

Rincian relasi dan migrasi skema disepakati sebelum produksi. Data transaksi menyimpan ID unik, pembuat, waktu, status, dan sumber perubahan bila diperlukan.

## 8. Keamanan dan Integritas Data

- HTTPS, password hashing, proteksi sesi, rate limit login, dan validasi input.
- Otorisasi backend pada setiap endpoint dan operasi; role UI hanya untuk tampilan.
- Gunakan parameter SQL/ORM dengan aman untuk mencegah SQL injection.
- Validasi nilai uang, ownership, status, batas bisnis, dan referensi target di server.
- Audit transaksi, verifikasi, persetujuan, perubahan role, ekspor, pembayaran, dan tindakan sensitif.
- Backup MySQL terjadwal dan uji pemulihan; batasi akses dan lindungi backup.
- Pisahkan data demo, development, staging, dan produksi.
- Hilangkan login demo otomatis sebelum deployment nyata.

## 9. UX dan Aksesibilitas

- Pertahankan identitas visual serta susunan fitur yang ada sambil menyempurnakan konsistensi, keterbacaan, dan responsivitas.
- Pertahankan CTA daftar/masuk, sidebar, KPI, grafik, tabel, filter, alert, dan aksi cepat.
- Status jaringan/sinkronisasi terlihat tetapi tidak mengganggu.
- Tindakan berisiko meminta konfirmasi dan memberi hasil sukses/gagal yang jelas.
- Form memiliki label, validasi dekat field, navigasi keyboard, fokus terlihat, dan target sentuh yang nyaman.
- Status tidak dibedakan hanya dengan warna.
- Format mata uang Rupiah dan tanggal mengikuti Asia/Jakarta.

## 10. Tahapan Pengerjaan

1. **Audit dan pemetaan:** cocokkan semua menu, form, handler, role, dan data demo pada kedua berkas; tandai yang berfungsi, placeholder, dan gap.
2. **Stabilkan UI:** pertahankan komponen; perbaiki navigasi, form, validasi, loading, error, dan mobile.
3. **Backend dan MySQL:** autentikasi, skema, API, validasi, audit, dan role server.
4. **Sambungkan fitur:** ganti data demo dengan CRUD tersimpan per modul tanpa menghilangkan menu/aksi.
5. **PWA offline:** service worker, IndexedDB, antrean sinkronisasi, indikator, dan penanganan konflik.
6. **Portabilitas:** siapkan ZIP/GitHub dan panduan menjalankan di komputer lokal tanpa AI Studio.
7. **Rilis bertahap:** gunakan data staging sebelum produksi.

## 11. Kriteria Penerimaan

- [ ] Seluruh halaman, menu, form, aksi cepat, grafik, dan fitur inventaris tetap tersedia.
- [ ] Login/pendaftaran nyata berfungsi; tidak ada fallback demo yang meloloskan login.
- [ ] Akun bootstrap `admin-dev` dibuat satu kali dengan role Administrator dan dapat mengelola seluruh fitur sesuai audit.
- [ ] Kata sandi awal tidak tertanam di source code; hanya hash yang disimpan dan pengguna wajib menggantinya saat login pertama.
- [ ] Perubahan kata sandi dari Profil berfungsi serta memverifikasi kata sandi saat ini atau memakai alur pemulihan yang sah.
- [ ] Data yang berhasil disimpan tetap ada setelah reload.
- [ ] Backend menegakkan role; manipulasi browser tidak menaikkan izin.
- [ ] CRUD menampilkan validasi, status proses, dan hasil yang benar.
- [ ] KPI, grafik, kepemilikan, dan laporan berasal dari data tersimpan.
- [ ] Filter periode/kategori memperbarui data terkait.
- [ ] Ekspor, unduh, pratinjau, profil, kata sandi, pengaturan, dan 2FA (bila didukung) bekerja nyata atau menampilkan status belum tersedia dengan jelas.
- [ ] PWA dapat dipasang pada browser yang mendukung dan shell terbuka offline setelah kunjungan awal.
- [ ] Perubahan offline masuk antrean dengan status pending.
- [ ] Retry sinkronisasi tidak menggandakan transaksi; konflik keuangan tidak menimpa data diam-diam.
- [ ] Data demo dan produksi terpisah.
- [ ] Source dapat diunduh dan dijalankan lokal dari README tanpa AI Studio.
- [ ] Halaman publik dan dashboard nyaman digunakan pada desktop dan ponsel.

## 12. Keputusan untuk Ditinjau

1. Apakah sasaran penggunaan satu perangkat lokal atau banyak pengguna dengan database pusat? Rekomendasi: MySQL pusat + IndexedDB lokal.
2. Apakah transaksi offline boleh dicatat sebagai pending atau harus menunggu koneksi?
3. Siapa yang menyetujui akun, memverifikasi setoran, menandai biaya dibayar, dan mengoreksi transaksi?
4. Apa rumus resmi dividen, ROI, kepemilikan aset, dan batas keuntungan pasar uang 30%?
5. Di mana aplikasi akan dihosting dan MySQL dijalankan saat online?
6. Jenis/ukuran dokumen apa yang boleh diunggah dan berapa lama dokumen disimpan?

---

**Status: draf untuk ditinjau. Fitur yang ada dipertahankan; keputusan bisnis/teknis yang belum disetujui tidak dianggap final.**
