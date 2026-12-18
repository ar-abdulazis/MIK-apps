import mysql, { type Pool } from 'mysql2/promise';
import { runMigrations } from './migrations.ts';

export interface DbStatus {
  configured: boolean;
  connected: boolean;
  database: string | null;
  error: string | null;
  errorCode: string | null;
  mode: 'url' | 'fields' | 'none';
  missingVars: string[];
}

let pool: Pool | null = null;
let poolConfigSignature: string | null = null;
let schemaInitialized = false;
let lastDbError: string | null = null;
let lastDbErrorCode: string | null = null;

function getMissingFieldVars(): string[] {
  const missing: string[] = [];
  if (!process.env.MYSQL_HOST?.trim()) missing.push('MYSQL_HOST');
  if (!process.env.MYSQL_USER?.trim()) missing.push('MYSQL_USER');
  if (!process.env.MYSQL_DATABASE?.trim()) missing.push('MYSQL_DATABASE');
  return missing;
}

function getConfigMode(): 'url' | 'fields' | 'none' {
  if (process.env.MYSQL_URL?.trim()) return 'url';
  if (getMissingFieldVars().length === 0) return 'fields';
  return 'none';
}

function extractSafeDatabaseName(): string | null {
  const rawUrl = process.env.MYSQL_URL?.trim();
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      const dbPath = parsed.pathname.replace(/^\/+/, '').trim();
      return dbPath || null;
    } catch {
      return null;
    }
  }
  return process.env.MYSQL_DATABASE?.trim() || null;
}

function getPoolSignature(): string {
  const mode = getConfigMode();
  if (mode === 'url') {
    const raw = process.env.MYSQL_URL?.trim() || '';
    const ssl = String(process.env.MYSQL_SSL || '').toLowerCase() === 'true';
    return `url:${raw.length}:${ssl}`;
  }
  if (mode === 'fields') {
    return [
      'fields',
      process.env.MYSQL_HOST?.trim() || '',
      process.env.MYSQL_PORT?.trim() || '3306',
      process.env.MYSQL_USER?.trim() || '',
      process.env.MYSQL_DATABASE?.trim() || '',
      String(process.env.MYSQL_SSL || '').toLowerCase() === 'true',
      (process.env.MYSQL_PASSWORD || '').length,
    ].join('|');
  }
  return 'none';
}

export function sanitizeDbError(err: unknown): { code: string; message: string } {
  const rawCode =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code || '') : '';
  const code = rawCode || 'DB_ERROR';

  switch (code) {
    case 'ECONNREFUSED':
      return {
        code,
        message: 'Server MySQL tidak menerima koneksi. Pastikan layanan MySQL aktif dan host/port sudah sesuai.',
      };
    case 'ENOTFOUND':
      return {
        code,
        message: 'Host MySQL tidak ditemukan. Periksa nilai MYSQL_HOST atau MYSQL_URL di environment server.',
      };
    case 'ETIMEDOUT':
    case 'ECONNRESET':
      return {
        code,
        message: 'Koneksi ke MySQL melebihi batas waktu atau terputus. Periksa jaringan dan aturan firewall server.',
      };
    case 'ER_ACCESS_DENIED_ERROR':
      return {
        code,
        message: 'Autentikasi MySQL ditolak. Periksa kecocokan MYSQL_USER dan MYSQL_PASSWORD di secret server.',
      };
    case 'ER_DBACCESS_DENIED_ERROR':
      return {
        code,
        message: 'Pengguna MySQL tidak memiliki izin akses ke database tujuan.',
      };
    case 'ER_BAD_DB_ERROR':
      return {
        code,
        message: 'Database tujuan belum ada di server MySQL. Buat database terlebih dahulu lalu coba lagi.',
      };
    case 'ER_NO_SUCH_TABLE':
      return {
        code,
        message: 'Struktur tabel database belum lengkap. Jalankan migrasi server (npm run db:migrate).',
      };
    case 'HANDSHAKE_SSL_ERROR':
    case 'ERR_TLS_CERT_ALTNAME_INVALID':
    case 'UNABLE_TO_VERIFY_LEAF_SIGNATURE':
    case 'DEPTH_ZERO_SELF_SIGNED_CERT':
      return {
        code,
        message: 'Koneksi TLS/SSL MySQL gagal diverifikasi. Periksa konfigurasi MYSQL_SSL dan sertifikat server.',
      };
    case 'INVALID_MYSQL_URL':
      return {
        code,
        message: 'Format MYSQL_URL tidak valid. Gunakan skema mysql:// dan pastikan nama database tercantum.',
      };
    case 'INVALID_MYSQL_PORT':
      return {
        code,
        message: 'Nilai MYSQL_PORT tidak valid. Gunakan angka port antara 1 hingga 65535 (umumnya 3306).',
      };
    default:
      return {
        code,
        message: `Gagal terhubung ke database MySQL (kode: ${code}). Periksa konfigurasi server dan status layanan MySQL.`,
      };
  }
}

