import { useEffect, useState } from 'react';
import { Briefcase, Edit2, Link2, PieChart, Plus, Trash2 } from 'lucide-react';
import { hasPermission } from '../../config/roles';
import { formatCurrency, getProgressColor } from '../../lib/format';
import type { BusinessOpportunity, InvestmentTarget, MikAppData, UserRole } from '../../types/mik';
import { ConfirmDialog } from '../common/FeedbackUI';

interface KatalogViewProps {
  data: MikAppData;
  role: UserRole;
  onSaveOpportunity: (opp: Omit<BusinessOpportunity, 'id' | 'currentFund' | 'createdBy' | 'createdAt'>, editId?: string) => void;
  onDeleteOpportunity: (id: string) => void;
}

export function KatalogView({ data, role, onSaveOpportunity, onDeleteOpportunity }: KatalogViewProps) {
  const [filter, setFilter] = useState<'semua' | 'open' | 'closed'>('semua');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<BusinessOpportunity | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BusinessOpportunity | null>(null);

  const [title, setTitle] = useState('');
  const [capitalRequired, setCapitalRequired] = useState('');
  const [estRoi, setEstRoi] = useState('');
  const [duration, setDuration] = useState('');
  const [status, setStatus] = useState<'open' | 'closed'>('open');
  const [description, setDescription] = useState('');

  const items = data.opportunities.filter((o) => filter === 'semua' || o.status === filter);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setCapitalRequired('');
    setEstRoi('');
    setDuration('');
    setStatus('open');
    setDescription('');
    setShowForm((v) => !v);
  };

  const openEdit = (opp: BusinessOpportunity) => {
    setEditing(opp);
    setTitle(opp.title);
    setCapitalRequired(String(opp.capitalRequired));
    setEstRoi(opp.estRoi);
    setDuration(opp.duration);
    setStatus(opp.status);
    setDescription(opp.description);
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cap = parseFloat(capitalRequired);
    if (!title.trim() || !Number.isFinite(cap) || cap <= 0) return;
    onSaveOpportunity(
      {
        title: title.trim(),
        capitalRequired: cap,
        estRoi: estRoi.trim(),
        duration: duration.trim(),
        status,
        description: description.trim(),
      },
      editing?.id,
    );
    setShowForm(false);
    setEditing(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-5">
        <h3 className="text-xl font-extrabold text-slate-800">Peluang Bisnis</h3>
        {hasPermission(role, 'opportunities', 'create') && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-500 hover:text-indigo-600"
          >
            <Plus className="h-4 w-4" /> Tambah Peluang
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="rounded-3xl border-2 border-indigo-100 bg-white p-6 shadow-sm">
          <h4 className="mb-5 text-lg font-bold text-slate-800">
            {editing ? 'Edit Peluang Bisnis' : 'Tambah Peluang Bisnis Baru'}
          </h4>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Nama Bisnis</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Modal Dibutuhkan (Rp)</label>
              <input
                type="number"
                required
                min={1}
                value={capitalRequired}
                onChange={(e) => setCapitalRequired(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Estimasi ROI (%)</label>
              <input
                type="text"
                required
                value={estRoi}
                onChange={(e) => setEstRoi(e.target.value)}
                placeholder="20%"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Durasi</label>
              <input
                type="text"
                required
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="12 Bulan"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'open' | 'closed')}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              >
                <option value="open">Terbuka</option>
                <option value="closed">Tertutup</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Deskripsi</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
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
        {(['semua', 'open', 'closed'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              filter === tab
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:border-indigo-400'
            }`}
          >
            {tab === 'semua' ? 'Semua' : tab === 'open' ? 'Terbuka' : 'Tertutup'}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="rounded-3xl border border-slate-100 bg-white p-12 text-center text-sm text-slate-400">
          Tidak ada peluang bisnis pada kategori ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {items.map((op) => (
            <div key={op.id} className="flex flex-col justify-between rounded-3xl border border-slate-100 bg-white p-6">
              <div>
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                    <Briefcase className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-800">{op.title}</h4>
                    <span
                      className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        op.status === 'open' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {op.status === 'open' ? 'Terbuka' : 'Tertutup'}
                    </span>
                  </div>
                </div>
                <p className="mb-4 text-sm text-slate-500">{op.description}</p>
                <div className="grid grid-cols-2 gap-3 rounded-2xl bg-slate-50 p-4 text-xs">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Modal</span>
                    <p className="font-mono-num mt-0.5 font-bold text-slate-800">
                      {formatCurrency(op.capitalRequired, data.settings.currency)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Terkumpul</span>
                    <p className="font-mono-num mt-0.5 font-bold text-indigo-600">
                      {formatCurrency(op.currentFund || 0, data.settings.currency)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase">ROI</span>
                    <p className="font-mono-num mt-0.5 font-bold text-emerald-600">{op.estRoi}</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Durasi</span>
                    <p className="mt-0.5 font-bold text-slate-800">{op.duration}</p>
                  </div>
                </div>
              </div>

              {(hasPermission(role, 'opportunities', 'update') || hasPermission(role, 'opportunities', 'delete')) && (
                <div className="mt-4 flex justify-end gap-2">
                  {hasPermission(role, 'opportunities', 'update') && (
                    <button
                      type="button"
                      onClick={() => openEdit(op)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-indigo-400 hover:text-indigo-600"
                    >
                      <Edit2 className="h-3.5 w-3.5" /> Edit
                    </button>
                  )}
                  {hasPermission(role, 'opportunities', 'delete') && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(op)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Hapus
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Peluang Bisnis?"
        description={`Yakin ingin menghapus peluang "${deleteTarget?.title}"?`}
        confirmLabel="Hapus"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteOpportunity(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}

interface ManageTargetsViewProps {
  data: MikAppData;
  role: UserRole;
  initialOpenCreate?: boolean;
  onSaveTarget: (target: { name: string; goal: number; deadline: string; status: 'aktif' | 'selesai' }, editId?: string) => void;
  onUpdateAlokasi: (targetId: string, amount: number) => void;
  onLinkOpportunity: (targetId: string, oppId: string) => void;
  onDeleteTarget: (id: string) => void;
}

export function ManageTargetsView({
  data,
  role,
  initialOpenCreate = false,
  onSaveTarget,
  onUpdateAlokasi,
  onLinkOpportunity,
  onDeleteTarget,
}: ManageTargetsViewProps) {
  const [filter, setFilter] = useState<'semua' | 'aktif' | 'selesai'>('semua');
  const [showTargetForm, setShowTargetForm] = useState(initialOpenCreate);
  const [editingTarget, setEditingTarget] = useState<InvestmentTarget | null>(null);
  const [alokasiTarget, setAlokasiTarget] = useState<InvestmentTarget | null>(null);
  const [alokasiAmount, setAlokasiAmount] = useState('');
  const [linkTarget, setLinkTarget] = useState<InvestmentTarget | null>(null);
  const [linkOppId, setLinkOppId] = useState('');
  const [deleteCandidate, setDeleteCandidate] = useState<InvestmentTarget | null>(null);

  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [deadline, setDeadline] = useState('');
  const [status, setStatus] = useState<'aktif' | 'selesai'>('aktif');

  useEffect(() => {
    if (initialOpenCreate) {
      setEditingTarget(null);
      setShowTargetForm(true);
    }
  }, [initialOpenCreate]);

  const filtered = data.targets.filter((t) => filter === 'semua' || t.status === filter);

  const openCreate = () => {
    setEditingTarget(null);
    setName('');
    setGoal('');
    setDeadline('');
    setStatus('aktif');
    setShowTargetForm((v) => !v);
    setAlokasiTarget(null);
    setLinkTarget(null);
  };

  const openEdit = (t: InvestmentTarget) => {
    setEditingTarget(t);
    setName(t.name);
    setGoal(String(t.goal));
    setDeadline(t.deadline);
    setStatus(t.status);
    setShowTargetForm(true);
    setAlokasiTarget(null);
    setLinkTarget(null);
  };

  const openAlokasi = (t: InvestmentTarget) => {
    setAlokasiTarget(t);
    setAlokasiAmount(String(t.allocatedToPasarUang || 0));
    setShowTargetForm(false);
    setLinkTarget(null);
  };

  const openLinkOpp = (t: InvestmentTarget) => {
    setLinkTarget(t);
    setLinkOppId(t.linkedOpportunity || '');
    setShowTargetForm(false);
    setAlokasiTarget(null);
  };

  const submitTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const g = parseFloat(goal);
    if (!name.trim() || !Number.isFinite(g) || g <= 0 || !deadline) return;
    onSaveTarget({ name: name.trim(), goal: g, deadline, status }, editingTarget?.id);
    setShowTargetForm(false);
    setEditingTarget(null);
  };

  const submitAlokasi = (e: React.FormEvent) => {
    e.preventDefault();
    if (!alokasiTarget) return;
    const amt = parseFloat(alokasiAmount);
    if (!Number.isFinite(amt) || amt < 0 || amt > alokasiTarget.current) return;
    onUpdateAlokasi(alokasiTarget.id, amt);
    setAlokasiTarget(null);
  };

  const submitLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkTarget || !linkOppId) return;
    onLinkOpportunity(linkTarget.id, linkOppId);
    setLinkTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-5">
        <h3 className="text-xl font-extrabold text-slate-800">Kelola Target Investasi</h3>
        {hasPermission(role, 'targets', 'create') && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:border-indigo-500 hover:text-indigo-600"
          >
            <Plus className="h-4 w-4" /> Target Baru
          </button>
        )}
      </div>

      {/* Add / Edit Target Form */}
      {showTargetForm && (
        <form onSubmit={submitTarget} className="rounded-3xl border-2 border-indigo-100 bg-white p-6">
          <h4 className="mb-5 text-lg font-bold text-slate-800">
            {editingTarget ? `Edit Target: ${editingTarget.name}` : 'Tambah Target Baru'}
          </h4>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Nama Target</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Target Dana (Rp)</label>
              <input
                type="number"
                required
                min={1}
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Deadline</label>
              <input
                type="date"
                required
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'aktif' | 'selesai')}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              >
                <option value="aktif">Aktif</option>
                <option value="selesai">Selesai</option>
              </select>
            </div>
          </div>
          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowTargetForm(false)}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600"
            >
              Batal
            </button>
            <button type="submit" className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white">
              {editingTarget ? 'Update Target' : 'Simpan'}
            </button>
          </div>
        </form>
      )}

      {/* Alokasi Dana Pasar Uang Form */}
      {alokasiTarget && (
        <form onSubmit={submitAlokasi} className="rounded-3xl border-2 border-amber-300 bg-amber-50/70 p-6">
          <h4 className="mb-4 text-lg font-bold text-amber-900">Alokasi Dana Pasar Uang</h4>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-bold text-amber-800 uppercase">Target</label>
              <input
                type="text"
                readOnly
                value={alokasiTarget.name}
                className="w-full rounded-xl border border-amber-200 bg-white/80 px-4 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-amber-800 uppercase">Dana Terkumpul</label>
              <input
                type="text"
                readOnly
                value={formatCurrency(alokasiTarget.current, data.settings.currency)}
                className="w-full rounded-xl border border-amber-200 bg-white/80 px-4 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-amber-800 uppercase">
                Alokasi ke Pasar Uang (Rp)
              </label>
              <input
                type="number"
                required
                min={0}
                max={alokasiTarget.current}
                value={alokasiAmount}
                onChange={(e) => setAlokasiAmount(e.target.value)}
                className="w-full rounded-xl border border-amber-300 bg-white px-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setAlokasiTarget(null)}
              className="rounded-xl border border-amber-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-600"
            >
              Batal
            </button>
            <button type="submit" className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white">
              Simpan Alokasi
            </button>
          </div>
        </form>
      )}

      {/* Link Target ke Peluang Bisnis Form */}
      {linkTarget && (
        <form onSubmit={submitLink} className="rounded-3xl border-2 border-emerald-200 bg-emerald-50/70 p-6">
          <h4 className="mb-4 text-lg font-bold text-emerald-900">
            Link Target "{linkTarget.name}" ke Peluang Bisnis
          </h4>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-emerald-800 uppercase">Pilih Peluang Bisnis</label>
            <select
              required
              value={linkOppId}
              onChange={(e) => setLinkOppId(e.target.value)}
              className="w-full rounded-xl border border-emerald-300 bg-white px-4 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
            >
              <option value="">-- Pilih Peluang --</option>
              {data.opportunities.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.title} ({formatCurrency(o.capitalRequired, data.settings.currency)})
                </option>
              ))}
            </select>
          </div>
          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setLinkTarget(null)}
              className="rounded-xl border border-emerald-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-600"
            >
              Batal
            </button>
            <button type="submit" className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white">
              Link Target
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-2">
        {(['semua', 'aktif', 'selesai'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              filter === tab
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:border-indigo-400'
            }`}
          >
            {tab === 'semua' ? 'Semua' : tab === 'aktif' ? 'Aktif' : 'Selesai'}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-3xl border border-slate-100 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Nama Target</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Terkumpul</th>
                <th className="px-4 py-3">Pasar Uang</th>
                <th className="px-4 py-3">Progress</th>
                <th className="px-4 py-3">Deadline</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((t) => {
                const progress = t.goal > 0 ? Math.round(((t.current || 0) / t.goal) * 100) : 0;
                const linkedOpp = data.opportunities.find((o) => o.id === t.linkedOpportunity);
                return (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-800">{t.name}</p>
                      {linkedOpp && <span className="text-[10px] text-indigo-600">Link: {linkedOpp.title}</span>}
                    </td>
                    <td className="font-mono-num px-4 py-3 font-bold">{formatCurrency(t.goal, data.settings.currency)}</td>
                    <td className="font-mono-num px-4 py-3 font-bold">
                      {formatCurrency(t.current || 0, data.settings.currency)}
                    </td>
                    <td className="font-mono-num px-4 py-3 text-slate-600">
                      {formatCurrency(t.allocatedToPasarUang || 0, data.settings.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${Math.min(progress, 100)}%`, background: getProgressColor(progress) }}
                          />
                        </div>
                        <span className="font-mono-num font-semibold">{progress}%</span>
                      </div>
                    </td>
                    <td className="font-mono-num px-4 py-3">{t.deadline}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-semibold ${
                          t.status === 'aktif' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {t.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {hasPermission(role, 'targets', 'update') && (
                          <>
                            <button
                              type="button"
                              onClick={() => openAlokasi(t)}
                              title="Alokasi Pasar Uang"
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-amber-400 hover:text-amber-700"
                            >
                              <PieChart className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openLinkOpp(t)}
                              title="Link Peluang Bisnis"
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-emerald-400 hover:text-emerald-700"
                            >
                              <Link2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(t)}
                              title="Edit Target"
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-indigo-400 hover:text-indigo-600"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                        {hasPermission(role, 'targets', 'delete') && (
                          <button
                            type="button"
                            onClick={() => setDeleteCandidate(t)}
                            title="Hapus Target"
                            className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteCandidate)}
        title="Hapus Target Investasi?"
        description={`Yakin ingin menghapus target "${deleteCandidate?.name}"?`}
        confirmLabel="Hapus"
        onCancel={() => setDeleteCandidate(null)}
        onConfirm={() => {
          if (deleteCandidate) onDeleteTarget(deleteCandidate.id);
          setDeleteCandidate(null);
        }}
      />
    </div>
  );
}
