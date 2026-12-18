import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import type { Pool, PoolConnection, RowDataPacket } from 'mysql2/promise';
import { hasPermission } from '../src/config/roles.ts';
import { DEFAULT_PUBLIC_CONTENT } from '../src/data/defaultPublicContent.ts';
import { DEV_APP_DATA } from '../src/data/devSeed.ts';
import { validateAndNormalizePublicContent } from '../src/lib/publicContentValidation.ts';
import type {
  CompanySettings,
  MikAppData,
  PermissionAction,
  PublicCompanyProfile,
  PublicContent,
  ResourceKey,
  UserAccount,
  UserRole,
} from '../src/types/mik.ts';
import { getDbPool, getDbStatus } from './db.ts';
import {
  buildOtpAuthUri,
  checkRateLimit,
  generateSessionToken,
  generateTotpSecret,
  hashPassword,
  hashSessionToken,
  resetRateLimit,
  verifyPassword,
  verifyTotpCode,
} from './security.ts';
import { ensureAdminBootstrapState, seedDevelopmentDataIfEnabled } from './seed.ts';

interface AuthUser extends UserAccount {
  mustChangePassword: boolean;
}

interface AuthedRequest extends Request {
  authUser?: AuthUser;
  authTokenHash?: string;
}

const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const ALLOWED_EXTS = new Set(['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.png', '.jpg', '.jpeg', '.txt', '.csv']);

const PUBLIC_MEDIA_DIR = path.resolve(UPLOAD_DIR, 'public-media');
if (!fs.existsSync(PUBLIC_MEDIA_DIR)) {
  fs.mkdirSync(PUBLIC_MEDIA_DIR, { recursive: true });
}

const ALLOWED_PUBLIC_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const ALLOWED_PUBLIC_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);

const publicMediaUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, PUBLIC_MEDIA_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = ALLOWED_PUBLIC_IMAGE_EXTS.has(ext) ? ext : '.png';
      cb(null, `pub-${Date.now()}-${Math.random().toString(36).slice(2, 10)}${safeExt}`);
    },
  }),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_PUBLIC_IMAGE_EXTS.has(ext) || !ALLOWED_PUBLIC_IMAGE_MIMES.has(file.mimetype)) {
      cb(new Error('Format gambar tidak didukung. Gunakan PNG, JPG, JPEG, atau WebP (maks. 3 MB).'));
      return;
    }
    cb(null, true);
  },
});

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = ALLOWED_EXTS.has(ext) ? ext : '.bin';
      cb(null, `doc-${Date.now()}-${Math.random().toString(36).slice(2, 10)}${safeExt}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTS.has(ext)) {
      cb(new Error('Format file tidak diizinkan. Gunakan PDF, DOCX, XLSX, PNG, JPG, TXT, atau CSV.'));
      return;
    }
    cb(null, true);
  },
});

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

function isStrongPassword(password: string): boolean {
  return password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);
}

function normalizePositiveMoney(val: unknown): number | null {
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0 || n > 1_000_000_000_000) return null;
  return Math.round(n * 100) / 100;
}

function normalizeNonNegativeMoney(val: unknown): number | null {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0 || n > 1_000_000_000_000) return null;
  return Math.round(n * 100) / 100;
}

async function writeAudit(
  db: Pool | PoolConnection,
  actor: string,
  actorUserId: string | null,
  role: UserRole,
  action: string,
  detail: string,
  ipAddress: string,
): Promise<void> {
  const id = `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const timestamp = new Date().toLocaleString('id-ID');
  await db.query(
    `INSERT INTO audit_logs (id, timestamp, actor, actor_user_id, role, action, detail, ip_address)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, timestamp, actor.slice(0, 140), actorUserId, role, action.slice(0, 75), detail.slice(0, 580), ipAddress.slice(0, 75)],
  );
}

async function ensureDbReady(): Promise<{
  db: Pool | null;
  needsBootstrap: boolean;
  envConfigured: boolean;
  bootstrapError: string | null;
}> {
  const db = await getDbPool();
  if (!db) {
    return {
      db: null,
      needsBootstrap: false,
      envConfigured: Boolean(process.env.MIK_BOOTSTRAP_ADMIN_PASSWORD?.trim()),
      bootstrapError: null,
    };
  }
  const boot = await ensureAdminBootstrapState(db);
  await seedDevelopmentDataIfEnabled(db, false);
  return {
    db,
    needsBootstrap: boot.needsBootstrap,
    envConfigured: boot.envConfigured,
    bootstrapError: boot.bootstrapError,
  };
}

function mapUserRow(row: RowDataPacket): AuthUser {
  return {
    id: String(row.id),
    loginId: row.login_id ? String(row.login_id) : undefined,
    name: String(row.name),
    email: String(row.email),
    role: row.role as UserRole,
    status: row.status as UserAccount['status'],
    lastLogin: String(row.last_login || '-'),
    phone: String(row.phone || ''),
    joinDate: String(row.join_date || ''),
    twoFactorEnabled: Boolean(row.two_factor_enabled),
    mustChangePassword: Boolean(row.must_change_password),
  };
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  const db = await getDbPool();
  if (!db) {
    res.status(503).json({ error: 'Database MySQL belum terhubung.' });
    return;
  }

  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+([a-fA-F0-9]{32,128})$/);
  if (!match) {
    res.status(401).json({ error: 'Sesi tidak valid atau belum login.' });
    return;
  }

  const tokenHash = hashSessionToken(match[1]);
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT s.id AS session_id, u.*
     FROM sessions s
     INNER JOIN users u ON u.id = s.user_id
     WHERE s.id = ? AND s.revoked_at IS NULL AND s.expires_at > NOW()`,
    [tokenHash],
  );

  if (rows.length === 0) {
    res.status(401).json({ error: 'Sesi telah kedaluwarsa atau dicabut.' });
    return;
  }

  const user = mapUserRow(rows[0]);
  if (user.status !== 'active') {
    res.status(403).json({ error: 'Akun Anda tidak aktif.' });
    return;
  }

  // Enforce mandatory password rotation on first login before accessing any business API.
  const allowedPathsWhileMustChange = new Set(['/auth/me', '/auth/logout', '/profile/change-password']);
  if (user.mustChangePassword && !allowedPathsWhileMustChange.has(req.path)) {
    res.status(403).json({
      error: 'Anda wajib mengganti kata sandi awal sebelum mengakses fitur aplikasi.',
      code: 'PASSWORD_CHANGE_REQUIRED',
    });
    return;
  }

  req.authUser = user;
  req.authTokenHash = tokenHash;
  next();
}

function requirePerm(resource: ResourceKey, action: PermissionAction) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const user = req.authUser;
    if (!user) {
      res.status(401).json({ error: 'Autentikasi diperlukan.' });
      return;
    }
    if (!hasPermission(user.role, resource, action)) {
      res.status(403).json({ error: 'Anda tidak memiliki izin untuk tindakan ini.' });
      return;
    }
    next();
  };
}

