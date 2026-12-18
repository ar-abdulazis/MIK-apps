import { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  CreditCard,
  Edit2,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { hasPermission } from '../../config/roles';
import { formatCurrency } from '../../lib/format';
import type { MikAppData, MitraPartner, OperationalExpense, UserAccount, UserRole } from '../../types/mik';
import { ConfirmDialog, ModalDialog } from '../common/FeedbackUI';

interface RekapMitraViewProps {
  data: MikAppData;
  role: UserRole;
  initialOpenCreate?: boolean;
  onAddMitra: (payload: { name: string; email: string; phone: string; status: 'aktif' | 'pending' }) => void;
  onVerifyMitra: (id: string) => void;
  onDeleteMitra: (id: string) => void;
}

export function RekapMitraView({
  data,
  role,
  initialOpenCreate = false,
  onAddMitra,
  onVerifyMitra,
  onDeleteMitra,
}: RekapMitraViewProps) {
  const [showForm, setShowForm] = useState(initialOpenCreate);
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [status, setStatus] = useState<'aktif' | 'pending'>('aktif');
  const [deleteTarget, setDeleteTarget] = useState<MitraPartner | null>(null);

  useEffect(() => {
    if (initialOpenCreate) setShowForm(true);
  }, [initialOpenCreate]);

  const filtered = data.mitra.filter(
    (m) =>
      m.name.toLowerCase().includes(search.toLowerCase()) || m.email.toLowerCase().includes(search.toLowerCase()),
  );

  const submitMitra = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !phone.trim()) return;
    onAddMitra({ name: name.trim(), email: email.trim(), phone: phone.trim(), status });
    setShowForm(false);
    setName('');
    setEmail('');
    setPhone('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-5">
        <h3 className="text-xl font-extrabold text-slate-800">Rekapitulasi Mitra</h3>
        {hasPermission(role, 'mitra', 'create') && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:border-indigo-500 hover:text-indigo-600"
          >
            <UserPlus className="h-4 w-4" /> Tambah Mitra
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={submitMitra} className="rounded-3xl border-2 border-indigo-100 bg-white p-6">
          <h4 className="mb-5 text-lg font-bold text-slate-800">Tambah Mitra Baru</h4>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Nama Lengkap</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Telepon</label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'aktif' | 'pending')}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
              >
                <option value="aktif">Aktif</option>
                <option value="pending">Pending</option>
              </select>
            </div>
          </div>
          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600"
            >
              Batal
            </button>
            <button type="submit" className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white">
              Simpan
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="flex items-center gap-4 rounded-3xl border border-slate-100 bg-white p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase">Total Mitra</span>
            <p className="font-mono-num text-2xl font-extrabold">{data.mitra.length}</p>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-3xl border border-slate-100 bg-white p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <UserCheck className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase">Mitra Aktif</span>
            <p className="font-mono-num text-2xl font-extrabold text-emerald-600">
              {data.mitra.filter((m) => m.status === 'aktif').length}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-3xl border border-slate-100 bg-white p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase">Pending</span>
            <p className="font-mono-num text-2xl font-extrabold text-amber-600">
              {data.mitra.filter((m) => m.status === 'pending').length}
            </p>
          </div>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari mitra..."
          className="w-full rounded-2xl border border-slate-200 bg-white py-3.5 pr-4 pl-11 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>

      <div className="overflow-hidden rounded-3xl border border-slate-100 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Nama</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Telepon</th>
                <th className="px-4 py-3">Bergabung</th>
                <th className="px-4 py-3">Total Invest</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3 font-bold text-slate-800">{m.name}</td>
                  <td className="px-4 py-3">{m.email}</td>
                  <td className="font-mono-num px-4 py-3">{m.phone}</td>
                  <td className="font-mono-num px-4 py-3">{m.joinDate}</td>
                  <td className="font-mono-num px-4 py-3 font-bold">
                    {formatCurrency(m.totalInvest, data.settings.currency)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-semibold ${
                        m.status === 'aktif' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {m.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      {hasPermission(role, 'mitra', 'update') && m.status !== 'aktif' && (
                        <button
                          type="button"
                          onClick={() => onVerifyMitra(m.id)}
                          title="Verifikasi Mitra"
                          className="rounded-lg border border-emerald-200 p-1.5 text-emerald-700 hover:bg-emerald-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {hasPermission(role, 'mitra', 'delete') && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(m)}
                          title="Hapus Mitra"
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Data Mitra?"
        description={`Yakin ingin menghapus mitra "${deleteTarget?.name}"?`}
        confirmLabel="Hapus"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteMitra(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}

interface OperasionalViewProps {
  data: MikAppData;
  role: UserRole;
  initialOpenCreate?: boolean;
  onSaveOperational: (
    payload: { date: string; category: string; amount: number; note: string; status: 'paid' | 'pending' },
    editId?: number | string,
  ) => void | Promise<void>;
  onPayOperational: (id: number | string) => void | Promise<void>;
  onReverseOperational: (id: number | string, reason: string) => void | Promise<void>;
}

export function OperasionalView({
  data,
  role,
  initialOpenCreate = false,
  onSaveOperational,
  onPayOperational,
  onReverseOperational,
}: OperasionalViewProps) {
  const [filter, setFilter] = useState<'semua' | 'paid' | 'pending'>('semua');
  const [showForm, setShowForm] = useState(initialOpenCreate);
  const [editing, setEditing] = useState<OperationalExpense | null>(null);
  const [reverseTarget, setReverseTarget] = useState<OperationalExpense | null>(null);
  const [reverseReason, setReverseReason] = useState('');

  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [category, setCategory] = useState('Listrik');
  const [amount, setAmount] = useState('');
  const [status, setStatus] = useState<'paid' | 'pending'>('pending');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (initialOpenCreate) {
      setEditing(null);
      setShowForm(true);
    }
  }, [initialOpenCreate]);

  const totalOps = data.operational.filter((o) => o.status === 'paid').reduce((s, o) => s + o.amount, 0);
  const pendingOps = data.operational.filter((o) => o.status === 'pending').reduce((s, o) => s + o.amount, 0);
  const paidCount = data.operational.filter((o) => o.status === 'paid').length;

  const openCreate = () => {
    setEditing(null);
    setDate(new Date().toISOString().split('T')[0]);
    setCategory('Listrik');
    setAmount('');
    setStatus('pending');
    setNote('');
    setShowForm((v) => !v);
  };

  const openEdit = (o: OperationalExpense) => {
    setEditing(o);
    setDate(o.date);
    setCategory(o.category);
    setAmount(String(o.amount));
    setStatus(o.status === 'paid' ? 'paid' : 'pending');
    setNote(o.note);
    setShowForm(true);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(amount);
    if (!category || !Number.isFinite(amt) || amt <= 0) return;
    onSaveOperational({ date, category, amount: amt, note: note.trim(), status }, editing?.id);
    setShowForm(false);
    setEditing(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-5">
        <h3 className="text-xl font-extrabold text-slate-800">Operasional</h3>
        {hasPermission(role, 'operational', 'create') && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:border-indigo-500 hover:text-indigo-600"
          >
            <Plus className="h-4 w-4" /> Catat Biaya
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={submit} className="rounded-3xl border-2 border-rose-200 bg-white p-6">
          <h4 className="mb-5 text-lg font-bold text-slate-800">
            {editing ? 'Edit Biaya Operasional' : 'Catat Biaya Operasional'}
          </h4>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Tanggal</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Kategori</label>
              <select
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
              >
                {['Listrik', 'Air', 'Internet', 'Gaji', 'Sewa', 'Peralatan'].map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Jumlah (Rp)</label>
              <input
                type="number"
                required
                min={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'paid' | 'pending')}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
              >
                <option value="paid">Lunas</option>
                <option value="pending">Pending</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Keterangan</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
              />
            </div>
          </div>
          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600"
            >
              Batal
            </button>
            <button type="submit" className="rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white">
              {editing ? 'Update' : 'Simpan'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="flex items-center gap-4 rounded-3xl border border-slate-100 bg-white p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <CreditCard className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase">Total Biaya Lunas</span>
            <p className="font-mono-num text-2xl font-extrabold text-rose-600">
              {formatCurrency(totalOps, data.settings.currency)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-3xl border border-slate-100 bg-white p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase">Pending</span>
            <p className="font-mono-num text-2xl font-extrabold text-amber-600">
              {formatCurrency(pendingOps, data.settings.currency)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-3xl border border-slate-100 bg-white p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <Check className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase">Lunas</span>
            <p className="font-mono-num text-2xl font-extrabold text-emerald-600">{paidCount} transaksi</p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['semua', 'Semua'],
            ['paid', 'Lunas'],
            ['pending', 'Pending'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              filter === k
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:border-indigo-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-3xl border border-slate-100 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Keterangan</th>
                <th className="px-4 py-3">Jumlah</th>
                <th className="px-4 py-3">Pembayar</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.operational
                .filter((o) => filter === 'semua' || o.status === filter)
                .map((o) => (
                  <tr key={o.id}>
                    <td className="font-mono-num px-4 py-3">{o.date}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-sky-100 px-2.5 py-0.5 font-semibold text-sky-800">
                        {o.category}
                      </span>
                    </td>
                    <td className="px-4 py-3">{o.note}</td>
                    <td className="font-mono-num px-4 py-3 font-bold text-rose-600">
                      {formatCurrency(o.amount, data.settings.currency)}
                    </td>
                    <td className="px-4 py-3 text-slate-500">{o.paidBy}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-semibold ${
                          o.status === 'paid'
                            ? 'bg-emerald-100 text-emerald-800'
                            : o.status === 'reversed'
                              ? 'bg-rose-100 text-rose-800'
                              : o.status === 'offline-pending'
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {o.status === 'offline-pending' ? 'menunggu sinkron' : o.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1.5">
                        {o.status === 'pending' && hasPermission(role, 'operational', 'update') && (
                          <button
                            type="button"
                            onClick={() => onPayOperational(o.id)}
                            title="Tandai Lunas"
                            className="rounded-lg border border-emerald-200 p-1.5 text-emerald-700 hover:bg-emerald-50"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {o.status !== 'reversed' &&
                          o.status !== 'offline-pending' &&
                          hasPermission(role, 'operational', 'update') && (
                            <button
                              type="button"
                              onClick={() => openEdit(o)}
                              title="Edit Biaya"
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-indigo-400"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        {o.status !== 'reversed' &&
                          o.status !== 'offline-pending' &&
                          hasPermission(role, 'operational', 'delete') && (
                            <button
                              type="button"
                              onClick={() => {
                                setReverseReason('');
                                setReverseTarget(o);
                              }}
                              title="Koreksi / Reversal Biaya"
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
        title="Koreksi / Reversal Biaya Operasional"
        onClose={() => setReverseTarget(null)}
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!reverseTarget || reverseReason.trim().length < 4) return;
            void onReverseOperational(reverseTarget.id, reverseReason.trim());
            setReverseTarget(null);
            setReverseReason('');
          }}
          className="space-y-4"
        >
          <p className="text-xs leading-relaxed text-slate-600">
            Catatan biaya <strong>{reverseTarget?.category}</strong> ({formatCurrency(reverseTarget?.amount || 0, data.settings.currency)}) akan ditandai <em>reversed</em> dan dicatat jurnal koreksinya ke audit log.
          </p>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Alasan Koreksi / Reversal</label>
            <input
              type="text"
              required
              minLength={4}
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
              placeholder="Contoh: Salah input kategori/nominal"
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

interface ManajemenUserViewProps {
  data: MikAppData;
  role: UserRole;
  onSaveUser: (
    payload: {
      name: string;
      email: string;
      phone: string;
      role: UserRole;
      status: 'active' | 'inactive' | 'pending';
      password?: string;
    },
    editId?: number | string,
  ) => void | Promise<void>;
  onApproveUser: (id: number | string) => void | Promise<void>;
  onDeleteUser: (id: number | string) => void | Promise<void>;
}

export function ManajemenUserView({
  data,
  role,
  onSaveUser,
  onApproveUser,
  onDeleteUser,
}: ManajemenUserViewProps) {
  const [roleFilter, setRoleFilter] = useState<'semua' | UserRole>('semua');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<UserAccount | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserAccount | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [userRole, setUserRole] = useState<UserRole>('investor');
  const [status, setStatus] = useState<'active' | 'inactive' | 'pending'>('active');
  const [password, setPassword] = useState('');

  const filtered = data.users.filter(
    (u) =>
      (roleFilter === 'semua' || u.role === roleFilter) &&
      (u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase())),
  );

  const openCreate = () => {
    setEditing(null);
    setName('');
    setEmail('');
    setPhone('');
    setUserRole('investor');
    setStatus('active');
    setPassword('');
    setShowForm((v) => !v);
  };

  const openEdit = (u: UserAccount) => {
    setEditing(u);
    setName(u.name);
    setEmail(u.email);
    setPhone(u.phone);
    setUserRole(u.role);
    setStatus(u.status);
    setPassword('');
    setShowForm(true);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    onSaveUser(
      {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        role: userRole,
        status,
        password: password.trim() || undefined,
      },
      editing?.id,
    );
    setShowForm(false);
    setEditing(null);
    setPassword('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-5">
        <div>
          <h3 className="text-xl font-extrabold text-slate-800">Manajemen User</h3>
          <p className="text-xs text-slate-500">Kelola pengguna dan hak akses</p>
        </div>
        {hasPermission(role, 'users', 'create') && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:border-indigo-500 hover:text-indigo-600"
          >
            <UserPlus className="h-4 w-4" /> Tambah User
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={submit} className="rounded-3xl border-2 border-indigo-100 bg-white p-6">
          <h4 className="mb-5 text-lg font-bold text-slate-800">{editing ? 'Edit User' : 'Tambah User Baru'}</h4>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Nama Lengkap</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Telepon</label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Role</label>
              <select
                value={userRole}
                onChange={(e) => setUserRole(e.target.value as UserRole)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
              >
                <option value="investor">Investor</option>
                <option value="manager">Manager</option>
                <option value="mitra">Mitra</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'active' | 'inactive' | 'pending')}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
              >
                <option value="active">Aktif</option>
                <option value="inactive">Nonaktif</option>
                <option value="pending">Pending</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">
                {editing ? 'Reset Kata Sandi (opsional)' : 'Kata Sandi Awal (min. 8 karakter)'}
              </label>
              <input
                type="password"
                minLength={8}
                required={!editing}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={editing ? 'Kosongkan jika tidak diubah' : 'Kombinasi huruf & angka'}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
              />
            </div>
          </div>
          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600"
            >
              Batal
            </button>
            <button type="submit" className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white">
              {editing ? 'Update' : 'Simpan'}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-2">
        {(['semua', 'admin', 'manager', 'investor', 'mitra'] as const).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRoleFilter(r)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold capitalize transition ${
              roleFilter === r
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:border-indigo-400'
            }`}
          >
            {r}
          </button>
        ))}
      </div>

      <div className="relative">
        <Search className="absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari user..."
          className="w-full rounded-2xl border border-slate-200 bg-white py-3.5 pr-4 pl-11 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>

      <div className="overflow-hidden rounded-3xl border border-slate-100 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Last Login</th>
                <th className="px-4 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-700">
                        {u.name.charAt(0)}
                      </div>
                      <div>
                        <p className="font-bold text-slate-800">{u.name}</p>
                        <p className="text-[11px] text-slate-500">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold capitalize text-slate-700">
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-semibold ${
                        u.status === 'active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : u.status === 'inactive'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {u.status}
                    </span>
                  </td>
                  <td className="font-mono-num px-4 py-3">{u.lastLogin}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      {u.status === 'pending' && hasPermission(role, 'users', 'approve') && (
                        <button
                          type="button"
                          onClick={() => onApproveUser(u.id)}
                          title="Setujui User"
                          className="rounded-lg border border-emerald-200 p-1.5 text-emerald-700 hover:bg-emerald-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {hasPermission(role, 'users', 'update') && (
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          title="Edit User"
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-indigo-400"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {hasPermission(role, 'users', 'delete') && u.role !== 'admin' && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(u)}
                          title="Hapus User"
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Akun Pengguna?"
        description={`Yakin ingin menghapus pengguna "${deleteTarget?.name}" (${deleteTarget?.email})?`}
        confirmLabel="Hapus"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteUser(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
