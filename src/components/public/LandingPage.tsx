import { useEffect, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  ArrowUp,
  BarChart3,
  Eye,
  EyeOff,
  Menu,
  Play,
  RefreshCw,
  Rocket,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import type { AuthStatusResponse } from '../../lib/api';
import type { ActivityFeedItem } from '../../types/mik';
import { formatCompactNumber } from '../../lib/format';
import { ModalDialog } from '../common/FeedbackUI';
import { PWAInstallButton } from '../common/PWAInstallButton';

interface LandingPageProps {
  totalCapital: number;
  activeMitra: number;
  activeTargets: number;
  activities: ActivityFeedItem[];
  isOnline?: boolean;
  authStatus: AuthStatusResponse | null;
  onRefreshPublic: () => Promise<void>;
  onLogin: (payload: {
    identifier: string;
    password: string;
    totpCode?: string;
  }) => Promise<{ ok: boolean; requires2FA?: boolean; message: string }>;
  onBootstrapAdmin: (payload: { name: string; email: string; password: string }) => Promise<{
    ok: boolean;
    message: string;
  }>;
  onRegisterUser: (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
    role: 'investor' | 'mitra';
  }) => Promise<{ ok: boolean; message: string }>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

const TYPED_WORDS = ['Investasi', 'Kemitraan', 'Modal Usaha'];

const INFO_TOPICS: Record<string, { title: string; body: string }> = {
  demo: {
    title: 'Demo Interaktif MIK Apps',
    body: 'MIK Apps menyediakan alur lengkap mulai dari pemantauan portofolio real-time, pencatatan setoran modal & dividen, alokasi pasar uang dengan batas 30%, manajemen mitra, operasional, lapak produk, dokumen digital, hingga pelaporan keuangan. Anda dapat langsung membuka Pratinjau Dashboard untuk mencoba keempat role (Administrator, Manager, Investor, Mitra).',
  },
  forgot: {
    title: 'Pemulihan Kata Sandi',
    body: 'Pada Tahap 2 (koneksi backend & MySQL), tautan atau kode pemulihan kata sandi akan dikirim melalui server secara aman. Untuk administrator utama (admin-dev), perubahan kata sandi pertama kali akan diarahkan otomatis setelah verifikasi kredensial bootstrap.',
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
    body: 'Tahap 1 stabilisasi UI sedang aktif: seluruh halaman publik, 13 modul dashboard, filter, grafik, dan validasi form telah dirapikan dalam arsitektur komponen modern.',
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
};

export function LandingPage({
  totalCapital,
  activeMitra,
  activeTargets,
  activities,
  isOnline = true,
  authStatus,
  onRefreshPublic,
  onLogin,
  onBootstrapAdmin,
  onRegisterUser,
  onNotify,
}: LandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showFloating, setShowFloating] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [infoTopicKey, setInfoTopicKey] = useState<string | null>(null);

  // Animated hero typed text
  const [wordIndex, setWordIndex] = useState(0);
  const [charCount, setCharCount] = useState(TYPED_WORDS[0].length);
  const [deleting, setDeleting] = useState(false);

  // Animated counters
  const [displayCapital, setDisplayCapital] = useState(totalCapital);
  const [displayMitra, setDisplayMitra] = useState(activeMitra);
  const [displayTargets, setDisplayTargets] = useState(activeTargets);

  // Login form state
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginTotp, setLoginTotp] = useState('');
  const [requires2FA, setRequires2FA] = useState(false);
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [loginNotice, setLoginNotice] = useState<string | null>(null);
  const [loginSubmitting, setLoginSubmitting] = useState(false);

  // One-time Admin Bootstrap state (when MySQL connected and no admin password exists yet)
  const [bootName, setBootName] = useState('Administrator MIK');
  const [bootEmail, setBootEmail] = useState('admin@mik.local');
  const [bootPassword, setBootPassword] = useState('');
  const [bootConfirm, setBootConfirm] = useState('');
  const [bootSubmitting, setBootSubmitting] = useState(false);
  const [bootMsg, setBootMsg] = useState<string | null>(null);

  // Register form state
  const [regFirstName, setRegFirstName] = useState('');
  const [regLastName, setRegLastName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regRole, setRegRole] = useState<'investor' | 'mitra'>('investor');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regTerms, setRegTerms] = useState(false);
  const [showRegPw, setShowRegPw] = useState(false);
  const [showRegConfirmPw, setShowRegConfirmPw] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [regSubmitting, setRegSubmitting] = useState(false);

  // Live feed refresh state
  const [feedRefreshing, setFeedRefreshing] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Typed effect
  useEffect(() => {
    const currentWord = TYPED_WORDS[wordIndex];
    const delay = deleting ? 55 : charCount === currentWord.length ? 1500 : 95;
    const timer = window.setTimeout(() => {
      if (!deleting && charCount < currentWord.length) {
        setCharCount((c) => c + 1);
      } else if (!deleting && charCount === currentWord.length) {
        setDeleting(true);
      } else if (deleting && charCount > 0) {
        setCharCount((c) => c - 1);
      } else {
        setDeleting(false);
        setWordIndex((i) => (i + 1) % TYPED_WORDS.length);
      }
    }, delay);
    return () => window.clearTimeout(timer);
  }, [wordIndex, charCount, deleting]);

  // Counter animation
  useEffect(() => {
    let rafId = 0;
    const start = performance.now();
    const duration = 1100;
    const step = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      setDisplayCapital(Math.floor(progress * totalCapital));
      setDisplayMitra(Math.floor(progress * activeMitra));
      setDisplayTargets(Math.floor(progress * activeTargets));
      if (progress < 1) rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [totalCapital, activeMitra, activeTargets]);

  // Scroll listener for floating CTA & Back to top
  useEffect(() => {
    const onScroll = () => setShowFloating(window.scrollY > 500);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Subtle hero particles canvas (replaces external particles.js CDN so offline works cleanly)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const resize = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const nodes = Array.from({ length: 36 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.6,
      vy: (Math.random() - 0.5) * 0.6,
    }));

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        a.x += a.vx;
        a.y += a.vy;
        if (a.x < 0 || a.x > canvas.width) a.vx *= -1;
        if (a.y < 0 || a.y > canvas.height) a.vy *= -1;

        ctx.beginPath();
        ctx.arc(a.x, a.y, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fill();

        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist < 130) {
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(255,255,255,${0.25 * (1 - dist / 130)})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }
      animId = requestAnimationFrame(draw);
    };
    animId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginNotice(null);
    if (!loginIdentifier.trim() || !loginPassword) {
      setLoginNotice('Harap isi Email atau ID Akun dan password Anda.');
      return;
    }
    setLoginSubmitting(true);
    try {
      const res = await onLogin({
        identifier: loginIdentifier.trim(),
        password: loginPassword,
        totpCode: requires2FA ? loginTotp.trim() : undefined,
      });
      if (res.requires2FA) {
        setRequires2FA(true);
        setLoginNotice(res.message);
      } else if (!res.ok) {
        setLoginNotice(res.message);
      } else {
        setLoginOpen(false);
        setLoginPassword('');
        setLoginTotp('');
        setRequires2FA(false);
      }
    } finally {
      setLoginSubmitting(false);
    }
  };

  const handleBootstrapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBootMsg(null);
    if (bootPassword.length < 8) {
      setBootMsg('Kata sandi admin minimal 8 karakter.');
      return;
    }
    if (bootPassword !== bootConfirm) {
      setBootMsg('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    setBootSubmitting(true);
    try {
      const res = await onBootstrapAdmin({ name: bootName.trim(), email: bootEmail.trim(), password: bootPassword });
      if (!res.ok) {
        setBootMsg(res.message);
      } else {
        onNotify(res.message, 'success');
        setLoginIdentifier('admin-dev');
        setBootPassword('');
        setBootConfirm('');
      }
    } finally {
      setBootSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    if (!regFirstName.trim() || !regEmail.trim() || !regPhone.trim()) {
      setRegError('Nama depan, email, dan nomor telepon wajib diisi.');
      return;
    }
    if (regPassword.length < 8) {
      setRegError('Password minimal 8 karakter.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setRegError('Konfirmasi password tidak cocok.');
      return;
    }
    if (!regTerms) {
      setRegError('Anda harus menyetujui Syarat & Ketentuan.');
      return;
    }

    setRegSubmitting(true);
    try {
      const res = await onRegisterUser({
        name: `${regFirstName.trim()} ${regLastName.trim()}`.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim(),
        password: regPassword,
        role: regRole,
      });
      if (!res.ok) {
        setRegError(res.message);
        return;
      }
      onNotify(res.message, 'success');
      setRegisterOpen(false);
      setLoginOpen(true);
      setRegFirstName('');
      setRegLastName('');
      setRegEmail('');
      setRegPhone('');
      setRegPassword('');
      setRegConfirmPassword('');
      setRegTerms(false);
    } finally {
      setRegSubmitting(false);
    }
  };

  const handleRefreshFeed = async () => {
    setFeedRefreshing(true);
    try {
      await onRefreshPublic();
      onNotify('Feed aktivitas terkini diperbarui dari server.', 'info');
    } finally {
      setFeedRefreshing(false);
    }
  };

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#667eea] to-[#764ba2] text-slate-800">
      {/* Navbar */}
      <nav className="fixed inset-x-0 top-0 z-40 border-b border-slate-100 bg-white/95 px-[5%] py-3.5 shadow-sm backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              scrollToTop();
            }}
            className="bg-gradient-to-r from-[#667eea] to-[#764ba2] bg-clip-text text-2xl font-extrabold tracking-tight text-transparent whitespace-nowrap shrink-0"
          >
            MIK Apps
          </a>

          <button
            type="button"
            className="rounded-xl p-2 text-indigo-600 transition hover:bg-indigo-50 lg:hidden"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle menu navigasi"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>

          <div className="hidden items-center gap-8 lg:flex">
            <div className="flex items-center gap-2">
              <a
                href="#features"
                className="rounded-full px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-600 whitespace-nowrap"
              >
                Fitur
              </a>
              <a
                href="#how-it-works"
                className="rounded-full px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-600 whitespace-nowrap"
              >
                Cara Kerja
              </a>
              <a
                href="#live-feed"
                className="rounded-full px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-600 whitespace-nowrap"
              >
                Aktivitas
              </a>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {!isOnline && (
                <span className="rounded-full bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-800">
                  Offline Cache
                </span>
              )}
              <PWAInstallButton variant="light" />
              <button
                type="button"
                onClick={() => {
                  setLoginNotice(null);
                  setLoginOpen(true);
                }}
                className="rounded-full border-2 border-[#667eea] px-6 py-2 text-sm font-semibold text-[#667eea] transition hover:bg-[#667eea] hover:text-white whitespace-nowrap"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setRegError(null);
                  setRegisterOpen(true);
                }}
                className="rounded-full bg-gradient-to-r from-[#667eea] to-[#764ba2] px-6 py-2 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:-translate-y-0.5 whitespace-nowrap"
              >
                Daftar
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu Drawer */}
        {mobileMenuOpen && (
          <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3 lg:hidden">
            <a
              href="#features"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-xl px-4 py-3 text-center text-sm font-semibold text-slate-700 hover:bg-indigo-50"
            >
              Fitur
            </a>
            <a
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-xl px-4 py-3 text-center text-sm font-semibold text-slate-700 hover:bg-indigo-50"
            >
              Cara Kerja
            </a>
            <a
              href="#live-feed"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-xl px-4 py-3 text-center text-sm font-semibold text-slate-700 hover:bg-indigo-50"
            >
              Aktivitas
            </a>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setLoginOpen(true);
                }}
                className="rounded-full border-2 border-[#667eea] py-2.5 text-sm font-semibold text-[#667eea]"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setRegisterOpen(true);
                }}
                className="rounded-full bg-gradient-to-r from-[#667eea] to-[#764ba2] py-2.5 text-sm font-semibold text-white"
              >
                Daftar
              </button>
            </div>
          </div>
        )}
      </nav>

      {/* Hero Section */}
      <section className="relative flex min-h-screen items-center overflow-hidden px-[5%] pt-28 pb-16">
        <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />
        <div className="relative z-10 mx-auto w-full max-w-7xl">
          <div className="max-w-3xl text-white">
            <h1 className="text-4xl leading-tight font-extrabold sm:text-5xl lg:text-6xl">
              Kelola{' '}
              <span className="inline-block border-r-2 border-amber-300 pr-1">
                {TYPED_WORDS[wordIndex].slice(0, charCount)}
              </span>
              <br />
              dengan{' '}
              <span className="bg-gradient-to-r from-amber-300 to-amber-500 bg-clip-text text-transparent">
                Mudah
              </span>
            </h1>
            <p className="mt-6 max-w-2xl text-lg text-white/90">
              Platform all-in-one untuk manajemen investasi kemitraan yang transparan dan real-time.
            </p>

            <div className="mt-8 flex flex-wrap gap-4">
              <button
                type="button"
                onClick={() => setRegisterOpen(true)}
                className="rounded-full bg-white px-8 py-4 text-base font-bold text-indigo-700 shadow-xl transition hover:-translate-y-0.5 hover:bg-amber-300 hover:text-slate-900"
              >
                Mulai Gratis
              </button>
              <button
                type="button"
                onClick={() => setInfoTopicKey('demo')}
                className="inline-flex items-center gap-2 rounded-full border-2 border-white/80 px-8 py-4 text-base font-semibold text-white transition hover:bg-white/15"
              >
                <Play className="h-4 w-4" /> Tonton Demo
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginNotice(null);
                  setLoginOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-full border border-white/40 bg-white/10 px-6 py-4 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
              >
                Masuk ke Dashboard
              </button>
            </div>

            {/* Live Stats */}
            <div className="mt-12 grid grid-cols-1 gap-6 rounded-3xl border border-white/20 bg-white/10 p-6 backdrop-blur-md sm:grid-cols-3 sm:p-8">
              <div className="text-center">
                <span className="font-mono-num block text-3xl font-extrabold text-amber-300 sm:text-4xl">
                  {formatCompactNumber(displayCapital)}
                </span>
                <span className="mt-1 block text-xs font-medium text-white/80">Modal Terkelola</span>
              </div>
              <div className="text-center">
                <span className="font-mono-num block text-3xl font-extrabold text-amber-300 sm:text-4xl">
                  {displayMitra}
                </span>
                <span className="mt-1 block text-xs font-medium text-white/80">Mitra Aktif</span>
              </div>
              <div className="text-center">
                <span className="font-mono-num block text-3xl font-extrabold text-amber-300 sm:text-4xl">
                  {displayTargets}
                </span>
                <span className="mt-1 block text-xs font-medium text-white/80">Proyek Aktif</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="bg-white px-[5%] py-20">
        <div className="mx-auto max-w-6xl">
          <h2 className="mb-12 text-center text-3xl font-extrabold text-slate-800 sm:text-4xl">Fitur Unggulan</h2>
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className="rounded-3xl border border-slate-100 bg-white p-8 text-center shadow-lg shadow-slate-200/60 transition hover:-translate-y-2">
              <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-[#667eea] to-[#764ba2] text-white">
                <BarChart3 className="h-9 w-9" />
              </div>
              <h3 className="mb-3 text-xl font-bold text-slate-800">Dashboard Real-time</h3>
              <p className="text-sm leading-relaxed text-slate-500">
                Pantau semua investasi dan kemitraan dalam satu tampilan yang intuitif.
              </p>
            </div>
            <div className="rounded-3xl border border-slate-100 bg-white p-8 text-center shadow-lg shadow-slate-200/60 transition hover:-translate-y-2">
              <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-[#667eea] to-[#764ba2] text-white">
                <Users className="h-9 w-9" />
              </div>
              <h3 className="mb-3 text-xl font-bold text-slate-800">Manajemen Mitra</h3>
              <p className="text-sm leading-relaxed text-slate-500">
                Kelola data mitra, kepemilikan saham, dan riwayat transaksi dengan mudah.
              </p>
            </div>
            <div className="rounded-3xl border border-slate-100 bg-white p-8 text-center shadow-lg shadow-slate-200/60 transition hover:-translate-y-2">
              <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-[#667eea] to-[#764ba2] text-white">
                <TrendingUp className="h-9 w-9" />
              </div>
              <h3 className="mb-3 text-xl font-bold text-slate-800">Target Investasi</h3>
              <p className="text-sm leading-relaxed text-slate-500">
                Tentukan target, pantau progress, dan alokasikan dana ke berbagai peluang.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="bg-slate-50 px-[5%] py-20">
        <div className="mx-auto max-w-6xl">
          <h2 className="mb-12 text-center text-3xl font-extrabold text-slate-800 sm:text-4xl">Cara Kerja</h2>
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            {[
              { num: '1', title: 'Daftar Akun', desc: 'Buat akun gratis, pilih peran sebagai admin atau investor.' },
              { num: '2', title: 'Setor Modal', desc: 'Setorkan modal ke target investasi yang tersedia.' },
              { num: '3', title: 'Pantau Progress', desc: 'Pantau perkembangan investasi secara real-time.' },
            ].map((s) => (
              <div key={s.num} className="text-center">
                <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#667eea] to-[#764ba2] text-2xl font-extrabold text-white shadow-md">
                  {s.num}
                </div>
                <h3 className="mb-2 text-lg font-bold text-slate-800">{s.title}</h3>
                <p className="text-sm text-slate-600">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Live Feed */}
      <section id="live-feed" className="bg-white px-[5%] py-20">
        <div className="mx-auto max-w-3xl">
          <div className="mb-8 flex items-center justify-between">
            <h2 className="text-3xl font-extrabold text-slate-800">Aktivitas Terkini</h2>
            <button
              type="button"
              onClick={handleRefreshFeed}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:border-indigo-500 hover:text-indigo-600"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${feedRefreshing ? 'animate-spin' : ''}`} />
              Segarkan
            </button>
          </div>
          <div className="rounded-3xl border border-slate-100 bg-slate-50 p-6">
            {activities.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">Belum ada aktivitas</p>
            ) : (
              <div className="divide-y divide-slate-200/80">
                {activities.map((act) => (
                  <div key={act.id} className="flex items-center gap-4 py-4 first:pt-0 last:pb-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#667eea] to-[#764ba2] text-white">
                      <ArrowRightLeft className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-800">{act.text}</p>
                      <span className="text-xs text-slate-400">{act.date}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="bg-gradient-to-r from-[#667eea] to-[#764ba2] px-[5%] py-20 text-center text-white">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-3xl font-extrabold sm:text-4xl">Siap Kelola Investasi Kemitraan?</h2>
          <p className="mt-4 text-lg text-white/90">Bergabung dengan ratusan mitra yang sudah menggunakan MIK Apps</p>
          <button
            type="button"
            onClick={() => setRegisterOpen(true)}
            className="mt-8 rounded-full bg-white px-8 py-4 text-base font-bold text-indigo-700 shadow-xl transition hover:-translate-y-0.5 hover:bg-amber-300 hover:text-slate-900"
          >
            Daftar Sekarang - Gratis!
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-900 px-[5%] pt-12 pb-6 text-white">
        <div className="mx-auto mb-8 grid max-w-6xl grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="bg-gradient-to-r from-[#667eea] to-[#a78bfa] bg-clip-text text-xl font-extrabold text-transparent">
              MIK Apps
            </div>
            <p className="mt-2 text-sm text-slate-400">Manajemen Investasi Kemitraan</p>
          </div>
          <div>
            <h4 className="mb-3 text-sm font-bold text-white">Produk</h4>
            <div className="flex flex-col gap-2 text-sm text-slate-400">
              <a href="#features" className="hover:text-white">
                Fitur
              </a>
              <button type="button" onClick={() => setInfoTopicKey('harga')} className="text-left hover:text-white">
                Harga
              </button>
              <button type="button" onClick={() => setInfoTopicKey('faq')} className="text-left hover:text-white">
                FAQ
              </button>
            </div>
          </div>
          <div>
            <h4 className="mb-3 text-sm font-bold text-white">Perusahaan</h4>
            <div className="flex flex-col gap-2 text-sm text-slate-400">
              <button type="button" onClick={() => setInfoTopicKey('tentang')} className="text-left hover:text-white">
                Tentang
              </button>
              <button type="button" onClick={() => setInfoTopicKey('blog')} className="text-left hover:text-white">
                Blog
              </button>
              <button type="button" onClick={() => setInfoTopicKey('kontak')} className="text-left hover:text-white">
                Kontak
              </button>
            </div>
          </div>
          <div>
            <h4 className="mb-3 text-sm font-bold text-white">Legal</h4>
            <div className="flex flex-col gap-2 text-sm text-slate-400">
              <button type="button" onClick={() => setInfoTopicKey('privacy')} className="text-left hover:text-white">
                Privacy
              </button>
              <button type="button" onClick={() => setInfoTopicKey('terms')} className="text-left hover:text-white">
                Terms
              </button>
            </div>
          </div>
        </div>
        <div className="border-t border-slate-800 pt-6 text-center text-xs text-slate-400">
          © 2026 MIK Apps. All rights reserved.
        </div>
      </footer>

      {/* Floating CTA */}
      <div
        className={`fixed right-6 bottom-6 z-30 flex items-center gap-4 rounded-full bg-white px-5 py-3 shadow-2xl transition-all duration-300 ${
          showFloating ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-24 opacity-0'
        }`}
      >
        <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 sm:text-sm">
          <Rocket className="h-4 w-4 text-indigo-600" /> Mulai gratis, tidak perlu kartu kredit
        </span>
        <button
          type="button"
          onClick={() => setRegisterOpen(true)}
          className="rounded-full bg-gradient-to-r from-[#667eea] to-[#764ba2] px-4 py-2 text-xs font-bold text-white"
        >
          Daftar
        </button>
      </div>

      {/* Back to Top */}
      <button
        type="button"
        onClick={scrollToTop}
        aria-label="Kembali ke atas"
        className={`fixed bottom-6 left-6 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-white text-indigo-600 shadow-xl transition-all duration-300 hover:-translate-y-1 ${
          showFloating ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <ArrowUp className="h-5 w-5" />
      </button>

      {/* Login Modal */}
      <ModalDialog open={loginOpen} title="Login ke MIK Apps" onClose={() => setLoginOpen(false)} maxWidth="max-w-md">
        {authStatus && !authStatus.mysqlConnected && (
          <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
            <strong>Koneksi MySQL Belum Aktif:</strong>{' '}
            {authStatus.dbError || 'Atur MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD, dan MYSQL_DATABASE di environment server.'}{' '}
            Login tetap dinonaktifkan tanpa database (tidak ada bypass demo).
          </div>
        )}

        {authStatus?.mysqlConnected && authStatus.needsBootstrap ? (
          <form onSubmit={handleBootstrapSubmit} className="space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4">
            <p className="text-xs font-bold text-indigo-950">Aktivasi Awal Admin (admin-dev)</p>
            <p className="text-[11px] leading-relaxed text-indigo-800">
              Belum ada administrator aktif di database MySQL. Tetapkan kata sandi pertama untuk mengaktifkan akun{' '}
              <strong>admin-dev</strong> secara permanen.
            </p>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">Nama Admin</label>
              <input
                type="text"
                required
                value={bootName}
                onChange={(e) => setBootName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">Email Admin</label>
              <input
                type="email"
                required
                value={bootEmail}
                onChange={(e) => setBootEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">Kata Sandi Admin (min. 8 karakter)</label>
              <input
                type="password"
                required
                minLength={8}
                value={bootPassword}
                onChange={(e) => setBootPassword(e.target.value)}
                placeholder="Huruf dan angka"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">Konfirmasi Kata Sandi</label>
              <input
                type="password"
                required
                minLength={8}
                value={bootConfirm}
                onChange={(e) => setBootConfirm(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
            </div>
            {bootMsg && <p className="text-xs font-semibold text-rose-700">{bootMsg}</p>}
            <button
              type="submit"
              disabled={bootSubmitting}
              className="w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {bootSubmitting ? 'Mengaktifkan...' : 'Aktifkan Admin Awal (admin-dev)'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label htmlFor="loginIdentifier" className="mb-1.5 block text-xs font-semibold text-slate-600">
                Email atau ID Akun (admin-dev)
              </label>
              <input
                id="loginIdentifier"
                type="text"
                value={loginIdentifier}
                onChange={(e) => setLoginIdentifier(e.target.value)}
                placeholder="Masukkan email atau admin-dev"
                required
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="loginPassword" className="mb-1.5 block text-xs font-semibold text-slate-600">
                Password
              </label>
              <div className="relative">
                <input
                  id="loginPassword"
                  type={showLoginPw ? 'text' : 'password'}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Masukkan password"
                  required
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 pr-11 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPw((v) => !v)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-indigo-600"
                  aria-label="Tampilkan atau sembunyikan password"
                >
                  {showLoginPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {requires2FA && (
              <div>
                <label htmlFor="loginTotp" className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Kode 2FA (6 Digit Authenticator)
                </label>
                <input
                  id="loginTotp"
                  type="text"
                  pattern="\d{6}"
                  maxLength={6}
                  value={loginTotp}
                  onChange={(e) => setLoginTotp(e.target.value)}
                  placeholder="123456"
                  required
                  className="font-mono-num w-full rounded-xl border border-indigo-300 bg-indigo-50/40 px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}

            <div className="text-right">
              <button
                type="button"
                onClick={() => {
                  setLoginOpen(false);
                  setInfoTopicKey('forgot');
                }}
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                Lupa Password?
              </button>
            </div>

            {loginNotice && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                {loginNotice}
              </div>
            )}

            <button
              type="submit"
              disabled={loginSubmitting}
              className="w-full rounded-full bg-gradient-to-r from-[#667eea] to-[#764ba2] py-3 text-sm font-bold text-white shadow-md transition hover:opacity-95 disabled:opacity-60"
            >
              {loginSubmitting ? 'Memverifikasi...' : 'Login'}
            </button>
          </form>
        )}

        <div className="mt-5 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
          Belum punya akun?{' '}
          <button
            type="button"
            onClick={() => {
              setLoginOpen(false);
              setRegisterOpen(true);
            }}
            className="font-bold text-indigo-600 hover:underline"
          >
            Daftar Sekarang
          </button>
        </div>
      </ModalDialog>

      {/* Register Modal */}
      <ModalDialog
        open={registerOpen}
        title="Daftar Akun Baru"
        onClose={() => setRegisterOpen(false)}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="registerFirstName" className="mb-1 block text-xs font-semibold text-slate-600">
                Nama Depan
              </label>
              <input
                id="registerFirstName"
                type="text"
                value={regFirstName}
                onChange={(e) => setRegFirstName(e.target.value)}
                placeholder="Nama depan"
                required
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="registerLastName" className="mb-1 block text-xs font-semibold text-slate-600">
                Nama Belakang
              </label>
              <input
                id="registerLastName"
                type="text"
                value={regLastName}
                onChange={(e) => setRegLastName(e.target.value)}
                placeholder="Nama belakang"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="registerEmail" className="mb-1 block text-xs font-semibold text-slate-600">
              Email
            </label>
            <input
              id="registerEmail"
              type="email"
              value={regEmail}
              onChange={(e) => setRegEmail(e.target.value)}
              placeholder="Masukkan email"
              required
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="registerPhone" className="mb-1 block text-xs font-semibold text-slate-600">
              Nomor Telepon
            </label>
            <input
              id="registerPhone"
              type="tel"
              value={regPhone}
              onChange={(e) => setRegPhone(e.target.value)}
              placeholder="08xxxxxxxxxx"
              required
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="registerRole" className="mb-1 block text-xs font-semibold text-slate-600">
              Daftar Sebagai
            </label>
            <select
              id="registerRole"
              value={regRole}
              onChange={(e) => setRegRole(e.target.value as 'investor' | 'mitra')}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="investor">Investor</option>
              <option value="mitra">Mitra Usaha</option>
            </select>
            <p className="mt-1 text-[11px] text-slate-400">Akun pendaftar baru memerlukan persetujuan Administrator.</p>
          </div>

          <div>
            <label htmlFor="registerPassword" className="mb-1 block text-xs font-semibold text-slate-600">
              Password
            </label>
            <div className="relative">
              <input
                id="registerPassword"
                type={showRegPw ? 'text' : 'password'}
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                placeholder="Min. 8 karakter"
                required
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 pr-11 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowRegPw((v) => !v)}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-indigo-600"
                aria-label="Toggle password"
              >
                {showRegPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="registerConfirmPassword" className="mb-1 block text-xs font-semibold text-slate-600">
              Konfirmasi Password
            </label>
            <div className="relative">
              <input
                id="registerConfirmPassword"
                type={showRegConfirmPw ? 'text' : 'password'}
                value={regConfirmPassword}
                onChange={(e) => setRegConfirmPassword(e.target.value)}
                placeholder="Masukkan ulang password"
                required
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 pr-11 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowRegConfirmPw((v) => !v)}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-indigo-600"
                aria-label="Toggle konfirmasi password"
              >
                {showRegConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={regTerms}
              onChange={(e) => setRegTerms(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              required
            />
            <span>
              Saya setuju dengan{' '}
              <button
                type="button"
                onClick={() => setInfoTopicKey('terms')}
                className="font-semibold text-indigo-600 hover:underline"
              >
                Syarat & Ketentuan
              </button>
            </span>
          </label>

          {regError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{regError}</div>
          )}

          <button
            type="submit"
            disabled={regSubmitting}
            className="w-full rounded-full bg-gradient-to-r from-[#667eea] to-[#764ba2] py-3 text-sm font-bold text-white shadow-md transition hover:opacity-95 disabled:opacity-60"
          >
            {regSubmitting ? 'Mendaftarkan...' : 'Daftar'}
          </button>
        </form>

        <div className="mt-4 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
          Sudah punya akun?{' '}
          <button
            type="button"
            onClick={() => {
              setRegisterOpen(false);
              setLoginOpen(true);
            }}
            className="font-bold text-indigo-600 hover:underline"
          >
            Login
          </button>
        </div>
      </ModalDialog>

      {/* Info Modal (replaces raw alerts for Demo, Lupa Password, Footer Links) */}
      <ModalDialog
        open={Boolean(infoTopicKey)}
        title={infoTopicKey ? INFO_TOPICS[infoTopicKey]?.title || 'Informasi' : ''}
        onClose={() => setInfoTopicKey(null)}
        maxWidth="max-w-md"
      >
        <p className="text-sm leading-relaxed text-slate-600">
          {infoTopicKey ? INFO_TOPICS[infoTopicKey]?.body : ''}
        </p>
        <div className="mt-6 flex justify-end gap-2">
          {infoTopicKey === 'demo' && (
            <button
              type="button"
              onClick={() => {
                setInfoTopicKey(null);
                setLoginOpen(true);
              }}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
            >
              Masuk untuk Mulai
            </button>
          )}
          <button
            type="button"
            onClick={() => setInfoTopicKey(null)}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Tutup
          </button>
        </div>
      </ModalDialog>
    </div>
  );
}
