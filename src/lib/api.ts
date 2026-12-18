import type {
  ActivityFeedItem,
  CompanySettings,
  DocumentRecord,
  MikAppData,
  PublicContent,
  PublicContentAdminResponse,
  PublicContentResponse,
  UserAccount,
  UserRole,
} from '../types/mik';

let inMemoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export interface AuthStatusResponse {
  mysqlConfigured: boolean;
  mysqlConnected: boolean;
  configMode?: 'url' | 'fields' | 'none';
  missingVars?: string[];
  needsBootstrap: boolean;
  envBootstrapConfigured: boolean;
  bootstrapError?: string | null;
  dbError: string | null;
  dbErrorCode?: string | null;
}

export interface PublicSummaryResponse {
  dbConnected: boolean;
  totalCapital: number;
  activeMitra: number;
  activeTargets: number;
  recentActivities: ActivityFeedItem[];
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (inMemoryAuthToken) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }
  if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      json = { error: text };
    }
  }

  if (!res.ok) {
    const message = typeof json.error === 'string' ? json.error : `Permintaan gagal (${res.status})`;
    const code = typeof json.code === 'string' ? json.code : undefined;
    throw new ApiError(message, res.status, code);
  }
  return json as unknown as T;
}

export function replayQueuedRequest(method: 'POST' | 'PUT' | 'DELETE', url: string, body?: Record<string, unknown>) {
  return apiRequest<{ ok: boolean }>(url, {
    method,
    body: body ? JSON.stringify(body) : undefined,
  });
}

export function fetchAuthStatus() {
  return apiRequest<AuthStatusResponse>('/api/auth/status');
}

export function fetchPublicSummary() {
  return apiRequest<PublicSummaryResponse>('/api/public/summary');
}

