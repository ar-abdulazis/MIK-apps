import type { PublicContent, PublicPolicyKey, PublicSectionId } from '../types/mik';

export const PUBLIC_SECTION_LABELS: Record<PublicSectionId, { label: string; desc: string }> = {
  features: { label: 'Fitur Unggulan', desc: 'Daftar keunggulan dan kartu layanan utama' },
  'how-it-works': { label: 'Cara Kerja', desc: 'Langkah-langkah mulai menggunakan platform' },
  'live-feed': { label: 'Aktivitas Terkini', desc: 'Ringkasan aktivitas terverifikasi real-time' },
  faq: { label: 'Pertanyaan Umum (FAQ)', desc: 'Daftar tanya jawab yang sering diajukan' },
  contact: { label: 'Kontak & Alamat', desc: 'Informasi kontak yang terhubung ke Profil Perusahaan' },
  cta: { label: 'Ajakan Bertindak (CTA)', desc: 'Banner penutup sebelum footer' },
};

export const PUBLIC_POLICY_LABELS: Record<PublicPolicyKey, string> = {
  privacy: 'Kebijakan Privasi',
  terms: 'Syarat & Ketentuan',
  tentang: 'Tentang Kami',
  harga: 'Paket & Harga',
  faq: 'Ringkasan FAQ (Modal)',
  blog: 'Pembaruan & Blog',
  kontak: 'Kontak (Modal)',
  demo: 'Info Demo Interaktif',
  forgot: 'Bantuan Lupa Password',
};

