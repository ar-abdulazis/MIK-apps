import { useState, type ReactNode } from 'react';
import {
  BarChart3,
  Briefcase,
  Building2,
  Cog,
  FolderOpen,
  Globe,
  HandHeart,
  LogOut,
  Menu,
  PieChart,
  Receipt,
  ShieldAlert,
  Store,
  Target,
  UserCircle,
  UserCog,
  Users,
  Wallet,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { MENU_DEFINITIONS, ROLE_CONFIG, ROLE_SUBTITLES } from '../../config/roles';
import type { MenuKey, UserAccount, UserRole } from '../../types/mik';
import { ModalDialog } from '../common/FeedbackUI';
import { PWAInstallButton } from '../common/PWAInstallButton';

interface DashboardShellProps {
  currentUser: UserAccount;
  currentRole: UserRole;
  currentMenu: MenuKey;
  isOnline: boolean;
  mustChangePassword?: boolean;
  pendingSyncCount?: number;
  conflictSyncCount?: number;
  isSyncing?: boolean;
  onOpenSyncModal?: () => void;
  onChangeMenu: (menu: MenuKey) => void;
  onOpenPasswordChange?: () => void;
  onLogout: () => void;
  children: ReactNode;
}

const MENU_ICONS: Record<MenuKey, ReactNode> = {
  dashboard: <PieChart className="h-4 w-4" />,
  katalog: <Briefcase className="h-4 w-4" />,
  'manage-targets': <Target className="h-4 w-4" />,
  setoran: <Wallet className="h-4 w-4" />,
  rekap: <Users className="h-4 w-4" />,
  operasional: <Receipt className="h-4 w-4" />,
  'manajemen-user': <UserCog className="h-4 w-4" />,
  kepemilikan: <HandHeart className="h-4 w-4" />,
  lapak: <Store className="h-4 w-4" />,
  dokumen: <FolderOpen className="h-4 w-4" />,
  laporan: <BarChart3 className="h-4 w-4" />,
  'konten-publik': <Globe className="h-4 w-4" />,
  pengaturan: <Cog className="h-4 w-4" />,
  profil: <UserCircle className="h-4 w-4" />,
};

const ROLE_BADGE_CLASSES: Record<UserRole, string> = {
  admin: 'bg-rose-100 text-rose-800',
  manager: 'bg-amber-100 text-amber-800',
  investor: 'bg-emerald-100 text-emerald-800',
  mitra: 'bg-indigo-100 text-indigo-800',
};

const FOOTER_TOPICS: Record<string, { title: string; body: string }> = {
  privacy: {
    title: 'Kebijakan Privasi MIK Apps',
    body: 'Seluruh data investor, mitra, dan transaksi keuangan dilindungi oleh kontrol akses berbasis peran (RBAC) di sisi server dan hanya ditampilkan kepada pengguna yang memiliki izin.',
  },
  terms: {
    title: 'Syarat & Ketentuan Penggunaan',
    body: 'Pencatatan setoran modal, dividen, keuntungan pasar uang, dan biaya operasional wajib mengikuti prosedur verifikasi yang berlaku. Perubahan sensitif dicatat ke log audit.',
  },
  help: {
    title: 'Pusat Bantuan MIK Apps',
    body: 'Butuh bantuan penggunaan atau sinkronisasi data? Hubungi administrator sistem melalui info@mik.com atau periksa status koneksi di bilah atas.',
  },
};

export function DashboardShell({
  currentUser,
  currentRole,
  currentMenu,
  isOnline,
  mustChangePassword = false,
  pendingSyncCount = 0,
  conflictSyncCount = 0,
  isSyncing = false,
  onOpenSyncModal,
  onChangeMenu,
  onOpenPasswordChange,
  onLogout,
  children,
}: DashboardShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [footerTopic, setFooterTopic] = useState<string | null>(null);

  const roleConfig = ROLE_CONFIG[currentRole];
  const mainMenus = roleConfig.menus.filter((m) => MENU_DEFINITIONS[m]?.section === 'main');
  const otherMenus = roleConfig.menus.filter((m) => MENU_DEFINITIONS[m]?.section === 'other');
  const activeDef = MENU_DEFINITIONS[currentMenu];

  const handleSelectMenu = (menu: MenuKey) => {
    onChangeMenu(menu);
    setMobileOpen(false);
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900">
      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`custom-scrollbar fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-slate-200 bg-white p-6 transition-transform duration-300 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        <div className="mb-8 flex items-center justify-between px-2">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500 text-lg font-extrabold text-white shadow-md shadow-indigo-500/20">
              M
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-800">MIK Apps</h1>
              <p className="text-[11px] font-medium text-slate-400">Manajemen Investasi Kemitraan</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden"
            aria-label="Tutup menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="custom-scrollbar flex-1 overflow-y-auto pr-1" aria-label="Menu utama dashboard">
          {mainMenus.length > 0 && (
            <div className="mb-5">
              <p className="mb-2 px-3 text-[10px] font-extrabold tracking-widest text-slate-400 uppercase">
                Menu Utama
              </p>
              <div className="space-y-1">
                {mainMenus.map((key) => {
                  const item = MENU_DEFINITIONS[key];
                  const active = currentMenu === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleSelectMenu(key)}
                      className={`flex w-full items-center justify-between rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                        active
                          ? 'bg-indigo-500 text-white shadow-md shadow-indigo-500/20'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        {MENU_ICONS[key]}
                        <span className="whitespace-nowrap">{item.title}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {otherMenus.length > 0 && (
            <div>
              <p className="mb-2 px-3 text-[10px] font-extrabold tracking-widest text-slate-400 uppercase">
                Lainnya
              </p>
              <div className="space-y-1">
                {otherMenus.map((key) => {
                  const item = MENU_DEFINITIONS[key];
                  const active = currentMenu === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleSelectMenu(key)}
                      className={`flex w-full items-center justify-between rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                        active
                          ? 'bg-indigo-500 text-white shadow-md shadow-indigo-500/20'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        {MENU_ICONS[key]}
                        <span className="whitespace-nowrap">{item.title}</span>
                      </span>
                      {item.hasBadge && (
                        <span
                          className={`h-2 w-2 rounded-full ${active ? 'bg-white' : 'bg-indigo-400'}`}
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </nav>

        {/* User Profile & Logout */}
        <div className="mt-auto border-t border-slate-100 pt-5">
          <button
            type="button"
            onClick={() => handleSelectMenu('profil')}
            className="mb-3 flex w-full items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-3 text-left transition hover:border-indigo-400 hover:bg-indigo-50/60"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500 font-bold text-white">
              {currentUser.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-slate-800">{currentUser.name}</p>
              <span
                className={`mt-0.5 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${ROLE_BADGE_CLASSES[currentRole]}`}
              >
                {roleConfig.name}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 transition hover:border-rose-400 hover:bg-rose-50 hover:text-rose-600"
          >
            <LogOut className="h-3.5 w-3.5" /> Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="custom-scrollbar flex-1 overflow-y-auto px-4 py-6 sm:px-8">
        <div className="mx-auto flex min-h-full max-w-[1400px] flex-col">
          {mustChangePassword && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-3.5 text-xs text-amber-950">
              <span>
                <strong>Wajib Ganti Kata Sandi:</strong> Anda masuk menggunakan kredensial bootstrap/awal. Segera perbarui kata sandi Anda demi keamanan akun.
              </span>
              {onOpenPasswordChange && (
                <button
                  type="button"
                  onClick={onOpenPasswordChange}
                  className="rounded-xl bg-amber-600 px-3.5 py-1.5 font-bold text-white hover:bg-amber-700"
                >
                  Ubah Kata Sandi Sekarang
                </button>
              )}
            </div>
          )}

          {!isOnline && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-3 text-xs text-amber-950">
              <span>
                <strong>Mode Offline Aktif:</strong> Menampilkan data tersimpan lokal (IndexedDB). Perubahan transaksi masuk antrean dan belum diverifikasi server.
              </span>
              {onOpenSyncModal && (
                <button
                  type="button"
                  onClick={onOpenSyncModal}
                  className="rounded-xl bg-amber-600 px-3 py-1.5 font-bold text-white hover:bg-amber-700"
                >
                  Lihat Antrean ({pendingSyncCount + conflictSyncCount})
                </button>
              )}
            </div>
          )}

          {/* Header Row */}
          <header className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-indigo-600 lg:hidden"
              >
                <Menu className="h-4 w-4" /> Menu
              </button>
              <div>
                <h2 className="text-2xl font-extrabold text-slate-800 sm:text-3xl">
                  {activeDef ? activeDef.title : 'Dashboard'}
                </h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  {activeDef ? activeDef.desc : ROLE_SUBTITLES[currentRole]}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Connectivity & Sync Status Button */}
              <button
                type="button"
                onClick={onOpenSyncModal}
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  conflictSyncCount > 0
                    ? 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
                    : !isOnline
                      ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                      : pendingSyncCount > 0
                        ? 'border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                }`}
                title="Klik untuk melihat antrean sinkronisasi offline"
              >
                {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                <span>
                  {!isOnline
                    ? `Offline (${pendingSyncCount + conflictSyncCount} antrean)`
                    : isSyncing
                      ? 'Menyinkronkan...'
                      : conflictSyncCount > 0
                        ? `${conflictSyncCount} Konflik/Gagal`
                        : pendingSyncCount > 0
                          ? `Online · ${pendingSyncCount} Antrean`
                          : 'Online · Tersinkron'}
                </span>
              </button>

              <PWAInstallButton variant="light" />

              {/* Verified Role Badge */}
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs">
                <Building2 className="h-3.5 w-3.5 text-indigo-500" />
                <span className="font-medium text-slate-500">Peran:</span>
                <span className="font-bold text-slate-800">{roleConfig.name}</span>
              </div>
            </div>
          </header>

          {/* View Container */}
          <div className="flex-1">{children}</div>

          {/* Footer */}
          <footer className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-slate-200 py-6 text-xs text-slate-400 md:flex-row">
            <span>© 2026 MIK Apps • Manajemen Investasi Kemitraan • All rights reserved</span>
            <div className="flex flex-wrap gap-6">
              <button
                type="button"
                onClick={() => setFooterTopic('privacy')}
                className="font-medium text-slate-500 hover:text-indigo-600"
              >
                Kebijakan Privasi
              </button>
              <button
                type="button"
                onClick={() => setFooterTopic('terms')}
                className="font-medium text-slate-500 hover:text-indigo-600"
              >
                Syarat & Ketentuan
              </button>
              <button
                type="button"
                onClick={() => setFooterTopic('help')}
                className="font-medium text-slate-500 hover:text-indigo-600"
              >
                Pusat Bantuan
              </button>
            </div>
          </footer>
        </div>
      </main>

      <ModalDialog
        open={Boolean(footerTopic)}
        title={footerTopic ? FOOTER_TOPICS[footerTopic]?.title || 'Informasi' : ''}
        onClose={() => setFooterTopic(null)}
        maxWidth="max-w-md"
      >
        <p className="text-sm leading-relaxed text-slate-600">
          {footerTopic ? FOOTER_TOPICS[footerTopic]?.body : ''}
        </p>
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => setFooterTopic(null)}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white"
          >
            Tutup
          </button>
        </div>
      </ModalDialog>
    </div>
  );
}

export function AccessDeniedView({ onBack }: { onBack: () => void }) {
  return (
    <div className="rounded-3xl border border-slate-100 bg-white p-12 text-center shadow-sm">
      <ShieldAlert className="mx-auto mb-4 h-12 w-12 text-rose-500" />
      <h3 className="text-2xl font-extrabold text-slate-800">Akses Ditolak</h3>
      <p className="mt-2 text-sm text-slate-500">Anda tidak memiliki izin untuk mengakses halaman ini.</p>
      <button
        type="button"
        onClick={onBack}
        className="mt-6 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
      >
        Kembali ke Dashboard
      </button>
    </div>
  );
}
