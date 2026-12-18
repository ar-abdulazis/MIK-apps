import { useEffect, useState } from 'react';
import {
  Bell,
  Building2,
  Download,
  Edit2,
  Info,
  KeyRound,
  LogOut,
  Save,
  Shield,
  Sliders,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import { ROLE_CONFIG } from '../../config/roles';
import { downloadTextFile, formatCurrency } from '../../lib/format';
import type { CompanySettings, MikAppData, UserAccount, UserRole } from '../../types/mik';
import { ConfirmDialog, ModalDialog } from '../common/FeedbackUI';

interface PengaturanViewProps {
  data: MikAppData;
  onUpdateSettings: (next: CompanySettings) => void;
  onImportJson: (raw: string) => { ok: boolean; message: string };
  onResetDemoData: () => void;
  onOpenPasswordModal: () => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export function PengaturanView({
  data,
  onUpdateSettings,
  onImportJson,
  onResetDemoData,
  onOpenPasswordModal,
  onNotify,
}: PengaturanViewProps) {
  const [draft, setDraft] = useState<CompanySettings>(data.settings);
  const [logsOpen, setLogsOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const saveAll = () => {
    onUpdateSettings(draft);
    onNotify('Semua pengaturan berhasil disimpan.', 'success');
  };

  const toggleBool = (key: keyof CompanySettings) => {
    const next = { ...draft, [key]: !draft[key] };
    setDraft(next);
    onUpdateSettings(next);
    onNotify(`Pengaturan ${String(key)} diperbarui.`, 'info');
  };

  const handleExportAll = () => {
    downloadTextFile('mik-apps-backup.json', JSON.stringify(data, null, 2), 'application/json');
    onNotify('Data aplikasi diekspor ke JSON. Perlakukan file backup sebagai data sensitif.', 'warning');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = onImportJson(text);
    onNotify(res.message, res.ok ? 'success' : 'error');
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-5">
        <div>
          <h3 className="text-xl font-extrabold text-slate-800">Pengaturan Sistem</h3>
          <p className="text-xs text-slate-500">Konfigurasi sistem, profil perusahaan, dan preferensi</p>
        </div>
        <button
          type="button"
          onClick={saveAll}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
        >
          <Save className="h-4 w-4" /> Simpan Semua
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 1. Profil Perusahaan */}
        <div className="rounded-3xl border border-slate-100 bg-white p-6">
          <h4 className="mb-5 flex items-center gap-2 text-base font-bold text-slate-800">
            <Building2 className="h-4 w-4 text-indigo-600" /> Profil Perusahaan
          </h4>
          <div className="space-y-3.5 text-sm">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Nama Perusahaan</label>
              <input
                type="text"
                value={draft.companyName}
                onChange={(e) => setDraft({ ...draft, companyName: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Email Perusahaan</label>
              <input
                type="email"
                value={draft.email}
                onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Telepon</label>
              <input
                type="text"
                value={draft.phone}
                onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Alamat</label>
              <textarea
                rows={2}
                value={draft.address}
                onChange={(e) => setDraft({ ...draft, address: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Website</label>
              <input
                type="text"
                value={draft.website}
                onChange={(e) => setDraft({ ...draft, website: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5"
              />
            </div>
            <button
              type="button"
              onClick={saveAll}
              className="rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white"
            >
              Update Profil
            </button>
          </div>
        </div>

        {/* 2. Preferensi */}
        <div className="rounded-3xl border border-slate-100 bg-white p-6">
          <h4 className="mb-5 flex items-center gap-2 text-base font-bold text-slate-800">
            <Sliders className="h-4 w-4 text-amber-600" /> Preferensi
          </h4>
          <div className="space-y-3.5 text-sm">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Mata Uang</label>
              <select
                value={draft.currency}
                onChange={(e) => setDraft({ ...draft, currency: e.target.value as CompanySettings['currency'] })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5"
              >
                <option value="IDR">IDR (Rp)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Zona Waktu</label>
              <select
                value={draft.timezone}
                onChange={(e) => setDraft({ ...draft, timezone: e.target.value as CompanySettings['timezone'] })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5"
              >
                <option value="Asia/Jakarta">Asia/Jakarta (WIB)</option>
                <option value="Asia/Makassar">Asia/Makassar (WITA)</option>
                <option value="Asia/Jayapura">Asia/Jayapura (WIT)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Format Tanggal</label>
              <select
                value={draft.dateFormat}
                onChange={(e) => setDraft({ ...draft, dateFormat: e.target.value as CompanySettings['dateFormat'] })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5"
              >
                <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Bahasa</label>
              <select
                value={draft.language}
                onChange={(e) => setDraft({ ...draft, language: e.target.value as 'id' | 'en' })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5"
              >
                <option value="id">Bahasa Indonesia</option>
                <option value="en">English</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">
                Jumlah Data per Halaman
              </label>
              <select
                value={draft.itemsPerPage}
                onChange={(e) => setDraft({ ...draft, itemsPerPage: e.target.value as CompanySettings['itemsPerPage'] })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5"
              >
                <option value="10">10</option>
                <option value="25">25</option>
                <option value="50">50</option>
                <option value="100">100</option>
              </select>
            </div>
          </div>
        </div>

        {/* 3. Notifikasi */}
        <div className="rounded-3xl border border-slate-100 bg-white p-6">
          <h4 className="mb-5 flex items-center gap-2 text-base font-bold text-slate-800">
            <Bell className="h-4 w-4 text-violet-600" /> Notifikasi
          </h4>
          <div className="space-y-3">
            {(
              [
                ['notificationEmail', 'Email Notifikasi', 'Terima notifikasi via email'],
                ['notificationPush', 'Push Notifikasi', 'Notifikasi dalam aplikasi'],
                ['notificationDeposit', 'Notifikasi Setoran', 'Notifikasi setoran baru'],
                ['notificationTarget', 'Notifikasi Target', 'Notifikasi progress target'],
              ] as const
            ).map(([key, title, desc]) => (
              <div key={key} className="flex items-center justify-between rounded-2xl bg-slate-50 p-3.5">
                <div>
                  <p className="text-xs font-bold text-slate-800">{title}</p>
                  <p className="text-[11px] text-slate-500">{desc}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      draft[key] ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {draft[key] ? 'Aktif' : 'Nonaktif'}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleBool(key)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-indigo-400"
                  >
                    Toggle
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 4. Keamanan */}
        <div className="rounded-3xl border border-slate-100 bg-white p-6">
          <h4 className="mb-5 flex items-center gap-2 text-base font-bold text-slate-800">
            <Shield className="h-4 w-4 text-rose-600" /> Keamanan
          </h4>
          <div className="space-y-3">
            {(
              [
                ['twoFactorAuth', 'Two-Factor Auth', 'Lapisan keamanan tambahan (disiapkan pada Tahap 2)'],
                ['autoBackup', 'Backup Otomatis', 'Backup data terjadwal'],
                ['activityLog', 'Log Aktivitas', 'Catat semua aktivitas sensitif pengguna'],
              ] as const
            ).map(([key, title, desc]) => (
              <div key={key} className="flex items-center justify-between rounded-2xl bg-slate-50 p-3.5">
                <div>
                  <p className="text-xs font-bold text-slate-800">{title}</p>
                  <p className="text-[11px] text-slate-500">{desc}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      draft[key] ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {draft[key] ? 'Aktif' : 'Nonaktif'}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleBool(key)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-indigo-400"
                  >
                    Toggle
                  </button>
                </div>
              </div>
            ))}

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={onOpenPasswordModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white"
              >
                <KeyRound className="h-3.5 w-3.5" /> Ubah Password
              </button>
              <button
                type="button"
                onClick={() => onNotify('Cache tampilan dibersihkan tanpa mencabut sesi aktif.', 'success')}
                className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white"
              >
                Clear Cache
              </button>
            </div>
          </div>
        </div>

        {/* 5. Informasi Sistem */}
        <div className="rounded-3xl border border-slate-100 bg-white p-6">
          <h4 className="mb-5 flex items-center gap-2 text-base font-bold text-slate-800">
            <Info className="h-4 w-4 text-sky-600" /> Informasi Sistem
          </h4>
          <div className="divide-y divide-slate-100 text-xs">
            <div className="flex justify-between py-2.5">
              <span className="text-slate-500">Versi Aplikasi</span>
              <span className="font-mono-num font-bold">v3.1.0 (Tahap 1 UI)</span>
            </div>
            <div className="flex justify-between py-2.5">
              <span className="text-slate-500">Arsitektur Penyimpanan</span>
              <span className="font-bold">MySQL (Tahap 2) + IndexedDB (Tahap 3)</span>
            </div>
            <div className="flex justify-between py-2.5">
              <span className="text-slate-500">Total Data Aktif</span>
              <span className="font-mono-num font-bold">
                {data.users.length +
                  data.targets.length +
                  data.deposits.length +
                  data.mitra.length +
                  data.operational.length}{' '}
                records
              </span>
            </div>
            <div className="flex justify-between py-2.5">
              <span className="text-slate-500">Zona Waktu</span>
              <span className="font-bold">{draft.timezone}</span>
            </div>
          </div>
        </div>

        {/* 6. Aksi Cepat */}
        <div className="rounded-3xl border border-slate-100 bg-white p-6">
          <h4 className="mb-5 flex items-center gap-2 text-base font-bold text-slate-800">
            <Zap className="h-4 w-4 text-amber-500" /> Aksi Cepat
          </h4>
          <div className="space-y-3">
            <button
              type="button"
              onClick={handleExportAll}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-xs font-bold text-white"
            >
              <Download className="h-3.5 w-3.5" /> Export Data (JSON)
            </button>
            <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white">
              <Upload className="h-3.5 w-3.5" /> Import Data (JSON)
              <input type="file" accept=".json" onChange={handleImportFile} className="hidden" />
            </label>
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white"
            >
              <Trash2 className="h-3.5 w-3.5" /> Reset Data Pratinjau
            </button>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setLogsOpen(true)}
                className="rounded-xl border border-slate-200 py-2 text-xs font-bold text-slate-600 hover:border-indigo-400"
              >
                Lihat Log ({data.auditLogs.length})
              </button>
              <button
                type="button"
                onClick={() => setAnalyticsOpen(true)}
                className="rounded-xl border border-slate-200 py-2 text-xs font-bold text-slate-600 hover:border-indigo-400"
              >
                Analytics
              </button>
            </div>
          </div>
        </div>
      </div>

      <ModalDialog open={logsOpen} title="Log Aktivitas Sistem" onClose={() => setLogsOpen(false)}>
        <div className="max-h-80 space-y-2 overflow-y-auto text-xs">
          {data.auditLogs.map((log) => (
            <div key={log.id} className="rounded-xl bg-slate-50 p-3">
              <div className="flex justify-between font-bold text-slate-800">
                <span>{log.action}</span>
                <span className="font-mono-num text-[10px] text-slate-400">{log.timestamp}</span>
              </div>
              <p className="mt-1 text-slate-600">
                {log.actor} ({log.role}) — {log.detail}
              </p>
            </div>
          ))}
        </div>
      </ModalDialog>

      <ModalDialog open={analyticsOpen} title="Ringkasan Analytics" onClose={() => setAnalyticsOpen(false)}>
        <div className="space-y-2 text-xs text-slate-700">
          <p>
            Total Pengguna: <strong>{data.users.length}</strong> | Target Aktif:{' '}
            <strong>{data.targets.filter((t) => t.status === 'aktif').length}</strong>
          </p>
          <p>
            Transaksi Setoran/Dividen: <strong>{data.deposits.length}</strong> | Biaya Operasional:{' '}
            <strong>{data.operational.length}</strong>
          </p>
          <p>
            Produk Lapak: <strong>{data.products.length}</strong> | Dokumen: <strong>{data.documents.length}</strong>
          </p>
        </div>
      </ModalDialog>

      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset Data Pratinjau ke Seed Awal?"
        description="Semua perubahan pratinjau lokal akan dikembalikan ke data awal development."
        confirmLabel="Ya, Reset"
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          onResetDemoData();
          setConfirmResetOpen(false);
        }}
      />
    </div>
  );
}

interface ProfilViewProps {
  currentUser: UserAccount;
  currentRole: UserRole;
  data: MikAppData;
  onUpdateProfile: (payload: { name: string; email: string; phone: string }) => void | Promise<void>;
  onChangePassword: (currentPw: string, newPw: string) => Promise<{ ok: boolean; message: string }>;
  onSetup2FA: () => Promise<{ secret: string; otpauthUri: string } | null>;
  onVerify2FA: (code: string) => Promise<{ ok: boolean; message: string }>;
  onDisable2FA: (currentPassword: string) => Promise<{ ok: boolean; message: string }>;
  onLogout: () => void;
  passwordModalTrigger?: number;
}

export function ProfilView({
  currentUser,
  currentRole,
  data,
  onUpdateProfile,
  onChangePassword,
  onSetup2FA,
  onVerify2FA,
  onDisable2FA,
  onLogout,
  passwordModalTrigger = 0,
}: ProfilViewProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [twoFaModalOpen, setTwoFaModalOpen] = useState(false);
  const [twoFaSetupData, setTwoFaSetupData] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [twoFaCode, setTwoFaCode] = useState('');
  const [twoFaDisablePw, setTwoFaDisablePw] = useState('');
  const [twoFaMsg, setTwoFaMsg] = useState<string | null>(null);

  const [name, setName] = useState(currentUser.name);
  const [email, setEmail] = useState(currentUser.email);
  const [phone, setPhone] = useState(currentUser.phone);

  const [currPw, setCurrPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwMessage, setPwMessage] = useState<string | null>(null);

  useEffect(() => {
    if (passwordModalTrigger > 0) {
      setPwOpen(true);
    }
  }, [passwordModalTrigger]);

  const currency = data.settings.currency;
  const userDeposits = data.deposits.filter((d) => d.investor === currentUser.name);
  const totalInvest = userDeposits.filter((d) => d.type === 'modal').reduce((s, d) => s + d.amount, 0);
  const totalDividen = userDeposits.filter((d) => d.type === 'dividen').reduce((s, d) => s + d.amount, 0);
  const userRoi = totalInvest > 0 ? ((totalDividen / totalInvest) * 100).toFixed(1) : '0';

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    onUpdateProfile({ name: name.trim(), email: email.trim(), phone: phone.trim() });
    setEditOpen(false);
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMessage(null);
    if (newPw.length < 8) {
      setPwMessage('Password baru minimal 8 karakter.');
      return;
    }
    if (newPw !== confirmPw) {
      setPwMessage('Konfirmasi password baru tidak cocok.');
      return;
    }
    const res = await onChangePassword(currPw, newPw);
    if (!res.ok) {
      setPwMessage(res.message);
      return;
    }
    setCurrPw('');
    setNewPw('');
    setConfirmPw('');
    setPwOpen(false);
  };

  const handleOpen2FA = async () => {
    setTwoFaMsg(null);
    setTwoFaCode('');
    setTwoFaDisablePw('');
    if (!currentUser.twoFactorEnabled) {
      const setup = await onSetup2FA();
      if (setup) {
        setTwoFaSetupData(setup);
        setTwoFaModalOpen(true);
      }
    } else {
      setTwoFaSetupData(null);
      setTwoFaModalOpen(true);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-5">
        <div>
          <h3 className="text-xl font-extrabold text-slate-800">Profil Saya</h3>
          <p className="text-xs text-slate-500">Kelola data pribadi dan informasi akun</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setName(currentUser.name);
              setEmail(currentUser.email);
              setPhone(currentUser.phone);
              setEditOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-400"
          >
            <Edit2 className="h-3.5 w-3.5" /> Edit Profil
          </button>
          <button
            type="button"
            onClick={() => setPwOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-400"
          >
            <KeyRound className="h-3.5 w-3.5" /> Ubah Password
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-3xl border border-slate-100 bg-white">
        <div className="relative h-28 bg-gradient-to-r from-[#667eea] to-[#764ba2]">
          <div className="absolute -bottom-10 left-8 h-24 w-24 rounded-3xl bg-white p-1.5 shadow-lg">
            <div className="flex h-full w-full items-center justify-center rounded-2xl bg-indigo-50 text-3xl font-extrabold text-indigo-600">
              {currentUser.name.charAt(0).toUpperCase()}
            </div>
          </div>
        </div>

        <div className="px-8 pt-14 pb-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold text-slate-800">{currentUser.name}</h2>
              <p className="text-sm text-slate-500">{currentUser.email}</p>
              <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                <span className="rounded-full bg-indigo-100 px-3 py-0.5 text-indigo-800">
                  {ROLE_CONFIG[currentRole].name}
                </span>
                <span className="rounded-full bg-emerald-100 px-3 py-0.5 text-emerald-800">Aktif</span>
                <span className="font-mono-num rounded-full bg-sky-100 px-3 py-0.5 text-sky-800">
                  ID: {currentUser.loginId || currentUser.id}
                </span>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => setPwOpen(true)}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white"
              >
                Password
              </button>
            </div>
          </div>

          {/* Info Grid */}
          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl bg-slate-50 p-6 text-xs">
              <h4 className="mb-4 text-sm font-bold text-slate-800">Informasi Pribadi</h4>
              <div className="space-y-3">
                <div className="flex justify-between border-b border-slate-200 pb-2">
                  <span className="text-slate-500">Nama Lengkap</span>
                  <span className="font-bold text-slate-800">{currentUser.name}</span>
                </div>
                <div className="flex justify-between border-b border-slate-200 pb-2">
                  <span className="text-slate-500">Email</span>
                  <span className="font-bold text-slate-800">{currentUser.email}</span>
                </div>
                <div className="flex justify-between border-b border-slate-200 pb-2">
                  <span className="text-slate-500">Telepon</span>
                  <span className="font-mono-num font-bold text-slate-800">{currentUser.phone || 'Belum diisi'}</span>
                </div>
                <div className="flex justify-between border-b border-slate-200 pb-2">
                  <span className="text-slate-500">Bergabung</span>
                  <span className="font-mono-num font-bold text-slate-800">{currentUser.joinDate}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Last Login</span>
                  <span className="font-mono-num font-bold text-slate-800">{currentUser.lastLogin}</span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 p-6">
              <h4 className="mb-4 text-sm font-bold text-slate-800">Statistik Aktivitas</h4>
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="rounded-xl bg-white p-4">
                  <p className="font-mono-num text-xl font-extrabold text-indigo-600">{userDeposits.length}</p>
                  <span className="text-[11px] text-slate-500">Total Transaksi</span>
                </div>
                <div className="rounded-xl bg-white p-4">
                  <p className="font-mono-num text-lg font-extrabold text-emerald-600">
                    {formatCurrency(totalInvest, currency)}
                  </p>
                  <span className="text-[11px] text-slate-500">Total Investasi</span>
                </div>
                <div className="rounded-xl bg-white p-4">
                  <p className="font-mono-num text-lg font-extrabold text-amber-600">
                    {formatCurrency(totalDividen, currency)}
                  </p>
                  <span className="text-[11px] text-slate-500">Total Dividen</span>
                </div>
                <div className="rounded-xl bg-white p-4">
                  <p className="font-mono-num text-xl font-extrabold text-rose-600">{userRoi}%</p>
                  <span className="text-[11px] text-slate-500">ROI</span>
                </div>
              </div>
            </div>
          </div>

          {/* Riwayat Transaksi Pribadi */}
          <div className="mt-8">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-800">Riwayat Transaksi</h4>
              <span className="rounded-full bg-sky-100 px-3 py-0.5 text-[11px] font-semibold text-sky-800">
                {userDeposits.length} transaksi
              </span>
            </div>
            <div className="overflow-x-auto rounded-2xl border border-slate-100">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-4 py-3">Target</th>
                    <th className="px-4 py-3">Jenis</th>
                    <th className="px-4 py-3">Jumlah</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {userDeposits.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                        Belum ada transaksi atas nama akun ini
                      </td>
                    </tr>
                  ) : (
                    userDeposits.slice(0, 5).map((d) => (
                      <tr key={d.id}>
                        <td className="font-mono-num px-4 py-3">{d.date}</td>
                        <td className="px-4 py-3">{data.targets.find((t) => t.id === d.targetId)?.name || '-'}</td>
                        <td className="px-4 py-3">{d.type === 'modal' ? 'Setoran' : 'Dividen'}</td>
                        <td className="font-mono-num px-4 py-3 font-bold">{formatCurrency(d.amount, currency)}</td>
                        <td className="px-4 py-3">{d.status}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Keamanan Akun */}
          <div className="mt-8 rounded-2xl bg-slate-50 p-6">
            <h4 className="mb-4 text-sm font-bold text-slate-800">Keamanan Akun</h4>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="flex items-center justify-between rounded-xl bg-white p-4">
                <div>
                  <p className="text-xs font-bold text-slate-800">Password</p>
                  <p className="text-[11px] text-slate-500">Perbarui kata sandi akun</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPwOpen(true)}
                  className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white"
                >
                  Ubah
                </button>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-white p-4">
                <div>
                  <p className="text-xs font-bold text-slate-800">2FA (TOTP)</p>
                  <p className="text-[11px] text-slate-500">
                    {currentUser.twoFactorEnabled ? 'Aktif (Authenticator TOTP)' : 'Nonaktif'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleOpen2FA}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold text-white ${
                    currentUser.twoFactorEnabled ? 'bg-rose-600' : 'bg-emerald-600'
                  }`}
                >
                  {currentUser.twoFactorEnabled ? 'Nonaktifkan' : 'Aktifkan'}
                </button>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-white p-4">
                <div>
                  <p className="text-xs font-bold text-slate-800">Sesi Aktif</p>
                  <p className="text-[11px] text-slate-500">Akhiri sesi di perangkat ini</p>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white"
                >
                  <LogOut className="h-3 w-3" /> Logout
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Profile Modal */}
      <ModalDialog open={editOpen} title="Edit Profil Saya" onClose={() => setEditOpen(false)} maxWidth="max-w-md">
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Nama Lengkap</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Telepon</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
            >
              Batal
            </button>
            <button type="submit" className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white">
              Simpan Profil
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Change Password Modal */}
      <ModalDialog open={pwOpen} title="Ubah Kata Sandi" onClose={() => setPwOpen(false)} maxWidth="max-w-md">
        <form onSubmit={handleSavePassword} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Kata Sandi Saat Ini</label>
            <input
              type="password"
              required
              value={currPw}
              onChange={(e) => setCurrPw(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Kata Sandi Baru (min. 8 karakter)</label>
            <input
              type="password"
              required
              minLength={8}
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Konfirmasi Kata Sandi Baru</label>
            <input
              type="password"
              required
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          {pwMessage && <p className="text-xs font-semibold text-rose-600">{pwMessage}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPwOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
            >
              Batal
            </button>
            <button type="submit" className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white">
              Simpan Password
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* 2FA Setup / Disable Modal */}
      <ModalDialog
        open={twoFaModalOpen}
        title={currentUser.twoFactorEnabled ? 'Nonaktifkan 2FA (TOTP)' : 'Aktifkan 2FA (Authenticator TOTP)'}
        onClose={() => setTwoFaModalOpen(false)}
        maxWidth="max-w-md"
      >
        {!currentUser.twoFactorEnabled && twoFaSetupData ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setTwoFaMsg(null);
              const res = await onVerify2FA(twoFaCode);
              if (!res.ok) {
                setTwoFaMsg(res.message);
                return;
              }
              setTwoFaModalOpen(false);
            }}
            className="space-y-4 text-xs"
          >
            <p className="leading-relaxed text-slate-600">
              Masukkan kunci rahasia berikut ke aplikasi authenticator Anda (Google Authenticator / Authy / Bitwarden), lalu masukkan kode 6 digit untuk mengonfirmasi:
            </p>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[10px] font-bold text-slate-400 uppercase">Secret Key Base32</p>
              <p className="font-mono-num mt-1 font-bold break-all text-slate-800">{twoFaSetupData.secret}</p>
              <p className="mt-2 text-[10px] font-bold text-slate-400 uppercase">OTPAuth URI</p>
              <p className="mt-0.5 break-all text-[11px] text-slate-600">{twoFaSetupData.otpauthUri}</p>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Kode Verifikasi 6 Digit</label>
              <input
                type="text"
                required
                pattern="\d{6}"
                maxLength={6}
                value={twoFaCode}
                onChange={(e) => setTwoFaCode(e.target.value)}
                placeholder="123456"
                className="font-mono-num w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            {twoFaMsg && <p className="font-semibold text-rose-600">{twoFaMsg}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTwoFaModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600"
              >
                Batal
              </button>
              <button type="submit" className="rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white">
                Verifikasi & Aktifkan
              </button>
            </div>
          </form>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setTwoFaMsg(null);
              const res = await onDisable2FA(twoFaDisablePw);
              if (!res.ok) {
                setTwoFaMsg(res.message);
                return;
              }
              setTwoFaModalOpen(false);
            }}
            className="space-y-4 text-xs"
          >
            <p className="leading-relaxed text-slate-600">
              Masukkan kata sandi akun Anda saat ini untuk menonaktifkan proteksi 2FA.
            </p>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Kata Sandi Saat Ini</label>
              <input
                type="password"
                required
                value={twoFaDisablePw}
                onChange={(e) => setTwoFaDisablePw(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            {twoFaMsg && <p className="font-semibold text-rose-600">{twoFaMsg}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTwoFaModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600"
              >
                Batal
              </button>
              <button type="submit" className="rounded-xl bg-rose-600 px-4 py-2 font-bold text-white">
                Nonaktifkan 2FA
              </button>
            </div>
          </form>
        )}
      </ModalDialog>
    </div>
  );
}