function formatSizeLabel(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

async function loadScopedAppData(db: Pool, authUser: AuthUser): Promise<MikAppData> {
  const [
    [targetRows],
    [depositRows],
    [mitraRows],
    [opRows],
    [oppRows],
    [prodRows],
    [docRows],
    [reportRows],
    [puRows],
    [settingRows],
    [auditRows],
    [userRows],
  ] = await Promise.all([
    db.query<RowDataPacket[]>(`SELECT * FROM investment_targets ORDER BY created_at DESC`),
    db.query<RowDataPacket[]>(`SELECT * FROM deposits ORDER BY date DESC, created_at DESC`),
    db.query<RowDataPacket[]>(`SELECT * FROM mitra_partners ORDER BY join_date DESC`),
    db.query<RowDataPacket[]>(`SELECT * FROM operational_expenses ORDER BY date DESC, created_at DESC`),
    db.query<RowDataPacket[]>(`SELECT * FROM business_opportunities ORDER BY created_at DESC`),
    db.query<RowDataPacket[]>(`SELECT * FROM products ORDER BY id ASC`),
    db.query<RowDataPacket[]>(`SELECT * FROM documents ORDER BY upload_date DESC, created_at DESC`),
    db.query<RowDataPacket[]>(`SELECT * FROM reports ORDER BY created_at DESC`),
    db.query<RowDataPacket[]>(`SELECT * FROM pasar_uang_profits ORDER BY date DESC`),
    db.query<RowDataPacket[]>(`SELECT payload FROM company_settings WHERE id = 'default' LIMIT 1`),
    authUser.role === 'admin' || authUser.role === 'manager'
      ? db.query<RowDataPacket[]>(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 200`)
      : Promise.resolve([[] as RowDataPacket[]]),
    authUser.role === 'admin'
      ? db.query<RowDataPacket[]>(`SELECT id, login_id, name, email, role, status, phone, join_date, last_login, two_factor_enabled, must_change_password FROM users ORDER BY join_date DESC`)
      : db.query<RowDataPacket[]>(`SELECT id, login_id, name, email, role, status, phone, join_date, last_login, two_factor_enabled, must_change_password FROM users WHERE id = ?`, [authUser.id]),
  ]);

  let parsedSettings: CompanySettings = DEV_APP_DATA.settings;
  if (settingRows.length > 0 && settingRows[0].payload) {
    const raw = settingRows[0].payload;
    parsedSettings = typeof raw === 'string' ? (JSON.parse(raw) as CompanySettings) : (raw as CompanySettings);
  }

  const isInvestor = authUser.role === 'investor';
  const isMitra = authUser.role === 'mitra';

  const mappedDeposits = depositRows.map((d) => {
    const own =
      String(d.user_id || '') === String(authUser.id) ||
      String(d.created_by_user_id || '') === String(authUser.id) ||
      String(d.investor).toLowerCase() === authUser.name.toLowerCase();

    if ((isInvestor || isMitra) && !own) {
      return {
        id: String(d.id),
        targetId: String(d.target_id),
        date: String(d.date),
        investor: isInvestor ? 'Investor Lain (Anonim)' : 'Partner Lain',
        amount: Number(d.amount),
        note: 'Ringkasan agregat terlindungi',
        type: d.type as 'modal' | 'dividen',
        status: d.status as 'verified' | 'pending' | 'rejected' | 'reversed',
        reversedFromId: d.reversed_from_id ? String(d.reversed_from_id) : undefined,
      };
    }

    return {
      id: String(d.id),
      targetId: String(d.target_id),
      date: String(d.date),
      investor: String(d.investor),
      amount: Number(d.amount),
      note: String(d.note || ''),
      type: d.type as 'modal' | 'dividen',
      status: d.status as 'verified' | 'pending' | 'rejected' | 'reversed',
      reversedFromId: d.reversed_from_id ? String(d.reversed_from_id) : undefined,
    };
  });

  const mappedMitra = mitraRows.map((m, idx) => {
    const own = String(m.email).toLowerCase() === authUser.email.toLowerCase() || String(m.user_id || '') === String(authUser.id);
    if ((isInvestor || isMitra) && !own) {
      return {
        id: String(m.id),
        name: `Mitra #${idx + 1}`,
        email: 'Terlindungi',
        phone: '-',
        joinDate: String(m.join_date),
        status: m.status as 'aktif' | 'pending',
        totalInvest: Number(m.total_invest),
        verified: Boolean(m.verified),
      };
    }
    return {
      id: String(m.id),
      name: String(m.name),
      email: String(m.email),
      phone: String(m.phone || ''),
      joinDate: String(m.join_date),
      status: m.status as 'aktif' | 'pending',
      totalInvest: Number(m.total_invest),
      verified: Boolean(m.verified),
    };
  });

  return {
    users: userRows.map((u) => mapUserRow(u)),
    targets: targetRows.map((t) => ({
      id: String(t.id),
      name: String(t.name),
      goal: Number(t.goal),
      current: Number(t.current_amount),
      deadline: String(t.deadline),
      status: t.status as 'aktif' | 'selesai',
      allocatedToPasarUang: Number(t.allocated_to_pasar_uang),
      linkedOpportunity: t.linked_opportunity ? String(t.linked_opportunity) : null,
      createdBy: String(t.created_by),
      createdAt: String(t.created_at),
    })),
    deposits: mappedDeposits,
    mitra: mappedMitra,
    operational: opRows.map((o) => ({
      id: String(o.id),
      date: String(o.date),
      category: String(o.category),
      amount: Number(o.amount),
      note: isInvestor ? 'Biaya operasional tercatat' : String(o.note || ''),
      status: o.status as 'paid' | 'pending' | 'reversed',
      paidBy: isInvestor ? '-' : String(o.paid_by || '-'),
    })),
    opportunities: oppRows.map((o) => ({
      id: String(o.id),
      title: String(o.title),
      capitalRequired: Number(o.capital_required),
      currentFund: Number(o.current_fund),
      estRoi: String(o.est_roi),
      duration: String(o.duration),
      description: String(o.description),
      status: o.status as 'open' | 'closed',
      createdBy: String(o.created_by),
      createdAt: String(o.created_at),
    })),
    products: prodRows.map((p) => ({
      id: String(p.id),
      name: String(p.name),
      category: String(p.category),
      price: Number(p.price),
      stock: Number(p.stock),
      sold: Number(p.sold),
      revenue: Number(p.revenue),
      status: p.status as 'active' | 'inactive',
      description: p.description ? String(p.description) : undefined,
    })),
    documents: docRows.map((d) => ({
      id: String(d.id),
      name: String(d.name),
      type: String(d.file_type),
      size: String(d.size_label),
      uploadedBy: String(d.uploaded_by),
      uploadDate: String(d.upload_date),
      category: d.category as 'Legal' | 'Kontrak' | 'Laporan' | 'Proposal',
      status: d.status as 'verified' | 'pending',
      description: String(d.description || ''),
      previewContent: d.preview_content ? String(d.preview_content) : undefined,
    })),
    reports: reportRows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      period: String(r.period),
      generatedBy: String(r.generated_by),
      generatedAt: String(r.generated_at),
      type: String(r.type),
      format: r.format as 'PDF' | 'XLSX' | 'CSV',
      include: r.include_scope ? String(r.include_scope) : undefined,
      summaryText: r.summary_text ? String(r.summary_text) : undefined,
    })),
    pasarUangKeuntungan: puRows.map((k) => ({
      id: String(k.id),
      targetId: String(k.target_id),
      date: String(k.date),
      amount: Number(k.amount),
      note: String(k.note || ''),
      createdAt: String(k.created_at),
    })),
    settings: parsedSettings,
    auditLogs: auditRows.map((a) => ({
      id: String(a.id),
      timestamp: String(a.timestamp),
      actor: String(a.actor),
      role: a.role as UserRole,
      action: String(a.action),
      detail: String(a.detail),
    })),
  };
}

