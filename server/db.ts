import mysql, { type Pool } from 'mysql2/promise';

export interface DbStatus {
  configured: boolean;
  connected: boolean;
  database: string | null;
  error: string | null;
}

let pool: Pool | null = null;
let schemaInitialized = false;
let lastDbError: string | null = null;

function isMysqlConfigured(): boolean {
  if (process.env.MYSQL_URL && process.env.MYSQL_URL.trim().length > 0) return true;
  return Boolean(
    process.env.MYSQL_HOST &&
      process.env.MYSQL_HOST.trim().length > 0 &&
      process.env.MYSQL_USER &&
      process.env.MYSQL_USER.trim().length > 0 &&
      process.env.MYSQL_DATABASE &&
      process.env.MYSQL_DATABASE.trim().length > 0,
  );
}

function getPoolOptions(): mysql.PoolOptions | null {
  if (!isMysqlConfigured()) return null;

  if (process.env.MYSQL_URL && process.env.MYSQL_URL.trim().length > 0) {
    return {
      uri: process.env.MYSQL_URL.trim(),
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      dateStrings: true,
    };
  }

  const useSsl = String(process.env.MYSQL_SSL || '').toLowerCase() === 'true';
  return {
    host: process.env.MYSQL_HOST!.trim(),
    port: Number(process.env.MYSQL_PORT || '3306'),
    user: process.env.MYSQL_USER!.trim(),
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE!.trim(),
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    dateStrings: true,
    ssl: useSsl ? { rejectUnauthorized: true } : undefined,
  };
}

export async function getDbPool(): Promise<Pool | null> {
  if (!isMysqlConfigured()) {
    lastDbError = 'Variabel environment MySQL (MYSQL_HOST, MYSQL_USER, MYSQL_DATABASE) belum dikonfigurasi.';
    return null;
  }

  if (!pool) {
    const opts = getPoolOptions();
    if (!opts) return null;
    pool = mysql.createPool(opts);
  }

  try {
    await pool.query('SELECT 1');
    if (!schemaInitialized) {
      await ensureSchema(pool);
      schemaInitialized = true;
    }
    lastDbError = null;
    return pool;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal terhubung ke MySQL';
    lastDbError = message;
    return null;
  }
}

export async function getDbStatus(): Promise<DbStatus> {
  const configured = isMysqlConfigured();
  const dbName = process.env.MYSQL_DATABASE?.trim() || null;
  if (!configured) {
    return {
      configured: false,
      connected: false,
      database: dbName,
      error: 'Konfigurasi MySQL belum diisi di environment variables.',
    };
  }
  const activePool = await getDbPool();
  return {
    configured: true,
    connected: Boolean(activePool),
    database: dbName,
    error: activePool ? null : lastDbError,
  };
}

