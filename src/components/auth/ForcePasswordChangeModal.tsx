import { useState } from 'react';
import { Eye, EyeOff, KeyRound, LogOut, ShieldAlert } from 'lucide-react';
import type { UserAccount } from '../../types/mik';

interface ForcePasswordChangeModalProps {
  user: UserAccount;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<{ ok: boolean; message: string }>;
  onLogout: () => void;
}

export function ForcePasswordChangeModal({ user, onChangePassword, onLogout }: ForcePasswordChangeModalProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!currentPassword) {
      setError('Masukkan kata sandi awal Anda.');
      return;
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setError('Kata sandi baru minimal 8 karakter dan wajib mengandung huruf serta angka.');
      return;
    }
    if (newPassword === currentPassword) {
      setError('Kata sandi baru tidak boleh sama dengan kata sandi awal.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await onChangePassword(currentPassword, newPassword);
      if (!res.ok) {
        setError(res.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950/90 p-4">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-2xl">
        <div className="mb-5 flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-slate-900">Wajib Ganti Kata Sandi Awal</h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Akun <strong>{user.loginId || user.email}</strong> ({user.role}) masuk menggunakan kata sandi bootstrap awal.
              Ganti kata sandi sebelum mengakses dashboard dan data MIK Apps.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="forceCurrentPw" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Kata Sandi Awal Saat Ini
            </label>
            <div className="relative">
              <input
                id="forceCurrentPw"
                type={showCurrent ? 'text' : 'password'}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="Masukkan kata sandi awal"
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 pr-11 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                aria-label="Tampilkan kata sandi saat ini"
                className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-indigo-600"
              >
                {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="forceNewPw" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Kata Sandi Baru (min. 8 karakter, huruf & angka)
            </label>
            <div className="relative">
              <input
                id="forceNewPw"
                type={showNew ? 'text' : 'password'}
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                placeholder="Buat kata sandi baru yang kuat"
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 pr-11 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                aria-label="Tampilkan kata sandi baru"
                className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-indigo-600"
              >
                {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="forceConfirmPw" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Konfirmasi Kata Sandi Baru
            </label>
            <input
              id="forceConfirmPw"
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              placeholder="Ulangi kata sandi baru"
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
          >
            <KeyRound className="h-4 w-4" />
            {submitting ? 'Menyimpan...' : 'Perbarui Kata Sandi & Masuk'}
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" /> Keluar & Batalkan Sesi
          </button>
        </form>
      </div>
    </div>
  );
}
