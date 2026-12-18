import { useMemo, useState } from 'react';
import {
  Boxes,
  Download,
  Edit2,
  Eye,
  FileSpreadsheet,
  FileText,
  Package,
  Plus,
  ShoppingCart,
  Trash2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { hasPermission } from '../../config/roles';
import { calculateAverageROI, calculateDashboardStats, downloadTextFile, formatCurrency } from '../../lib/format';
import type { DocumentRecord, MikAppData, ProductItem, ReportRecord, UserRole } from '../../types/mik';
import { ConfirmDialog, ModalDialog } from '../common/FeedbackUI';

interface LapakViewProps {
  data: MikAppData;
  role: UserRole;
  onSaveProduct: (
    payload: { name: string; category: string; price: number; stock: number; status: 'active' | 'inactive'; description: string },
    editId?: string,
  ) => void;
  onDeleteProduct: (id: string) => void;
}

export function LapakView({ data, role, onSaveProduct, onDeleteProduct }: LapakViewProps) {
  const [filter, setFilter] = useState<'semua' | 'active' | 'inactive' | 'on-progress'>('semua');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<ProductItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductItem | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Pakaian');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');
  const [description, setDescription] = useState('');

  const currency = data.settings.currency;
  const totalRevenue = data.products.reduce((s, p) => s + p.revenue, 0);
  const totalStock = data.products.reduce((s, p) => s + p.stock, 0);
  const totalSold = data.products.reduce((s, p) => s + p.sold, 0);

  const filtered = data.products.filter((p) => {
    if (filter === 'semua') return true;
    if (filter === 'active') return p.status === 'active' && p.stock > 0;
    if (filter === 'inactive') return p.status === 'inactive' || p.stock === 0;
    if (filter === 'on-progress') return p.status === 'active' && p.sold > 0 && p.stock > 0;
    return true;
  });

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCategory('Pakaian');
    setPrice('');
    setStock('');
    setStatus('active');
    setDescription('');
    setShowForm((v) => !v);
  };

  const openEdit = (p: ProductItem) => {
    setEditing(p);
    setName(p.name);
    setCategory(p.category);
    setPrice(String(p.price));
    setStock(String(p.stock));
    setStatus(p.status);
    setDescription(p.description || '');
    setShowForm(true);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const pr = parseFloat(price);
    const st = parseInt(stock, 10);
    if (!name.trim() || !Number.isFinite(pr) || pr < 0 || !Number.isFinite(st) || st < 0) return;
    onSaveProduct({ name: name.trim(), category, price: pr, stock: st, status, description: description.trim() }, editing?.id);
    setShowForm(false);
    setEditing(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-5">
        <h3 className="text-xl font-extrabold text-slate-800">Lapak & Inventory</h3>
        {hasPermission(role, 'products', 'create') && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:border-indigo-500 hover:text-indigo-600"
          >
            <Plus className="h-4 w-4" /> Tambah Produk
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={submit} className="rounded-3xl border-2 border-indigo-100 bg-white p-6">
          <h4 className="mb-5 text-lg font-bold text-slate-800">{editing ? 'Edit Produk' : 'Tambah Produk Baru'}</h4>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Nama Produk</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Kategori</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
              >
                {['Pakaian', 'Aksesoris', 'Elektronik', 'Lainnya'].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Harga (Rp)</label>
              <input
                type="number"
                required
                min={0}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Stok</label>
              <input
                type="number"
                required
                min={0}
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
              >
                <option value="active">Aktif</option>
                <option value="inactive">Non-aktif</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Deskripsi</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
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

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex items-center gap-4 rounded-3xl border border-slate-100 bg-white p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <Package className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase">Total Produk</span>
            <p className="font-mono-num text-2xl font-extrabold">{data.products.length}</p>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-3xl border border-slate-100 bg-white p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase">Total Revenue</span>
            <p className="font-mono-num text-xl font-extrabold">{formatCurrency(totalRevenue, currency)}</p>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-3xl border border-slate-100 bg-white p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
            <Boxes className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase">Total Stok</span>
            <p className="font-mono-num text-2xl font-extrabold">{totalStock} unit</p>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-3xl border border-slate-100 bg-white p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-pink-50 text-pink-700">
            <ShoppingCart className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase">Terjual</span>
            <p className="font-mono-num text-2xl font-extrabold">{totalSold} unit</p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['semua', 'Semua'],
            ['active', 'Aktif'],
            ['inactive', 'Nonaktif'],
            ['on-progress', 'On Progress'],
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

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filtered.map((p) => {
          const totalUnits = p.sold + p.stock;
          const pct = totalUnits > 0 ? Math.round((p.sold / totalUnits) * 100) : 0;
          return (
            <div key={p.id} className="rounded-3xl border border-slate-100 bg-white p-5">
              <div className="mb-4 flex items-start justify-between gap-2">
                <div>
                  <h4 className="font-bold text-slate-800">{p.name}</h4>
                  <span className="text-xs text-slate-500">{p.category}</span>
                </div>
                <div className="flex gap-1">
                  {hasPermission(role, 'products', 'update') && (
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-indigo-400"
                      aria-label={`Edit ${p.name}`}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {hasPermission(role, 'products', 'delete') && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(p)}
                      className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                      aria-label={`Hapus ${p.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Harga</span>
                  <p className="font-mono-num font-bold">{formatCurrency(p.price, currency)}</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Stok</span>
                  <p className={`font-mono-num font-bold ${p.stock === 0 ? 'text-rose-600' : ''}`}>{p.stock} unit</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Terjual</span>
                  <p className="font-mono-num font-bold">{p.sold} unit</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Revenue</span>
                  <p className="font-mono-num font-bold text-emerald-600">{formatCurrency(p.revenue, currency)}</p>
                </div>
              </div>
              <div className="mt-4">
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-indigo-500" style={{ width: `${pct}%` }} />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">Penjualan: {pct}%</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-semibold ${
                      p.status === 'active' && p.stock > 0
                        ? 'bg-emerald-100 text-emerald-800'
                        : p.status === 'inactive'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {p.status === 'active' && p.stock > 0 ? 'Aktif' : p.status === 'inactive' ? 'Nonaktif' : 'Habis'}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Produk?"
        description={`Yakin ingin menghapus produk "${deleteTarget?.name}"?`}
        confirmLabel="Hapus"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteProduct(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}

interface DokumenViewProps {
  data: MikAppData;
  role: UserRole;
  onUploadDocument: (payload: {
    name: string;
    category: DocumentRecord['category'];
    description: string;
    file: File;
  }) => void | Promise<void>;
  onDownloadDocument?: (doc: DocumentRecord) => void | Promise<void>;
  onDeleteDocument: (id: string) => void | Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export function DokumenView({
  data,
  role,
  onUploadDocument,
  onDownloadDocument,
  onDeleteDocument,
  onNotify,
}: DokumenViewProps) {
  const [filter, setFilter] = useState<'semua' | DocumentRecord['category']>('semua');
  const [showUpload, setShowUpload] = useState(false);
  const [docName, setDocName] = useState('');
  const [docCategory, setDocCategory] = useState<DocumentRecord['category']>('Legal');
  const [docDesc, setDocDesc] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewDoc, setPreviewDoc] = useState<DocumentRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentRecord | null>(null);

  const filtered = data.documents.filter((d) => filter === 'semua' || d.category === filter);

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docName.trim() || !selectedFile) return;
    onUploadDocument({
      name: docName.trim(),
      category: docCategory,
      description: docDesc.trim(),
      file: selectedFile,
    });
    setShowUpload(false);
    setDocName('');
    setDocDesc('');
    setSelectedFile(null);
  };

  const handleDownload = (d: DocumentRecord) => {
    if (onDownloadDocument) {
      void onDownloadDocument(d);
      return;
    }
    const content = `DOKUMEN MIK APPS\nNama: ${d.name}\nKategori: ${d.category}\nTipe: ${d.type}\nUkuran: ${d.size}\nDiunggah oleh: ${d.uploadedBy}\nTanggal: ${d.uploadDate}\nStatus: ${d.status}\nDeskripsi: ${d.description}\n`;
    downloadTextFile(`${d.name.toLowerCase().replace(/\s+/g, '-')}-ringkasan.txt`, content, 'text/plain;charset=utf-8');
    onNotify(`Mengunduh ringkasan dokumen "${d.name}".`, 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-5">
        <h3 className="text-xl font-extrabold text-slate-800">Dokumen Digital</h3>
        {hasPermission(role, 'documents', 'create') && (
          <button
            type="button"
            onClick={() => setShowUpload((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:border-indigo-500 hover:text-indigo-600"
          >
            <Upload className="h-4 w-4" /> Upload
          </button>
        )}
      </div>

      {showUpload && (
        <form onSubmit={handleUpload} className="rounded-3xl border-2 border-indigo-100 bg-white p-6">
          <h4 className="mb-5 text-lg font-bold text-slate-800">Upload Dokumen Baru</h4>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Nama Dokumen</label>
              <input
                type="text"
                required
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Kategori</label>
              <select
                value={docCategory}
                onChange={(e) => setDocCategory(e.target.value as DocumentRecord['category'])}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
              >
                {(['Legal', 'Kontrak', 'Laporan', 'Proposal'] as const).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Deskripsi</label>
              <input
                type="text"
                value={docDesc}
                onChange={(e) => setDocDesc(e.target.value)}
                placeholder="Deskripsi dokumen"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Pilih File</label>
              <input
                type="file"
                required
                accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
              />
            </div>
          </div>
          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowUpload(false)}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600"
            >
              Batal
            </button>
            <button type="submit" className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white">
              Upload
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-2">
        {(['semua', 'Legal', 'Kontrak', 'Laporan', 'Proposal'] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              filter === cat
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:border-indigo-400'
            }`}
          >
            {cat === 'semua' ? 'Semua' : cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((d) => (
          <div key={d.id} className="flex items-start justify-between gap-4 rounded-3xl border border-slate-100 bg-white p-5">
            <div className="flex min-w-0 items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                <FileText className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="truncate font-bold text-slate-800">{d.name}</h4>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      d.status === 'verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {d.status}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  {d.type} · {d.size} · {d.uploadDate}
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-indigo-600">{d.category}</p>
                <p className="mt-1 text-xs text-slate-500">{d.description}</p>
              </div>
            </div>
            <div className="flex shrink-0 flex-col gap-1.5">
              <button
                type="button"
                onClick={() => setPreviewDoc(d)}
                title="Lihat Dokumen"
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-indigo-400"
              >
                <Eye className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleDownload(d)}
                title="Unduh Dokumen"
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-indigo-400"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
              {hasPermission(role, 'documents', 'delete') && (
                <button
                  type="button"
                  onClick={() => setDeleteTarget(d)}
                  title="Hapus Dokumen"
                  className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <ModalDialog open={Boolean(previewDoc)} title={previewDoc?.name || 'Pratinjau Dokumen'} onClose={() => setPreviewDoc(null)}>
        {previewDoc && (
          <div className="space-y-3 text-sm text-slate-600">
            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-50 p-4 text-xs">
              <div>
                <span className="text-slate-400">Kategori:</span> <strong>{previewDoc.category}</strong>
              </div>
              <div>
                <span className="text-slate-400">Tipe/Ukuran:</span>{' '}
                <strong>
                  {previewDoc.type} ({previewDoc.size})
                </strong>
              </div>
              <div>
                <span className="text-slate-400">Diunggah oleh:</span> <strong>{previewDoc.uploadedBy}</strong>
              </div>
              <div>
                <span className="text-slate-400">Status:</span> <strong>{previewDoc.status}</strong>
              </div>
            </div>
            <p>{previewDoc.description || 'Tidak ada deskripsi tambahan.'}</p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleDownload(previewDoc)}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white"
              >
                Unduh
              </button>
            </div>
          </div>
        )}
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Dokumen?"
        description={`Yakin ingin menghapus dokumen "${deleteTarget?.name}"?`}
        confirmLabel="Hapus"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteDocument(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}

interface LaporanViewProps {
  data: MikAppData;
  role: UserRole;
  onGenerateReport: (payload: { name: string; period: string; type: string; format: 'PDF' | 'XLSX' | 'CSV'; include: string }) => void;
  onDeleteReport: (id: string) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export function LaporanView({ data, role, onGenerateReport, onDeleteReport, onNotify }: LaporanViewProps) {
  const [historyFilter, setHistoryFilter] = useState('semua');
  const [reportType, setReportType] = useState('Keuangan');
  const [reportPeriod, setReportPeriod] = useState('Bulan Ini');
  const [reportFormat, setReportFormat] = useState<'PDF' | 'XLSX' | 'CSV'>('PDF');
  const [reportInclude, setReportInclude] = useState('all');
  const [previewData, setPreviewData] = useState<{ title: string; lines: string[] } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ReportRecord | null>(null);

  const currency = data.settings.currency;
  const stats = useMemo(() => calculateDashboardStats(data, 'year', 'all'), [data]);
  const avgRoi = useMemo(() => calculateAverageROI(data), [data]);

  const buildReportSummaryLines = (title: string): string[] => [
    `Laporan: ${title}`,
    `Tanggal Generate: ${new Date().toLocaleString('id-ID')}`,
    `Total Modal Terverifikasi: ${formatCurrency(stats.totalCapital, currency)}`,
    `Total Revenue (Dividen + Pasar Uang): ${formatCurrency(stats.totalRevenue, currency)}`,
    `Total Biaya Operasional Lunas: ${formatCurrency(stats.totalOps, currency)}`,
    `Net Profit: ${formatCurrency(stats.netProfit, currency)}`,
    `Target Aktif: ${data.targets.filter((t) => t.status === 'aktif').length} | Selesai: ${stats.targetsCompleted}`,
    `Mitra Aktif: ${data.mitra.filter((m) => m.status === 'aktif').length}`,
  ];

  const handleDownloadReport = (title: string, format: 'PDF' | 'XLSX' | 'CSV' = 'CSV') => {
    const lines = buildReportSummaryLines(title);
    const csv = ['Kolom,Nilai', ...lines.map((l) => `"${l.replace(/:/, '","')}"`)].join('\n');
    downloadTextFile(`${title.toLowerCase().replace(/\s+/g, '-')}.${format === 'CSV' ? 'csv' : 'csv'}`, csv);
    onNotify(`Laporan "${title}" berhasil diunduh.`, 'success');
  };

  const handleGenerateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    onGenerateReport({
      name: `Laporan ${reportType} - ${reportPeriod}`,
      period: reportPeriod,
      type: reportType,
      format: reportFormat,
      include: reportInclude,
    });
  };

  const financialTemplates = [
    { title: 'Laporan Laba Rugi', desc: 'Ringkasan pendapatan dan biaya', period: 'Bulanan', format: 'PDF' as const },
    { title: 'Neraca Keuangan', desc: 'Aset, liabilitas, dan ekuitas', period: 'Kuartalan', format: 'XLSX' as const },
    { title: 'Arus Kas', desc: 'Cash flow masuk dan keluar', period: 'Bulanan', format: 'CSV' as const },
  ];

  const investmentTemplates = [
    { title: 'Rekap Investasi', desc: 'Detail investasi per mitra', period: 'Tahunan', format: 'PDF' as const },
    { title: 'Performa Target', desc: 'Progress pencapaian target', period: 'Bulanan', format: 'XLSX' as const },
    { title: 'Distribusi Dividen', desc: 'Pembagian hasil ke mitra', period: 'Kuartalan', format: 'PDF' as const },
  ];

  const filteredReports = data.reports.filter((r) => historyFilter === 'semua' || r.type === historyFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-5">
        <div>
          <h3 className="text-xl font-extrabold text-slate-800">Laporan & Analisis</h3>
          <p className="text-xs text-slate-500">Generate dan export berbagai jenis laporan keuangan & investasi</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              ['Keuangan', 'Investasi', 'Operasional', 'Kinerja'].forEach((t) =>
                onGenerateReport({
                  name: `Laporan ${t} - ${new Date().toLocaleDateString('id-ID')}`,
                  period: 'Bulan Ini',
                  type: t,
                  format: 'PDF',
                  include: 'all',
                }),
              );
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-400"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> Generate Semua
          </button>
          <button
            type="button"
            onClick={() => handleDownloadReport('Rekap Semua Laporan MIK Apps', 'CSV')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-400"
          >
            <Download className="h-3.5 w-3.5" /> Export Semua
          </button>
        </div>
      </div>

      {/* Report Cards - Keuangan & Investasi */}
      {[
        { heading: 'Laporan Keuangan', items: financialTemplates },
        { heading: 'Laporan Investasi', items: investmentTemplates },
      ].map((group) => (
        <div key={group.heading} className="overflow-hidden rounded-3xl border border-slate-100 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h3 className="text-base font-bold text-slate-800">{group.heading}</h3>
            <span className="rounded-full bg-sky-100 px-3 py-1 text-[11px] font-semibold text-sky-800">
              {group.items.length} jenis laporan
            </span>
          </div>
          <div className="space-y-3 p-5">
            {group.items.map((item) => (
              <div
                key={item.title}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-slate-50 p-4 transition hover:bg-indigo-50/70"
              >
                <div>
                  <p className="text-sm font-bold text-slate-800">{item.title}</p>
                  <p className="text-xs text-slate-500">
                    {item.desc} · Periode: {item.period} · Format: {item.format}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewData({ title: item.title, lines: buildReportSummaryLines(item.title) })}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-indigo-400"
                  >
                    <Eye className="h-3.5 w-3.5" /> Pratinjau
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onGenerateReport({
                        name: item.title,
                        period: item.period,
                        type: group.heading.includes('Keuangan') ? 'Keuangan' : 'Investasi',
                        format: item.format,
                        include: 'all',
                      })
                    }
                    className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    Generate
                  </button>
                  {hasPermission(role, 'reports', 'download') && (
                    <button
                      type="button"
                      onClick={() => handleDownloadReport(item.title, item.format)}
                      className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
                    >
                      Download
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}

      {/* History Table */}
      <div className="overflow-hidden rounded-3xl border border-slate-100 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <h3 className="text-base font-bold text-slate-800">Riwayat Laporan</h3>
          <div className="flex items-center gap-2">
            <select
              value={historyFilter}
              onChange={(e) => setHistoryFilter(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
            >
              <option value="semua">Semua</option>
              <option value="Keuangan">Keuangan</option>
              <option value="Investasi">Investasi</option>
              <option value="Operasional">Operasional</option>
              <option value="Kinerja">Kinerja</option>
            </select>
            <span className="rounded-full bg-sky-100 px-3 py-1 text-[11px] font-semibold text-sky-800">
              {filteredReports.length} laporan
            </span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Nama Laporan</th>
                <th className="px-4 py-3">Periode</th>
                <th className="px-4 py-3">Dibuat Oleh</th>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Format</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredReports.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-bold text-slate-800">{r.name}</td>
                  <td className="px-4 py-3">{r.period}</td>
                  <td className="px-4 py-3">{r.generatedBy}</td>
                  <td className="font-mono-num px-4 py-3">{r.generatedAt}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-sky-100 px-2.5 py-0.5 font-semibold text-sky-800">{r.format}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-800">
                      Selesai
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      {hasPermission(role, 'reports', 'download') && (
                        <button
                          type="button"
                          onClick={() => handleDownloadReport(r.name, r.format)}
                          title="Download"
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-indigo-400"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setPreviewData({ title: r.name, lines: buildReportSummaryLines(r.name) })}
                        title="Lihat"
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-indigo-400"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      {hasPermission(role, 'reports', 'delete') && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(r)}
                          title="Hapus"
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

      {/* Custom Report Form */}
      <form onSubmit={handleGenerateCustom} className="rounded-3xl border-2 border-indigo-100 bg-white p-6">
        <h4 className="mb-5 text-lg font-bold text-slate-800">Generate Laporan Baru</h4>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Jenis Laporan</label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
            >
              <option value="Keuangan">Laporan Keuangan</option>
              <option value="Investasi">Laporan Investasi</option>
              <option value="Operasional">Laporan Operasional</option>
              <option value="Kinerja">Laporan Kinerja</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Periode</label>
            <select
              value={reportPeriod}
              onChange={(e) => setReportPeriod(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
            >
              <option value="Bulan Ini">Bulan Ini</option>
              <option value="Kuartal Ini">Kuartal Ini</option>
              <option value="Tahun Ini">Tahun Ini</option>
              <option value="Kustom">Kustom</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Format</label>
            <select
              value={reportFormat}
              onChange={(e) => setReportFormat(e.target.value as 'PDF' | 'XLSX' | 'CSV')}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
            >
              <option value="PDF">PDF</option>
              <option value="XLSX">Excel (XLSX)</option>
              <option value="CSV">CSV</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-400 uppercase">Include Data</label>
            <select
              value={reportInclude}
              onChange={(e) => setReportInclude(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
            >
              <option value="all">Semua Data</option>
              <option value="summary">Ringkasan</option>
              <option value="details">Detail</option>
            </select>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => {
              setReportType('Keuangan');
              setReportPeriod('Bulan Ini');
              setReportFormat('PDF');
              setReportInclude('all');
            }}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600"
          >
            Reset
          </button>
          <button type="submit" className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white">
            Generate Laporan
          </button>
        </div>
      </form>

      {/* 3 Bottom Summary Cards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-3xl border border-slate-100 bg-white p-6 text-xs">
          <h4 className="mb-4 text-base font-bold text-slate-800">Ringkasan Keuangan</h4>
          <div className="space-y-2.5">
            <div className="flex justify-between">
              <span className="text-slate-500">Total Pendapatan</span>
              <span className="font-mono-num font-bold text-emerald-600">
                {formatCurrency(stats.totalRevenue, currency)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Total Biaya</span>
              <span className="font-mono-num font-bold text-rose-600">{formatCurrency(stats.totalOps, currency)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Net Profit</span>
              <span className="font-mono-num font-bold">{formatCurrency(stats.netProfit, currency)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">ROI</span>
              <span className="font-mono-num font-bold text-emerald-600">{avgRoi}%</span>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-100 bg-white p-6 text-xs">
          <h4 className="mb-4 text-base font-bold text-slate-800">Ringkasan Investasi</h4>
          <div className="space-y-2.5">
            <div className="flex justify-between">
              <span className="text-slate-500">Total Investasi</span>
              <span className="font-mono-num font-bold">{formatCurrency(stats.totalCapital, currency)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Target Aktif</span>
              <span className="font-mono-num font-bold">{data.targets.filter((t) => t.status === 'aktif').length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Target Selesai</span>
              <span className="font-mono-num font-bold text-emerald-600">{stats.targetsCompleted}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Investor Aktif</span>
              <span className="font-mono-num font-bold">{data.mitra.filter((m) => m.status === 'aktif').length}</span>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-100 bg-white p-6 text-xs">
          <h4 className="mb-4 text-base font-bold text-slate-800">Ringkasan Operasional</h4>
          <div className="space-y-2.5">
            <div className="flex justify-between">
              <span className="text-slate-500">Total Biaya</span>
              <span className="font-mono-num font-bold text-rose-600">{formatCurrency(stats.totalOps, currency)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Pending</span>
              <span className="font-mono-num font-bold text-amber-600">
                {formatCurrency(
                  data.operational.filter((o) => o.status === 'pending').reduce((s, o) => s + o.amount, 0),
                  currency,
                )}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Transaksi</span>
              <span className="font-mono-num font-bold">{data.operational.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Kategori</span>
              <span className="font-mono-num font-bold">{new Set(data.operational.map((o) => o.category)).size}</span>
            </div>
          </div>
        </div>
      </div>

      <ModalDialog open={Boolean(previewData)} title={previewData?.title || 'Pratinjau Laporan'} onClose={() => setPreviewData(null)}>
        {previewData && (
          <div className="space-y-3">
            <ul className="space-y-2 rounded-2xl bg-slate-50 p-4 text-xs text-slate-700">
              {previewData.lines.map((line) => (
                <li key={line} className="font-mono-num">
                  {line}
                </li>
              ))}
            </ul>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => handleDownloadReport(previewData.title, 'CSV')}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white"
              >
                Download CSV
              </button>
            </div>
          </div>
        )}
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Riwayat Laporan?"
        description={`Yakin ingin menghapus "${deleteTarget?.name}"?`}
        confirmLabel="Hapus"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteReport(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