export async function ensureSchema(db: Pool): Promise<void> {
  const statements = [
    `CREATE TABLE IF NOT EXISTS users (
      id VARCHAR(64) PRIMARY KEY,
      login_id VARCHAR(80) UNIQUE NULL,
      name VARCHAR(150) NOT NULL,
      email VARCHAR(190) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NULL,
      password_source VARCHAR(32) NOT NULL DEFAULT 'user',
      must_change_password TINYINT(1) NOT NULL DEFAULT 0,
      role ENUM('admin', 'manager', 'investor', 'mitra') NOT NULL,
      status ENUM('active', 'inactive', 'pending') NOT NULL DEFAULT 'pending',
      phone VARCHAR(40) NOT NULL DEFAULT '',
      join_date VARCHAR(20) NOT NULL,
      last_login VARCHAR(64) NOT NULL DEFAULT '-',
      two_factor_enabled TINYINT(1) NOT NULL DEFAULT 0,
      totp_secret VARCHAR(128) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS sessions (
      id CHAR(64) PRIMARY KEY,
      user_id VARCHAR(64) NOT NULL,
      role ENUM('admin', 'manager', 'investor', 'mitra') NOT NULL,
      expires_at DATETIME NOT NULL,
      revoked_at DATETIME NULL,
      ip_address VARCHAR(80) NULL,
      user_agent VARCHAR(255) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_sessions_user (user_id),
      CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS business_opportunities (
      id VARCHAR(64) PRIMARY KEY,
      title VARCHAR(180) NOT NULL,
      capital_required DECIMAL(18,2) NOT NULL DEFAULT 0,
      current_fund DECIMAL(18,2) NOT NULL DEFAULT 0,
      est_roi VARCHAR(64) NOT NULL DEFAULT '',
      duration VARCHAR(64) NOT NULL DEFAULT '',
      description TEXT NOT NULL,
      status ENUM('open', 'closed') NOT NULL DEFAULT 'open',
      created_by VARCHAR(150) NOT NULL,
      created_at VARCHAR(32) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS investment_targets (
      id VARCHAR(64) PRIMARY KEY,
      name VARCHAR(180) NOT NULL,
      goal DECIMAL(18,2) NOT NULL,
      current_amount DECIMAL(18,2) NOT NULL DEFAULT 0,
      deadline VARCHAR(20) NOT NULL,
      status ENUM('aktif', 'selesai') NOT NULL DEFAULT 'aktif',
      allocated_to_pasar_uang DECIMAL(18,2) NOT NULL DEFAULT 0,
      linked_opportunity VARCHAR(64) NULL,
      created_by VARCHAR(150) NOT NULL,
      created_at VARCHAR(32) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS deposits (
      id VARCHAR(64) PRIMARY KEY,
      target_id VARCHAR(64) NOT NULL,
      date VARCHAR(20) NOT NULL,
      investor VARCHAR(150) NOT NULL,
      user_id VARCHAR(64) NULL,
      amount DECIMAL(18,2) NOT NULL,
      note VARCHAR(500) NOT NULL DEFAULT '',
      type ENUM('modal', 'dividen') NOT NULL,
      status ENUM('verified', 'pending', 'rejected', 'reversed') NOT NULL DEFAULT 'pending',
      reversed_from_id VARCHAR(64) NULL,
      reversal_reason VARCHAR(500) NULL,
      idempotency_key VARCHAR(120) UNIQUE NULL,
      created_by_user_id VARCHAR(64) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_deposits_target (target_id),
      INDEX idx_deposits_investor (investor)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS mitra_partners (
      id VARCHAR(64) PRIMARY KEY,
      user_id VARCHAR(64) NULL,
      name VARCHAR(150) NOT NULL,
      email VARCHAR(190) NOT NULL,
      phone VARCHAR(40) NOT NULL DEFAULT '',
      join_date VARCHAR(20) NOT NULL,
      status ENUM('aktif', 'pending') NOT NULL DEFAULT 'pending',
      total_invest DECIMAL(18,2) NOT NULL DEFAULT 0,
      verified TINYINT(1) NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS operational_expenses (
      id VARCHAR(64) PRIMARY KEY,
      date VARCHAR(20) NOT NULL,
      category VARCHAR(80) NOT NULL,
      amount DECIMAL(18,2) NOT NULL,
      note VARCHAR(500) NOT NULL DEFAULT '',
      status ENUM('paid', 'pending', 'reversed') NOT NULL DEFAULT 'pending',
      paid_by VARCHAR(150) NOT NULL DEFAULT '-',
      reversed_from_id VARCHAR(64) NULL,
      reversal_reason VARCHAR(500) NULL,
      idempotency_key VARCHAR(120) UNIQUE NULL,
      created_by_user_id VARCHAR(64) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS products (
      id VARCHAR(64) PRIMARY KEY,
      name VARCHAR(180) NOT NULL,
      category VARCHAR(80) NOT NULL,
      price DECIMAL(18,2) NOT NULL DEFAULT 0,
      stock INT NOT NULL DEFAULT 0,
      sold INT NOT NULL DEFAULT 0,
      revenue DECIMAL(18,2) NOT NULL DEFAULT 0,
      status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
      description TEXT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS documents (
      id VARCHAR(64) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      file_type VARCHAR(24) NOT NULL,
      size_label VARCHAR(40) NOT NULL,
      stored_filename VARCHAR(255) NULL,
      mime_type VARCHAR(120) NULL,
      uploaded_by VARCHAR(150) NOT NULL,
      upload_date VARCHAR(20) NOT NULL,
      category ENUM('Legal', 'Kontrak', 'Laporan', 'Proposal') NOT NULL,
      status ENUM('verified', 'pending') NOT NULL DEFAULT 'pending',
      description TEXT NOT NULL,
      preview_content LONGTEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS reports (
      id VARCHAR(64) PRIMARY KEY,
      name VARCHAR(200) NOT NULL,
      period VARCHAR(80) NOT NULL,
      generated_by VARCHAR(150) NOT NULL,
      generated_at VARCHAR(40) NOT NULL,
      type VARCHAR(60) NOT NULL,
      format ENUM('PDF', 'XLSX', 'CSV') NOT NULL DEFAULT 'CSV',
      include_scope VARCHAR(80) NULL,
      summary_text LONGTEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS pasar_uang_profits (
      id VARCHAR(64) PRIMARY KEY,
      target_id VARCHAR(64) NOT NULL,
      date VARCHAR(20) NOT NULL,
      amount DECIMAL(18,2) NOT NULL,
      note VARCHAR(500) NOT NULL DEFAULT '',
      created_at VARCHAR(40) NOT NULL,
      INDEX idx_pu_target (target_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS company_settings (
      id VARCHAR(32) PRIMARY KEY,
      payload JSON NOT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS audit_logs (
      id VARCHAR(64) PRIMARY KEY,
      timestamp VARCHAR(64) NOT NULL,
      actor VARCHAR(150) NOT NULL,
      actor_user_id VARCHAR(64) NULL,
      role ENUM('admin', 'manager', 'investor', 'mitra') NOT NULL,
      action VARCHAR(80) NOT NULL,
      detail VARCHAR(600) NOT NULL,
      ip_address VARCHAR(80) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  ];

  for (const sql of statements) {
    await db.query(sql);
  }
}
