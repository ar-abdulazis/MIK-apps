import { useEffect, useMemo, useState } from 'react';
import type { ChartConfiguration } from 'chart.js';
import {
  Calculator,
  Check,
  Coins,
  Download,
  HandCoins,
  Plus,
  RefreshCw,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import { hasPermission } from '../../config/roles';
import {
  calculateAverageROI,
  calculateMitraStats,
  calculateTargetDistribution,
  downloadTextFile,
  formatCurrency,
  getProgressColor,
} from '../../lib/format';
import type { DepositTransaction, MikAppData, UserRole } from '../../types/mik';
import { ChartCanvas } from '../common/ChartCanvas';
import { ModalDialog } from '../common/FeedbackUI';

interface SetoranViewProps {
  data: MikAppData;
  role: UserRole;
  initialFormMode?: 'modal' | 'dividen' | 'pasaruang' | null;
  onAddDeposit: (payload: {
    targetId: string;
    investor: string;
    amount: number;
    note: string;
    type: 'modal' | 'dividen';
  }) => void | Promise<void>;
  onVerifyDeposit: (id: number | string) => void | Promise<void>;
  onReverseDeposit: (id: number | string, reason: string) => void | Promise<void>;
  onAddPasarUangProfit: (payload: { targetId: string; date: string; amount: number; note: string }) => Promise<{
    ok: boolean;
    message: string;
  }>;
}

export function SetoranView({
  data,
  role,
  initialFormMode = null,
  onAddDeposit,
  onVerifyDeposit,
  onReverseDeposit,
  onAddPasarUangProfit,
}: SetoranViewProps) {
  const [filter, setFilter] = useState<'semua' | 'modal' | 'dividen' | 'pasaruang'>('semua');
  const [formMode, setFormMode] = useState<'modal' | 'dividen' | 'pasaruang' | null>(initialFormMode);
  const [reverseTarget, setReverseTarget] = useState<DepositTransaction | null>(null);
  const [reverseReason, setReverseReason] = useState('');

  // Deposit / Dividend state
  const [targetId, setTargetId] = useState('');
  const [investor, setInvestor] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  // Pasar uang state
  const [puTargetId, setPuTargetId] = useState('');
  const [puDate, setPuDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [puAmount, setPuAmount] = useState('');
  const [puNote, setPuNote] = useState('');
  const [puError, setPuError] = useState<string | null>(null);

  useEffect(() => {
    if (initialFormMode) setFormMode(initialFormMode);
  }, [initialFormMode]);

  const currency = data.settings.currency;
  const totalModal = data.deposits.filter((d) => d.type === 'modal').reduce((s, d) => s + d.amount, 0);
  const totalDividen = data.deposits.filter((d) => d.type === 'dividen').reduce((s, d) => s + d.amount, 0);
  const totalPasarUang = data.targets.reduce((sum, t) => sum + (t.allocatedToPasarUang || 0), 0);
  const totalKeuntunganPU = data.pasarUangKeuntungan.reduce((sum, k) => sum + k.amount, 0);

  const combinedRows = useMemo(() => {
    const list = [
      ...data.deposits.map((d) => ({
        id: d.id,
        date: d.date,
        kategori: d.type === 'modal' ? 'Setoran Modal' : 'Dividen',
        investor: d.investor,
        amount: d.amount,
        type: d.type as 'modal' | 'dividen' | 'pasaruang',
        status: d.status,
        rawDeposit: d,
      })),
      ...data.pasarUangKeuntungan.map((k) => ({
        id: k.id,
        date: k.date,
        kategori: 'Keuntungan Pasar Uang',
        investor: 'Sistem (Pasar Uang)',
        amount: k.amount,
        type: 'pasaruang' as const,
        status: 'verified' as const,
        rawDeposit: null as DepositTransaction | null,
      })),
    ];
    return list
      .filter((r) => filter === 'semua' || r.type === filter)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [data.deposits, data.pasarUangKeuntungan, filter]);

  const selectedPuTarget = data.targets.find((t) => t.id === puTargetId);
  const existingPuProfit = puTargetId
    ? data.pasarUangKeuntungan.filter((k) => k.targetId === puTargetId).reduce((s, k) => s + k.amount, 0)
    : 0;
  const maxPuProfit = selectedPuTarget ? selectedPuTarget.allocatedToPasarUang * 0.3 : 0;
  const remainingPuMax = Math.max(0, maxPuProfit - existingPuProfit);

  const handleDepositSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(amount);
    if (!targetId || !Number.isFinite(amt) || amt <= 0) return;
    const type = formMode === 'dividen' ? 'dividen' : 'modal';
    if (type === 'modal' && !investor) return;
    onAddDeposit({
      targetId,
      investor: type === 'modal' ? investor : 'Sistem',
      amount: amt,
      note: note.trim(),
      type,
    });
    setFormMode(null);
    setTargetId('');
    setInvestor('');
    setAmount('');
    setNote('');
  };

  const handlePuSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPuError(null);
    const amt = parseFloat(puAmount);
    if (!puTargetId || !Number.isFinite(amt) || amt <= 0) {
      setPuError('Pilih target dan isi jumlah keuntungan yang valid.');
      return;
    }
    const res = await onAddPasarUangProfit({ targetId: puTargetId, date: puDate, amount: amt, note: puNote.trim() });
    if (!res.ok) {
      setPuError(res.message);
      return;
    }
    setFormMode(null);
    setPuTargetId('');
    setPuAmount('');
    setPuNote('');
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="flex items-center gap-4 rounded-3xl border border-slate-100 bg-white p-6">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <HandCoins className="h-6 w-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase">Total Setoran</span>
            <p className="font-mono-num text-2xl font-extrabold text-slate-800">
              {formatCurrency(totalModal, currency)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-3xl border border-slate-100 bg-white p-6">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <Coins className="h-6 w-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase">Total Dividen</span>
            <p className="font-mono-num text-2xl font-extrabold text-slate-800">
              {formatCurrency(totalDividen, currency)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-3xl border border-slate-100 bg-white p-6">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#667eea] to-[#764ba2] text-white">
            <TrendingUp className="h-6 w-6" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase">Alokasi Pasar Uang</span>
            <p className="font-mono-num text-2xl font-extrabold text-slate-800">
              {formatCurrency(totalPasarUang, currency)}
            </p>
            <span className="font-mono-num text-xs font-semibold text-emerald-600">
              Return: +{formatCurrency(totalKeuntunganPU, currency)}
            </span>
          </div>
        </div>
      </div>

      {/* Filters & Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-5">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['semua', 'Semua'],
              ['modal', 'Setoran Modal'],
              ['dividen', 'Dividen'],
              ['pasaruang', 'Pasar Uang'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                filter === key
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-indigo-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {hasPermission(role, 'deposits', 'create') && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setFormMode(formMode === 'modal' ? null : 'modal')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-500 hover:text-indigo-600"
            >
              <Plus className="h-3.5 w-3.5" /> Setoran
            </button>
            <button
              type="button"
              onClick={() => setFormMode(formMode === 'dividen' ? null : 'dividen')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-500 hover:text-emerald-600"
            >
              <Coins className="h-3.5 w-3.5" /> Dividen
            </button>
            <button
              type="button"
              onClick={() => setFormMode(formMode === 'pasaruang' ? null : 'pasaruang')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-700"
            >
              <TrendingUp className="h-3.5 w-3.5" /> Pasar Uang
            </button>
          </div>
        )}
      </div>

      {/* Form Setoran Modal / Dividen */}
      {(formMode === 'modal' || formMode === 'dividen') && (
        <form onSubmit={handleDepositSubmit} className="rounded-3xl border-2 border-indigo-100 bg-white p-6">
          <h4 className="mb-5 text-lg font-bold text-slate-800">
            {formMode === 'modal' ? 'Input Setoran Modal Baru' : 'Input Dividen / Bagi Hasil'}
          </h4>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Target Investasi</label>
              <select
                required
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              >
                <option value="">Pilih Target</option>
                {data.targets
                  .filter((t) => t.status === 'aktif')
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} (Target: {formatCurrency(t.goal, currency)})
                    </option>
                  ))}
              </select>
            </div>
            {formMode === 'modal' ? (
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Investor</label>
                <select
                  required
                  value={investor}
                  onChange={(e) => setInvestor(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
                >
                  <option value="">Pilih Investor</option>
                  {data.mitra
                    .filter((m) => m.status === 'aktif')
                    .map((m) => (
                      <option key={m.id} value={m.name}>
                        {m.name}
                      </option>
                    ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Sumber Dividen</label>
                <input
                  type="text"
                  readOnly
                  value="Sistem (Keuntungan)"
                  className="w-full rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-sm text-slate-600"
                />
              </div>
            )}
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Jumlah (Rp)</label>
              <input
                type="number"
                required
                min={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Keterangan</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={formMode === 'modal' ? 'Contoh: Setoran awal' : 'Contoh: Bagi hasil bulan ini'}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>
          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setFormMode(null)}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600"
            >
              Batal
            </button>
            <button
              type="submit"
              className={`rounded-xl px-5 py-2.5 text-xs font-bold text-white ${
                formMode === 'modal' ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              Simpan
            </button>
          </div>
        </form>
      )}

      {/* Form Keuntungan Pasar Uang */}
      {formMode === 'pasaruang' && (
        <form onSubmit={handlePuSubmit} className="rounded-3xl border-2 border-amber-300 bg-amber-50/70 p-6">
          <h4 className="mb-5 text-lg font-bold text-amber-900">Catat Keuntungan Pasar Uang</h4>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-bold text-amber-800 uppercase">Pilih Target</label>
              <select
                required
                value={puTargetId}
                onChange={(e) => {
                  setPuTargetId(e.target.value);
                  setPuError(null);
                }}
                className="w-full rounded-xl border border-amber-300 bg-white px-4 py-2.5 text-sm"
              >
                <option value="">-- Pilih Target dengan Alokasi Pasar Uang --</option>
                {data.targets
                  .filter((t) => t.allocatedToPasarUang > 0)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} — Dana: {formatCurrency(t.allocatedToPasarUang, currency)}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-amber-800 uppercase">Tanggal</label>
              <input
                type="date"
                required
                value={puDate}
                onChange={(e) => setPuDate(e.target.value)}
                className="w-full rounded-xl border border-amber-300 bg-white px-4 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-amber-800 uppercase">
                Jumlah Keuntungan (Rp)
              </label>
              <input
                type="number"
                required
                min={1}
                value={puAmount}
                onChange={(e) => setPuAmount(e.target.value)}
                placeholder="Contoh: 250000"
                className="w-full rounded-xl border border-amber-300 bg-white px-4 py-2.5 text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-bold text-amber-800 uppercase">Keterangan</label>
              <input
                type="text"
                required
                value={puNote}
                onChange={(e) => setPuNote(e.target.value)}
                placeholder="Contoh: Bunga bulan Desember"
                className="w-full rounded-xl border border-amber-300 bg-white px-4 py-2.5 text-sm"
              />
            </div>
            <div className="flex items-start gap-3 rounded-2xl bg-amber-100/80 p-4 md:col-span-2">
              <Calculator className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" />
              <div className="text-xs text-amber-900">
                <p className="font-bold">Simulasi & Batas Keuntungan 30%</p>
                {selectedPuTarget ? (
                  <p className="mt-1 leading-relaxed">
                    Dana dialokasikan: <strong>{formatCurrency(selectedPuTarget.allocatedToPasarUang, currency)}</strong> ·
                    Keuntungan tercatat: <strong>{formatCurrency(existingPuProfit, currency)}</strong> · Maksimal (30%):{' '}
                    <strong>{formatCurrency(maxPuProfit, currency)}</strong> · Sisa maksimal:{' '}
                    <strong className="text-emerald-700">{formatCurrency(remainingPuMax, currency)}</strong>
                  </p>
                ) : (
                  <p className="mt-1">Pilih target untuk melihat simulasi batas keuntungan 30%.</p>
                )}
              </div>
            </div>
          </div>
          {puError && <p className="mt-3 text-xs font-semibold text-rose-700">{puError}</p>}
          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setFormMode(null)}
              className="rounded-xl border border-amber-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-600"
            >
              Batal
            </button>
            <button type="submit" className="rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-bold text-white">
              Simpan Keuntungan
            </button>
          </div>
        </form>
      )}

      {/* Transactions Table */}
      <div className="overflow-hidden rounded-3xl border border-slate-100 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Investor</th>
                <th className="px-4 py-3">Jumlah</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {combinedRows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="font-mono-num px-4 py-3">{row.date}</td>
                  <td className="px-4 py-3">{row.kategori}</td>
                  <td className="px-4 py-3 font-bold text-slate-800">{row.investor}</td>
                  <td
                    className={`font-mono-num px-4 py-3 font-bold ${
                      row.type === 'pasaruang' ? 'text-emerald-600' : 'text-slate-800'
                    }`}
                  >
                    {formatCurrency(row.amount, currency)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-semibold ${
                        row.status === 'verified'
                          ? 'bg-emerald-100 text-emerald-800'
                          : row.status === 'reversed'
                            ? 'bg-rose-100 text-rose-800'
                            : row.status === 'offline-pending'
                              ? 'bg-sky-100 text-sky-800'
                              : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {row.status === 'offline-pending' ? 'menunggu sinkron' : row.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      {row.status === 'pending' && hasPermission(role, 'deposits', 'update') && (
                        <button
                          type="button"
                          onClick={() => onVerifyDeposit(row.id)}
                          title="Verifikasi Setoran"
                          className="rounded-lg border border-emerald-200 p-1.5 text-emerald-700 hover:bg-emerald-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {hasPermission(role, 'deposits', 'delete') &&
                        row.rawDeposit &&
                        row.rawDeposit.status !== 'reversed' &&
                        row.rawDeposit.status !== 'offline-pending' &&
                        !row.rawDeposit.reversedFromId && (
                          <button
                            type="button"
                            onClick={() => {
                              setReverseReason('');
                              setReverseTarget(row.rawDeposit);
                            }}
                            title="Koreksi / Reversal Transaksi"
                            className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ModalDialog
        open={Boolean(reverseTarget)}
        title="Koreksi / Reversal Transaksi Keuangan"
        onClose={() => setReverseTarget(null)}
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!reverseTarget || reverseReason.trim().length < 4) return;
            void onReverseDeposit(reverseTarget.id, reverseReason.trim());
            setReverseTarget(null);
            setReverseReason('');
          }}
          className="space-y-4"
        >
          <p className="text-xs leading-relaxed text-slate-600">
            Transaksi keuangan tidak dihapus tanpa jejak. Sistem akan menandai transaksi{' '}
            <strong>{reverseTarget?.investor}</strong> sebesar{' '}
            <strong>{formatCurrency(reverseTarget?.amount || 0, currency)}</strong> sebagai <em>reversed</em> dan
            membuat jurnal pembalik tercatat di audit log.
          </p>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Alasan Koreksi / Reversal</label>
            <input
              type="text"
              required
              minLength={4}
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
              placeholder="Contoh: Salah nominal transfer / input ganda"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setReverseTarget(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
            >
              Batal
            </button>
            <button type="submit" className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white">
              Catat Reversal
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}

interface KepemilikanViewProps {
  data: MikAppData;
  onNotify: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export function KepemilikanView({ data, onNotify }: KepemilikanViewProps) {
  const currency = data.settings.currency;
  const investorStats = useMemo(() => calculateMitraStats(data), [data]);
  const targetDistribution = useMemo(() => calculateTargetDistribution(data), [data]);
  const avgRoi = useMemo(() => calculateAverageROI(data), [data]);

  const totalAset = investorStats.reduce((s, i) => s + i.amount, 0);
  const activeInvestorCount = investorStats.filter((i) => i.amount > 0).length;
  const completedTargets = data.targets.filter((t) => t.status === 'selesai').length;
  const totalDividen = data.deposits.filter((d) => d.type === 'dividen').reduce((s, d) => s + d.amount, 0);
  const totalKeuntunganPU = data.pasarUangKeuntungan.reduce((s, k) => s + k.amount, 0);

  const ownershipChartConfig = useMemo<ChartConfiguration>(() => {
    const top = investorStats.slice(0, 6);
    const colors = ['#6366F1', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];
    return {
      type: 'doughnut',
      data: {
        labels: top.length > 0 ? top.map((i) => i.name) : ['Belum ada data investor'],
        datasets: [
          {
            data: top.length > 0 ? top.map((i) => i.amount) : [1],
            backgroundColor: top.length > 0 ? colors.slice(0, top.length) : ['#E2E8F0'],
            borderWidth: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '60%',
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                if (top.length === 0) return 'Belum ada data';
                const val = Number(ctx.raw ?? 0);
                const sum = ctx.dataset.data.reduce<number>((a, b) => a + Number(b ?? 0), 0);
                const pct = sum > 0 ? ((val / sum) * 100).toFixed(1) : '0';
                return `${ctx.label}: ${formatCurrency(val, currency)} (${pct}%)`;
              },
            },
          },
        },
      },
    };
  }, [investorStats, currency]);

  const targetAllocChartConfig = useMemo<ChartConfiguration>(() => {
    const top = targetDistribution.slice(0, 6);
    return {
      type: 'bar',
      data: {
        labels: top.length > 0 ? top.map((t) => t.name.slice(0, 14)) : ['Belum ada target'],
        datasets: [
          {
            label: 'Terkumpul',
            data: top.length > 0 ? top.map((t) => t.amount) : [0],
            backgroundColor: '#6366F1',
            borderRadius: 8,
          },
          {
            label: 'Target',
            data: top.length > 0 ? top.map((t) => t.goal) : [1],
            backgroundColor: '#E2E8F0',
            borderRadius: 8,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top' },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${formatCurrency(Number(ctx.raw), currency)}`,
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { callback: (val) => `Rp${(Number(val) / 1_000_000).toFixed(1)}Jt` },
          },
        },
      },
    };
  }, [targetDistribution, currency]);

  const handleExport = () => {
    const rows = [
      ['Peringkat', 'Nama Investor', 'Total Investasi', 'Porsi (%)', 'Transaksi', 'ROI (%)'],
      ...investorStats.map((inv, idx) => [
        String(idx + 1),
        inv.name,
        String(inv.amount),
        inv.percent,
        String(inv.investmentCount),
        inv.roi,
      ]),
    ];
    downloadTextFile(
      'kepemilikan-aset-mik.csv',
      rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n'),
    );
    onNotify('Data kepemilikan aset berhasil diekspor ke CSV.', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-5">
        <div>
          <h3 className="text-xl font-extrabold text-slate-800">Kepemilikan Aset</h3>
          <p className="text-xs text-slate-500">Ringkasan kepemilikan aset per investor / mitra</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-800">
            Per {new Date().toLocaleDateString('id-ID')}
          </span>
          <button
            type="button"
            onClick={() => onNotify('Data kepemilikan diperbarui.', 'info')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:border-indigo-400"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:border-indigo-400"
          >
            <Download className="h-3.5 w-3.5" /> Export
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex items-center gap-4 rounded-3xl border border-slate-100 bg-white p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <Coins className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase">Total Aset Dikelola</span>
            <p className="font-mono-num text-xl font-extrabold text-slate-800">
              {formatCurrency(totalAset, currency)}
            </p>
            <span className="text-xs text-slate-500">{data.targets.length} target</span>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-3xl border border-slate-100 bg-white p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase">Total Investor</span>
            <p className="font-mono-num text-xl font-extrabold text-slate-800">{investorStats.length}</p>
            <span className="text-xs text-slate-500">{activeInvestorCount} investor aktif</span>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-3xl border border-slate-100 bg-white p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase">ROI Rata-rata</span>
            <p className="font-mono-num text-xl font-extrabold text-slate-800">{avgRoi}%</p>
            <span className="text-xs text-slate-500">{completedTargets} target selesai</span>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-3xl border border-slate-100 bg-white p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-pink-50 text-pink-700">
            <HandCoins className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase">Dividen Dibagikan</span>
            <p className="font-mono-num text-xl font-extrabold text-slate-800">
              {formatCurrency(totalDividen, currency)}
            </p>
            <span className="text-xs text-slate-500">
              {data.deposits.filter((d) => d.type === 'dividen').length} transaksi
            </span>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-slate-100 bg-white p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-800">Distribusi Kepemilikan Aset</h3>
            <span className="rounded-full bg-sky-100 px-3 py-1 text-[11px] font-semibold text-sky-800">
              Per Investor
            </span>
          </div>
          <ChartCanvas config={ownershipChartConfig} />
        </div>
        <div className="rounded-3xl border border-slate-100 bg-white p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-800">Alokasi Dana per Target</h3>
            <span className="rounded-full bg-sky-100 px-3 py-1 text-[11px] font-semibold text-sky-800">Progress</span>
          </div>
          <ChartCanvas config={targetAllocChartConfig} />
        </div>
      </div>

      {/* Detail Investor Ownership */}
      <div className="overflow-hidden rounded-3xl border border-slate-100 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h3 className="text-base font-bold text-slate-800">Detail Kepemilikan Aset per Investor</h3>
          <span className="rounded-full bg-sky-100 px-3 py-1 text-[11px] font-semibold text-sky-800">
            {investorStats.length} investor
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Nama Investor</th>
                <th className="px-4 py-3">Total Investasi</th>
                <th className="px-4 py-3">Porsi Kepemilikan</th>
                <th className="px-4 py-3">Transaksi</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">ROI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {investorStats.map((inv, idx) => (
                <tr key={inv.name}>
                  <td className="font-mono-num px-4 py-3 font-bold text-slate-500">{idx + 1}.</td>
                  <td className="px-4 py-3 font-bold text-slate-800">{inv.name}</td>
                  <td className="font-mono-num px-4 py-3 font-bold">{formatCurrency(inv.amount, currency)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-indigo-500" style={{ width: `${inv.percent}%` }} />
                      </div>
                      <span className="font-mono-num font-bold">{inv.percent}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{inv.investmentCount} transaksi</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-semibold ${
                        parseFloat(inv.percent) > 10
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {parseFloat(inv.percent) > 10 ? 'Aktif' : 'Kecil'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-800">
                      {inv.roi}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ringkasan per Target & Top 5 */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="overflow-hidden rounded-3xl border border-slate-100 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h3 className="text-base font-bold text-slate-800">Ringkasan per Target</h3>
            <span className="rounded-full bg-sky-100 px-3 py-1 text-[11px] font-semibold text-sky-800">
              {targetDistribution.length} target
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Nama Target</th>
                  <th className="px-4 py-3">Terkumpul</th>
                  <th className="px-4 py-3">Sisa</th>
                  <th className="px-4 py-3">Progress</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {targetDistribution.map((t) => (
                  <tr key={t.name}>
                    <td className="px-4 py-3 font-bold text-slate-800">{t.name}</td>
                    <td className="font-mono-num px-4 py-3 font-bold">{formatCurrency(t.amount, currency)}</td>
                    <td className="font-mono-num px-4 py-3 text-rose-600">
                      {formatCurrency(Math.max(0, t.goal - t.amount), currency)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(Number(t.progress), 100)}%`,
                              background: getProgressColor(Number(t.progress)),
                            }}
                          />
                        </div>
                        <span className="font-mono-num font-semibold">{t.progress}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-semibold ${
                          t.status === 'aktif' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {t.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-100 bg-white p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-800">Top 5 Investor</h3>
            <span className="text-xs text-slate-400">Berdasarkan total investasi</span>
          </div>
          <div className="divide-y divide-slate-100">
            {investorStats.slice(0, 5).map((inv, idx) => (
              <div key={inv.name} className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-500 text-xs font-bold text-white">
                    {idx + 1}
                  </span>
                  <span className="text-sm font-semibold text-slate-800">{inv.name}</span>
                </div>
                <div className="text-right">
                  <p className="font-mono-num text-sm font-bold text-slate-800">
                    {formatCurrency(inv.amount, currency)}
                  </p>
                  <span className="font-mono-num text-[11px] text-slate-400">{inv.percent}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3 Bottom Summary Cards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-3xl border border-slate-100 bg-white p-6">
          <h4 className="mb-4 text-base font-bold text-slate-800">Ringkasan Portofolio</h4>
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Total Aset</span>
              <span className="font-mono-num font-bold text-emerald-600">{formatCurrency(totalAset, currency)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Total Investor</span>
              <span className="font-mono-num font-bold">{investorStats.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Target Aktif</span>
              <span className="font-mono-num font-bold">{data.targets.filter((t) => t.status === 'aktif').length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Target Selesai</span>
              <span className="font-mono-num font-bold text-emerald-600">{completedTargets}</span>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-100 bg-white p-6">
          <h4 className="mb-4 text-base font-bold text-slate-800">Status Legalitas</h4>
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Status Aset</span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">Bersih</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Mitra Terverifikasi</span>
              <span className="font-mono-num font-bold">
                {data.mitra.filter((m) => m.verified).length} dari {data.mitra.length}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Dokumen Legal</span>
              <span className="font-mono-num font-bold">
                {data.documents.filter((d) => d.category === 'Legal').length} dokumen
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Kontrak Aktif</span>
              <span className="font-mono-num font-bold">
                {data.documents.filter((d) => d.category === 'Kontrak' && d.status === 'verified').length} kontrak
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-100 bg-white p-6">
          <h4 className="mb-4 text-base font-bold text-slate-800">Kinerja Aset</h4>
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">ROI Rata-rata</span>
              <span className="font-mono-num font-bold text-emerald-600">{avgRoi}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Total Dividen</span>
              <span className="font-mono-num font-bold text-emerald-600">
                {formatCurrency(totalDividen, currency)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Keuntungan Pasar Uang</span>
              <span className="font-mono-num font-bold text-emerald-600">
                {formatCurrency(totalKeuntunganPU, currency)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Proyeksi ROI</span>
              <span className="font-mono-num font-bold text-sky-600">{(parseFloat(avgRoi) + 2.5).toFixed(1)}%</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
