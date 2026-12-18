import type { Pool, RowDataPacket } from 'mysql2/promise';

export interface Migration {
  version: string;
  name: string;
  statements: string[];
}

export const MIGRATIONS: Migration[] = [
  {
    version: '001',
    name: 'initial_schema_users_roles_and_core_tables',
    statements: [
      `CREATE TABLE IF NOT EXISTS roles (
        code ENUM('admin', 'manager', 'investor', 'mitra') PRIMARY KEY,
        name VARCHAR(80) NOT NULL,
        description VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `INSERT IGNORE INTO roles (code, name, description) VALUES
        ('admin', 'Administrator', 'Akses penuh sistem, pengguna, peran, audit, dan koreksi transaksi.'),
        ('manager', 'Manager', 'Pengelolaan operasional, target, verifikasi setoran, dan laporan.'),
        ('investor', 'Investor', 'Pemantauan portofolio, pengajuan setoran, dividen, dan laporan teragregasi.'),
        ('mitra', 'Mitra', 'Pemantauan lapak, inventori produk, operasional mitra, dan dokumen kemitraan.')`,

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
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT fk_users_role FOREIGN KEY (role) REFERENCES roles(code)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE IF NOT EXISTS system_state (
        state_key VARCHAR(80) PRIMARY KEY,
        state_value VARCHAR(255) NOT NULL,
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
    ],
  },
  {
    version: '002',
    name: 'ensure_roles_and_users_role_fk_for_existing_databases',
    statements: [
      `CREATE TABLE IF NOT EXISTS roles (
        code ENUM('admin', 'manager', 'investor', 'mitra') PRIMARY KEY,
        name VARCHAR(80) NOT NULL,
        description VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `INSERT IGNORE INTO roles (code, name, description) VALUES
        ('admin', 'Administrator', 'Akses penuh sistem, pengguna, peran, audit, dan koreksi transaksi.'),
        ('manager', 'Manager', 'Pengelolaan operasional, target, verifikasi setoran, dan laporan.'),
        ('investor', 'Investor', 'Pemantauan portofolio, pengajuan setoran, dividen, dan laporan teragregasi.'),
        ('mitra', 'Mitra', 'Pemantauan lapak, inventori produk, operasional mitra, dan dokumen kemitraan.')`,

      `CREATE TABLE IF NOT EXISTS system_state (
        state_key VARCHAR(80) PRIMARY KEY,
        state_value VARCHAR(255) NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    ],
  },
  {
    version: '003',
    name: 'public_content_cms_tables',
    statements: [
      `CREATE TABLE IF NOT EXISTS public_content_state (
        id VARCHAR(32) PRIMARY KEY,
        draft_json JSON NOT NULL,
        published_json JSON NOT NULL,
        published_version INT NOT NULL DEFAULT 1,
        draft_updated_at VARCHAR(40) NULL,
        draft_updated_by VARCHAR(150) NULL,
        published_at VARCHAR(40) NULL,
        published_by VARCHAR(150) NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE IF NOT EXISTS public_content_versions (
        id VARCHAR(64) PRIMARY KEY,
        version_number INT NOT NULL,
        status ENUM('published', 'restored') NOT NULL DEFAULT 'published',
        summary VARCHAR(255) NOT NULL,
        content_json JSON NOT NULL,
        created_by VARCHAR(150) NOT NULL,
        created_by_user_id VARCHAR(64) NULL,
        created_at VARCHAR(40) NOT NULL,
        created_ts TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_pcv_version (version_number)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE IF NOT EXISTS public_media (
        id VARCHAR(64) PRIMARY KEY,
        stored_filename VARCHAR(255) NOT NULL UNIQUE,
        original_name VARCHAR(255) NOT NULL,
        mime_type VARCHAR(100) NOT NULL,
        size_bytes INT NOT NULL,
        uploaded_by VARCHAR(150) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    ],
  },
];

export interface MigrationResult {
  applied: string[];
  alreadyApplied: string[];
}

export async function runMigrations(db: Pool): Promise<MigrationResult> {
  await db.query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(32) PRIMARY KEY,
      name VARCHAR(180) NOT NULL,
      applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  );

  const [existingRows] = await db.query<RowDataPacket[]>(`SELECT version FROM schema_migrations ORDER BY version ASC`);
  const existingVersions = new Set(existingRows.map((row) => String(row.version)));

  const applied: string[] = [];
  const alreadyApplied: string[] = [];

  for (const migration of MIGRATIONS) {
    if (existingVersions.has(migration.version)) {
      alreadyApplied.push(`${migration.version}_${migration.name}`);
      continue;
    }

    for (const sql of migration.statements) {
      await db.query(sql);
    }

    await db.query(
      `INSERT IGNORE INTO schema_migrations (version, name) VALUES (?, ?)`,
      [migration.version, migration.name],
    );
    applied.push(`${migration.version}_${migration.name}`);
  }

  return { applied, alreadyApplied };
}
