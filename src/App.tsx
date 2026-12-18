import { useCallback, useEffect, useState } from 'react';
import { ForcePasswordChangeModal } from './components/auth/ForcePasswordChangeModal';
import { ToastStack } from './components/common/FeedbackUI';
import { SyncQueueModal } from './components/common/SyncQueueModal';
import { DashboardOverviewView } from './components/dashboard/DashboardOverviewView';
import { KatalogView, ManageTargetsView } from './components/dashboard/KatalogAndTargetsView';
import { DokumenView, LapakView, LaporanView } from './components/dashboard/LapakDokumenLaporanView';
import { ManajemenUserView, OperasionalView, RekapMitraView } from './components/dashboard/MitraOpsUsersView';
import { KepemilikanView, SetoranView } from './components/dashboard/SetoranAndKepemilikanView';
import { PublicContentView } from './components/dashboard/PublicContentView';
import { PengaturanView, ProfilView } from './components/dashboard/SettingsAndProfileView';
import { AccessDeniedView, DashboardShell } from './components/layout/DashboardShell';
import { LandingPage } from './components/public/LandingPage';
import { canAccessMenu, hasPermission } from './config/roles';
import { DEFAULT_PUBLIC_CONTENT } from './data/defaultPublicContent';
import { DEV_APP_DATA } from './data/devSeed';
import {
  ApiError,
  apiApproveUser,
  apiChangePassword,
  apiCreateDeposit,
  apiCreateMitra,
  apiCreatePasarUangProfit,
  apiCreateReport,
  apiDeleteDocument,
  apiDeleteMitra,
  apiDeleteOpportunity,
  apiDeleteProduct,
  apiDeleteReport,
  apiDeleteTarget,
  apiDeleteUser,
  apiDisable2FA,
  apiDownloadDocument,
  apiLinkTargetOpportunity,
  apiPayOperational,
  apiResetDevSeed,
  apiReverseDeposit,
  apiReverseOperational,
  apiSaveOperational,
  apiSaveOpportunity,
  apiSaveProduct,
  apiSaveTarget,
  apiSaveUser,
  apiSetup2FA,
  apiUpdateAlokasi,
  apiUpdateProfile,
  apiUpdateSettings,
  apiUploadDocument,
  apiVerify2FA,
  apiVerifyDeposit,
  apiVerifyMitra,
  fetchAuthStatus,
  fetchBootstrapData,
  fetchPublicContent,
  fetchPublicSummary,
  loginUser,
  logoutUser,
  registerPublicUser,
  replayQueuedRequest,
  setAuthToken,
  type AuthStatusResponse,
  type PublicSummaryResponse,
} from './lib/api';
import {
  createQueueIds,
  enqueueOfflineMutation,
  listOfflineQueue,
  loadCachedSnapshot,
  removeOfflineQueueItem,
  saveCachedSnapshot,
  updateOfflineQueueItem,
  type OfflineQueueItem,
} from './lib/offlineDb';
import type { MenuKey, MikAppData, PublicContentResponse, ToastNotice, UserAccount } from './types/mik';

const EMPTY_APP_DATA: MikAppData = {
  users: [],
  targets: [],
  deposits: [],
  mitra: [],
  operational: [],
  opportunities: [],
  products: [],
  documents: [],
  reports: [],
  pasarUangKeuntungan: [],
  settings: DEV_APP_DATA.settings,
  auditLogs: [],
};