export const DEFAULT_PUBLIC_CONTENT: PublicContent = {
  identity: {
    appName: 'MIK Apps',
    tagline: 'Manajemen Investasi Kemitraan',
    logoUrl: '',
    logoAlt: 'Logo MIK Apps',
    metaTitle: 'MIK Apps - Manajemen Investasi Kemitraan',
    metaDescription:
      'Platform Manajemen Investasi Kemitraan dengan dashboard real-time, kontrol akses berbasis peran, dan dukungan PWA.',
    useCompanyNameFromSettings: false,
  },
  navbar: {
    links: [
      { id: 'nav-features', label: 'Fitur', href: '#features' },
      { id: 'nav-how', label: 'Cara Kerja', href: '#how-it-works' },
      { id: 'nav-feed', label: 'Aktivitas', href: '#live-feed' },
    ],
    loginLabel: 'Login',
    registerLabel: 'Daftar',
  },
  hero: {
    visible: true,
    headingPrefix: 'Kelola',
    typedWords: ['Investasi', 'Kemitraan', 'Modal Usaha'],
    headingMiddle: 'dengan',
    headingHighlight: 'Mudah',
    subtitle: 'Platform all-in-one untuk manajemen investasi kemitraan yang transparan dan real-time.',
    imageUrl: '',
    imageAlt: 'Ilustrasi dashboard investasi kemitraan',
    primaryButton: { label: 'Mulai Gratis', action: 'register' },
    secondaryButton: { label: 'Tonton Demo', action: 'demo' },
    tertiaryButton: { label: 'Masuk ke Dashboard', action: 'login' },
    showStats: true,
    statsLabels: {
      capital: 'Modal Terkelola',
      mitra: 'Mitra Aktif',
      targets: 'Proyek Aktif',
    },
  },
  sectionOrder: ['features', 'how-it-works', 'live-feed', 'faq', 'contact', 'cta'],
  features: {
    visible: true,
    title: 'Fitur Unggulan',
    subtitle: '',
    items: [
      {
        id: 'feat-1',
        icon: 'chart',
        title: 'Dashboard Real-time',
        description: 'Pantau semua investasi dan kemitraan dalam satu tampilan yang intuitif.',
      },
      {
        id: 'feat-2',
        icon: 'users',
        title: 'Manajemen Mitra',
        description: 'Kelola data mitra, kepemilikan saham, dan riwayat transaksi dengan mudah.',
      },
      {
        id: 'feat-3',
        icon: 'trending',
        title: 'Target Investasi',
        description: 'Tentukan target, pantau progress, dan alokasikan dana ke berbagai peluang.',
      },
    ],
  },
  howItWorks: {
    visible: true,
    title: 'Cara Kerja',
    subtitle: '',
    steps: [
      {
        id: 'step-1',
        num: '1',
        title: 'Daftar Akun',
        description: 'Buat akun gratis, pilih peran sebagai admin atau investor.',
      },
      {
        id: 'step-2',
        num: '2',
        title: 'Setor Modal',
        description: 'Setorkan modal ke target investasi yang tersedia.',
      },
      {
        id: 'step-3',
        num: '3',
        title: 'Pantau Progress',
        description: 'Pantau perkembangan investasi secara real-time.',
      },
    ],
  },
  liveFeed: {
    visible: true,
    title: 'Aktivitas Terkini',
    refreshLabel: 'Segarkan',
    emptyText: 'Belum ada aktivitas',
  },
  faq: {
    visible: false,
    title: 'Pertanyaan Umum (FAQ)',
    subtitle: 'Jawaban singkat seputar penggunaan dan keamanan platform kemitraan.',
    items: [
      {
        id: 'faq-1',
        question: 'Bagaimana keamanan data investasi dijaga?',
        answer:
          'Seluruh perubahan data penting disimpan di MySQL melalui backend API dengan validasi role di sisi server dan pencatatan log audit.',
      },
      {
        id: 'faq-2',
        question: 'Apakah aplikasi bisa diakses saat koneksi tidak stabil?',
        answer:
          'Ya. Aplikasi mendukung mode PWA offline dengan antrean sinkronisasi lokal IndexedDB sehingga catatan baru tidak hilang dan disinkronkan saat koneksi kembali.',
      },
      {
        id: 'faq-3',
        question: 'Siapa yang dapat memverifikasi setoran modal?',
        answer:
          'Hanya akun pengelola berwenang (Administrator atau Manager) yang dapat memverifikasi setoran modal dan pembayaran operasional.',
      },
    ],
  },
  contact: {
    visible: false,
    title: 'Hubungi Kami',
    subtitle: 'Informasi kontak resmi pengelola sistem kemitraan.',
    useCompanySettings: true,
    email: 'info@mik.com',
    phone: '',
    address: '',
    website: '',
    whatsapp: '',
    note: 'Tersedia pada jam operasional kerja untuk pertanyaan seputar kemitraan dan akun.',
  },
  cta: {
    visible: true,
    title: 'Siap Kelola Investasi Kemitraan?',
    subtitle: 'Bergabung dengan ratusan mitra yang sudah menggunakan MIK Apps',
    button: { label: 'Daftar Sekarang - Gratis!', action: 'register' },
    imageUrl: '',
    imageAlt: 'Ajakan bergabung dengan MIK Apps',
  },
  floatingCta: {
    visible: true,
    text: 'Mulai gratis, tidak perlu kartu kredit',
    button: { label: 'Daftar', action: 'register' },
  },
  footer: {
    description: 'Manajemen Investasi Kemitraan',
    copyright: '© 2026 MIK Apps. All rights reserved.',
    showBackToTop: true,
    groups: [
      {
        id: 'grp-produk',
        title: 'Produk',
        links: [
          { id: 'ln-fitur', label: 'Fitur', kind: 'anchor', target: '#features' },
          { id: 'ln-harga', label: 'Harga', kind: 'modal', target: 'harga' },
          { id: 'ln-faq', label: 'FAQ', kind: 'modal', target: 'faq' },
        ],
      },
      {
        id: 'grp-perusahaan',
        title: 'Perusahaan',
        links: [
          { id: 'ln-tentang', label: 'Tentang', kind: 'modal', target: 'tentang' },
          { id: 'ln-blog', label: 'Blog', kind: 'modal', target: 'blog' },
          { id: 'ln-kontak', label: 'Kontak', kind: 'modal', target: 'kontak' },
        ],
      },
      {
        id: 'grp-legal',
        title: 'Legal',
        links: [
          { id: 'ln-privacy', label: 'Privacy', kind: 'modal', target: 'privacy' },
          { id: 'ln-terms', label: 'Terms', kind: 'modal', target: 'terms' },
        ],
      },
    ],
  },
  policies: {
    demo: {
      title: 'Demo Interaktif MIK Apps',
      body: 'MIK Apps menyediakan alur lengkap mulai dari pemantauan portofolio real-time, pencatatan setoran modal & dividen, alokasi pasar uang dengan batas 30%, manajemen mitra, operasional, lapak produk, dokumen digital, hingga pelaporan keuangan. Anda dapat langsung membuka Pratinjau Dashboard untuk mencoba keempat role (Administrator, Manager, Investor, Mitra).',
    },
    forgot: {
      title: 'Pemulihan Kata Sandi',
      body: 'Pemulihan kata sandi dikelola melalui backend server dan Administrator aktif. Untuk akun administrator awal (admin-dev), penggantian kata sandi wajib dilakukan pada login pertama setelah kredensial bootstrap diverifikasi server.',
    },
    harga: {
      title: 'Paket & Biaya Platform',
      body: 'MIK Apps dirancang untuk dikelola secara mandiri oleh organisasi kemitraan Anda (self-hosted dengan MySQL & Node.js) tanpa biaya lisensi per transaksi.',
    },
    faq: {
      title: 'Pertanyaan Umum (FAQ)',
      body: 'Bagaimana keamanan data dijaga? Seluruh perubahan data penting disimpan di MySQL melalui backend API dengan validasi role di sisi server dan pencatatan audit. Saat offline, perubahan masuk antrean lokal IndexedDB yang aman dan disinkronkan saat koneksi kembali.',
    },
    tentang: {
      title: 'Tentang MIK Apps',
      body: 'MIK Apps (Manajemen Investasi Kemitraan) membantu pengelola usaha, investor, dan mitra operasional berkolaborasi secara transparan dan terukur.',
    },
    blog: {
      title: 'Pembaruan & Catatan Rilis',
      body: 'MIK Apps telah menggunakan backend Node.js/Express dengan penyimpanan MySQL, migrasi tabel berversi, bootstrap admin satu kali berbasis secret environment, autentikasi 2FA TOTP, serta dukungan PWA dan antrean sinkronisasi offline IndexedDB.',
    },
    kontak: {
      title: 'Kontak Dukungan',
      body: 'Hubungi tim pengelola sistem Anda di info@mik.com atau melalui menu Pusat Bantuan di dalam dashboard.',
    },
    privacy: {
      title: 'Kebijakan Privasi',
      body: 'Data mitra, investor, dan transaksi keuangan hanya dapat diakses sesuai hak akses peran masing-masing pengguna. Kredensial kata sandi tidak pernah disimpan dalam bentuk teks terbuka di browser.',
    },
    terms: {
      title: 'Syarat & Ketentuan',
      body: 'Setiap setoran modal, pembagian dividen, alokasi pasar uang, dan biaya operasional tunduk pada proses verifikasi pengelola yang berwenang dan tercatat dalam log audit.',
    },
  },
};

export function clonePublicContent(content: PublicContent): PublicContent {
  return JSON.parse(JSON.stringify(content)) as PublicContent;
}
