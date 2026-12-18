import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import type { ToastNotice } from '../../types/mik';

interface ToastStackProps {
  notices: ToastNotice[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ notices, onDismiss }: ToastStackProps) {
  if (notices.length === 0) return null;
  return (
    <div className="fixed right-4 bottom-4 z-50 flex max-w-sm flex-col gap-2" role="status" aria-live="polite">
      {notices.map((n) => {
        const tone =
          n.type === 'success'
            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
            : n.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-900'
              : n.type === 'warning'
                ? 'border-amber-200 bg-amber-50 text-amber-900'
                : 'border-indigo-200 bg-indigo-50 text-indigo-900';

        return (
          <div
            key={n.id}
            className={`flex items-start gap-3 rounded-2xl border px-4 py-3 shadow-lg transition-all ${tone}`}
          >
            <span className="mt-0.5 shrink-0">
              {n.type === 'success' && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
              {n.type === 'error' && <XCircle className="h-4 w-4 text-rose-600" />}
              {n.type === 'warning' && <AlertTriangle className="h-4 w-4 text-amber-600" />}
              {n.type === 'info' && <Info className="h-4 w-4 text-indigo-600" />}
            </span>
            <p className="flex-1 text-xs font-medium leading-relaxed">{n.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(n.id)}
              className="rounded-lg p-1 opacity-70 hover:opacity-100"
              aria-label="Tutup notifikasi"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

interface ModalDialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: string;
}

export function ModalDialog({ open, title, onClose, children, maxWidth = 'max-w-lg' }: ModalDialogProps) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`relative max-h-[90vh] w-full ${maxWidth} overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="mb-4 flex items-center justify-between gap-4 border-b border-slate-100 pb-3">
          <h3 className="text-lg font-bold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Ya, Lanjutkan',
  danger = true,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <ModalDialog open={open} title={title} onClose={onCancel} maxWidth="max-w-md">
      <p className="text-sm leading-relaxed text-slate-600">{description}</p>
      <div className="mt-6 flex justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Batal
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={`rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition ${
            danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-indigo-600 hover:bg-indigo-700'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </ModalDialog>
  );
}
