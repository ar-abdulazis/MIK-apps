import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Globe,
  History,
  ImagePlus,
  LayoutList,
  Link2,
  Monitor,
  Plus,
  RotateCcw,
  Save,
  Send,
  Settings2,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  clonePublicContent,
  DEFAULT_PUBLIC_CONTENT,
  PUBLIC_POLICY_LABELS,
  PUBLIC_SECTION_LABELS,
} from '../../data/defaultPublicContent';
import {
  apiPublishPublicContent,
  apiRestorePublicContentVersion,
  apiSavePublicContentDraft,
  apiUploadPublicMedia,
  fetchPublicContentAdmin,
} from '../../lib/api';
import { validateAndNormalizePublicContent } from '../../lib/publicContentValidation';
import type {
  ActivityFeedItem,
  PublicButtonAction,
  PublicButtonConfig,
  PublicCompanyProfile,
  PublicContent,
  PublicContentVersionSummary,
  PublicFeatureIcon,
  PublicPolicyKey,
  PublicSectionId,
} from '../../types/mik';
import { ConfirmDialog, ModalDialog } from '../common/FeedbackUI';
import { LandingPage } from '../public/LandingPage';

interface PublicContentViewProps {
  isOnline: boolean;
  canEditCompanySettings: boolean;
  totalCapital: number;
  activeMitra: number;
  activeTargets: number;
  recentActivities: ActivityFeedItem[];
  onOpenCompanySettings: () => void;
  onPublishedChange: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

type EditorTab =
  | 'identitas'
  | 'hero'
  | 'bagian'
  | 'fitur'
  | 'faq'
  | 'kontak'
  | 'footer'
  | 'riwayat';

const FEATURE_ICON_OPTIONS: { value: PublicFeatureIcon; label: string }[] = [
  { value: 'chart', label: 'Grafik' },
  { value: 'users', label: 'Pengguna / Mitra' },
  { value: 'trending', label: 'Pertumbuhan' },
  { value: 'shield', label: 'Keamanan' },
  { value: 'wallet', label: 'Keuangan' },
  { value: 'rocket', label: 'Peluncuran' },
  { value: 'globe', label: 'Global / Web' },
  { value: 'check', label: 'Terverifikasi' },
  { value: 'layers', label: 'Terintegrasi' },
];

const BUTTON_ACTION_OPTIONS: { value: PublicButtonAction; label: string }[] = [
  { value: 'register', label: 'Buka Form Daftar' },
  { value: 'login', label: 'Buka Form Login' },
  { value: 'demo', label: 'Buka Info Demo' },
  { value: 'anchor', label: 'Gulir ke Bagian (#id)' },
  { value: 'external', label: 'Tautan URL (https://)' },
];

const POLICY_KEYS = Object.keys(PUBLIC_POLICY_LABELS) as PublicPolicyKey[];

function moveItem<T>(arr: T[], index: number, direction: -1 | 1): T[] {
  const nextIdx = index + direction;
  if (nextIdx < 0 || nextIdx >= arr.length) return arr;
  const copy = [...arr];
  const tmp = copy[index];
  copy[index] = copy[nextIdx];
  copy[nextIdx] = tmp;
  return copy;
}

function ButtonConfigEditor({
  title,
  value,
  onChange,
}: {
  title: string;
  value: PublicButtonConfig;
  onChange: (next: PublicButtonConfig) => void;
}) {
  return (
    <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <p className="text-xs font-bold text-slate-700">{title}</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-[11px] font-semibold text-slate-500">Label Tombol *</label>
          <input
            type="text"
            value={value.label}
            onChange={(e) => onChange({ ...value, label: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold text-slate-500">Aksi Tombol</label>
          <select
            value={value.action}
            onChange={(e) => onChange({ ...value, action: e.target.value as PublicButtonAction })}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
          >
            {BUTTON_ACTION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      {(value.action === 'external' || value.action === 'anchor') && (
        <div>
          <label className="mb-1 block text-[11px] font-semibold text-slate-500">
            {value.action === 'anchor' ? 'Target Bagian (contoh: #features)' : 'URL Tujuan (contoh: https://...)'} *
          </label>
          <input
            type="text"
            value={value.url || ''}
            onChange={(e) => onChange({ ...value, url: e.target.value })}
            placeholder={value.action === 'anchor' ? '#features' : 'https://contoh.com'}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
          />
        </div>
      )}
    </div>
  );
}

export function PublicContentView({
  isOnline,
  canEditCompanySettings,
  totalCapital,
  activeMitra,
  activeTargets,
  recentActivities,
  onOpenCompanySettings,
  onPublishedChange,
  onNotify,
}: PublicContentViewProps) {
  const [activeTab, setActiveTab] = useState<EditorTab>('identitas');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [draft, setDraft] = useState<PublicContent>(() => clonePublicContent(DEFAULT_PUBLIC_CONTENT));
  const [savedDraftJson, setSavedDraftJson] = useState('');
  const [publishedJson, setPublishedJson] = useState('');
  const [publishedVersion, setPublishedVersion] = useState(1);
  const [draftMeta, setDraftMeta] = useState<{ at: string | null; by: string | null }>({ at: null, by: null });
  const [publishedMeta, setPublishedMeta] = useState<{ at: string | null; by: string | null }>({ at: null, by: null });
  const [versions, setVersions] = useState<PublicContentVersionSummary[]>([]);
  const [companyProfile, setCompanyProfile] = useState<PublicCompanyProfile>({
    companyName: 'MIK Apps',
    email: 'info@mik.com',
    phone: '',
    address: '',
    website: '',
  });

  const [typedWordsText, setTypedWordsText] = useState(DEFAULT_PUBLIC_CONTENT.hero.typedWords.join(', '));
  const [activePolicyKey, setActivePolicyKey] = useState<PublicPolicyKey>('privacy');
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [savingDraft, setSavingDraft] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [uploadingField, setUploadingField] = useState<'logo' | 'hero' | 'cta' | null>(null);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [publishSummary, setPublishSummary] = useState('');
  const [restoreConfirm, setRestoreConfirm] = useState<{
    version: PublicContentVersionSummary;
    publishImmediately: boolean;
  } | null>(null);

  const loadFromServer = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetchPublicContentAdmin();
      setDraft(res.draft);
      setSavedDraftJson(JSON.stringify(res.draft));
      setPublishedJson(JSON.stringify(res.published));
      setPublishedVersion(res.publishedVersion);
      setDraftMeta({ at: res.draftUpdatedAt, by: res.draftUpdatedBy });
      setPublishedMeta({ at: res.publishedAt, by: res.publishedBy });
      setVersions(res.versions);
      setCompanyProfile(res.companyProfile);
      setTypedWordsText(res.draft.hero.typedWords.join(', '));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Gagal memuat konten halaman publik dari MySQL.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFromServer();
  }, [loadFromServer]);

  const currentJson = JSON.stringify(draft);
  const hasUnsavedChanges = savedDraftJson !== '' && currentJson !== savedDraftJson;
  const hasUnpublishedChanges = publishedJson !== '' && currentJson !== publishedJson;

  const handleImageUpload = async (field: 'logo' | 'hero' | 'cta', file: File | undefined) => {
    if (!file) return;
    if (!isOnline) {
      onNotify('Unggah gambar memerlukan koneksi online ke server.', 'warning');
      return;
    }
    setUploadingField(field);
    try {
      const res = await apiUploadPublicMedia(file);
      if (field === 'logo') {
        setDraft((prev) => ({ ...prev, identity: { ...prev.identity, logoUrl: res.url } }));
      } else if (field === 'hero') {
        setDraft((prev) => ({ ...prev, hero: { ...prev.hero, imageUrl: res.url } }));
      } else {
        setDraft((prev) => ({ ...prev, cta: { ...prev.cta, imageUrl: res.url } }));
      }
      onNotify('Gambar berhasil diunggah. Jangan lupa simpan draf atau terbitkan.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal mengunggah gambar.', 'error');
    } finally {
      setUploadingField(null);
    }
  };

  const handleSaveDraft = async () => {
    if (!isOnline) {
      onNotify('Menyimpan draf memerlukan koneksi online ke database MySQL.', 'warning');
      return;
    }
    const check = validateAndNormalizePublicContent(draft);
    if (!check.ok) {
      setValidationErrors(check.errors);
      onNotify(check.errors[0], 'error');
      return;
    }
    setValidationErrors([]);
    setSavingDraft(true);
    try {
      const res = await apiSavePublicContentDraft(check.content);
      setDraft(res.content);
      setSavedDraftJson(JSON.stringify(res.content));
      setDraftMeta({ at: res.draftUpdatedAt, by: res.draftUpdatedBy });
      onNotify('Draf konten halaman publik berhasil disimpan ke MySQL.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyimpan draf konten.', 'error');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleOpenPublishModal = () => {
    const check = validateAndNormalizePublicContent(draft);
    if (!check.ok) {
      setValidationErrors(check.errors);
      onNotify(check.errors[0], 'error');
      return;
    }
    setValidationErrors([]);
    setPublishSummary('');
    setPublishModalOpen(true);
  };

  const handleConfirmPublish = async () => {
    if (!isOnline) {
      onNotify('Menerbitkan konten memerlukan koneksi online ke database MySQL.', 'warning');
      return;
    }
    const check = validateAndNormalizePublicContent(draft);
    if (!check.ok) {
      setValidationErrors(check.errors);
      setPublishModalOpen(false);
      return;
    }
    setPublishing(true);
    try {
      const res = await apiPublishPublicContent(
        check.content,
        publishSummary.trim() || 'Pembaruan konten halaman publik',
      );
      setPublishModalOpen(false);
      onNotify(`Konten halaman publik berhasil diterbitkan sebagai versi v${res.publishedVersion}.`, 'success');
      await loadFromServer();
      await onPublishedChange();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menerbitkan konten.', 'error');
    } finally {
      setPublishing(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!restoreConfirm) return;
    if (!isOnline) {
      onNotify('Memulihkan versi memerlukan koneksi online ke MySQL.', 'warning');
      return;
    }
    try {
      const res = await apiRestorePublicContentVersion(
        restoreConfirm.version.id,
        restoreConfirm.publishImmediately,
      );
      setRestoreConfirm(null);
      if (res.publishImmediately) {
        onNotify(
          `Versi v${res.restoredFromVersion} dipulihkan dan diterbitkan sebagai v${res.publishedVersion}.`,
          'success',
        );
        await onPublishedChange();
      } else {
        onNotify(
          `Versi v${res.restoredFromVersion} dipulihkan ke Draf. Periksa pratinjau lalu terbitkan bila sudah sesuai.`,
          'info',
        );
      }
      await loadFromServer();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memulihkan versi.', 'error');
    }
  };

  const tabs: { key: EditorTab; label: string; icon: React.ReactNode }[] = [
    { key: 'identitas', label: 'Identitas & Logo', icon: <Globe className="h-3.5 w-3.5" /> },
    { key: 'hero', label: 'Hero & Tombol', icon: <Sparkles className="h-3.5 w-3.5" /> },
    { key: 'bagian', label: 'Urutan Bagian', icon: <LayoutList className="h-3.5 w-3.5" /> },
    { key: 'fitur', label: 'Fitur & Cara Kerja', icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
    { key: 'faq', label: 'FAQ & Aktivitas', icon: <FileText className="h-3.5 w-3.5" /> },
    { key: 'kontak', label: 'Kontak & Navigasi', icon: <Link2 className="h-3.5 w-3.5" /> },
    { key: 'footer', label: 'Footer & Kebijakan', icon: <Settings2 className="h-3.5 w-3.5" /> },
    { key: 'riwayat', label: `Riwayat (${versions.length})`, icon: <History className="h-3.5 w-3.5" /> },
  ];

  if (loading) {
    return (
      <div className="rounded-3xl border border-slate-100 bg-white p-12 text-center text-sm text-slate-500">
        Memuat editor Konten Halaman Publik dari MySQL...
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="space-y-4 rounded-3xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950">
        <p className="font-bold">Gagal memuat Konten Halaman Publik</p>
        <p className="text-xs leading-relaxed">{loadError}</p>
        <button
          type="button"
          onClick={() => void loadFromServer()}
          className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700"
        >
          Coba Muat Ulang
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-100 bg-white p-5 shadow-xs">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-xl font-extrabold text-slate-800">Konten Halaman Publik</h3>
            <span className="rounded-full bg-indigo-50 px-3 py-0.5 text-[11px] font-bold text-indigo-700">
              Terbit: v{publishedVersion}
            </span>
            {hasUnpublishedChanges ? (
              <span className="rounded-full bg-amber-100 px-3 py-0.5 text-[11px] font-bold text-amber-800">
                Ada Draf Belum Diterbitkan
              </span>
            ) : (
              <span className="rounded-full bg-emerald-100 px-3 py-0.5 text-[11px] font-bold text-emerald-800">
                Sinkron dengan Publik
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Draf terakhir: {draftMeta.at || '-'} ({draftMeta.by || '-'}) • Terbit terakhir: {publishedMeta.at || '-'} (
            {publishedMeta.by || '-'})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPreviewDevice('desktop');
              setPreviewOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-indigo-400 hover:text-indigo-600"
          >
            <Eye className="h-3.5 w-3.5" /> Pratinjau
          </button>
          <button
            type="button"
            disabled={savingDraft || !isOnline}
            onClick={() => void handleSaveDraft()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {savingDraft ? 'Menyimpan...' : hasUnsavedChanges ? 'Simpan Draf *' : 'Simpan Draf'}
          </button>
          <button
            type="button"
            disabled={publishing || !isOnline}
            onClick={handleOpenPublishModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" /> Terbitkan
          </button>
        </div>
      </div>

      {/* Validation Errors */}
      {validationErrors.length > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
          <p className="mb-1 font-bold">Periksa kolom wajib berikut sebelum menyimpan/menerbitkan:</p>
          <ul className="list-inside list-disc space-y-0.5">
            {validationErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                active
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-600'
              }`}
            >
              {tab.icon} {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Contents */}
      <div className="rounded-3xl border border-slate-100 bg-white p-6">
        {/* 1. IDENTITAS & LOGO */}
        {activeTab === 'identitas' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 text-xs">
              <div>
                <p className="font-bold text-indigo-950">Terhubung ke Profil Perusahaan</p>
                <p className="text-indigo-800">
                  Nama perusahaan di Pengaturan saat ini: <strong>{companyProfile.companyName}</strong>
                </p>
              </div>
              {canEditCompanySettings && (
                <button
                  type="button"
                  onClick={onOpenCompanySettings}
                  className="rounded-xl border border-indigo-300 bg-white px-3 py-1.5 font-bold text-indigo-700 hover:bg-indigo-50"
                >
                  Ubah di Pengaturan
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Nama Aplikasi / Brand *</label>
                <input
                  type="text"
                  value={draft.identity.appName}
                  onChange={(e) => setDraft({ ...draft, identity: { ...draft.identity, appName: e.target.value } })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
                <label className="mt-2 flex items-center gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={draft.identity.useCompanyNameFromSettings}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        identity: { ...draft.identity, useCompanyNameFromSettings: e.target.checked },
                      })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  Gunakan nama perusahaan dari menu Pengaturan secara otomatis
                </label>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Tagline Singkat</label>
                <input
                  type="text"
                  value={draft.identity.tagline}
                  onChange={(e) => setDraft({ ...draft, identity: { ...draft.identity, tagline: e.target.value } })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Judul Tab Browser (Meta Title) *</label>
                <input
                  type="text"
                  value={draft.identity.metaTitle}
                  onChange={(e) => setDraft({ ...draft, identity: { ...draft.identity, metaTitle: e.target.value } })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Deskripsi SEO (Meta Description)</label>
                <textarea
                  rows={2}
                  value={draft.identity.metaDescription}
                  onChange={(e) =>
                    setDraft({ ...draft, identity: { ...draft.identity, metaDescription: e.target.value } })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="mb-3 text-xs font-bold text-slate-700">Logo Aplikasi (Opsional)</p>
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  {draft.identity.logoUrl ? (
                    <img
                      src={draft.identity.logoUrl}
                      alt={draft.identity.logoAlt}
                      className="h-full w-full object-contain p-1"
                    />
                  ) : (
                    <ImagePlus className="h-6 w-6 text-slate-300" />
                  )}
                </div>
                <div className="min-w-[240px] flex-1 space-y-2">
                  <input
                    type="text"
                    value={draft.identity.logoUrl}
                    onChange={(e) => setDraft({ ...draft, identity: { ...draft.identity, logoUrl: e.target.value } })}
                    placeholder="Kosongkan untuk teks saja, atau tempel URL gambar https://..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingField === 'logo' ? 'Mengunggah...' : 'Unggah Logo (PNG/JPG/WebP)'}
                      <input
                        type="file"
                        accept=".png,.jpg,.jpeg,.webp"
                        className="hidden"
                        disabled={uploadingField !== null}
                        onChange={(e) => {
                          void handleImageUpload('logo', e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {draft.identity.logoUrl && (
                      <button
                        type="button"
                        onClick={() => setDraft({ ...draft, identity: { ...draft.identity, logoUrl: '' } })}
                        className="rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        Hapus Logo
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <div className="mt-3">
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Teks Alternatif Logo (Alt)</label>
                <input
                  type="text"
                  value={draft.identity.logoAlt}
                  onChange={(e) => setDraft({ ...draft, identity: { ...draft.identity, logoAlt: e.target.value } })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs sm:w-80"
                />
              </div>
            </div>
          </div>
        )}

        {/* 2. HERO & TOMBOL */}
        {activeTab === 'hero' && (
          <div className="space-y-5">
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <input
                type="checkbox"
                checked={draft.hero.visible}
                onChange={(e) => setDraft({ ...draft, hero: { ...draft.hero, visible: e.target.checked } })}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              Tampilkan bagian Hero di halaman publik
            </label>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Awalan Judul *</label>
                <input
                  type="text"
                  value={draft.hero.headingPrefix}
                  onChange={(e) => setDraft({ ...draft, hero: { ...draft.hero, headingPrefix: e.target.value } })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Kata Penghubung</label>
                <input
                  type="text"
                  value={draft.hero.headingMiddle}
                  onChange={(e) => setDraft({ ...draft, hero: { ...draft.hero, headingMiddle: e.target.value } })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Kata Sorotan (Emas)</label>
                <input
                  type="text"
                  value={draft.hero.headingHighlight}
                  onChange={(e) => setDraft({ ...draft, hero: { ...draft.hero, headingHighlight: e.target.value } })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Kata Animasi Bergantian (pisahkan dengan koma) *
                </label>
                <input
                  type="text"
                  value={typedWordsText}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setTypedWordsText(raw);
                    const words = raw
                      .split(',')
                      .map((w) => w.trim())
                      .filter(Boolean);
                    setDraft({ ...draft, hero: { ...draft.hero, typedWords: words } });
                  }}
                  placeholder="Investasi, Kemitraan, Modal Usaha"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Deskripsi Utama Hero *</label>
                <textarea
                  rows={2}
                  value={draft.hero.subtitle}
                  onChange={(e) => setDraft({ ...draft, hero: { ...draft.hero, subtitle: e.target.value } })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="mb-2 text-xs font-bold text-slate-700">Gambar Utama Hero (Opsional)</p>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={draft.hero.imageUrl}
                  onChange={(e) => setDraft({ ...draft, hero: { ...draft.hero, imageUrl: e.target.value } })}
                  placeholder="URL gambar https://... atau unggah berkas di samping"
                  className="min-w-[240px] flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingField === 'hero' ? 'Mengunggah...' : 'Unggah Gambar'}
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp"
                    className="hidden"
                    disabled={uploadingField !== null}
                    onChange={(e) => {
                      void handleImageUpload('hero', e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
                {draft.hero.imageUrl && (
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, hero: { ...draft.hero, imageUrl: '' } })}
                    className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600"
                  >
                    Hapus
                  </button>
                )}
              </div>
              {draft.hero.imageUrl && (
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <img
                    src={draft.hero.imageUrl}
                    alt={draft.hero.imageAlt}
                    className="h-32 w-full rounded-xl border border-slate-200 bg-white object-cover"
                  />
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">Teks Alt Gambar Hero</label>
                    <input
                      type="text"
                      value={draft.hero.imageAlt}
                      onChange={(e) => setDraft({ ...draft, hero: { ...draft.hero, imageAlt: e.target.value } })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <ButtonConfigEditor
                title="Tombol Hero Utama"
                value={draft.hero.primaryButton}
                onChange={(primaryButton) => setDraft({ ...draft, hero: { ...draft.hero, primaryButton } })}
              />
              <ButtonConfigEditor
                title="Tombol Hero Kedua"
                value={draft.hero.secondaryButton}
                onChange={(secondaryButton) => setDraft({ ...draft, hero: { ...draft.hero, secondaryButton } })}
              />
              <ButtonConfigEditor
                title="Tombol Hero Ketiga"
                value={draft.hero.tertiaryButton}
                onChange={(tertiaryButton) => setDraft({ ...draft, hero: { ...draft.hero, tertiaryButton } })}
              />
            </div>

            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={draft.hero.showStats}
                  onChange={(e) => setDraft({ ...draft, hero: { ...draft.hero, showStats: e.target.checked } })}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                Tampilkan ringkasan angka statistik (otomatis dihitung dari data terverifikasi server)
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  value={draft.hero.statsLabels.capital}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      hero: { ...draft.hero, statsLabels: { ...draft.hero.statsLabels, capital: e.target.value } },
                    })
                  }
                  placeholder="Label Modal Terkelola"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={draft.hero.statsLabels.mitra}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      hero: { ...draft.hero, statsLabels: { ...draft.hero.statsLabels, mitra: e.target.value } },
                    })
                  }
                  placeholder="Label Mitra Aktif"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={draft.hero.statsLabels.targets}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      hero: { ...draft.hero, statsLabels: { ...draft.hero.statsLabels, targets: e.target.value } },
                    })
                  }
                  placeholder="Label Proyek Aktif"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={draft.floatingCta.visible}
                  onChange={(e) =>
                    setDraft({ ...draft, floatingCta: { ...draft.floatingCta, visible: e.target.checked } })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                Tampilkan tombol ajakan melayang saat menggulir
              </label>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <input
                  type="text"
                  value={draft.floatingCta.text}
                  onChange={(e) => setDraft({ ...draft, floatingCta: { ...draft.floatingCta, text: e.target.value } })}
                  placeholder="Teks samping tombol melayang"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
                <ButtonConfigEditor
                  title="Tombol Melayang"
                  value={draft.floatingCta.button}
                  onChange={(button) => setDraft({ ...draft, floatingCta: { ...draft.floatingCta, button } })}
                />
              </div>
            </div>
          </div>
        )}

        {/* 3. URUTAN & VISIBILITAS BAGIAN */}
        {activeTab === 'bagian' && (
          <div className="space-y-5">
            <p className="text-xs text-slate-600">
              Atur urutan tampil bagian di halaman publik dan pilih bagian mana yang ingin ditampilkan atau
              disembunyikan. Data transaksi dan laporan tidak pernah berubah.
            </p>
            <div className="space-y-2.5">
              {draft.sectionOrder.map((secId, idx) => {
                const info = PUBLIC_SECTION_LABELS[secId];
                const isVisible =
                  secId === 'features'
                    ? draft.features.visible
                    : secId === 'how-it-works'
                      ? draft.howItWorks.visible
                      : secId === 'live-feed'
                        ? draft.liveFeed.visible
                        : secId === 'faq'
                          ? draft.faq.visible
                          : secId === 'contact'
                            ? draft.contact.visible
                            : draft.cta.visible;

                const toggleVisible = () => {
                  setDraft((prev) => {
                    if (secId === 'features') return { ...prev, features: { ...prev.features, visible: !isVisible } };
                    if (secId === 'how-it-works')
                      return { ...prev, howItWorks: { ...prev.howItWorks, visible: !isVisible } };
                    if (secId === 'live-feed') return { ...prev, liveFeed: { ...prev.liveFeed, visible: !isVisible } };
                    if (secId === 'faq') return { ...prev, faq: { ...prev.faq, visible: !isVisible } };
                    if (secId === 'contact') return { ...prev, contact: { ...prev.contact, visible: !isVisible } };
                    return { ...prev, cta: { ...prev.cta, visible: !isVisible } };
                  });
                };

                return (
                  <div
                    key={secId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono-num flex h-7 w-7 items-center justify-center rounded-lg bg-white text-xs font-bold text-slate-600 shadow-xs">
                        {idx + 1}
                      </span>
                      <div>
                        <p className="text-sm font-bold text-slate-800">{info.label}</p>
                        <p className="text-xs text-slate-500">{info.desc}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={toggleVisible}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold ${
                          isVisible ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {isVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                        {isVisible ? 'Tampil' : 'Disembunyikan'}
                      </button>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => setDraft({ ...draft, sectionOrder: moveItem(draft.sectionOrder, idx, -1) })}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-indigo-400 disabled:opacity-40"
                        title="Naikkan"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draft.sectionOrder.length - 1}
                        onClick={() => setDraft({ ...draft, sectionOrder: moveItem(draft.sectionOrder, idx, 1) })}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-indigo-400 disabled:opacity-40"
                        title="Turunkan"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Banner CTA Editor */}
            <div className="space-y-4 border-t border-slate-100 pt-5">
              <h4 className="text-sm font-bold text-slate-800">Pengaturan Banner Ajakan Bertindak (CTA)</h4>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <input
                  type="text"
                  value={draft.cta.title}
                  onChange={(e) => setDraft({ ...draft, cta: { ...draft.cta, title: e.target.value } })}
                  placeholder="Judul CTA *"
                  className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
                <input
                  type="text"
                  value={draft.cta.subtitle}
                  onChange={(e) => setDraft({ ...draft, cta: { ...draft.cta, subtitle: e.target.value } })}
                  placeholder="Subjudul CTA"
                  className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>
              <ButtonConfigEditor
                title="Tombol Banner CTA"
                value={draft.cta.button}
                onChange={(button) => setDraft({ ...draft, cta: { ...draft.cta, button } })}
              />
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <input
                  type="text"
                  value={draft.cta.imageUrl}
                  onChange={(e) => setDraft({ ...draft, cta: { ...draft.cta, imageUrl: e.target.value } })}
                  placeholder="Gambar latar CTA (opsional, URL atau unggah)"
                  className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingField === 'cta' ? 'Mengunggah...' : 'Unggah Latar'}
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp"
                    className="hidden"
                    disabled={uploadingField !== null}
                    onChange={(e) => {
                      void handleImageUpload('cta', e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>
          </div>
        )}

        {/* 4. FITUR & CARA KERJA */}
        {activeTab === 'fitur' && (
          <div className="space-y-8">
            {/* Fitur Unggulan */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-base font-extrabold text-slate-800">Daftar Fitur Unggulan</h4>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      features: {
                        ...draft.features,
                        items: [
                          ...draft.features.items,
                          {
                            id: `feat-${Date.now()}`,
                            icon: 'check',
                            title: 'Fitur Baru',
                            description: 'Jelaskan manfaat fitur ini.',
                          },
                        ],
                      },
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white"
                >
                  <Plus className="h-3.5 w-3.5" /> Tambah Fitur
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <input
                  type="text"
                  value={draft.features.title}
                  onChange={(e) => setDraft({ ...draft, features: { ...draft.features, title: e.target.value } })}
                  placeholder="Judul bagian fitur *"
                  className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
                <input
                  type="text"
                  value={draft.features.subtitle}
                  onChange={(e) => setDraft({ ...draft, features: { ...draft.features, subtitle: e.target.value } })}
                  placeholder="Subjudul (opsional)"
                  className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="space-y-3">
                {draft.features.items.map((item, idx) => (
                  <div key={item.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                      <div className="md:col-span-3">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-500">Ikon</label>
                        <select
                          value={item.icon}
                          onChange={(e) => {
                            const items = [...draft.features.items];
                            items[idx] = { ...item, icon: e.target.value as PublicFeatureIcon };
                            setDraft({ ...draft, features: { ...draft.features, items } });
                          }}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                        >
                          {FEATURE_ICON_OPTIONS.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="md:col-span-4">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-500">Judul Fitur *</label>
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) => {
                            const items = [...draft.features.items];
                            items[idx] = { ...item, title: e.target.value };
                            setDraft({ ...draft, features: { ...draft.features, items } });
                          }}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                      <div className="md:col-span-5">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-500">Deskripsi</label>
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) => {
                            const items = [...draft.features.items];
                            items[idx] = { ...item, description: e.target.value };
                            setDraft({ ...draft, features: { ...draft.features, items } });
                          }}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                    </div>
                    <div className="mt-2.5 flex justify-end gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          setDraft({
                            ...draft,
                            features: { ...draft.features, items: moveItem(draft.features.items, idx, -1) },
                          })
                        }
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 disabled:opacity-40"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draft.features.items.length - 1}
                        onClick={() =>
                          setDraft({
                            ...draft,
                            features: { ...draft.features, items: moveItem(draft.features.items, idx, 1) },
                          })
                        }
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 disabled:opacity-40"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            features: { ...draft.features, items: draft.features.items.filter((_, i) => i !== idx) },
                          })
                        }
                        className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Cara Kerja */}
            <div className="space-y-4 border-t border-slate-100 pt-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-base font-extrabold text-slate-800">Langkah Cara Kerja</h4>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      howItWorks: {
                        ...draft.howItWorks,
                        steps: [
                          ...draft.howItWorks.steps,
                          {
                            id: `step-${Date.now()}`,
                            num: String(draft.howItWorks.steps.length + 1),
                            title: 'Langkah Baru',
                            description: 'Deskripsi singkat langkah.',
                          },
                        ],
                      },
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white"
                >
                  <Plus className="h-3.5 w-3.5" /> Tambah Langkah
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <input
                  type="text"
                  value={draft.howItWorks.title}
                  onChange={(e) => setDraft({ ...draft, howItWorks: { ...draft.howItWorks, title: e.target.value } })}
                  placeholder="Judul bagian Cara Kerja *"
                  className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
                <input
                  type="text"
                  value={draft.howItWorks.subtitle}
                  onChange={(e) =>
                    setDraft({ ...draft, howItWorks: { ...draft.howItWorks, subtitle: e.target.value } })
                  }
                  placeholder="Subjudul (opsional)"
                  className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="space-y-3">
                {draft.howItWorks.steps.map((step, idx) => (
                  <div key={step.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                      <div className="md:col-span-2">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-500">Nomor</label>
                        <input
                          type="text"
                          value={step.num}
                          onChange={(e) => {
                            const steps = [...draft.howItWorks.steps];
                            steps[idx] = { ...step, num: e.target.value };
                            setDraft({ ...draft, howItWorks: { ...draft.howItWorks, steps } });
                          }}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                      <div className="md:col-span-4">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-500">Judul Langkah *</label>
                        <input
                          type="text"
                          value={step.title}
                          onChange={(e) => {
                            const steps = [...draft.howItWorks.steps];
                            steps[idx] = { ...step, title: e.target.value };
                            setDraft({ ...draft, howItWorks: { ...draft.howItWorks, steps } });
                          }}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                      <div className="md:col-span-6">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-500">Deskripsi</label>
                        <input
                          type="text"
                          value={step.description}
                          onChange={(e) => {
                            const steps = [...draft.howItWorks.steps];
                            steps[idx] = { ...step, description: e.target.value };
                            setDraft({ ...draft, howItWorks: { ...draft.howItWorks, steps } });
                          }}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                    </div>
                    <div className="mt-2.5 flex justify-end gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          setDraft({
                            ...draft,
                            howItWorks: { ...draft.howItWorks, steps: moveItem(draft.howItWorks.steps, idx, -1) },
                          })
                        }
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 disabled:opacity-40"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draft.howItWorks.steps.length - 1}
                        onClick={() =>
                          setDraft({
                            ...draft,
                            howItWorks: { ...draft.howItWorks, steps: moveItem(draft.howItWorks.steps, idx, 1) },
                          })
                        }
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 disabled:opacity-40"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            howItWorks: {
                              ...draft.howItWorks,
                              steps: draft.howItWorks.steps.filter((_, i) => i !== idx),
                            },
                          })
                        }
                        className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 5. FAQ & AKTIVITAS */}
        {activeTab === 'faq' && (
          <div className="space-y-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-base font-extrabold text-slate-800">Daftar Pertanyaan Umum (FAQ)</h4>
                  <label className="mt-1 flex items-center gap-2 text-xs text-slate-600">
                    <input
                      type="checkbox"
                      checked={draft.faq.visible}
                      onChange={(e) => setDraft({ ...draft, faq: { ...draft.faq, visible: e.target.checked } })}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    Tampilkan sebagai bagian penuh di landing page
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      faq: {
                        ...draft.faq,
                        items: [
                          ...draft.faq.items,
                          { id: `faq-${Date.now()}`, question: 'Pertanyaan baru?', answer: 'Tuliskan jawaban di sini.' },
                        ],
                      },
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white"
                >
                  <Plus className="h-3.5 w-3.5" /> Tambah FAQ
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <input
                  type="text"
                  value={draft.faq.title}
                  onChange={(e) => setDraft({ ...draft, faq: { ...draft.faq, title: e.target.value } })}
                  placeholder="Judul bagian FAQ"
                  className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
                <input
                  type="text"
                  value={draft.faq.subtitle}
                  onChange={(e) => setDraft({ ...draft, faq: { ...draft.faq, subtitle: e.target.value } })}
                  placeholder="Subjudul FAQ"
                  className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="space-y-3">
                {draft.faq.items.map((item, idx) => (
                  <div key={item.id} className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <input
                      type="text"
                      value={item.question}
                      onChange={(e) => {
                        const items = [...draft.faq.items];
                        items[idx] = { ...item, question: e.target.value };
                        setDraft({ ...draft, faq: { ...draft.faq, items } });
                      }}
                      placeholder="Pertanyaan *"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
                    />
                    <textarea
                      rows={2}
                      value={item.answer}
                      onChange={(e) => {
                        const items = [...draft.faq.items];
                        items[idx] = { ...item, answer: e.target.value };
                        setDraft({ ...draft, faq: { ...draft.faq, items } });
                      }}
                      placeholder="Jawaban *"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    />
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          setDraft({ ...draft, faq: { ...draft.faq, items: moveItem(draft.faq.items, idx, -1) } })
                        }
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 disabled:opacity-40"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draft.faq.items.length - 1}
                        onClick={() =>
                          setDraft({ ...draft, faq: { ...draft.faq, items: moveItem(draft.faq.items, idx, 1) } })
                        }
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 disabled:opacity-40"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            faq: { ...draft.faq, items: draft.faq.items.filter((_, i) => i !== idx) },
                          })
                        }
                        className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-100 pt-5">
              <h4 className="text-sm font-extrabold text-slate-800">Teks Bagian Aktivitas Terkini</h4>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <input
                  type="text"
                  value={draft.liveFeed.title}
                  onChange={(e) => setDraft({ ...draft, liveFeed: { ...draft.liveFeed, title: e.target.value } })}
                  placeholder="Judul bagian aktivitas"
                  className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs"
                />
                <input
                  type="text"
                  value={draft.liveFeed.refreshLabel}
                  onChange={(e) =>
                    setDraft({ ...draft, liveFeed: { ...draft.liveFeed, refreshLabel: e.target.value } })
                  }
                  placeholder="Label tombol segarkan"
                  className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs"
                />
                <input
                  type="text"
                  value={draft.liveFeed.emptyText}
                  onChange={(e) => setDraft({ ...draft, liveFeed: { ...draft.liveFeed, emptyText: e.target.value } })}
                  placeholder="Pesan saat kosong"
                  className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs"
                />
              </div>
            </div>
          </div>
        )}

        {/* 6. KONTAK & NAVIGASI */}
        {activeTab === 'kontak' && (
          <div className="space-y-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 text-xs">
                <div>
                  <label className="flex items-center gap-2 font-bold text-indigo-950">
                    <input
                      type="checkbox"
                      checked={draft.contact.useCompanySettings}
                      onChange={(e) =>
                        setDraft({ ...draft, contact: { ...draft.contact, useCompanySettings: e.target.checked } })
                      }
                      className="h-4 w-4 rounded border-indigo-300 text-indigo-600"
                    />
                    Sinkronkan otomatis Email, Telepon, Alamat & Website dari Profil Perusahaan
                  </label>
                  <p className="mt-1 text-indigo-800">
                    Saat aktif, data dari menu Pengaturan ditampilkan langsung tanpa perlu mengisi ulang.
                  </p>
                </div>
                {canEditCompanySettings && (
                  <button
                    type="button"
                    onClick={onOpenCompanySettings}
                    className="rounded-xl border border-indigo-300 bg-white px-3 py-1.5 font-bold text-indigo-700 hover:bg-indigo-50"
                  >
                    Buka Pengaturan Perusahaan
                  </button>
                )}
              </div>

              <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={draft.contact.visible}
                  onChange={(e) => setDraft({ ...draft, contact: { ...draft.contact, visible: e.target.checked } })}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                Tampilkan bagian Kontak sebagai seksi penuh di landing page
              </label>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <input
                  type="text"
                  value={draft.contact.title}
                  onChange={(e) => setDraft({ ...draft, contact: { ...draft.contact, title: e.target.value } })}
                  placeholder="Judul bagian kontak"
                  className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
                <input
                  type="text"
                  value={draft.contact.subtitle}
                  onChange={(e) => setDraft({ ...draft, contact: { ...draft.contact, subtitle: e.target.value } })}
                  placeholder="Subjudul kontak"
                  className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                    Email {draft.contact.useCompanySettings ? '(tersinkron dari Pengaturan)' : ''}
                  </label>
                  <input
                    type="email"
                    disabled={draft.contact.useCompanySettings}
                    value={draft.contact.useCompanySettings ? companyProfile.email : draft.contact.email}
                    onChange={(e) => setDraft({ ...draft, contact: { ...draft.contact, email: e.target.value } })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                    Telepon {draft.contact.useCompanySettings ? '(tersinkron dari Pengaturan)' : ''}
                  </label>
                  <input
                    type="text"
                    disabled={draft.contact.useCompanySettings}
                    value={draft.contact.useCompanySettings ? companyProfile.phone : draft.contact.phone}
                    onChange={(e) => setDraft({ ...draft, contact: { ...draft.contact, phone: e.target.value } })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                    Alamat {draft.contact.useCompanySettings ? '(tersinkron dari Pengaturan)' : ''}
                  </label>
                  <input
                    type="text"
                    disabled={draft.contact.useCompanySettings}
                    value={draft.contact.useCompanySettings ? companyProfile.address : draft.contact.address}
                    onChange={(e) => setDraft({ ...draft, contact: { ...draft.contact, address: e.target.value } })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                    Website {draft.contact.useCompanySettings ? '(tersinkron dari Pengaturan)' : ''}
                  </label>
                  <input
                    type="text"
                    disabled={draft.contact.useCompanySettings}
                    value={draft.contact.useCompanySettings ? companyProfile.website : draft.contact.website}
                    onChange={(e) => setDraft({ ...draft, contact: { ...draft.contact, website: e.target.value } })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                    Nomor WhatsApp (opsional, contoh: 6281234567890)
                  </label>
                  <input
                    type="text"
                    value={draft.contact.whatsapp}
                    onChange={(e) => setDraft({ ...draft, contact: { ...draft.contact, whatsapp: e.target.value } })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500">Catatan Jam Layanan</label>
                  <input
                    type="text"
                    value={draft.contact.note}
                    onChange={(e) => setDraft({ ...draft, contact: { ...draft.contact, note: e.target.value } })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4 border-t border-slate-100 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-extrabold text-slate-800">Tautan Navigasi Atas (Navbar)</h4>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      navbar: {
                        ...draft.navbar,
                        links: [...draft.navbar.links, { id: `nav-${Date.now()}`, label: 'Menu Baru', href: '#faq' }],
                      },
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-indigo-400"
                >
                  <Plus className="h-3.5 w-3.5" /> Tambah Tautan
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <input
                  type="text"
                  value={draft.navbar.loginLabel}
                  onChange={(e) => setDraft({ ...draft, navbar: { ...draft.navbar, loginLabel: e.target.value } })}
                  placeholder="Label tombol Login"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={draft.navbar.registerLabel}
                  onChange={(e) => setDraft({ ...draft, navbar: { ...draft.navbar, registerLabel: e.target.value } })}
                  placeholder="Label tombol Daftar"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div className="space-y-2">
                {draft.navbar.links.map((ln, idx) => (
                  <div key={ln.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-2.5">
                    <input
                      type="text"
                      value={ln.label}
                      onChange={(e) => {
                        const links = [...draft.navbar.links];
                        links[idx] = { ...ln, label: e.target.value };
                        setDraft({ ...draft, navbar: { ...draft.navbar, links } });
                      }}
                      placeholder="Label"
                      className="min-w-[140px] flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={ln.href}
                      onChange={(e) => {
                        const links = [...draft.navbar.links];
                        links[idx] = { ...ln, href: e.target.value };
                        setDraft({ ...draft, navbar: { ...draft.navbar, links } });
                      }}
                      placeholder="#features atau https://..."
                      className="min-w-[180px] flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          navbar: { ...draft.navbar, links: draft.navbar.links.filter((_, i) => i !== idx) },
                        })
                      }
                      className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 7. FOOTER & KEBIJAKAN */}
        {activeTab === 'footer' && (
          <div className="space-y-7">
            <div className="space-y-4">
              <h4 className="text-base font-extrabold text-slate-800">Pengaturan Footer</h4>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">Deskripsi Singkat Footer</label>
                  <input
                    type="text"
                    value={draft.footer.description}
                    onChange={(e) => setDraft({ ...draft, footer: { ...draft.footer, description: e.target.value } })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">Teks Hak Cipta *</label>
                  <input
                    type="text"
                    value={draft.footer.copyright}
                    onChange={(e) => setDraft({ ...draft, footer: { ...draft.footer, copyright: e.target.value } })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={draft.footer.showBackToTop}
                  onChange={(e) => setDraft({ ...draft, footer: { ...draft.footer, showBackToTop: e.target.checked } })}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                Tampilkan tombol "Kembali ke Atas"
              </label>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                {draft.footer.groups.map((grp, gIdx) => (
                  <div key={grp.id} className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={grp.title}
                        onChange={(e) => {
                          const groups = [...draft.footer.groups];
                          groups[gIdx] = { ...grp, title: e.target.value };
                          setDraft({ ...draft, footer: { ...draft.footer, groups } });
                        }}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const groups = [...draft.footer.groups];
                          groups[gIdx] = {
                            ...grp,
                            links: [
                              ...grp.links,
                              { id: `fl-${Date.now()}`, label: 'Tautan', kind: 'modal', target: 'privacy' },
                            ],
                          };
                          setDraft({ ...draft, footer: { ...draft.footer, groups } });
                        }}
                        className="shrink-0 rounded-lg bg-indigo-600 p-1.5 text-white"
                        title="Tambah tautan"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {grp.links.map((ln, lIdx) => (
                      <div key={ln.id} className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-2.5">
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={ln.label}
                            onChange={(e) => {
                              const groups = [...draft.footer.groups];
                              const links = [...grp.links];
                              links[lIdx] = { ...ln, label: e.target.value };
                              groups[gIdx] = { ...grp, links };
                              setDraft({ ...draft, footer: { ...draft.footer, groups } });
                            }}
                            placeholder="Label"
                            className="flex-1 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const groups = [...draft.footer.groups];
                              groups[gIdx] = { ...grp, links: grp.links.filter((_, i) => i !== lIdx) };
                              setDraft({ ...draft, footer: { ...draft.footer, groups } });
                            }}
                            className="rounded-lg p-1 text-rose-500 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <select
                          value={ln.kind}
                          onChange={(e) => {
                            const kind = e.target.value as 'anchor' | 'external' | 'modal';
                            const groups = [...draft.footer.groups];
                            const links = [...grp.links];
                            links[lIdx] = {
                              ...ln,
                              kind,
                              target: kind === 'modal' ? 'privacy' : kind === 'anchor' ? '#features' : 'https://',
                            };
                            groups[gIdx] = { ...grp, links };
                            setDraft({ ...draft, footer: { ...draft.footer, groups } });
                          }}
                          className="w-full rounded-lg border border-slate-200 px-2 py-1 text-[11px]"
                        >
                          <option value="modal">Halaman Kebijakan (Modal)</option>
                          <option value="anchor">Bagian Halaman (#id)</option>
                          <option value="external">Tautan URL (https://)</option>
                        </select>
                        {ln.kind === 'modal' ? (
                          <select
                            value={ln.target}
                            onChange={(e) => {
                              const groups = [...draft.footer.groups];
                              const links = [...grp.links];
                              links[lIdx] = { ...ln, target: e.target.value };
                              groups[gIdx] = { ...grp, links };
                              setDraft({ ...draft, footer: { ...draft.footer, groups } });
                            }}
                            className="w-full rounded-lg border border-slate-200 px-2 py-1 text-[11px]"
                          >
                            {POLICY_KEYS.map((k) => (
                              <option key={k} value={k}>
                                {PUBLIC_POLICY_LABELS[k]}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={ln.target}
                            onChange={(e) => {
                              const groups = [...draft.footer.groups];
                              const links = [...grp.links];
                              links[lIdx] = { ...ln, target: e.target.value };
                              groups[gIdx] = { ...grp, links };
                              setDraft({ ...draft, footer: { ...draft.footer, groups } });
                            }}
                            className="w-full rounded-lg border border-slate-200 px-2 py-1 text-[11px]"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>

            {/* Editor Halaman Kebijakan & Informasi */}
            <div className="space-y-4 border-t border-slate-100 pt-6">
              <h4 className="text-base font-extrabold text-slate-800">Halaman Kebijakan & Informasi</h4>
              <div className="flex flex-wrap gap-2">
                {POLICY_KEYS.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActivePolicyKey(key)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                      activePolicyKey === key
                        ? 'bg-indigo-600 text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-600 hover:border-indigo-300'
                    }`}
                  >
                    {PUBLIC_POLICY_LABELS[key]}
                  </button>
                ))}
              </div>
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">Judul Modal / Halaman *</label>
                  <input
                    type="text"
                    value={draft.policies[activePolicyKey].title}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        policies: {
                          ...draft.policies,
                          [activePolicyKey]: { ...draft.policies[activePolicyKey], title: e.target.value },
                        },
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">Isi Kebijakan / Informasi *</label>
                  <textarea
                    rows={6}
                    value={draft.policies[activePolicyKey].body}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        policies: {
                          ...draft.policies,
                          [activePolicyKey]: { ...draft.policies[activePolicyKey], body: e.target.value },
                        },
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 8. RIWAYAT VERSI */}
        {activeTab === 'riwayat' && (
          <div className="space-y-4">
            <p className="text-xs text-slate-600">
              Setiap publikasi tersimpan sebagai riwayat di MySQL. Anda dapat memulihkan versi sebelumnya ke{' '}
              <strong>Draf</strong> untuk ditinjau dahulu, atau <strong>Pulihkan & Terbitkan</strong> langsung.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-bold">Versi</th>
                    <th className="px-4 py-3 font-bold">Status</th>
                    <th className="px-4 py-3 font-bold">Ringkasan Perubahan</th>
                    <th className="px-4 py-3 font-bold">Oleh</th>
                    <th className="px-4 py-3 font-bold">Waktu</th>
                    <th className="px-4 py-3 font-bold">Tindakan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {versions.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50/70">
                      <td className="font-mono-num px-4 py-3 font-bold text-slate-800">v{v.versionNumber}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-semibold ${
                            v.versionNumber === publishedVersion
                              ? 'bg-emerald-100 text-emerald-800'
                              : v.status === 'restored'
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {v.versionNumber === publishedVersion
                            ? 'Aktif'
                            : v.status === 'restored'
                              ? 'Dipulihkan'
                              : 'Riwayat'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{v.summary}</td>
                      <td className="px-4 py-3 text-slate-500">{v.createdBy}</td>
                      <td className="font-mono-num px-4 py-3 text-slate-500">{v.createdAt}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => setRestoreConfirm({ version: v, publishImmediately: false })}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:border-indigo-400"
                          >
                            <RotateCcw className="h-3 w-3" /> Ke Draf
                          </button>
                          {v.versionNumber !== publishedVersion && (
                            <button
                              type="button"
                              onClick={() => setRestoreConfirm({ version: v, publishImmediately: true })}
                              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 font-semibold text-white hover:bg-indigo-700"
                            >
                              <Send className="h-3 w-3" /> Pulihkan & Terbitkan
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
        )}
      </div>

      {/* Preview Overlay (Desktop & Mobile) */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-slate-900/90 backdrop-blur-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 bg-slate-900 px-5 py-3 text-white">
            <div className="flex items-center gap-3">
              <span className="text-sm font-bold">Pratinjau Draf Halaman Publik</span>
              <div className="flex rounded-xl bg-slate-800 p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 font-semibold ${
                    previewDevice === 'desktop' ? 'bg-indigo-600 text-white' : 'text-slate-300'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" /> Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 font-semibold ${
                    previewDevice === 'mobile' ? 'bg-indigo-600 text-white' : 'text-slate-300'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" /> Ponsel
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPreviewOpen(false);
                  handleOpenPublishModal();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
              >
                <Send className="h-3.5 w-3.5" /> Terbitkan Sekarang
              </button>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-600 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                <X className="h-4 w-4" /> Tutup
              </button>
            </div>
          </div>

          <div className="custom-scrollbar flex-1 overflow-y-auto p-4 sm:p-6">
            <div
              className={`mx-auto overflow-hidden rounded-2xl bg-white shadow-2xl transition-all ${
                previewDevice === 'mobile' ? 'w-[390px] max-w-full border-[8px] border-slate-800' : 'w-full max-w-[1280px]'
              }`}
            >
              <LandingPage
                totalCapital={totalCapital}
                activeMitra={activeMitra}
                activeTargets={activeTargets}
                activities={recentActivities}
                isOnline={isOnline}
                authStatus={null}
                content={draft}
                companyProfile={companyProfile}
                previewMode
                previewMobile={previewDevice === 'mobile'}
                onRefreshPublic={async () => undefined}
                onLogin={async () => ({ ok: false, message: 'Dinonaktifkan saat pratinjau.' })}
                onRegisterUser={async () => ({ ok: false, message: 'Dinonaktifkan saat pratinjau.' })}
                onNotify={onNotify}
              />
            </div>
          </div>
        </div>
      )}

      {/* Publish Confirmation Modal */}
      <ModalDialog
        open={publishModalOpen}
        title="Terbitkan Konten Halaman Publik"
        onClose={() => setPublishModalOpen(false)}
        maxWidth="max-w-md"
      >
        <div className="space-y-4 text-xs text-slate-600">
          <p>
            Konten draf saat ini akan diterbitkan sebagai versi <strong>v{publishedVersion + 1}</strong> dan langsung
            terlihat oleh seluruh pengunjung halaman publik.
          </p>
          <div>
            <label className="mb-1 block font-bold text-slate-700">Catatan Perubahan (Opsional)</label>
            <input
              type="text"
              value={publishSummary}
              onChange={(e) => setPublishSummary(e.target.value)}
              placeholder="Contoh: Perbarui judul hero, logo baru, dan FAQ"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPublishModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={publishing}
              onClick={() => void handleConfirmPublish()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" /> {publishing ? 'Menerbitkan...' : 'Terbitkan'}
            </button>
          </div>
        </div>
      </ModalDialog>

      {/* Restore Version Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(restoreConfirm)}
        title={
          restoreConfirm?.publishImmediately
            ? `Pulihkan & Terbitkan Versi v${restoreConfirm.version.versionNumber}?`
            : `Pulihkan Versi v${restoreConfirm?.version.versionNumber} ke Draf?`
        }
        description={
          restoreConfirm?.publishImmediately
            ? 'Versi ini akan langsung menjadi konten aktif di halaman publik dan tercatat sebagai versi baru dalam riwayat.'
            : 'Isi draf editor saat ini akan diganti dengan versi riwayat terpilih tanpa mengubah halaman publik sebelum Anda menerbitkannya.'
        }
        confirmLabel={restoreConfirm?.publishImmediately ? 'Pulihkan & Terbitkan' : 'Pulihkan ke Draf'}
        danger={false}
        onCancel={() => setRestoreConfirm(null)}
        onConfirm={() => void handleConfirmRestore()}
      />
    </div>
  );
}