function getPoolOptions(): { options: mysql.PoolOptions | null; error?: { code: string; message: string } } {
  const mode = getConfigMode();
  if (mode === 'none') {
    const missing = getMissingFieldVars();
    return {
      options: null,
      error: {
        code: 'MYSQL_NOT_CONFIGURED',
        message: `Variabel environment backend belum lengkap (${missing.join(', ')}). Anda dapat mengatur MYSQL_URL atau pasangan variabel MYSQL_HOST, MYSQL_PORT, MYSQL_USER, MYSQL_PASSWORD, dan MYSQL_DATABASE.`,
      },
    };
  }

  const useSsl = String(process.env.MYSQL_SSL || '').toLowerCase() === 'true';

  if (mode === 'url') {
    const rawUrl = process.env.MYSQL_URL!.trim();
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'mysql:' && parsed.protocol !== 'mysql2:') {
        return { options: null, error: sanitizeDbError({ code: 'INVALID_MYSQL_URL' }) };
      }
      if (!parsed.pathname.replace(/^\/+/, '').trim()) {
        return { options: null, error: sanitizeDbError({ code: 'INVALID_MYSQL_URL' }) };
      }
    } catch {
      return { options: null, error: sanitizeDbError({ code: 'INVALID_MYSQL_URL' }) };
    }

    return {
      options: {
        uri: rawUrl,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        connectTimeout: 8000,
        dateStrings: true,
        ssl: useSsl ? { rejectUnauthorized: true } : undefined,
      },
    };
  }

  const portNum = Number(process.env.MYSQL_PORT || '3306');
  if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
    return { options: null, error: sanitizeDbError({ code: 'INVALID_MYSQL_PORT' }) };
  }

  return {
    options: {
      host: process.env.MYSQL_HOST!.trim(),
      port: portNum,
      user: process.env.MYSQL_USER!.trim(),
      password: process.env.MYSQL_PASSWORD || '',
      database: process.env.MYSQL_DATABASE!.trim(),
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      connectTimeout: 8000,
      dateStrings: true,
      ssl: useSsl ? { rejectUnauthorized: true } : undefined,
    },
  };
}

export async function closeDbPool(): Promise<void> {
  if (pool) {
    try {
      await pool.end();
    } catch {
      // Ignore pool shutdown errors
    }
    pool = null;
    poolConfigSignature = null;
    schemaInitialized = false;
  }
}

export async function getDbPool(): Promise<Pool | null> {
  const mode = getConfigMode();
  if (mode === 'none') {
    const missing = getMissingFieldVars();
    lastDbErrorCode = 'MYSQL_NOT_CONFIGURED';
    lastDbError = `Variabel environment backend belum lengkap (${missing.join(', ')}). Atur MYSQL_URL atau MYSQL_HOST, MYSQL_PORT, MYSQL_USER, MYSQL_PASSWORD, dan MYSQL_DATABASE di secret backend.`;
    return null;
  }

  const nextSig = getPoolSignature();
  if (pool && poolConfigSignature !== nextSig) {
    await closeDbPool();
  }

  if (!pool) {
    const built = getPoolOptions();
    if (!built.options) {
      lastDbErrorCode = built.error?.code || 'MYSQL_NOT_CONFIGURED';
      lastDbError = built.error?.message || 'Konfigurasi MySQL tidak valid.';
      return null;
    }
    pool = mysql.createPool(built.options);
    poolConfigSignature = nextSig;
    schemaInitialized = false;
  }

  try {
    await pool.query('SELECT 1');
    if (!schemaInitialized) {
      await runMigrations(pool);
      schemaInitialized = true;
    }
    lastDbError = null;
    lastDbErrorCode = null;
    return pool;
  } catch (err) {
    const sanitized = sanitizeDbError(err);
    lastDbErrorCode = sanitized.code;
    lastDbError = sanitized.message;
    console.error(`[mysql] Koneksi atau migrasi gagal (kode: ${sanitized.code}).`);
    return null;
  }
}

export async function getDbStatus(): Promise<DbStatus> {
  const mode = getConfigMode();
  const missingVars = mode === 'none' ? getMissingFieldVars() : [];
  const dbName = extractSafeDatabaseName();

  if (mode === 'none') {
    return {
      configured: false,
      connected: false,
      database: dbName,
      error: `Variabel environment backend belum lengkap (${missingVars.join(', ')}). Atur MYSQL_URL atau MYSQL_HOST, MYSQL_PORT, MYSQL_USER, MYSQL_PASSWORD, dan MYSQL_DATABASE pada environment/secret backend.`,
      errorCode: 'MYSQL_NOT_CONFIGURED',
      mode,
      missingVars,
    };
  }

  const activePool = await getDbPool();
  return {
    configured: true,
    connected: Boolean(activePool),
    database: dbName,
    error: activePool ? null : lastDbError,
    errorCode: activePool ? null : lastDbErrorCode,
    mode,
    missingVars: [],
  };
}

export async function ensureSchema(db: Pool): Promise<void> {
  await runMigrations(db);
}