export function createApiRouter(): express.Router {
  const router = express.Router();

  router.get('/health', async (_req, res) => {
    const status = await getDbStatus();
    res.json({
      ok: true,
      mysqlConfigured: status.configured,
      mysqlConnected: status.connected,
      configMode: status.mode,
      missingVars: status.missingVars,
      database: status.database,
      dbError: status.error,
      dbErrorCode: status.errorCode,
      nodeEnv: process.env.NODE_ENV || 'development',
    });
  });

  router.get('/auth/status', async (_req, res) => {
    const status = await getDbStatus();
    if (!status.connected) {
      res.json({
        mysqlConfigured: status.configured,
        mysqlConnected: false,
        configMode: status.mode,
        missingVars: status.missingVars,
        needsBootstrap: false,
        envBootstrapConfigured: Boolean(process.env.MIK_BOOTSTRAP_ADMIN_PASSWORD?.trim()),
        bootstrapError: null,
        dbError: status.error,
        dbErrorCode: status.errorCode,
      });
      return;
    }
    const { needsBootstrap, envConfigured, bootstrapError } = await ensureDbReady();
    res.json({
      mysqlConfigured: true,
      mysqlConnected: true,
      configMode: status.mode,
      missingVars: [],
      needsBootstrap,
      envBootstrapConfigured: envConfigured,
      bootstrapError,
      dbError: null,
      dbErrorCode: null,
    });
  });

  router.get('/public/summary', async (_req, res) => {
    const ready = await ensureDbReady();
    if (!ready.db) {
      res.json({
        dbConnected: false,
        totalCapital: 0,
        activeMitra: 0,
        activeTargets: 0,
        recentActivities: [],
      });
      return;
    }

    const [[capRow]] = await ready.db.query<RowDataPacket[]>(
      `SELECT COALESCE(SUM(amount), 0) AS total_cap FROM deposits WHERE type = 'modal' AND status = 'verified'`,
    );
    const [[mitraRow]] = await ready.db.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS cnt FROM mitra_partners WHERE status = 'aktif'`,
    );
    const [[targetRow]] = await ready.db.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS cnt FROM investment_targets WHERE status = 'aktif'`,
    );
    const [actRows] = await ready.db.query<RowDataPacket[]>(
      `SELECT id, date, type, amount FROM deposits WHERE status = 'verified' ORDER BY date DESC, created_at DESC LIMIT 6`,
    );

    res.json({
      dbConnected: true,
      totalCapital: Number(capRow?.total_cap || 0),
      activeMitra: Number(mitraRow?.cnt || 0),
      activeTargets: Number(targetRow?.cnt || 0),
      recentActivities: actRows.map((r) => ({
        id: String(r.id),
        text: `${r.type === 'modal' ? 'Setoran modal' : 'Distribusi dividen'} terverifikasi (${Number(r.amount).toLocaleString('id-ID')})`,
        date: String(r.date),
      })),
    });
  });

  router.post('/auth/bootstrap-admin', async (_req, res) => {
    res.status(403).json({
      error:
        'Aktivasi admin melalui browser dinonaktifkan. Atur secret MIK_BOOTSTRAP_ADMIN_PASSWORD pada environment backend lalu jalankan migrasi (npm run db:migrate) atau mulai ulang server untuk membuat akun admin-dev satu kali.',
    });
  });

  router.post('/auth/register', async (req, res) => {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`register:${ip}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      res.status(429).json({ error: `Terlalu banyak pendaftaran. Coba lagi dalam ${limit.retryAfterSec} detik.` });
      return;
    }

    const ready = await ensureDbReady();
    if (!ready.db) {
      res.status(503).json({ error: 'Database MySQL belum terhubung. Pendaftaran tidak dapat diproses.' });
      return;
    }

    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim();
    const password = String(req.body?.password || '');
    const roleRaw = String(req.body?.role || '');

    if (roleRaw !== 'investor' && roleRaw !== 'mitra') {
      res.status(400).json({ error: 'Pendaftaran publik hanya diizinkan untuk peran Investor atau Mitra.' });
      return;
    }
    if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || phone.length < 8) {
      res.status(400).json({ error: 'Lengkapi nama, email valid, dan nomor HP minimal 8 digit.' });
      return;
    }
    if (!isStrongPassword(password)) {
      res.status(400).json({ error: 'Kata sandi minimal 8 karakter dan mengandung huruf serta angka.' });
      return;
    }

    const [dup] = await ready.db.query<RowDataPacket[]>(`SELECT id FROM users WHERE email = ? LIMIT 1`, [email]);
    if (dup.length > 0) {
      res.status(409).json({ error: 'Email sudah terdaftar.' });
      return;
    }

    const userId = `USR-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const joinDate = new Date().toISOString().split('T')[0];
    const hash = await hashPassword(password);

    await ready.db.query(
      `INSERT INTO users (id, name, email, password_hash, password_source, must_change_password, role, status, phone, join_date, last_login)
       VALUES (?, ?, ?, ?, 'user', 0, ?, 'pending', ?, ?, '-')`,
      [userId, name, email, hash, roleRaw, phone, joinDate],
    );

    if (roleRaw === 'mitra') {
      await ready.db.query(
        `INSERT INTO mitra_partners (id, user_id, name, email, phone, join_date, status, total_invest, verified)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', 0, 0)`,
        [`M-${Date.now()}`, userId, name, email, phone, joinDate],
      );
    }

    await writeAudit(ready.db, name, userId, roleRaw, 'REGISTER_PUBLIC', `Pendaftaran ${roleRaw} (${email}) menunggu persetujuan`, ip);
    res.status(201).json({
      ok: true,
      message: 'Pendaftaran berhasil disimpan dengan status menunggu persetujuan Admin.',
    });
  });

  router.post('/auth/login', async (req, res) => {
    const ip = getClientIp(req);
    const identifier = String(req.body?.identifier || req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const totpCode = String(req.body?.totpCode || '').trim();

    const rateKey = `login:${ip}:${identifier}`;
    const limit = checkRateLimit(rateKey, 8, 15 * 60 * 1000);
    if (!limit.allowed) {
      res.status(429).json({ error: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${limit.retryAfterSec} detik.` });
      return;
    }

    const ready = await ensureDbReady();
    if (!ready.db) {
      res.status(503).json({
        error: 'Database MySQL belum terhubung. Tidak ada fallback login demo; periksa konfigurasi MySQL server.',
      });
      return;
    }

    if (!identifier || !password) {
      res.status(400).json({ error: 'Email/ID dan kata sandi wajib diisi.' });
      return;
    }

    const [rows] = await ready.db.query<RowDataPacket[]>(
      `SELECT * FROM users WHERE LOWER(email) = ? OR LOWER(login_id) = ? LIMIT 1`,
      [identifier, identifier],
    );

    if (rows.length === 0) {
      res.status(401).json({ error: 'Kredensial tidak valid.' });
      return;
    }

    const row = rows[0];
    if (row.status === 'pending') {
      res.status(403).json({ error: 'Akun Anda masih menunggu persetujuan Admin.' });
      return;
    }
    if (row.status !== 'active') {
      res.status(403).json({ error: 'Akun Anda saat ini nonaktif.' });
      return;
    }

    const validPw = await verifyPassword(password, row.password_hash ? String(row.password_hash) : null);
    if (!validPw) {
      res.status(401).json({ error: 'Kredensial tidak valid.' });
      return;
    }

    if (row.two_factor_enabled) {
      if (!totpCode) {
        res.json({ requires2FA: true, message: 'Masukkan kode verifikasi 2FA 6 digit.' });
        return;
      }
      if (!verifyTotpCode(row.totp_secret ? String(row.totp_secret) : null, totpCode)) {
        res.status(401).json({ error: 'Kode 2FA tidak valid atau sudah kedaluwarsa.', requires2FA: true });
        return;
      }
    }

    resetRateLimit(rateKey);

    const token = generateSessionToken();
    const tokenHash = hashSessionToken(token);
    const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000);
    const nowLabel = new Date().toLocaleString('id-ID');

    await ready.db.query(
      `INSERT INTO sessions (id, user_id, role, expires_at, ip_address, user_agent)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [tokenHash, String(row.id), String(row.role), expiresAt, ip.slice(0, 75), String(req.headers['user-agent'] || '').slice(0, 240)],
    );
    await ready.db.query(`UPDATE users SET last_login = ? WHERE id = ?`, [nowLabel, String(row.id)]);

    const user = mapUserRow({ ...row, last_login: nowLabel });
    await writeAudit(ready.db, user.name, String(user.id), user.role, 'LOGIN_SUCCESS', `Login berhasil (${user.email})`, ip);

    res.json({
      token,
      user,
      mustChangePassword: user.mustChangePassword,
    });
  });

  // Protected routes below
  router.get('/auth/me', requireAuth, async (req: AuthedRequest, res) => {
    res.json({ user: req.authUser, mustChangePassword: req.authUser?.mustChangePassword || false });
  });

  router.post('/auth/logout', requireAuth, async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    if (db && req.authTokenHash && req.authUser) {
      await db.query(`UPDATE sessions SET revoked_at = NOW() WHERE id = ?`, [req.authTokenHash]);
      await writeAudit(db, req.authUser.name, String(req.authUser.id), req.authUser.role, 'LOGOUT', 'Keluar dan mencabut sesi aktif', getClientIp(req));
    }
    res.json({ ok: true });
  });

  router.get('/bootstrap-data', requireAuth, async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    if (!db || !req.authUser) {
      res.status(503).json({ error: 'Database MySQL belum terhubung.' });
      return;
    }
    const appData = await loadScopedAppData(db, req.authUser);
    res.json(appData);
  });

  // Profile & security
  router.put('/profile', requireAuth, async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) {
      res.status(503).json({ error: 'Database tidak tersedia.' });
      return;
    }
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim();
    if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Nama dan email profil tidak valid.' });
      return;
    }
    const [dup] = await db.query<RowDataPacket[]>(`SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1`, [email, String(user.id)]);
    if (dup.length > 0) {
      res.status(409).json({ error: 'Email sudah digunakan akun lain.' });
      return;
    }
    await db.query(`UPDATE users SET name = ?, email = ?, phone = ? WHERE id = ?`, [name, email, phone, String(user.id)]);
    await writeAudit(db, name, String(user.id), user.role, 'UPDATE_PROFILE', `Update profil ${email}`, getClientIp(req));
    res.json({ ok: true });
  });

  router.post('/profile/change-password', requireAuth, async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) {
      res.status(503).json({ error: 'Database tidak tersedia.' });
      return;
    }
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    if (!isStrongPassword(newPassword)) {
      res.status(400).json({ error: 'Kata sandi baru minimal 8 karakter dengan kombinasi huruf dan angka.' });
      return;
    }

    if (currentPassword === newPassword) {
      res.status(400).json({ error: 'Kata sandi baru tidak boleh sama dengan kata sandi saat ini.' });
      return;
    }

    const [rows] = await db.query<RowDataPacket[]>(`SELECT password_hash FROM users WHERE id = ? LIMIT 1`, [String(user.id)]);
    if (rows.length === 0) {
      res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      return;
    }
    const valid = await verifyPassword(currentPassword, rows[0].password_hash ? String(rows[0].password_hash) : null);
    if (!valid) {
      res.status(401).json({ error: 'Kata sandi saat ini tidak cocok.' });
      return;
    }

    const nextHash = await hashPassword(newPassword);
    await db.query(
      `UPDATE users SET password_hash = ?, password_source = 'user_rotated', must_change_password = 0 WHERE id = ?`,
      [nextHash, String(user.id)],
    );
    // Revoke all other sessions when password changes
    await db.query(`UPDATE sessions SET revoked_at = NOW() WHERE user_id = ? AND id <> ? AND revoked_at IS NULL`, [
      String(user.id),
      req.authTokenHash || '',
    ]);
    await writeAudit(db, user.name, String(user.id), user.role, 'CHANGE_PASSWORD', 'Kata sandi diperbarui & sesi lain dicabut', getClientIp(req));
    res.json({ ok: true, message: 'Kata sandi berhasil diperbarui.' });
  });

  router.post('/profile/2fa/setup', requireAuth, async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) {
      res.status(503).json({ error: 'Database tidak tersedia.' });
      return;
    }
    const secret = generateTotpSecret();
    await db.query(`UPDATE users SET totp_secret = ?, two_factor_enabled = 0 WHERE id = ?`, [secret, String(user.id)]);
    res.json({
      secret,
      otpauthUri: buildOtpAuthUri(user.email, secret, 'MIK Apps'),
    });
  });

  router.post('/profile/2fa/verify', requireAuth, async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) {
      res.status(503).json({ error: 'Database tidak tersedia.' });
      return;
    }
    const code = String(req.body?.code || '').trim();
    const [rows] = await db.query<RowDataPacket[]>(`SELECT totp_secret FROM users WHERE id = ? LIMIT 1`, [String(user.id)]);
    const secret = rows[0]?.totp_secret ? String(rows[0].totp_secret) : null;
    if (!verifyTotpCode(secret, code)) {
      res.status(400).json({ error: 'Kode verifikasi 6 digit tidak valid.' });
      return;
    }
    await db.query(`UPDATE users SET two_factor_enabled = 1 WHERE id = ?`, [String(user.id)]);
    await writeAudit(db, user.name, String(user.id), user.role, 'ENABLE_2FA', 'Autentikasi 2FA TOTP diaktifkan', getClientIp(req));
    res.json({ ok: true });
  });

  router.post('/profile/2fa/disable', requireAuth, async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) {
      res.status(503).json({ error: 'Database tidak tersedia.' });
      return;
    }
    const currentPassword = String(req.body?.currentPassword || '');
    const [rows] = await db.query<RowDataPacket[]>(`SELECT password_hash FROM users WHERE id = ? LIMIT 1`, [String(user.id)]);
    const valid = await verifyPassword(currentPassword, rows[0]?.password_hash ? String(rows[0].password_hash) : null);
    if (!valid) {
      res.status(401).json({ error: 'Kata sandi wajib valid untuk menonaktifkan 2FA.' });
      return;
    }
    await db.query(`UPDATE users SET two_factor_enabled = 0, totp_secret = NULL WHERE id = ?`, [String(user.id)]);
    await writeAudit(db, user.name, String(user.id), user.role, 'DISABLE_2FA', 'Autentikasi 2FA dinonaktifkan', getClientIp(req));
    res.json({ ok: true });
  });

  // Business opportunities
  router.post('/opportunities', requireAuth, requirePerm('opportunities', 'create'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    const title = String(req.body?.title || '').trim();
    const capitalRequired = normalizePositiveMoney(req.body?.capitalRequired);
    const estRoi = String(req.body?.estRoi || '').trim();
    const duration = String(req.body?.duration || '').trim();
    const description = String(req.body?.description || '').trim();
    const status = req.body?.status === 'closed' ? 'closed' : 'open';
    if (!title || !capitalRequired || !estRoi || !duration) {
      res.status(400).json({ error: 'Judul, modal, ROI, dan durasi wajib valid.' });
      return;
    }
    const id = `OP${Date.now()}`;
    await db.query(
      `INSERT INTO business_opportunities (id, title, capital_required, current_fund, est_roi, duration, description, status, created_by, created_at)
       VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?, ?)`,
      [id, title, capitalRequired, estRoi, duration, description, status, user.name, new Date().toISOString().split('T')[0]],
    );
    await writeAudit(db, user.name, String(user.id), user.role, 'CREATE_OPPORTUNITY', `Tambah peluang ${title}`, getClientIp(req));
    res.status(201).json({ ok: true, id });
  });

  router.put('/opportunities/:id', requireAuth, requirePerm('opportunities', 'update'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    const title = String(req.body?.title || '').trim();
    const capitalRequired = normalizePositiveMoney(req.body?.capitalRequired);
    const estRoi = String(req.body?.estRoi || '').trim();
    const duration = String(req.body?.duration || '').trim();
    const description = String(req.body?.description || '').trim();
    const status = req.body?.status === 'closed' ? 'closed' : 'open';
    if (!title || !capitalRequired) return void res.status(400).json({ error: 'Data peluang tidak valid.' });
    await db.query(
      `UPDATE business_opportunities SET title = ?, capital_required = ?, est_roi = ?, duration = ?, description = ?, status = ? WHERE id = ?`,
      [title, capitalRequired, estRoi, duration, description, status, req.params.id],
    );
    await writeAudit(db, user.name, String(user.id), user.role, 'UPDATE_OPPORTUNITY', `Update peluang ${title}`, getClientIp(req));
    res.json({ ok: true });
  });

  router.delete('/opportunities/:id', requireAuth, requirePerm('opportunities', 'delete'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    const [result] = await db.query<RowDataPacket[] & { affectedRows?: number }>(`DELETE FROM business_opportunities WHERE id = ?`, [req.params.id]);
    if ((result as unknown as { affectedRows: number }).affectedRows === 0) {
      return void res.status(409).json({ error: 'Konflik penghapusan: peluang bisnis sudah tidak ada di server.' });
    }
    await writeAudit(db, user.name, String(user.id), user.role, 'DELETE_OPPORTUNITY', `Hapus peluang ${req.params.id}`, getClientIp(req));
    res.json({ ok: true });
  });

  // Investment Targets
  router.post('/targets', requireAuth, requirePerm('targets', 'create'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    const name = String(req.body?.name || '').trim();
    const goal = normalizePositiveMoney(req.body?.goal);
    const deadline = String(req.body?.deadline || '').trim();
    const status = req.body?.status === 'selesai' ? 'selesai' : 'aktif';
    if (!name || !goal || !deadline) return void res.status(400).json({ error: 'Nama target, nominal goal, dan deadline wajib valid.' });
    const id = `T${Date.now()}`;
    await db.query(
      `INSERT INTO investment_targets (id, name, goal, current_amount, deadline, status, allocated_to_pasar_uang, linked_opportunity, created_by, created_at)
       VALUES (?, ?, ?, 0, ?, ?, 0, NULL, ?, ?)`,
      [id, name, goal, deadline, status, user.name, new Date().toISOString().split('T')[0]],
    );
    await writeAudit(db, user.name, String(user.id), user.role, 'CREATE_TARGET', `Tambah target ${name}`, getClientIp(req));
    res.status(201).json({ ok: true, id });
  });

  router.put('/targets/:id', requireAuth, requirePerm('targets', 'update'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    const name = String(req.body?.name || '').trim();
    const goal = normalizePositiveMoney(req.body?.goal);
    const deadline = String(req.body?.deadline || '').trim();
    const status = req.body?.status === 'selesai' ? 'selesai' : 'aktif';
    if (!name || !goal || !deadline) return void res.status(400).json({ error: 'Data target tidak valid.' });
    await db.query(`UPDATE investment_targets SET name = ?, goal = ?, deadline = ?, status = ? WHERE id = ?`, [
      name,
      goal,
      deadline,
      status,
      req.params.id,
    ]);
    await writeAudit(db, user.name, String(user.id), user.role, 'UPDATE_TARGET', `Update target ${name}`, getClientIp(req));
    res.json({ ok: true });
  });

  router.put('/targets/:id/alokasi', requireAuth, requirePerm('targets', 'update'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    const amount = normalizeNonNegativeMoney(req.body?.amount);
    if (amount === null) return void res.status(400).json({ error: 'Nominal alokasi tidak valid.' });

    const [rows] = await db.query<RowDataPacket[]>(`SELECT current_amount FROM investment_targets WHERE id = ? LIMIT 1`, [
      req.params.id,
    ]);
    if (rows.length === 0) return void res.status(404).json({ error: 'Target tidak ditemukan.' });
    const current = Number(rows[0].current_amount);
    if (amount > current) {
      return void res.status(400).json({ error: 'Alokasi pasar uang tidak boleh melebihi dana terkumpul target.' });
    }
    await db.query(`UPDATE investment_targets SET allocated_to_pasar_uang = ? WHERE id = ?`, [amount, req.params.id]);
    await writeAudit(db, user.name, String(user.id), user.role, 'UPDATE_ALOKASI_PU', `Alokasi target ${req.params.id} = ${amount}`, getClientIp(req));
    res.json({ ok: true });
  });

  router.put('/targets/:id/link-opportunity', requireAuth, requirePerm('targets', 'update'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    const opportunityId = req.body?.opportunityId ? String(req.body.opportunityId) : null;
    await db.query(`UPDATE investment_targets SET linked_opportunity = ? WHERE id = ?`, [opportunityId, req.params.id]);
    await writeAudit(db, user.name, String(user.id), user.role, 'LINK_TARGET_OPP', `Link target ${req.params.id} -> ${opportunityId || 'none'}`, getClientIp(req));
    res.json({ ok: true });
  });

  router.delete('/targets/:id', requireAuth, requirePerm('targets', 'delete'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    const [result] = await db.query<RowDataPacket[] & { affectedRows?: number }>(`DELETE FROM investment_targets WHERE id = ?`, [req.params.id]);
    if ((result as unknown as { affectedRows: number }).affectedRows === 0) {
      return void res.status(409).json({ error: 'Konflik penghapusan: target investasi sudah tidak tersedia di server.' });
    }
    await writeAudit(db, user.name, String(user.id), user.role, 'DELETE_TARGET', `Hapus target ${req.params.id}`, getClientIp(req));
    res.json({ ok: true });
  });

  // Deposits & Reversals (never silent delete!)
  router.post('/deposits', requireAuth, requirePerm('deposits', 'create'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });

    const targetId = String(req.body?.targetId || '').trim();
    const type = req.body?.type === 'dividen' ? 'dividen' : 'modal';
    const investor = type === 'modal' ? String(req.body?.investor || user.name).trim() : 'Sistem';
    const amount = normalizePositiveMoney(req.body?.amount);
    const note = String(req.body?.note || '').trim();
    const idempotencyKey = req.body?.idempotencyKey ? String(req.body.idempotencyKey).slice(0, 110) : null;

    if (!targetId || !amount || !investor) {
      return void res.status(400).json({ error: 'Target, investor, dan jumlah setoran wajib valid.' });
    }

    if (idempotencyKey) {
      const [existing] = await db.query<RowDataPacket[]>(`SELECT id FROM deposits WHERE idempotency_key = ? LIMIT 1`, [
        idempotencyKey,
      ]);
      if (existing.length > 0) {
        return void res.json({ ok: true, id: String(existing[0].id), deduplicated: true });
      }
    }

    const [targets] = await db.query<RowDataPacket[]>(`SELECT id FROM investment_targets WHERE id = ? LIMIT 1`, [targetId]);
    if (targets.length === 0) {
      return void res.status(404).json({ error: 'Target investasi tidak ditemukan.' });
    }

    const id = `DEP-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const today = new Date().toISOString().split('T')[0];

    await db.query(
      `INSERT INTO deposits (id, target_id, date, investor, user_id, amount, note, type, status, idempotency_key, created_by_user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
      [id, targetId, today, investor, String(user.id), amount, note, type, idempotencyKey, String(user.id)],
    );
    await writeAudit(db, user.name, String(user.id), user.role, 'CREATE_DEPOSIT', `${type} ${amount} (${investor})`, getClientIp(req));
    res.status(201).json({ ok: true, id });
  });

  router.post('/deposits/:id/verify', requireAuth, requirePerm('deposits', 'update'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const [rows] = await conn.query<RowDataPacket[]>(`SELECT * FROM deposits WHERE id = ? FOR UPDATE`, [req.params.id]);
      if (rows.length === 0) {
        await conn.rollback();
        return void res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
      }
      const dep = rows[0];
      if (dep.status !== 'pending') {
        await conn.rollback();
        return void res.status(409).json({ error: `Konflik verifikasi: transaksi sudah berstatus ${dep.status}.` });
      }
      await conn.query(`UPDATE deposits SET status = 'verified' WHERE id = ?`, [req.params.id]);
      if (dep.type === 'modal') {
        await conn.query(`UPDATE investment_targets SET current_amount = current_amount + ? WHERE id = ?`, [
          Number(dep.amount),
          String(dep.target_id),
        ]);
      }
      await writeAudit(conn, user.name, String(user.id), user.role, 'VERIFY_DEPOSIT', `Verifikasi ${req.params.id} (${dep.amount})`, getClientIp(req));
      await conn.commit();
      res.json({ ok: true });
    } catch (err) {
      await conn.rollback();
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal memverifikasi transaksi.' });
    } finally {
      conn.release();
    }
  });

  router.post('/deposits/:id/reverse', requireAuth, requirePerm('deposits', 'delete'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });

    const reason = String(req.body?.reason || '').trim();
    if (reason.length < 4) {
      return void res.status(400).json({ error: 'Alasan koreksi/reversal wajib diisi minimal 4 karakter.' });
    }

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const [rows] = await conn.query<RowDataPacket[]>(`SELECT * FROM deposits WHERE id = ? FOR UPDATE`, [req.params.id]);
      if (rows.length === 0) {
        await conn.rollback();
        return void res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
      }
      const orig = rows[0];
      if (orig.status === 'reversed' || orig.reversed_from_id) {
        await conn.rollback();
        return void res.status(409).json({ error: 'Konflik koreksi: transaksi ini sudah direversal sebelumnya.' });
      }

      const origAmt = Number(orig.amount);
      await conn.query(`UPDATE deposits SET status = 'reversed', reversal_reason = ? WHERE id = ?`, [reason, req.params.id]);

      const revId = `REV-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      await conn.query(
        `INSERT INTO deposits (id, target_id, date, investor, user_id, amount, note, type, status, reversed_from_id, reversal_reason, created_by_user_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'verified', ?, ?, ?)`,
        [
          revId,
          String(orig.target_id),
          new Date().toISOString().split('T')[0],
          String(orig.investor),
          orig.user_id ? String(orig.user_id) : null,
          -origAmt,
          `Koreksi/Reversal #${orig.id}: ${reason}`,
          String(orig.type),
          String(orig.id),
          reason,
          String(user.id),
        ],
      );

      if (orig.status === 'verified' && orig.type === 'modal') {
        await conn.query(
          `UPDATE investment_targets SET current_amount = GREATEST(0, current_amount - ?) WHERE id = ?`,
          [origAmt, String(orig.target_id)],
        );
      }

      await writeAudit(
        conn,
        user.name,
        String(user.id),
        user.role,
        'REVERSE_DEPOSIT',
        `Reversal transaksi ${orig.id} (${origAmt}): ${reason}`,
        getClientIp(req),
      );
      await conn.commit();
      res.json({ ok: true, reversalId: revId });
    } catch (err) {
      await conn.rollback();
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal membuat reversal transaksi.' });
    } finally {
      conn.release();
    }
  });

  // Pasar Uang Profit (30% max cap per target enforced in transaction)
  router.post('/pasar-uang-profits', requireAuth, requirePerm('deposits', 'create'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });

    const targetId = String(req.body?.targetId || '').trim();
    const date = String(req.body?.date || new Date().toISOString().split('T')[0]).trim();
    const amount = normalizePositiveMoney(req.body?.amount);
    const note = String(req.body?.note || '').trim();
    if (!targetId || !amount) return void res.status(400).json({ error: 'Target dan jumlah keuntungan wajib valid.' });

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const [tRows] = await conn.query<RowDataPacket[]>(
        `SELECT allocated_to_pasar_uang FROM investment_targets WHERE id = ? FOR UPDATE`,
        [targetId],
      );
      if (tRows.length === 0) {
        await conn.rollback();
        return void res.status(404).json({ error: 'Target tidak ditemukan.' });
      }
      const allocated = Number(tRows[0].allocated_to_pasar_uang || 0);
      const maxAllowed = allocated * 0.3;

      const [[sumRow]] = await conn.query<RowDataPacket[]>(
        `SELECT COALESCE(SUM(amount), 0) AS total_existing FROM pasar_uang_profits WHERE target_id = ?`,
        [targetId],
      );
      const existing = Number(sumRow?.total_existing || 0);
      if (existing + amount > maxAllowed) {
        await conn.rollback();
        return void res.status(400).json({ error: 'Total keuntungan melebihi batas maksimal 30% dari alokasi pasar uang target.' });
      }

      const id = `PU${Date.now()}`;
      await conn.query(
        `INSERT INTO pasar_uang_profits (id, target_id, date, amount, note, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
        [id, targetId, date, amount, note, new Date().toISOString()],
      );
      await writeAudit(conn, user.name, String(user.id), user.role, 'CREATE_PU_PROFIT', `Keuntungan pasar uang ${amount} pada ${targetId}`, getClientIp(req));
      await conn.commit();
      res.status(201).json({ ok: true, id });
    } catch (err) {
      await conn.rollback();
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal mencatat keuntungan.' });
    } finally {
      conn.release();
    }
  });

  // Mitra
  router.post('/mitra', requireAuth, requirePerm('mitra', 'create'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim();
    const status = req.body?.status === 'aktif' ? 'aktif' : 'pending';
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !phone) {
      return void res.status(400).json({ error: 'Data mitra tidak lengkap.' });
    }
    const id = `M${Date.now()}`;
    await db.query(
      `INSERT INTO mitra_partners (id, name, email, phone, join_date, status, total_invest, verified)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
      [id, name, email, phone, new Date().toISOString().split('T')[0], status, status === 'aktif' ? 1 : 0],
    );
    await writeAudit(db, user.name, String(user.id), user.role, 'CREATE_MITRA', `Tambah mitra ${name}`, getClientIp(req));
    res.status(201).json({ ok: true, id });
  });

  router.post('/mitra/:id/verify', requireAuth, requirePerm('mitra', 'update'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    await db.query(`UPDATE mitra_partners SET verified = 1, status = 'aktif' WHERE id = ?`, [req.params.id]);
    await writeAudit(db, user.name, String(user.id), user.role, 'VERIFY_MITRA', `Verifikasi mitra ${req.params.id}`, getClientIp(req));
    res.json({ ok: true });
  });

  router.delete('/mitra/:id', requireAuth, requirePerm('mitra', 'delete'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    await db.query(`DELETE FROM mitra_partners WHERE id = ?`, [req.params.id]);
    await writeAudit(db, user.name, String(user.id), user.role, 'DELETE_MITRA', `Hapus mitra ${req.params.id}`, getClientIp(req));
    res.json({ ok: true });
  });

  // Operational Expenses & Reversal
  router.post('/operational', requireAuth, requirePerm('operational', 'create'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    const date = String(req.body?.date || new Date().toISOString().split('T')[0]).trim();
    const category = String(req.body?.category || '').trim();
    const amount = normalizePositiveMoney(req.body?.amount);
    const note = String(req.body?.note || '').trim();
    const requestedPaid = req.body?.status === 'paid' && hasPermission(user.role, 'operational', 'update');
    const status = requestedPaid ? 'paid' : 'pending';
    const idempotencyKey = req.body?.idempotencyKey ? String(req.body.idempotencyKey).slice(0, 110) : null;
    if (!category || !amount) return void res.status(400).json({ error: 'Kategori dan jumlah biaya wajib valid.' });

    if (idempotencyKey) {
      const [existing] = await db.query<RowDataPacket[]>(
        `SELECT id FROM operational_expenses WHERE idempotency_key = ? LIMIT 1`,
        [idempotencyKey],
      );
      if (existing.length > 0) return void res.json({ ok: true, id: String(existing[0].id), deduplicated: true });
    }

    const id = `OPS-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    await db.query(
      `INSERT INTO operational_expenses (id, date, category, amount, note, status, paid_by, idempotency_key, created_by_user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, date, category, amount, note, status, status === 'paid' ? user.name : '-', idempotencyKey, String(user.id)],
    );
    await writeAudit(db, user.name, String(user.id), user.role, 'CREATE_OPERATIONAL', `Catat biaya ${category} ${amount}`, getClientIp(req));
    res.status(201).json({ ok: true, id });
  });

  router.put('/operational/:id', requireAuth, requirePerm('operational', 'update'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    const date = String(req.body?.date || '').trim();
    const category = String(req.body?.category || '').trim();
    const amount = normalizePositiveMoney(req.body?.amount);
    const note = String(req.body?.note || '').trim();
    const status = req.body?.status === 'paid' ? 'paid' : 'pending';
    if (!date || !category || !amount) return void res.status(400).json({ error: 'Data operasional tidak valid.' });
    await db.query(
      `UPDATE operational_expenses SET date = ?, category = ?, amount = ?, note = ?, status = ?, paid_by = ? WHERE id = ? AND status <> 'reversed'`,
      [date, category, amount, note, status, status === 'paid' ? user.name : '-', req.params.id],
    );
    await writeAudit(db, user.name, String(user.id), user.role, 'UPDATE_OPERATIONAL', `Update biaya ${category}`, getClientIp(req));
    res.json({ ok: true });
  });

  router.post('/operational/:id/pay', requireAuth, requirePerm('operational', 'update'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    const [result] = await db.query(
      `UPDATE operational_expenses SET status = 'paid', paid_by = ? WHERE id = ? AND status = 'pending'`,
      [user.name, req.params.id],
    );
    if ((result as { affectedRows: number }).affectedRows === 0) {
      return void res.status(409).json({ error: 'Konflik pembayaran: biaya sudah lunas, direversal, atau dihapus.' });
    }
    await writeAudit(db, user.name, String(user.id), user.role, 'PAY_OPERATIONAL', `Bayar biaya ${req.params.id}`, getClientIp(req));
    res.json({ ok: true });
  });

  router.post('/operational/:id/reverse', requireAuth, requirePerm('operational', 'delete'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    const reason = String(req.body?.reason || '').trim();
    if (reason.length < 4) return void res.status(400).json({ error: 'Alasan koreksi wajib diisi minimal 4 karakter.' });

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const [rows] = await conn.query<RowDataPacket[]>(
        `SELECT * FROM operational_expenses WHERE id = ? FOR UPDATE`,
        [req.params.id],
      );
      if (rows.length === 0) {
        await conn.rollback();
        return void res.status(404).json({ error: 'Biaya tidak ditemukan.' });
      }
      const orig = rows[0];
      if (orig.status === 'reversed' || orig.reversed_from_id) {
        await conn.rollback();
        return void res.status(409).json({ error: 'Konflik koreksi: biaya ini sudah direversal.' });
      }
      await conn.query(`UPDATE operational_expenses SET status = 'reversed', reversal_reason = ? WHERE id = ?`, [
        reason,
        req.params.id,
      ]);
      const revId = `OPSREV-${Date.now()}`;
      await conn.query(
        `INSERT INTO operational_expenses (id, date, category, amount, note, status, paid_by, reversed_from_id, reversal_reason, created_by_user_id)
         VALUES (?, ?, ?, ?, ?, 'paid', ?, ?, ?, ?)`,
        [
          revId,
          new Date().toISOString().split('T')[0],
          String(orig.category),
          -Number(orig.amount),
          `Koreksi/Reversal #${orig.id}: ${reason}`,
          user.name,
          String(orig.id),
          reason,
          String(user.id),
        ],
      );
      await writeAudit(
        conn,
        user.name,
        String(user.id),
        user.role,
        'REVERSE_OPERATIONAL',
        `Reversal biaya ${orig.id} (${orig.amount}): ${reason}`,
        getClientIp(req),
      );
      await conn.commit();
      res.json({ ok: true, reversalId: revId });
    } catch (err) {
      await conn.rollback();
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal membuat reversal biaya.' });
    } finally {
      conn.release();
    }
  });

  // Users (Admin only)
  router.post('/users', requireAuth, requirePerm('users', 'create'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const actor = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim();
    const role = (['admin', 'manager', 'investor', 'mitra'].includes(req.body?.role) ? req.body.role : 'investor') as UserRole;
    const status = (['active', 'inactive', 'pending'].includes(req.body?.status) ? req.body.status : 'active') as UserAccount['status'];
    const initialPassword = String(req.body?.password || '').trim();
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return void res.status(400).json({ error: 'Nama dan email wajib valid.' });
    if (initialPassword && !isStrongPassword(initialPassword)) {
      return void res.status(400).json({ error: 'Kata sandi awal minimal 8 karakter dengan huruf dan angka.' });
    }
    const [dup] = await db.query<RowDataPacket[]>(`SELECT id FROM users WHERE email = ? LIMIT 1`, [email]);
    if (dup.length > 0) return void res.status(409).json({ error: 'Email sudah terdaftar.' });

    const id = `USR-${Date.now()}`;
    const hash = initialPassword ? await hashPassword(initialPassword) : null;
    await db.query(
      `INSERT INTO users (id, name, email, password_hash, password_source, must_change_password, role, status, phone, join_date, last_login)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '-')`,
      [id, name, email, hash, hash ? 'admin_created' : 'unclaimed', hash ? 1 : 0, role, status, phone, new Date().toISOString().split('T')[0]],
    );
    await writeAudit(db, actor.name, String(actor.id), actor.role, 'CREATE_USER', `Tambah user ${email} (${role})`, getClientIp(req));
    res.status(201).json({ ok: true, id });
  });

  router.put('/users/:id', requireAuth, requirePerm('users', 'update'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const actor = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim();
    const role = (['admin', 'manager', 'investor', 'mitra'].includes(req.body?.role) ? req.body.role : 'investor') as UserRole;
    const status = (['active', 'inactive', 'pending'].includes(req.body?.status) ? req.body.status : 'active') as UserAccount['status'];
    const resetPassword = String(req.body?.password || '').trim();
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return void res.status(400).json({ error: 'Data user tidak valid.' });
    if (resetPassword && !isStrongPassword(resetPassword)) {
      return void res.status(400).json({ error: 'Kata sandi baru minimal 8 karakter dengan huruf dan angka.' });
    }
    if (resetPassword) {
      const hash = await hashPassword(resetPassword);
      await db.query(
        `UPDATE users SET name = ?, email = ?, phone = ?, role = ?, status = ?, password_hash = ?, must_change_password = 1 WHERE id = ?`,
        [name, email, phone, role, status, hash, req.params.id],
      );
      await db.query(`UPDATE sessions SET revoked_at = NOW() WHERE user_id = ?`, [req.params.id]);
    } else {
      await db.query(`UPDATE users SET name = ?, email = ?, phone = ?, role = ?, status = ? WHERE id = ?`, [
        name,
        email,
        phone,
        role,
        status,
        req.params.id,
      ]);
    }
    await writeAudit(db, actor.name, String(actor.id), actor.role, 'UPDATE_USER', `Update user ${email} (${role})`, getClientIp(req));
    res.json({ ok: true });
  });

  router.post('/users/:id/approve', requireAuth, requirePerm('users', 'approve'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const actor = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    await db.query(`UPDATE users SET status = 'active' WHERE id = ?`, [req.params.id]);
    await writeAudit(db, actor.name, String(actor.id), actor.role, 'APPROVE_USER', `Setujui user ${req.params.id}`, getClientIp(req));
    res.json({ ok: true });
  });

  router.delete('/users/:id', requireAuth, requirePerm('users', 'delete'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const actor = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    if (String(actor.id) === String(req.params.id)) {
      return void res.status(400).json({ error: 'Tidak dapat menghapus akun sendiri.' });
    }
    const [target] = await db.query<RowDataPacket[]>(`SELECT role FROM users WHERE id = ? LIMIT 1`, [req.params.id]);
    if (target[0]?.role === 'admin') {
      return void res.status(400).json({ error: 'Akun Administrator dilindungi dan tidak dapat dihapus langsung.' });
    }
    await db.query(`DELETE FROM users WHERE id = ?`, [req.params.id]);
    await writeAudit(db, actor.name, String(actor.id), actor.role, 'DELETE_USER', `Hapus user ${req.params.id}`, getClientIp(req));
    res.json({ ok: true });
  });

  // Products (Lapak)
  router.post('/products', requireAuth, requirePerm('products', 'create'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    const name = String(req.body?.name || '').trim();
    const category = String(req.body?.category || 'Lainnya').trim();
    const price = normalizePositiveMoney(req.body?.price);
    const stock = Math.max(0, Math.floor(Number(req.body?.stock || 0)));
    const status = req.body?.status === 'inactive' ? 'inactive' : 'active';
    const description = String(req.body?.description || '').trim();
    if (!name || !price) return void res.status(400).json({ error: 'Nama dan harga produk wajib valid.' });
    const id = `P${Date.now()}`;
    await db.query(
      `INSERT INTO products (id, name, category, price, stock, sold, revenue, status, description) VALUES (?, ?, ?, ?, ?, 0, 0, ?, ?)`,
      [id, name, category, price, stock, status, description],
    );
    await writeAudit(db, user.name, String(user.id), user.role, 'CREATE_PRODUCT', `Tambah produk ${name}`, getClientIp(req));
    res.status(201).json({ ok: true, id });
  });

  router.put('/products/:id', requireAuth, requirePerm('products', 'update'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    const name = String(req.body?.name || '').trim();
    const category = String(req.body?.category || 'Lainnya').trim();
    const price = normalizePositiveMoney(req.body?.price);
    const stock = Math.max(0, Math.floor(Number(req.body?.stock || 0)));
    const status = req.body?.status === 'inactive' ? 'inactive' : 'active';
    const description = String(req.body?.description || '').trim();
    const expectedStock = req.body?.expectedStock !== undefined ? Number(req.body.expectedStock) : null;
    if (!name || !price) return void res.status(400).json({ error: 'Data produk tidak valid.' });

    const [existing] = await db.query<RowDataPacket[]>(`SELECT stock FROM products WHERE id = ? LIMIT 1`, [req.params.id]);
    if (existing.length === 0) {
      return void res.status(409).json({ error: 'Konflik stok: produk sudah dihapus di server.' });
    }
    if (expectedStock !== null && Number.isFinite(expectedStock) && Number(existing[0].stock) !== expectedStock) {
      return void res.status(409).json({
        error: `Konflik stok pada ${name}: stok server saat ini ${existing[0].stock}, bukan ${expectedStock}.`,
      });
    }

    await db.query(
      `UPDATE products SET name = ?, category = ?, price = ?, stock = ?, status = ?, description = ? WHERE id = ?`,
      [name, category, price, stock, status, description, req.params.id],
    );
    await writeAudit(db, user.name, String(user.id), user.role, 'UPDATE_PRODUCT', `Update produk ${name}`, getClientIp(req));
    res.json({ ok: true });
  });

  router.delete('/products/:id', requireAuth, requirePerm('products', 'delete'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    const [result] = await db.query(`DELETE FROM products WHERE id = ?`, [req.params.id]);
    if ((result as { affectedRows: number }).affectedRows === 0) {
      return void res.status(409).json({ error: 'Konflik penghapusan: produk sudah tidak tersedia di server.' });
    }
    await writeAudit(db, user.name, String(user.id), user.role, 'DELETE_PRODUCT', `Hapus produk ${req.params.id}`, getClientIp(req));
    res.json({ ok: true });
  });

  // Documents (Real upload & confined file download)
  router.post('/documents', requireAuth, requirePerm('documents', 'create'), upload.single('file'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });

    const file = req.file;
    const category = (['Legal', 'Kontrak', 'Laporan', 'Proposal'].includes(req.body?.category) ? req.body.category : 'Legal') as
      | 'Legal'
      | 'Kontrak'
      | 'Laporan'
      | 'Proposal';
    const description = String(req.body?.description || '').trim();
    const displayName = String(req.body?.name || file?.originalname || '').trim();
    if (!displayName) return void res.status(400).json({ error: 'Nama atau berkas dokumen wajib diisi.' });

    const ext = file ? path.extname(file.originalname).replace('.', '').toUpperCase() || 'FILE' : String(req.body?.fileType || 'PDF');
    const sizeLabel = file ? formatSizeLabel(file.size) : String(req.body?.size || '120 KB');
    const id = `D${Date.now()}`;

    await db.query(
      `INSERT INTO documents (id, name, file_type, size_label, stored_filename, mime_type, uploaded_by, upload_date, category, status, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
      [
        id,
        displayName,
        ext,
        sizeLabel,
        file ? file.filename : null,
        file ? file.mimetype : 'text/plain',
        user.name,
        new Date().toISOString().split('T')[0],
        category,
        description,
      ],
    );
    await writeAudit(db, user.name, String(user.id), user.role, 'UPLOAD_DOCUMENT', `Unggah dokumen ${displayName}`, getClientIp(req));
    res.status(201).json({ ok: true, id });
  });

  router.get('/documents/:id/download', requireAuth, requirePerm('documents', 'read'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    const [rows] = await db.query<RowDataPacket[]>(`SELECT * FROM documents WHERE id = ? LIMIT 1`, [req.params.id]);
    if (rows.length === 0) return void res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
    const doc = rows[0];
    const safeDownloadName = String(doc.name).replace(/[^a-zA-Z0-9._-]/g, '_');

    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (doc.stored_filename) {
      const resolved = path.resolve(UPLOAD_DIR, String(doc.stored_filename));
      if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
        return void res.status(404).json({ error: 'Berkas fisik tidak ditemukan di penyimpanan.' });
      }
      res.download(resolved, safeDownloadName);
      return;
    }

    const summary = `Dokumen: ${doc.name}\nKategori: ${doc.category}\nDiunggah oleh: ${doc.uploaded_by}\nTanggal: ${doc.upload_date}\nDeskripsi: ${doc.description}\n`;
    res.setHeader('Content-Disposition', `attachment; filename="${safeDownloadName}.txt"`);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(summary);
  });

  router.delete('/documents/:id', requireAuth, requirePerm('documents', 'delete'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    const [rows] = await db.query<RowDataPacket[]>(`SELECT stored_filename FROM documents WHERE id = ? LIMIT 1`, [req.params.id]);
    if (rows[0]?.stored_filename) {
      const resolved = path.resolve(UPLOAD_DIR, String(rows[0].stored_filename));
      if (resolved.startsWith(UPLOAD_DIR + path.sep) && fs.existsSync(resolved)) {
        fs.unlinkSync(resolved);
      }
    }
    await db.query(`DELETE FROM documents WHERE id = ?`, [req.params.id]);
    await writeAudit(db, user.name, String(user.id), user.role, 'DELETE_DOCUMENT', `Hapus dokumen ${req.params.id}`, getClientIp(req));
    res.json({ ok: true });
  });

  // Reports (Generate & Download)
  router.post('/reports', requireAuth, requirePerm('reports', 'read'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    const name = String(req.body?.name || '').trim();
    const period = String(req.body?.period || 'Bulan Ini').trim();
    const type = String(req.body?.type || 'Keuangan').trim();
    const format = (['PDF', 'XLSX', 'CSV'].includes(req.body?.format) ? req.body.format : 'CSV') as 'PDF' | 'XLSX' | 'CSV';
    const include = String(req.body?.include || 'all').trim();
    if (!name) return void res.status(400).json({ error: 'Nama laporan wajib diisi.' });

    const scoped = await loadScopedAppData(db, user);
    const totalModal = scoped.deposits.filter((d) => d.type === 'modal' && d.status === 'verified').reduce((s, d) => s + d.amount, 0);
    const totalDiv = scoped.deposits.filter((d) => d.type === 'dividen' && d.status === 'verified').reduce((s, d) => s + d.amount, 0);
    const totalOps = scoped.operational.filter((o) => o.status === 'paid').reduce((s, o) => s + o.amount, 0);

    const summaryText = `Laporan: ${name}\nPeriode: ${period}\nTipe: ${type}\nTotal Modal Terverifikasi: ${totalModal}\nTotal Dividen: ${totalDiv}\nTotal Operasional Lunas: ${totalOps}\n`;
    const id = `R${Date.now()}`;
    await db.query(
      `INSERT INTO reports (id, name, period, generated_by, generated_at, type, format, include_scope, summary_text)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, name, period, user.name, new Date().toLocaleDateString('id-ID'), type, format, include, summaryText],
    );
    await writeAudit(db, user.name, String(user.id), user.role, 'GENERATE_REPORT', `Generate ${name} (${format})`, getClientIp(req));
    res.status(201).json({ ok: true, id });
  });

  router.delete('/reports/:id', requireAuth, requirePerm('reports', 'delete'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    await db.query(`DELETE FROM reports WHERE id = ?`, [req.params.id]);
    await writeAudit(db, user.name, String(user.id), user.role, 'DELETE_REPORT', `Hapus laporan ${req.params.id}`, getClientIp(req));
    res.json({ ok: true });
  });

  // Settings & Admin Tools
  router.put('/settings', requireAuth, async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (user.role !== 'admin') return void res.status(403).json({ error: 'Hanya Administrator yang dapat mengubah pengaturan sistem.' });
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    const nextSettings = req.body as CompanySettings;
    if (!nextSettings || !nextSettings.companyName) return void res.status(400).json({ error: 'Pengaturan tidak valid.' });
    await db.query(
      `INSERT INTO company_settings (id, payload) VALUES ('default', ?) ON DUPLICATE KEY UPDATE payload = VALUES(payload)`,
      [JSON.stringify(nextSettings)],
    );
    await writeAudit(db, user.name, String(user.id), user.role, 'UPDATE_SETTINGS', 'Perbarui pengaturan sistem', getClientIp(req));
    res.json({ ok: true });
  });

  router.post('/admin/reset-dev-seed', requireAuth, async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (user.role !== 'admin') return void res.status(403).json({ error: 'Akses ditolak.' });
    if (process.env.NODE_ENV === 'production') {
      return void res.status(403).json({ error: 'Reset dev seed dinonaktifkan pada mode produksi.' });
    }
    if (!db) return void res.status(503).json({ error: 'Database tidak tersedia.' });
    await seedDevelopmentDataIfEnabled(db, true);
    await writeAudit(db, user.name, String(user.id), user.role, 'RESET_DEV_SEED', 'Reset dataset development', getClientIp(req));
    res.json({ ok: true });
  });

  // Public Content CMS helpers
  async function loadPublicCompanyProfile(db: Pool): Promise<PublicCompanyProfile> {
    const [settingRows] = await db.query<RowDataPacket[]>(
      `SELECT payload FROM company_settings WHERE id = 'default' LIMIT 1`,
    );
    let parsed: Partial<CompanySettings> = DEV_APP_DATA.settings;
    if (settingRows.length > 0 && settingRows[0].payload) {
      const raw = settingRows[0].payload;
      parsed = typeof raw === 'string' ? (JSON.parse(raw) as Partial<CompanySettings>) : (raw as Partial<CompanySettings>);
    }
    return {
      companyName: String(parsed.companyName || DEFAULT_PUBLIC_CONTENT.identity.appName),
      email: String(parsed.email || DEFAULT_PUBLIC_CONTENT.contact.email),
      phone: String(parsed.phone || ''),
      address: String(parsed.address || ''),
      website: String(parsed.website || ''),
    };
  }

  function parseStoredContent(raw: unknown): PublicContent {
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return validateAndNormalizePublicContent(parsed).content;
    } catch {
      return DEFAULT_PUBLIC_CONTENT;
    }
  }

  async function ensurePublicContentState(db: Pool): Promise<RowDataPacket> {
    const [rows] = await db.query<RowDataPacket[]>(`SELECT * FROM public_content_state WHERE id = 'default' LIMIT 1`);
    if (rows.length > 0) return rows[0];

    const initialJson = JSON.stringify(DEFAULT_PUBLIC_CONTENT);
    const nowLabel = new Date().toLocaleString('id-ID');
    await db.query(
      `INSERT IGNORE INTO public_content_state (id, draft_json, published_json, published_version, draft_updated_at, draft_updated_by, published_at, published_by)
       VALUES ('default', ?, ?, 1, ?, 'Sistem (Bawaan)', ?, 'Sistem (Bawaan)')`,
      [initialJson, initialJson, nowLabel, nowLabel],
    );
    await db.query(
      `INSERT IGNORE INTO public_content_versions (id, version_number, status, summary, content_json, created_by, created_by_user_id, created_at)
       VALUES ('PCV-INIT-1', 1, 'published', 'Konten awal landing page MIK Apps', ?, 'Sistem (Bawaan)', NULL, ?)`,
      [initialJson, nowLabel],
    );
    const [created] = await db.query<RowDataPacket[]>(`SELECT * FROM public_content_state WHERE id = 'default' LIMIT 1`);
    return created[0];
  }

  // Public endpoint: published landing page content only (never draft!)
  router.get('/public/content', async (_req, res) => {
    const fallbackProfile: PublicCompanyProfile = {
      companyName: DEV_APP_DATA.settings.companyName,
      email: DEV_APP_DATA.settings.email,
      phone: DEV_APP_DATA.settings.phone,
      address: DEV_APP_DATA.settings.address,
      website: DEV_APP_DATA.settings.website,
    };
    const db = await getDbPool();
    if (!db) {
      res.json({
        content: DEFAULT_PUBLIC_CONTENT,
        publishedVersion: 0,
        publishedAt: null,
        companyProfile: fallbackProfile,
      });
      return;
    }
    const [stateRow, companyProfile] = await Promise.all([
      ensurePublicContentState(db),
      loadPublicCompanyProfile(db),
    ]);
    res.json({
      content: parseStoredContent(stateRow.published_json),
      publishedVersion: Number(stateRow.published_version || 1),
      publishedAt: stateRow.published_at ? String(stateRow.published_at) : null,
      companyProfile,
    });
  });

  // Public image serving with strict path confinement
  router.get('/public/media/:filename', async (req, res) => {
    const rawName = String(req.params.filename || '');
    if (!/^pub-[a-zA-Z0-9._-]+\.(png|jpg|jpeg|webp)$/.test(rawName)) {
      res.status(400).json({ error: 'Nama berkas gambar tidak valid.' });
      return;
    }
    const resolved = path.resolve(PUBLIC_MEDIA_DIR, rawName);
    if (!resolved.startsWith(PUBLIC_MEDIA_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Gambar tidak ditemukan.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(resolved);
  });

  // Admin / Manager CMS endpoints
  router.get('/public-content/admin', requireAuth, requirePerm('public_content', 'read'), async (_req, res) => {
    const db = await getDbPool();
    if (!db) return void res.status(503).json({ error: 'Database MySQL belum terhubung.' });

    const [stateRow, companyProfile, [versionRows]] = await Promise.all([
      ensurePublicContentState(db),
      loadPublicCompanyProfile(db),
      db.query<RowDataPacket[]>(
        `SELECT id, version_number, status, summary, created_by, created_at
         FROM public_content_versions
         ORDER BY version_number DESC, created_ts DESC
         LIMIT 30`,
      ),
    ]);

    const draft = parseStoredContent(stateRow.draft_json);
    const published = parseStoredContent(stateRow.published_json);
    res.json({
      draft,
      published,
      publishedVersion: Number(stateRow.published_version || 1),
      draftUpdatedAt: stateRow.draft_updated_at ? String(stateRow.draft_updated_at) : null,
      draftUpdatedBy: stateRow.draft_updated_by ? String(stateRow.draft_updated_by) : null,
      publishedAt: stateRow.published_at ? String(stateRow.published_at) : null,
      publishedBy: stateRow.published_by ? String(stateRow.published_by) : null,
      hasUnpublishedChanges: JSON.stringify(draft) !== JSON.stringify(published),
      versions: versionRows.map((v) => ({
        id: String(v.id),
        versionNumber: Number(v.version_number),
        status: v.status === 'restored' ? 'restored' : 'published',
        summary: String(v.summary || ''),
        createdBy: String(v.created_by || '-'),
        createdAt: String(v.created_at || ''),
      })),
      companyProfile,
    });
  });

  router.put('/public-content/draft', requireAuth, requirePerm('public_content', 'update'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database MySQL belum terhubung.' });

    const validated = validateAndNormalizePublicContent(req.body?.content);
    if (!validated.ok) {
      return void res.status(400).json({
        error: validated.errors[0] || 'Beberapa kolom wajib belum valid.',
        errors: validated.errors,
      });
    }

    await ensurePublicContentState(db);
    const nowLabel = new Date().toLocaleString('id-ID');
    await db.query(
      `UPDATE public_content_state
       SET draft_json = ?, draft_updated_at = ?, draft_updated_by = ?
       WHERE id = 'default'`,
      [JSON.stringify(validated.content), nowLabel, user.name],
    );
    await writeAudit(
      db,
      user.name,
      String(user.id),
      user.role,
      'SAVE_PUBLIC_CONTENT_DRAFT',
      'Menyimpan draf konten halaman publik',
      getClientIp(req),
    );
    res.json({ ok: true, content: validated.content, draftUpdatedAt: nowLabel, draftUpdatedBy: user.name });
  });

  router.post('/public-content/publish', requireAuth, requirePerm('public_content', 'approve'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database MySQL belum terhubung.' });

    const summary = String(req.body?.summary || '').trim().slice(0, 240) || 'Pembaruan konten halaman publik';
    const hasInlineContent = req.body?.content && typeof req.body.content === 'object';

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      await ensurePublicContentState(db);
      const [rows] = await conn.query<RowDataPacket[]>(
        `SELECT * FROM public_content_state WHERE id = 'default' FOR UPDATE`,
      );
      const current = rows[0];
      const sourceContent = hasInlineContent ? req.body.content : parseStoredContent(current.draft_json);
      const validated = validateAndNormalizePublicContent(sourceContent);
      if (!validated.ok) {
        await conn.rollback();
        return void res.status(400).json({
          error: validated.errors[0] || 'Konten belum memenuhi validasi untuk diterbitkan.',
          errors: validated.errors,
        });
      }

      const nextVersion = Number(current.published_version || 0) + 1;
      const nowLabel = new Date().toLocaleString('id-ID');
      const serialized = JSON.stringify(validated.content);

      await conn.query(
        `UPDATE public_content_state
         SET draft_json = ?, published_json = ?, published_version = ?, draft_updated_at = ?, draft_updated_by = ?, published_at = ?, published_by = ?
         WHERE id = 'default'`,
        [serialized, serialized, nextVersion, nowLabel, user.name, nowLabel, user.name],
      );

      const versionId = `PCV-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await conn.query(
        `INSERT INTO public_content_versions (id, version_number, status, summary, content_json, created_by, created_by_user_id, created_at)
         VALUES (?, ?, 'published', ?, ?, ?, ?, ?)`,
        [versionId, nextVersion, summary, serialized, user.name, String(user.id), nowLabel],
      );

      await writeAudit(
        conn,
        user.name,
        String(user.id),
        user.role,
        'PUBLISH_PUBLIC_CONTENT',
        `Menerbitkan versi v${nextVersion}: ${summary}`,
        getClientIp(req),
      );
      await conn.commit();
      res.json({ ok: true, publishedVersion: nextVersion, publishedAt: nowLabel, versionId });
    } catch (err) {
      await conn.rollback();
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal menerbitkan konten halaman publik.' });
    } finally {
      conn.release();
    }
  });

  router.post('/public-content/versions/:id/restore', requireAuth, requirePerm('public_content', 'approve'), async (req: AuthedRequest, res) => {
    const db = await getDbPool();
    const user = req.authUser!;
    if (!db) return void res.status(503).json({ error: 'Database MySQL belum terhubung.' });

    const publishImmediately = Boolean(req.body?.publishImmediately);
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const [verRows] = await conn.query<RowDataPacket[]>(
        `SELECT * FROM public_content_versions WHERE id = ? LIMIT 1`,
        [req.params.id],
      );
      if (verRows.length === 0) {
        await conn.rollback();
        return void res.status(404).json({ error: 'Versi riwayat konten tidak ditemukan.' });
      }
      const targetVersion = verRows[0];
      const restoredContent = parseStoredContent(targetVersion.content_json);
      const serialized = JSON.stringify(restoredContent);
      const nowLabel = new Date().toLocaleString('id-ID');

      const [stateRows] = await conn.query<RowDataPacket[]>(
        `SELECT published_version FROM public_content_state WHERE id = 'default' FOR UPDATE`,
      );
      const nextVersion = Number(stateRows[0]?.published_version || 0) + 1;

      if (publishImmediately) {
        await conn.query(
          `UPDATE public_content_state
           SET draft_json = ?, published_json = ?, published_version = ?, draft_updated_at = ?, draft_updated_by = ?, published_at = ?, published_by = ?
           WHERE id = 'default'`,
          [serialized, serialized, nextVersion, nowLabel, user.name, nowLabel, user.name],
        );
        const newId = `PCV-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        await conn.query(
          `INSERT INTO public_content_versions (id, version_number, status, summary, content_json, created_by, created_by_user_id, created_at)
           VALUES (?, ?, 'restored', ?, ?, ?, ?, ?)`,
          [
            newId,
            nextVersion,
            `Dipulihkan & diterbitkan dari v${targetVersion.version_number}`,
            serialized,
            user.name,
            String(user.id),
            nowLabel,
          ],
        );
        await writeAudit(
          conn,
          user.name,
          String(user.id),
          user.role,
          'RESTORE_PUBLIC_CONTENT',
          `Pulihkan & terbitkan ulang versi v${targetVersion.version_number} sebagai v${nextVersion}`,
          getClientIp(req),
        );
      } else {
        await conn.query(
          `UPDATE public_content_state
           SET draft_json = ?, draft_updated_at = ?, draft_updated_by = ?
           WHERE id = 'default'`,
          [serialized, nowLabel, user.name],
        );
        await writeAudit(
          conn,
          user.name,
          String(user.id),
          user.role,
          'RESTORE_PUBLIC_CONTENT_DRAFT',
          `Pulihkan versi v${targetVersion.version_number} ke draf`,
          getClientIp(req),
        );
      }

      await conn.commit();
      res.json({
        ok: true,
        publishImmediately,
        restoredFromVersion: Number(targetVersion.version_number),
        publishedVersion: publishImmediately ? nextVersion : Number(stateRows[0]?.published_version || 1),
      });
    } catch (err) {
      await conn.rollback();
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal memulihkan versi konten.' });
    } finally {
      conn.release();
    }
  });

  router.post(
    '/public-content/media',
    requireAuth,
    requirePerm('public_content', 'update'),
    publicMediaUpload.single('file'),
    async (req: AuthedRequest, res) => {
      const db = await getDbPool();
      const user = req.authUser!;
      if (!db) return void res.status(503).json({ error: 'Database MySQL belum terhubung.' });
      if (!req.file) return void res.status(400).json({ error: 'Berkas gambar wajib dipilih.' });

      const id = `PM-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await db.query(
        `INSERT INTO public_media (id, stored_filename, original_name, mime_type, size_bytes, uploaded_by)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [id, req.file.filename, req.file.originalname.slice(0, 240), req.file.mimetype, req.file.size, user.name],
      );
      await writeAudit(
        db,
        user.name,
        String(user.id),
        user.role,
        'UPLOAD_PUBLIC_MEDIA',
        `Unggah gambar halaman publik (${req.file.originalname})`,
        getClientIp(req),
      );
      res.status(201).json({
        ok: true,
        id,
        filename: req.file.filename,
        url: `/api/public/media/${req.file.filename}`,
      });
    },
  );

  return router;
}
