import { AlertTriangle, CheckCircle2, Clock, RefreshCw, Trash2, WifiOff } from 'lucide-react';
import type { OfflineQueueItem } from '../../lib/offlineDb';
import { ModalDialog } from './FeedbackUI';

interface SyncQueueModalProps {
  open: boolean;
  onClose: () => void;
  isOnline: boolean;
  syncing: boolean;
  items: OfflineQueueItem[];
  onRetryAll: () => Promise<void>;
  onRetryItem: (id: string) => Promise<void>;
  onDiscardItem: (id: string) => Promise<void>;
}

export function SyncQueueModal({
  open,
  onClose,
  isOnline,
  syncing,
  items,
  onRetryAll,
  onRetryItem,
  onDiscardItem,
}: SyncQueueModalProps) {
  const conflictCount = items.filter((i) => i.status === 'conflict').length;
  const failedCount = items.filter((i) => i.status === 'failed').length;
  const pendingCount = items.filter((i) => i.status === 'pending' || i.status === 'syncing').length;

  return (
    <ModalDialog open={open} title="Status Sinkronisasi & Antrean Offline" onClose={onClose} maxWidth="max-w-2xl">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-bold ${
                isOnline ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
              }`}
            >
              {isOnline ? <CheckCircle2 className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {isOnline ? 'Terhubung ke Server' : 'Offline Mode'}
            </span>
            <span className="text-slate-600">
              Menunggu: <strong>{pendingCount}</strong> · Gagal: <strong>{failedCount}</strong> · Konflik:{' '}
              <strong className="text-rose-600">{conflictCount}</strong>
            </span>
          </div>

          {items.length > 0 && (
            <button
              type="button"
              disabled={!isOnline || syncing}
              onClick={() => void onRetryAll()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Menyinkronkan...' : 'Sinkronkan Antrean'}
            </button>
          )}
        </div>

        {conflictCount > 0 && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <p className="leading-relaxed">
              Terdapat <strong>{conflictCount} konflik sinkronisasi</strong> (misalnya transaksi sudah diverifikasi, dibayar,
              direversal, dihapus, atau stok berubah di server). Data server tidak ditimpa diam-diam — tinjau detail di bawah lalu hapus item konflik jika sudah sesuai.
            </p>
          </div>
        )}

        {items.length === 0 ? (
          <div className="rounded-2xl border border-slate-100 bg-white py-10 text-center text-xs text-slate-500">
            Semua perubahan telah tersinkronisasi dengan server MySQL. Antrean offline kosong.
          </div>
        ) : (
          <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
            {items.map((item) => (
              <div
                key={item.id}
                className={`rounded-2xl border p-4 text-xs ${
                  item.status === 'conflict'
                    ? 'border-rose-200 bg-rose-50/60'
                    : item.status === 'failed'
                      ? 'border-amber-200 bg-amber-50/60'
                      : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-800">{item.label}</p>
                    <p className="font-mono-num mt-0.5 text-[10px] text-slate-400">
                      ID: {item.id} · Key: {item.idempotencyKey}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Dibuat: {new Date(item.createdAt).toLocaleString('id-ID')} · Percobaan: {item.attempts}
                    </p>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      item.status === 'conflict'
                        ? 'bg-rose-100 text-rose-800'
                        : item.status === 'failed'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-sky-100 text-sky-800'
                    }`}
                  >
                    <Clock className="h-3 w-3" />
                    {item.status === 'conflict'
                      ? 'Konflik (Tinjau)'
                      : item.status === 'failed'
                        ? 'Gagal Sinkron'
                        : item.status === 'syncing'
                          ? 'Menyinkronkan'
                          : 'Menunggu Sinkron'}
                  </span>
                </div>

                {item.errorMessage && (
                  <p className="mt-2 rounded-xl bg-white/80 px-3 py-2 text-[11px] font-medium text-rose-700">
                    {item.errorMessage}
                  </p>
                )}

                <div className="mt-3 flex justify-end gap-2">
                  {item.status !== 'conflict' && (
                    <button
                      type="button"
                      disabled={!isOnline || syncing}
                      onClick={() => void onRetryItem(item.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-white px-3 py-1.5 font-bold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
                    >
                      <RefreshCw className="h-3 w-3" /> Coba Lagi
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void onDiscardItem(item.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-1.5 font-bold text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3 w-3" /> {item.status === 'conflict' ? 'Selesai Tinjau & Hapus' : 'Batalkan'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </ModalDialog>
  );
}
