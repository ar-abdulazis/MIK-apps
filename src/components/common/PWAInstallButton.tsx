import { useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { ModalDialog } from './FeedbackUI';

export function PWAInstallButton({ variant = 'light' }: { variant?: 'light' | 'primary' }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          variant === 'primary'
            ? 'inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700'
            : 'inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100'
        }
      >
        <Download className="h-3.5 w-3.5" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-indigo-400"
        >
          <Smartphone className="h-3.5 w-3.5 text-indigo-600" />
          <span>Install di iOS</span>
        </button>

        <ModalDialog open={showIOSGuide} title="Install MIK Apps di iPhone / iPad" onClose={() => setShowIOSGuide(false)} maxWidth="max-w-sm">
          <p className="text-xs leading-relaxed text-slate-600">
            1. Ketuk tombol <strong>Bagikan (Share)</strong> pada bilah Safari.<br />
            2. Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.<br />
            3. Ketuk <strong>Tambah</strong> untuk menjalankan MIK Apps sebagai aplikasi PWA.
          </p>
          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white"
            >
              Mengerti
            </button>
          </div>
        </ModalDialog>
      </>
    );
  }

  return null;
}