export default function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [publicSummary, setPublicSummary] = useState<PublicSummaryResponse>({
    dbConnected: false,
    totalCapital: 0,
    activeMitra: 0,
    activeTargets: 0,
    recentActivities: [],
  });
  const [publicContentState, setPublicContentState] = useState<PublicContentResponse>({
    content: DEFAULT_PUBLIC_CONTENT,
    publishedVersion: 0,
    publishedAt: null,
    companyProfile: {
      companyName: DEV_APP_DATA.settings.companyName,
      email: DEV_APP_DATA.settings.email,
      phone: DEV_APP_DATA.settings.phone,
      address: DEV_APP_DATA.settings.address,
      website: DEV_APP_DATA.settings.website,
    },
  });

  const [authUser, setAuthUser] = useState<UserAccount | null>(null);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [currentMenu, setCurrentMenu] = useState<MenuKey>('dashboard');
  const [quickFormHint, setQuickFormHint] = useState<string | undefined>(undefined);
  const [passwordModalTrigger, setPasswordModalTrigger] = useState(0);

  const [data, setData] = useState<MikAppData>(EMPTY_APP_DATA);
  const [notices, setNotices] = useState<ToastNotice[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueItem[]>([]);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const notify = useCallback((message: string, type: ToastNotice['type'] = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setNotices((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setNotices((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissNotice = useCallback((id: string) => {
    setNotices((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const reloadQueueState = useCallback(async (userId: string) => {
    const items = await listOfflineQueue(userId);
    setOfflineQueue(items);
  }, []);

  const loadPublicData = useCallback(async () => {
    const [cachedPublic, cachedContent] = await Promise.all([
      loadCachedSnapshot<PublicSummaryResponse>('public:summary'),
      loadCachedSnapshot<PublicContentResponse>('public:content'),
    ]);
    if (!navigator.onLine) {
      if (cachedPublic) setPublicSummary(cachedPublic.data);
      if (cachedContent) setPublicContentState(cachedContent.data);
    }
    try {
      const [status, summary, publishedContent] = await Promise.all([
        fetchAuthStatus(),
        fetchPublicSummary(),
        fetchPublicContent().catch(() => null),
      ]);
      setAuthStatus(status);
      setPublicSummary(summary);
      await saveCachedSnapshot('public:summary', summary);
      if (publishedContent && publishedContent.content) {
        setPublicContentState(publishedContent);
        await saveCachedSnapshot('public:content', publishedContent);
      } else if (cachedContent) {
        setPublicContentState(cachedContent.data);
      }
    } catch {
      if (cachedPublic) {
        setPublicSummary(cachedPublic.data);
      }
      if (cachedContent) {
        setPublicContentState(cachedContent.data);
      }
    }
  }, []);

  useEffect(() => {
    void loadPublicData();
  }, [loadPublicData]);

  const handleSessionLost = useCallback(() => {
    setAuthToken(null);
    setAuthUser(null);
    setMustChangePassword(false);
    setData(EMPTY_APP_DATA);
    setOfflineQueue([]);
  }, []);

  const refreshAppData = useCallback(
    async (explicitUserId?: string) => {
      const targetUserId = explicitUserId || (authUser ? String(authUser.id) : '');
      try {
        const fresh = await fetchBootstrapData();
        setData(fresh);
        if (targetUserId) {
          await saveCachedSnapshot(`user:${targetUserId}`, fresh);
        }
        setAuthUser((prev) => {
          if (!prev) return prev;
          const matched = fresh.users.find((u) => String(u.id) === String(prev.id));
          return matched ? { ...prev, ...matched } : prev;
        });
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          handleSessionLost();
          notify('Sesi berakhir atau telah dicabut. Silakan login kembali.', 'warning');
          return;
        }
        if (err instanceof ApiError && err.code === 'PASSWORD_CHANGE_REQUIRED') {
          setMustChangePassword(true);
          return;
        }
        if (targetUserId) {
          const cached = await loadCachedSnapshot<MikAppData>(`user:${targetUserId}`);
          if (cached) {
            setData(cached.data);
            notify('Menampilkan data cache lokal IndexedDB.', 'info');
            return;
          }
        }
        notify(err instanceof Error ? err.message : 'Gagal memuat data dari server.', 'error');
      }
    },
    [authUser, handleSessionLost, notify],
  );

  const syncSingleOrAll = useCallback(
    async (onlyId?: string) => {
      if (!authUser || !navigator.onLine) return;
      const userId = String(authUser.id);
      const currentItems = await listOfflineQueue(userId);
      const candidates = onlyId
        ? currentItems.filter((i) => i.id === onlyId && i.status !== 'conflict')
        : currentItems.filter((i) => i.status === 'pending' || i.status === 'failed');

      if (candidates.length === 0) return;

      setIsSyncing(true);
      let syncedCount = 0;
      let conflictCount = 0;
      let failedCount = 0;

      for (const item of candidates) {
        await updateOfflineQueueItem({ ...item, status: 'syncing' });
        await reloadQueueState(userId);

        try {
          await replayQueuedRequest(item.method, item.url, item.body);
          await removeOfflineQueueItem(item.id);
          syncedCount += 1;
        } catch (err) {
          if (err instanceof ApiError) {
            if (err.status === 401) {
              await updateOfflineQueueItem({
                ...item,
                status: 'failed',
                attempts: item.attempts + 1,
                errorMessage: 'Sesi berakhir saat sinkronisasi. Login ulang lalu coba lagi.',
              });
              setIsSyncing(false);
              handleSessionLost();
              notify('Sesi berakhir saat menyinkronkan antrean. Silakan login kembali.', 'warning');
              return;
            }
            if (err.status === 409 || err.status === 404 || err.status === 400) {
              conflictCount += 1;
              await updateOfflineQueueItem({
                ...item,
                status: 'conflict',
                attempts: item.attempts + 1,
                errorMessage: err.message,
              });
            } else {
              failedCount += 1;
              await updateOfflineQueueItem({
                ...item,
                status: 'failed',
                attempts: item.attempts + 1,
                errorMessage: err.message,
              });
            }
          } else {
            failedCount += 1;
            await updateOfflineQueueItem({
              ...item,
              status: 'failed',
              attempts: item.attempts + 1,
              errorMessage: 'Koneksi ke server terputus saat mencoba menyinkronkan.',
            });
          }
        }
      }

      await reloadQueueState(userId);
      setIsSyncing(false);

      if (syncedCount > 0) {
        await refreshAppData(userId);
      }
      if (conflictCount > 0) {
        notify(`${conflictCount} perubahan mengalami konflik data dan menunggu tinjauan Anda.`, 'warning');
      } else if (failedCount > 0) {
        notify(`${failedCount} antrean gagal disinkronkan. Buka menu antrean untuk mencoba ulang.`, 'error');
      } else if (syncedCount > 0) {
        notify(`${syncedCount} perubahan offline berhasil disinkronkan ke server.`, 'success');
      }
    },
    [authUser, handleSessionLost, notify, refreshAppData, reloadQueueState],
  );

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      if (authUser) {
        void syncSingleOrAll();
      }
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [authUser, syncSingleOrAll]);

  // Direct online-only mutation (e.g. profile, password, 2FA, user admin, file upload)
  const runOnlineMutation = useCallback(
    async (action: () => Promise<void>, successMessage: string) => {
      if (!isOnline) {
        notify('Tindakan ini memerlukan koneksi internet aktif ke server.', 'warning');
        return;
      }
      try {
        await action();
        await refreshAppData();
        notify(successMessage, 'success');
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          handleSessionLost();
          notify('Sesi Anda telah berakhir. Silakan login kembali.', 'warning');
        } else {
          notify(err instanceof Error ? err.message : 'Operasi gagal diproses server.', 'error');
        }
      }
    },
    [handleSessionLost, isOnline, notify, refreshAppData],
  );

  // Offline-capable mutation with IndexedDB queue + idempotencyKey + optimistic local state (never marks verified!)
  const runQueueableMutation = useCallback(
    async (options: {
      onlineAction: (idempotencyKey: string) => Promise<void>;
      queueSpec: Omit<OfflineQueueItem, 'id' | 'idempotencyKey' | 'userId' | 'status' | 'attempts' | 'createdAt'>;
      optimisticUpdate?: (prev: MikAppData, tempId: string) => MikAppData;
      successOnlineMessage: string;
      successOfflineMessage: string;
    }) => {
      if (!authUser) return;
      const userId = String(authUser.id);
      const { idempotencyKey } = createQueueIds(options.queueSpec.entity);

      const enqueueLocally = async () => {
        const queued = await enqueueOfflineMutation({
          ...options.queueSpec,
          userId,
          idempotencyKey,
        });
        if (options.optimisticUpdate) {
          setData((prev) => {
            const next = options.optimisticUpdate!(prev, queued.id);
            void saveCachedSnapshot(`user:${userId}`, next);
            return next;
          });
        }
        await reloadQueueState(userId);
        notify(options.successOfflineMessage, 'info');
      };

      if (!navigator.onLine) {
        await enqueueLocally();
        return;
      }

      try {
        await options.onlineAction(idempotencyKey);
        await refreshAppData(userId);
        notify(options.successOnlineMessage, 'success');
      } catch (err) {
        if (err instanceof ApiError) {
          if (err.status === 401) {
            handleSessionLost();
            notify('Sesi Anda telah berakhir. Silakan login kembali.', 'warning');
          } else {
            notify(err.message, 'error');
          }
          return;
        }
        // Network error while attempting request -> queue cleanly offline
        await enqueueLocally();
      }
    },
    [authUser, handleSessionLost, notify, refreshAppData, reloadQueueState],
  );

  const handleLogin = async (payload: { identifier: string; password: string; totpCode?: string }) => {
    if (!navigator.onLine) {
      return { ok: false, message: 'Login baru memerlukan koneksi online ke server autentikasi.' };
    }
    try {
      const res = await loginUser(payload);
      if (res.requires2FA) {
        return { ok: false, requires2FA: true, message: res.message || 'Masukkan kode 2FA 6 digit.' };
      }
      if (!res.token || !res.user) {
        return { ok: false, message: res.message || 'Login gagal.' };
      }
      const needsPwRotate = Boolean(res.mustChangePassword);
      setAuthToken(res.token);
      setAuthUser(res.user);
      setMustChangePassword(needsPwRotate);
      setCurrentMenu('dashboard');
      const uid = String(res.user.id);
      if (needsPwRotate) {
        notify('Login pertama berhasil. Wajib ganti kata sandi awal sebelum melanjutkan.', 'warning');
        return { ok: true, message: 'Wajib ganti kata sandi awal.' };
      }
      await refreshAppData(uid);
      await reloadQueueState(uid);
      notify(`Selamat datang, ${res.user.name}.`, 'success');
      return { ok: true, message: 'Login berhasil.' };
    } catch (err) {
      if (err instanceof ApiError && err.status === 401 && payload.totpCode) {
        return { ok: false, requires2FA: true, message: err.message };
      }
      return { ok: false, message: err instanceof Error ? err.message : 'Login gagal.' };
    }
  };

  const handleRegisterUser = async (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
    role: 'investor' | 'mitra';
  }) => {
    try {
      const res = await registerPublicUser(payload);
      return { ok: true, message: res.message };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Pendaftaran gagal.' };
    }
  };

  const handleLogout = async () => {
    try {
      if (navigator.onLine) await logoutUser();
    } catch {
      // Ignore logout network error
    }
    handleSessionLost();
    await loadPublicData();
    notify('Anda telah keluar dan sesi telah dicabut.', 'info');
  };

  const handleNavigate = (menu: MenuKey, formHint?: string) => {
    setCurrentMenu(menu);
    setQuickFormHint(formHint);
  };

  const currentRole = authUser?.role || 'investor';
  const pendingSyncCount = offlineQueue.filter((q) => q.status === 'pending' || q.status === 'syncing').length;
  const conflictSyncCount = offlineQueue.filter((q) => q.status === 'conflict' || q.status === 'failed').length;

  const renderActiveDashboardView = () => {
    if (!authUser) return null;
    if (!canAccessMenu(currentRole, currentMenu)) {
      return <AccessDeniedView onBack={() => setCurrentMenu('dashboard')} />;
    }

    switch (currentMenu) {
      case 'dashboard':
        return <DashboardOverviewView data={data} onNavigate={handleNavigate} onNotify={notify} />;

      case 'katalog':
        return (
          <KatalogView
            data={data}
            role={currentRole}
            onSaveOpportunity={(opp, editId) =>
              void runQueueableMutation({
                onlineAction: () => apiSaveOpportunity(opp, editId).then(() => undefined),
                queueSpec: {
                  entity: 'opportunity',
                  label: `${editId ? 'Update' : 'Tambah'} peluang: ${opp.title}`,
                  method: editId ? 'PUT' : 'POST',
                  url: editId ? `/api/opportunities/${editId}` : '/api/opportunities',
                  body: opp as unknown as Record<string, unknown>,
                },
                successOnlineMessage: editId
                  ? 'Peluang bisnis berhasil diupdate.'
                  : 'Peluang bisnis berhasil ditambahkan.',
                successOfflineMessage: 'Perubahan peluang bisnis disimpan ke antrean offline.',
              })
            }
            onDeleteOpportunity={(id) =>
              void runQueueableMutation({
                onlineAction: () => apiDeleteOpportunity(id).then(() => undefined),
                queueSpec: {
                  entity: 'delete',
                  label: `Hapus peluang bisnis (${id})`,
                  method: 'DELETE',
                  url: `/api/opportunities/${id}`,
                },
                successOnlineMessage: 'Peluang bisnis dihapus.',
                successOfflineMessage: 'Penghapusan peluang masuk antrean sinkronisasi offline.',
              })
            }
          />
        );

      case 'manage-targets':
        return (
          <ManageTargetsView
            data={data}
            role={currentRole}
            initialOpenCreate={quickFormHint === 'target'}
            onSaveTarget={(target, editId) => {
              setQuickFormHint(undefined);
              void runQueueableMutation({
                onlineAction: () => apiSaveTarget(target, editId).then(() => undefined),
                queueSpec: {
                  entity: 'target',
                  label: `${editId ? 'Update' : 'Tambah'} target: ${target.name}`,
                  method: editId ? 'PUT' : 'POST',
                  url: editId ? `/api/targets/${editId}` : '/api/targets',
                  body: target as unknown as Record<string, unknown>,
                },
                successOnlineMessage: editId ? 'Target berhasil diperbarui.' : 'Target berhasil ditambahkan.',
                successOfflineMessage: 'Perubahan target disimpan ke antrean sinkronisasi offline.',
              });
            }}
            onUpdateAlokasi={(targetId, amount) =>
              void runQueueableMutation({
                onlineAction: () => apiUpdateAlokasi(targetId, amount).then(() => undefined),
                queueSpec: {
                  entity: 'alokasi',
                  label: `Update alokasi pasar uang target ${targetId}`,
                  method: 'PUT',
                  url: `/api/targets/${targetId}/alokasi`,
                  body: { amount },
                },
                successOnlineMessage: 'Alokasi pasar uang berhasil disimpan.',
                successOfflineMessage: 'Alokasi pasar uang disimpan ke antrean offline.',
              })
            }
            onLinkOpportunity={(targetId, oppId) =>
              void runQueueableMutation({
                onlineAction: () => apiLinkTargetOpportunity(targetId, oppId).then(() => undefined),
                queueSpec: {
                  entity: 'link-opportunity',
                  label: `Tautkan target ${targetId} ke peluang`,
                  method: 'PUT',
                  url: `/api/targets/${targetId}/link-opportunity`,
                  body: { opportunityId: oppId },
                },
                successOnlineMessage: 'Target berhasil di-link ke peluang bisnis.',
                successOfflineMessage: 'Tautan peluang disimpan ke antrean offline.',
              })
            }
            onDeleteTarget={(id) =>
              void runQueueableMutation({
                onlineAction: () => apiDeleteTarget(id).then(() => undefined),
                queueSpec: {
                  entity: 'delete',
                  label: `Hapus target investasi (${id})`,
                  method: 'DELETE',
                  url: `/api/targets/${id}`,
                },
                successOnlineMessage: 'Target dihapus.',
                successOfflineMessage: 'Penghapusan target masuk antrean offline.',
              })
            }
          />
        );

      case 'setoran':
        return (
          <SetoranView
            data={data}
            role={currentRole}
            initialFormMode={quickFormHint === 'deposit' ? 'modal' : null}
            onAddDeposit={(payload) => {
              setQuickFormHint(undefined);
              return runQueueableMutation({
                onlineAction: (idemKey) =>
                  apiCreateDeposit({ ...payload, idempotencyKey: idemKey }).then(() => undefined),
                queueSpec: {
                  entity: 'deposit',
                  label: `${payload.type === 'modal' ? 'Setoran Modal' : 'Dividen'} ${payload.investor} (${payload.amount.toLocaleString('id-ID')})`,
                  method: 'POST',
                  url: '/api/deposits',
                  body: payload as unknown as Record<string, unknown>,
                },
                optimisticUpdate: (prev, tempId) => ({
                  ...prev,
                  deposits: [
                    {
                      id: tempId,
                      targetId: payload.targetId,
                      date: new Date().toISOString().split('T')[0],
                      investor: payload.investor,
                      amount: payload.amount,
                      note: payload.note,
                      type: payload.type,
                      status: 'offline-pending',
                    },
                    ...prev.deposits,
                  ],
                }),
                successOnlineMessage: `${payload.type === 'modal' ? 'Setoran' : 'Dividen'} tercatat dengan status pending verifikasi.`,
                successOfflineMessage:
                  'Transaksi disimpan ke antrean offline (belum diverifikasi hingga server memvalidasi).',
              });
            }}
            onVerifyDeposit={(id) =>
              runQueueableMutation({
                onlineAction: () => apiVerifyDeposit(id).then(() => undefined),
                queueSpec: {
                  entity: 'verify-deposit',
                  label: `Verifikasi transaksi (${id})`,
                  method: 'POST',
                  url: `/api/deposits/${id}/verify`,
                },
                successOnlineMessage: 'Transaksi berhasil diverifikasi.',
                successOfflineMessage: 'Permintaan verifikasi masuk antrean sinkronisasi offline.',
              })
            }
            onReverseDeposit={(id, reason) =>
              runQueueableMutation({
                onlineAction: () => apiReverseDeposit(id, reason).then(() => undefined),
                queueSpec: {
                  entity: 'reverse-deposit',
                  label: `Koreksi / Reversal transaksi (${id})`,
                  method: 'POST',
                  url: `/api/deposits/${id}/reverse`,
                  body: { reason },
                },
                successOnlineMessage: 'Koreksi / reversal transaksi tercatat di audit log.',
                successOfflineMessage: 'Permintaan reversal masuk antrean offline (menunggu validasi server).',
              })
            }
            onAddPasarUangProfit={async ({ targetId, date, amount, note }) => {
              if (!navigator.onLine) {
                return {
                  ok: false,
                  message: 'Pencatatan keuntungan pasar uang memerlukan koneksi online untuk validasi batas 30% di server.',
                };
              }
              try {
                await apiCreatePasarUangProfit({ targetId, date, amount, note });
                await refreshAppData();
                notify('Keuntungan pasar uang berhasil dicatat.', 'success');
                return { ok: true, message: 'OK' };
              } catch (err) {
                return {
                  ok: false,
                  message: err instanceof Error ? err.message : 'Gagal mencatat keuntungan pasar uang.',
                };
              }
            }}
          />
        );

      case 'kepemilikan':
        return <KepemilikanView data={data} onNotify={notify} />;

      case 'rekap':
        return (
          <RekapMitraView
            data={data}
            role={currentRole}
            initialOpenCreate={quickFormHint === 'mitra'}
            onAddMitra={(payload) => {
              setQuickFormHint(undefined);
              void runQueueableMutation({
                onlineAction: () => apiCreateMitra(payload).then(() => undefined),
                queueSpec: {
                  entity: 'mitra',
                  label: `Tambah mitra: ${payload.name}`,
                  method: 'POST',
                  url: '/api/mitra',
                  body: payload as unknown as Record<string, unknown>,
                },
                successOnlineMessage: 'Mitra berhasil ditambahkan.',
                successOfflineMessage: 'Data mitra disimpan ke antrean offline.',
              });
            }}
            onVerifyMitra={(id) =>
              void runQueueableMutation({
                onlineAction: () => apiVerifyMitra(id).then(() => undefined),
                queueSpec: {
                  entity: 'verify-mitra',
                  label: `Verifikasi mitra (${id})`,
                  method: 'POST',
                  url: `/api/mitra/${id}/verify`,
                },
                successOnlineMessage: 'Mitra berhasil diverifikasi.',
                successOfflineMessage: 'Verifikasi mitra masuk antrean offline.',
              })
            }
            onDeleteMitra={(id) =>
              void runQueueableMutation({
                onlineAction: () => apiDeleteMitra(id).then(() => undefined),
                queueSpec: {
                  entity: 'delete',
                  label: `Hapus mitra (${id})`,
                  method: 'DELETE',
                  url: `/api/mitra/${id}`,
                },
                successOnlineMessage: 'Mitra dihapus.',
                successOfflineMessage: 'Penghapusan mitra masuk antrean offline.',
              })
            }
          />
        );

      case 'operasional':
        return (
          <OperasionalView
            data={data}
            role={currentRole}
            initialOpenCreate={quickFormHint === 'operational'}
            onSaveOperational={(payload, editId) => {
              setQuickFormHint(undefined);
              return runQueueableMutation({
                onlineAction: (idemKey) =>
                  apiSaveOperational({ ...payload, idempotencyKey: editId ? undefined : idemKey }, editId).then(
                    () => undefined,
                  ),
                queueSpec: {
                  entity: 'operational',
                  label: `${editId ? 'Update' : 'Catat'} biaya ${payload.category} (${payload.amount.toLocaleString('id-ID')})`,
                  method: editId ? 'PUT' : 'POST',
                  url: editId ? `/api/operational/${editId}` : '/api/operational',
                  body: payload as unknown as Record<string, unknown>,
                },
                optimisticUpdate: !editId
                  ? (prev, tempId) => ({
                      ...prev,
                      operational: [
                        {
                          id: tempId,
                          date: payload.date,
                          category: payload.category,
                          amount: payload.amount,
                          note: payload.note,
                          status: 'offline-pending',
                          paidBy: '-',
                        },
                        ...prev.operational,
                      ],
                    })
                  : undefined,
                successOnlineMessage: editId ? 'Biaya berhasil diupdate.' : 'Biaya berhasil dicatat.',
                successOfflineMessage: 'Catatan biaya disimpan ke antrean sinkronisasi offline.',
              });
            }}
            onPayOperational={(id) =>
              runQueueableMutation({
                onlineAction: () => apiPayOperational(id).then(() => undefined),
                queueSpec: {
                  entity: 'pay-operational',
                  label: `Tandai lunas biaya (${id})`,
                  method: 'POST',
                  url: `/api/operational/${id}/pay`,
                },
                successOnlineMessage: 'Biaya operasional ditandai lunas.',
                successOfflineMessage: 'Pelunasan biaya masuk antrean offline.',
              })
            }
            onReverseOperational={(id, reason) =>
              runQueueableMutation({
                onlineAction: () => apiReverseOperational(id, reason).then(() => undefined),
                queueSpec: {
                  entity: 'reverse-operational',
                  label: `Koreksi / Reversal biaya (${id})`,
                  method: 'POST',
                  url: `/api/operational/${id}/reverse`,
                  body: { reason },
                },
                successOnlineMessage: 'Koreksi / reversal biaya dicatat di audit log.',
                successOfflineMessage: 'Reversal biaya masuk antrean offline.',
              })
            }
          />
        );

      case 'manajemen-user':
        if (!hasPermission(currentRole, 'users', 'read')) {
          return <AccessDeniedView onBack={() => setCurrentMenu('dashboard')} />;
        }
        return (
          <ManajemenUserView
            data={data}
            role={currentRole}
            onSaveUser={(payload, editId) =>
              runOnlineMutation(
                () => apiSaveUser(payload, editId).then(() => undefined),
                editId ? 'User berhasil diupdate.' : 'User berhasil ditambahkan.',
              )
            }
            onApproveUser={(id) =>
              runOnlineMutation(() => apiApproveUser(id).then(() => undefined), 'Akun pengguna disetujui.')
            }
            onDeleteUser={(id) => runOnlineMutation(() => apiDeleteUser(id).then(() => undefined), 'User dihapus.')}
          />
        );

      case 'lapak':
        return (
          <LapakView
            data={data}
            role={currentRole}
            onSaveProduct={(payload, editId) => {
              const existingProduct = editId ? data.products.find((p) => p.id === editId) : undefined;
              const bodyWithStockCheck = existingProduct
                ? { ...payload, expectedStock: existingProduct.stock }
                : payload;
              void runQueueableMutation({
                onlineAction: () => apiSaveProduct(bodyWithStockCheck, editId).then(() => undefined),
                queueSpec: {
                  entity: 'product',
                  label: `${editId ? 'Update' : 'Tambah'} produk: ${payload.name} (stok ${payload.stock})`,
                  method: editId ? 'PUT' : 'POST',
                  url: editId ? `/api/products/${editId}` : '/api/products',
                  body: bodyWithStockCheck as unknown as Record<string, unknown>,
                },
                successOnlineMessage: editId ? 'Produk diupdate.' : 'Produk ditambahkan.',
                successOfflineMessage: 'Perubahan produk disimpan ke antrean offline dengan pengecekan konflik stok.',
              });
            }}
            onDeleteProduct={(id) =>
              void runQueueableMutation({
                onlineAction: () => apiDeleteProduct(id).then(() => undefined),
                queueSpec: {
                  entity: 'delete',
                  label: `Hapus produk (${id})`,
                  method: 'DELETE',
                  url: `/api/products/${id}`,
                },
                successOnlineMessage: 'Produk dihapus.',
                successOfflineMessage: 'Penghapusan produk masuk antrean offline.',
              })
            }
          />
        );

      case 'dokumen':
        return (
          <DokumenView
            data={data}
            role={currentRole}
            onUploadDocument={(payload) =>
              runOnlineMutation(() => apiUploadDocument(payload).then(() => undefined), 'Dokumen berhasil diunggah.')
            }
            onDownloadDocument={async (doc) => {
              if (!isOnline) {
                notify('Unduh dokumen fisik memerlukan koneksi ke server.', 'warning');
                return;
              }
              try {
                await apiDownloadDocument(doc.id, doc.name);
                notify(`Mengunduh "${doc.name}".`, 'success');
              } catch (err) {
                notify(err instanceof Error ? err.message : 'Gagal mengunduh dokumen.', 'error');
              }
            }}
            onDeleteDocument={(id) =>
              runOnlineMutation(() => apiDeleteDocument(id).then(() => undefined), 'Dokumen dihapus.')
            }
            onNotify={notify}
          />
        );

      case 'laporan':
        return (
          <LaporanView
            data={data}
            role={currentRole}
            onGenerateReport={(payload) =>
              void runOnlineMutation(
                () => apiCreateReport(payload).then(() => undefined),
                `Laporan "${payload.name}" berhasil dibuat.`,
              )
            }
            onDeleteReport={(id) =>
              void runOnlineMutation(() => apiDeleteReport(id).then(() => undefined), 'Laporan dihapus.')
            }
            onNotify={notify}
          />
        );

      case 'konten-publik':
        return (
          <PublicContentView
            isOnline={isOnline}
            canEditCompanySettings={currentRole === 'admin'}
            totalCapital={publicSummary.totalCapital}
            activeMitra={publicSummary.activeMitra}
            activeTargets={publicSummary.activeTargets}
            recentActivities={publicSummary.recentActivities}
            onOpenCompanySettings={() => setCurrentMenu('pengaturan')}
            onPublishedChange={loadPublicData}
            onNotify={notify}
          />
        );

      case 'pengaturan':
        return (
          <PengaturanView
            data={data}
            onUpdateSettings={(next) =>
              void runOnlineMutation(async () => {
                await apiUpdateSettings(next);
                await loadPublicData();
              }, 'Pengaturan sistem tersimpan.')
            }
            onImportJson={() => ({
              ok: false,
              message:
                'Impor JSON langsung ke database massal dinonaktifkan demi integritas audit. Gunakan fitur API/migrasi server.',
            })}
            onResetDemoData={() =>
              void runOnlineMutation(
                () => apiResetDevSeed().then(() => undefined),
                'Dataset development berhasil direset ulang.',
              )
            }
            onOpenPasswordModal={() => {
              setCurrentMenu('profil');
              setPasswordModalTrigger((n) => n + 1);
            }}
            onNotify={notify}
          />
        );

      case 'profil':
        return (
          <ProfilView
            currentUser={authUser}
            currentRole={currentRole}
            data={data}
            passwordModalTrigger={passwordModalTrigger}
            onUpdateProfile={(payload) =>
              runOnlineMutation(() => apiUpdateProfile(payload).then(() => undefined), 'Profil berhasil diperbarui.')
            }
            onChangePassword={async (currentPassword, newPassword) => {
              if (!isOnline) {
                return { ok: false, message: 'Perubahan kata sandi wajib dilakukan saat online.' };
              }
              try {
                const res = await apiChangePassword({ currentPassword, newPassword });
                setMustChangePassword(false);
                await refreshAppData();
                notify(res.message, 'success');
                return { ok: true, message: res.message };
              } catch (err) {
                return {
                  ok: false,
                  message: err instanceof Error ? err.message : 'Gagal memperbarui kata sandi.',
                };
              }
            }}
            onSetup2FA={async () => {
              if (!isOnline) {
                notify('Pengaturan 2FA memerlukan koneksi online.', 'warning');
                return null;
              }
              try {
                return await apiSetup2FA();
              } catch (err) {
                notify(err instanceof Error ? err.message : 'Gagal menyiapkan 2FA.', 'error');
                return null;
              }
            }}
            onVerify2FA={async (code) => {
              try {
                await apiVerify2FA(code);
                await refreshAppData();
                notify('2FA (Authenticator TOTP) berhasil diaktifkan.', 'success');
                return { ok: true, message: 'OK' };
              } catch (err) {
                return { ok: false, message: err instanceof Error ? err.message : 'Kode 2FA tidak valid.' };
              }
            }}
            onDisable2FA={async (currentPassword) => {
              try {
                await apiDisable2FA(currentPassword);
                await refreshAppData();
                notify('2FA berhasil dinonaktifkan.', 'info');
                return { ok: true, message: 'OK' };
              } catch (err) {
                return { ok: false, message: err instanceof Error ? err.message : 'Gagal menonaktifkan 2FA.' };
              }
            }}
            onLogout={() => void handleLogout()}
          />
        );

      default:
        return <DashboardOverviewView data={data} onNavigate={handleNavigate} onNotify={notify} />;
    }
  };

  return (
    <>
      {!authUser ? (
        <LandingPage
          totalCapital={publicSummary.totalCapital}
          activeMitra={publicSummary.activeMitra}
          activeTargets={publicSummary.activeTargets}
          activities={publicSummary.recentActivities}
          isOnline={isOnline}
          authStatus={authStatus}
          content={publicContentState.content}
          companyProfile={publicContentState.companyProfile}
          onRefreshPublic={loadPublicData}
          onLogin={handleLogin}
          onRegisterUser={handleRegisterUser}
          onNotify={notify}
        />
      ) : mustChangePassword ? (
        <ForcePasswordChangeModal
          user={authUser}
          onChangePassword={async (currentPassword, newPassword) => {
            if (!isOnline) {
              return { ok: false, message: 'Perubahan kata sandi wajib dilakukan saat online.' };
            }
            try {
              const res = await apiChangePassword({ currentPassword, newPassword });
              setMustChangePassword(false);
              const uid = String(authUser.id);
              await refreshAppData(uid);
              await reloadQueueState(uid);
              notify(res.message, 'success');
              return { ok: true, message: res.message };
            } catch (err) {
              return {
                ok: false,
                message: err instanceof Error ? err.message : 'Gagal memperbarui kata sandi.',
              };
            }
          }}
          onLogout={() => void handleLogout()}
        />
      ) : (
        <DashboardShell
          currentUser={authUser}
          currentRole={currentRole}
          currentMenu={currentMenu}
          isOnline={isOnline}
          mustChangePassword={mustChangePassword}
          pendingSyncCount={pendingSyncCount}
          conflictSyncCount={conflictSyncCount}
          isSyncing={isSyncing}
          onOpenSyncModal={() => setSyncModalOpen(true)}
          onChangeMenu={(menu) => {
            setQuickFormHint(undefined);
            setCurrentMenu(menu);
          }}
          onOpenPasswordChange={() => {
            setCurrentMenu('profil');
            setPasswordModalTrigger((n) => n + 1);
          }}
          onLogout={() => void handleLogout()}
        >
          {renderActiveDashboardView()}
        </DashboardShell>
      )}

      {authUser && !mustChangePassword && (
        <SyncQueueModal
          open={syncModalOpen}
          onClose={() => setSyncModalOpen(false)}
          isOnline={isOnline}
          syncing={isSyncing}
          items={offlineQueue}
          onRetryAll={() => syncSingleOrAll()}
          onRetryItem={(id) => syncSingleOrAll(id)}
          onDiscardItem={async (id) => {
            await removeOfflineQueueItem(id);
            await reloadQueueState(String(authUser.id));
            await refreshAppData(String(authUser.id));
            notify('Item dihapus dari antrean offline.', 'info');
          }}
        />
      )}

      <ToastStack notices={notices} onDismiss={dismissNotice} />
    </>
  );
}