export function registerPublicUser(payload: {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: 'investor' | 'mitra';
}) {
  return apiRequest<{ ok: boolean; message: string }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginUser(payload: { identifier: string; password: string; totpCode?: string }) {
  return apiRequest<{
    token?: string;
    user?: UserAccount;
    mustChangePassword?: boolean;
    requires2FA?: boolean;
    message?: string;
  }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function logoutUser() {
  return apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
}

export function fetchBootstrapData() {
  return apiRequest<MikAppData>('/api/bootstrap-data');
}

export function apiUpdateProfile(payload: { name: string; email: string; phone: string }) {
  return apiRequest<{ ok: boolean }>('/api/profile', { method: 'PUT', body: JSON.stringify(payload) });
}

export function apiChangePassword(payload: { currentPassword: string; newPassword: string }) {
  return apiRequest<{ ok: boolean; message: string }>('/api/profile/change-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function apiSetup2FA() {
  return apiRequest<{ secret: string; otpauthUri: string }>('/api/profile/2fa/setup', { method: 'POST' });
}

export function apiVerify2FA(code: string) {
  return apiRequest<{ ok: boolean }>('/api/profile/2fa/verify', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

export function apiDisable2FA(currentPassword: string) {
  return apiRequest<{ ok: boolean }>('/api/profile/2fa/disable', {
    method: 'POST',
    body: JSON.stringify({ currentPassword }),
  });
}

export function apiSaveOpportunity(
  payload: {
    title: string;
    capitalRequired: number;
    estRoi: string;
    duration: string;
    description: string;
    status: 'open' | 'closed';
  },
  editId?: string,
) {
  return apiRequest<{ ok: boolean; id?: string }>(editId ? `/api/opportunities/${editId}` : '/api/opportunities', {
    method: editId ? 'PUT' : 'POST',
    body: JSON.stringify(payload),
  });
}

export function apiDeleteOpportunity(id: string) {
  return apiRequest<{ ok: boolean }>(`/api/opportunities/${id}`, { method: 'DELETE' });
}

export function apiSaveTarget(
  payload: { name: string; goal: number; deadline: string; status: 'aktif' | 'selesai' },
  editId?: string,
) {
  return apiRequest<{ ok: boolean; id?: string }>(editId ? `/api/targets/${editId}` : '/api/targets', {
    method: editId ? 'PUT' : 'POST',
    body: JSON.stringify(payload),
  });
}

export function apiUpdateAlokasi(targetId: string, amount: number) {
  return apiRequest<{ ok: boolean }>(`/api/targets/${targetId}/alokasi`, {
    method: 'PUT',
    body: JSON.stringify({ amount }),
  });
}

export function apiLinkTargetOpportunity(targetId: string, opportunityId: string | null) {
  return apiRequest<{ ok: boolean }>(`/api/targets/${targetId}/link-opportunity`, {
    method: 'PUT',
    body: JSON.stringify({ opportunityId }),
  });
}

export function apiDeleteTarget(id: string) {
  return apiRequest<{ ok: boolean }>(`/api/targets/${id}`, { method: 'DELETE' });
}

export function apiCreateDeposit(payload: {
  targetId: string;
  investor: string;
  amount: number;
  note: string;
  type: 'modal' | 'dividen';
  idempotencyKey?: string;
}) {
  return apiRequest<{ ok: boolean; id: string }>('/api/deposits', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function apiVerifyDeposit(id: number | string) {
  return apiRequest<{ ok: boolean }>(`/api/deposits/${id}/verify`, { method: 'POST' });
}

export function apiReverseDeposit(id: number | string, reason: string) {
  return apiRequest<{ ok: boolean; reversalId: string }>(`/api/deposits/${id}/reverse`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export function apiCreatePasarUangProfit(payload: { targetId: string; date: string; amount: number; note: string }) {
  return apiRequest<{ ok: boolean; id: string }>('/api/pasar-uang-profits', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function apiCreateMitra(payload: { name: string; email: string; phone: string; status: 'aktif' | 'pending' }) {
  return apiRequest<{ ok: boolean; id: string }>('/api/mitra', { method: 'POST', body: JSON.stringify(payload) });
}

export function apiVerifyMitra(id: string) {
  return apiRequest<{ ok: boolean }>(`/api/mitra/${id}/verify`, { method: 'POST' });
}

export function apiDeleteMitra(id: string) {
  return apiRequest<{ ok: boolean }>(`/api/mitra/${id}`, { method: 'DELETE' });
}

export function apiSaveOperational(
  payload: {
    date: string;
    category: string;
    amount: number;
    note: string;
    status: 'paid' | 'pending';
    idempotencyKey?: string;
  },
  editId?: number | string,
) {
  return apiRequest<{ ok: boolean; id?: string }>(editId ? `/api/operational/${editId}` : '/api/operational', {
    method: editId ? 'PUT' : 'POST',
    body: JSON.stringify(payload),
  });
}

export function apiPayOperational(id: number | string) {
  return apiRequest<{ ok: boolean }>(`/api/operational/${id}/pay`, { method: 'POST' });
}

export function apiReverseOperational(id: number | string, reason: string) {
  return apiRequest<{ ok: boolean; reversalId: string }>(`/api/operational/${id}/reverse`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export function apiSaveUser(
  payload: {
    name: string;
    email: string;
    phone: string;
    role: UserRole;
    status: 'active' | 'inactive' | 'pending';
    password?: string;
  },
  editId?: number | string,
) {
  return apiRequest<{ ok: boolean; id?: string }>(editId ? `/api/users/${editId}` : '/api/users', {
    method: editId ? 'PUT' : 'POST',
    body: JSON.stringify(payload),
  });
}

export function apiApproveUser(id: number | string) {
  return apiRequest<{ ok: boolean }>(`/api/users/${id}/approve`, { method: 'POST' });
}

export function apiDeleteUser(id: number | string) {
  return apiRequest<{ ok: boolean }>(`/api/users/${id}`, { method: 'DELETE' });
}

export function apiSaveProduct(
  payload: {
    name: string;
    category: string;
    price: number;
    stock: number;
    status: 'active' | 'inactive';
    description?: string;
    expectedStock?: number;
  },
  editId?: string,
) {
  return apiRequest<{ ok: boolean; id?: string }>(editId ? `/api/products/${editId}` : '/api/products', {
    method: editId ? 'PUT' : 'POST',
    body: JSON.stringify(payload),
  });
}

export function apiDeleteProduct(id: string) {
  return apiRequest<{ ok: boolean }>(`/api/products/${id}`, { method: 'DELETE' });
}

export function apiUploadDocument(payload: {
  name: string;
  category: DocumentRecord['category'];
  description: string;
  file: File;
}) {
  const form = new FormData();
  form.append('name', payload.name);
  form.append('category', payload.category);
  form.append('description', payload.description);
  form.append('file', payload.file);
  return apiRequest<{ ok: boolean; id: string }>('/api/documents', {
    method: 'POST',
    body: form,
  });
}

export async function apiDownloadDocument(id: string, fallbackName: string): Promise<void> {
  const headers = new Headers();
  if (inMemoryAuthToken) headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  const res = await fetch(`/api/documents/${encodeURIComponent(id)}/download`, { headers });
  if (!res.ok) {
    throw new ApiError('Gagal mengunduh dokumen.', res.status);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fallbackName || `dokumen-${id}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function apiDeleteDocument(id: string) {
  return apiRequest<{ ok: boolean }>(`/api/documents/${id}`, { method: 'DELETE' });
}

export function apiCreateReport(payload: {
  name: string;
  period: string;
  type: string;
  format: 'PDF' | 'XLSX' | 'CSV';
  include?: string;
}) {
  return apiRequest<{ ok: boolean; id: string }>('/api/reports', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function apiDeleteReport(id: string) {
  return apiRequest<{ ok: boolean }>(`/api/reports/${id}`, { method: 'DELETE' });
}

export function apiUpdateSettings(settings: CompanySettings) {
  return apiRequest<{ ok: boolean }>('/api/settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
}

export function apiResetDevSeed() {
  return apiRequest<{ ok: boolean }>('/api/admin/reset-dev-seed', { method: 'POST' });
}

export function fetchPublicContent() {
  return apiRequest<PublicContentResponse>('/api/public/content');
}

export function fetchPublicContentAdmin() {
  return apiRequest<PublicContentAdminResponse>('/api/public-content/admin');
}

export function apiSavePublicContentDraft(content: PublicContent) {
  return apiRequest<{
    ok: boolean;
    content: PublicContent;
    draftUpdatedAt: string;
    draftUpdatedBy: string;
  }>('/api/public-content/draft', {
    method: 'PUT',
    body: JSON.stringify({ content }),
  });
}

export function apiPublishPublicContent(content: PublicContent, summary: string) {
  return apiRequest<{
    ok: boolean;
    publishedVersion: number;
    publishedAt: string;
    versionId: string;
  }>('/api/public-content/publish', {
    method: 'POST',
    body: JSON.stringify({ content, summary }),
  });
}

export function apiRestorePublicContentVersion(versionId: string, publishImmediately: boolean) {
  return apiRequest<{
    ok: boolean;
    publishImmediately: boolean;
    restoredFromVersion: number;
    publishedVersion: number;
  }>(`/api/public-content/versions/${encodeURIComponent(versionId)}/restore`, {
    method: 'POST',
    body: JSON.stringify({ publishImmediately }),
  });
}

export function apiUploadPublicMedia(file: File) {
  const form = new FormData();
  form.append('file', file);
  return apiRequest<{ ok: boolean; id: string; filename: string; url: string }>('/api/public-content/media', {
    method: 'POST',
    body: form,
  });
}

