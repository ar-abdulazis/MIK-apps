import type { Pool, RowDataPacket } from 'mysql2/promise';
import { DEV_APP_DATA } from '../src/data/devSeed.ts';
import { hashPassword } from './security.ts';

export interface BootstrapStateResult {
  needsBootstrap: boolean;
  envConfigured: boolean;
  bootstrappedNow: boolean;
  bootstrapError: string | null;
}

const BOOTSTRAP_STATE_KEY = 'admin_dev_bootstrapped';

export async function ensureAdminBootstrapState(db: Pool): Promise<BootstrapStateResult> {
  const envPass = process.env.MIK_BOOTSTRAP_ADMIN_PASSWORD?.trim() || '';
  const envConfigured = envPass.length > 0;

  const [stateRows] = await db.query<RowDataPacket[]>(
    `SELECT state_value FROM system_state WHERE state_key = ? LIMIT 1`,
    [BOOTSTRAP_STATE_KEY],
  );
  const alreadyRecorded = stateRows.length > 0;

  const [adminRows] = await db.query<RowDataPacket[]>(
    `SELECT id, login_id, password_hash, password_source FROM users WHERE role = 'admin'`,
  );

  const adminDev = adminRows.find((r) => r.login_id === 'admin-dev' || r.id === 'admin-dev');
  const hasUsableAdmin = adminRows.some((r) => Boolean(r.password_hash));

  // Once bootstrap has already run or admin password has been rotated, never overwrite it automatically.
  if (adminDev && adminDev.password_source === 'user_rotated') {
    if (!alreadyRecorded) {
      await db.query(
        `INSERT IGNORE INTO system_state (state_key, state_value) VALUES (?, ?)`,
        [BOOTSTRAP_STATE_KEY, new Date().toISOString()],
      );
    }
    return { needsBootstrap: false, envConfigured, bootstrappedNow: false, bootstrapError: null };
  }

  if (alreadyRecorded && adminDev && adminDev.password_hash) {
    return { needsBootstrap: false, envConfigured, bootstrappedNow: false, bootstrapError: null };
  }

  if (envConfigured) {
    if (envPass.length < 8 || !/[A-Za-z]/.test(envPass) || !/\d/.test(envPass)) {
      return {
        needsBootstrap: !hasUsableAdmin,
        envConfigured: true,
        bootstrappedNow: false,
        bootstrapError: 'MIK_BOOTSTRAP_ADMIN_PASSWORD minimal 8 karakter dan mengandung kombinasi huruf serta angka.',
      };
    }

    const shouldCreate = !adminDev;
    const shouldOverrideLegacyFallback = Boolean(adminDev && adminDev.password_source === 'claimed_fallback');

    if (shouldCreate || shouldOverrideLegacyFallback) {
      const hash = await hashPassword(envPass);
      const joinDate = new Date().toISOString().split('T')[0];

      if (shouldCreate) {
        await db.query(
          `INSERT IGNORE INTO users (id, login_id, name, email, password_hash, password_source, must_change_password, role, status, phone, join_date, last_login)
           VALUES (?, ?, ?, ?, ?, 'env_bootstrap', 1, 'admin', 'active', ?, ?, '-')`,
          ['admin-dev', 'admin-dev', 'Admin Bootstrap', 'admin-dev@mik.local', hash, '', joinDate],
        );
      } else if (adminDev) {
        await db.query(
          `UPDATE users
           SET password_hash = ?, password_source = 'env_bootstrap', must_change_password = 1, status = 'active'
           WHERE id = ? AND password_source = 'claimed_fallback'`,
          [hash, adminDev.id],
        );
      }

      await db.query(
        `INSERT IGNORE INTO system_state (state_key, state_value) VALUES (?, ?)`,
        [BOOTSTRAP_STATE_KEY, new Date().toISOString()],
      );
      return { needsBootstrap: false, envConfigured: true, bootstrappedNow: true, bootstrapError: null };
    }

    return { needsBootstrap: false, envConfigured: true, bootstrappedNow: false, bootstrapError: null };
  }

  return {
    needsBootstrap: !hasUsableAdmin,
    envConfigured: false,
    bootstrappedNow: false,
    bootstrapError: null,
  };
}

export async function seedDevelopmentDataIfEnabled(db: Pool, forceReset = false): Promise<boolean> {
  if (process.env.NODE_ENV === 'production') {
    return false;
  }
  const seedFlag = String(process.env.MIK_SEED_DEV || '').toLowerCase() === 'true';
  if (!seedFlag && !forceReset) {
    return false;
  }

  if (!forceReset) {
    const [targetCountRows] = await db.query<RowDataPacket[]>(`SELECT COUNT(*) AS cnt FROM investment_targets`);
    const targetCnt = Number(targetCountRows[0]?.cnt || 0);
    if (targetCnt > 0) {
      return false;
    }
  } else {
    const tablesToClear = [
      'deposits',
      'pasar_uang_profits',
      'investment_targets',
      'mitra_partners',
      'operational_expenses',
      'business_opportunities',
      'products',
      'documents',
      'reports',
    ];
    for (const table of tablesToClear) {
      await db.query(`DELETE FROM ${table}`);
    }
  }

  for (const opp of DEV_APP_DATA.opportunities) {
    await db.query(
      `INSERT IGNORE INTO business_opportunities (id, title, capital_required, current_fund, est_roi, duration, description, status, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        opp.id,
        opp.title,
        opp.capitalRequired,
        opp.currentFund,
        opp.estRoi,
        opp.duration,
        opp.description,
        opp.status,
        opp.createdBy,
        opp.createdAt,
      ],
    );
  }

  for (const target of DEV_APP_DATA.targets) {
    await db.query(
      `INSERT IGNORE INTO investment_targets (id, name, goal, current_amount, deadline, status, allocated_to_pasar_uang, linked_opportunity, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        target.id,
        target.name,
        target.goal,
        target.current,
        target.deadline,
        target.status,
        target.allocatedToPasarUang,
        target.linkedOpportunity,
        target.createdBy,
        target.createdAt,
      ],
    );
  }

  for (const dep of DEV_APP_DATA.deposits) {
    await db.query(
      `INSERT IGNORE INTO deposits (id, target_id, date, investor, amount, note, type, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [String(dep.id), dep.targetId, dep.date, dep.investor, dep.amount, dep.note, dep.type, dep.status],
    );
  }

  for (const mitra of DEV_APP_DATA.mitra) {
    await db.query(
      `INSERT IGNORE INTO mitra_partners (id, name, email, phone, join_date, status, total_invest, verified)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [mitra.id, mitra.name, mitra.email, mitra.phone, mitra.joinDate, mitra.status, mitra.totalInvest, mitra.verified ? 1 : 0],
    );
  }

  for (const op of DEV_APP_DATA.operational) {
    await db.query(
      `INSERT IGNORE INTO operational_expenses (id, date, category, amount, note, status, paid_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [String(op.id), op.date, op.category, op.amount, op.note, op.status, op.paidBy],
    );
  }

  for (const prod of DEV_APP_DATA.products) {
    await db.query(
      `INSERT IGNORE INTO products (id, name, category, price, stock, sold, revenue, status, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [prod.id, prod.name, prod.category, prod.price, prod.stock, prod.sold, prod.revenue, prod.status, prod.description || ''],
    );
  }

  for (const doc of DEV_APP_DATA.documents) {
    await db.query(
      `INSERT IGNORE INTO documents (id, name, file_type, size_label, uploaded_by, upload_date, category, status, description, preview_content)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        doc.id,
        doc.name,
        doc.type,
        doc.size,
        doc.uploadedBy,
        doc.uploadDate,
        doc.category,
        doc.status,
        doc.description,
        doc.previewContent || '',
      ],
    );
  }

  for (const rep of DEV_APP_DATA.reports) {
    await db.query(
      `INSERT IGNORE INTO reports (id, name, period, generated_by, generated_at, type, format, include_scope, summary_text)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        rep.id,
        rep.name,
        rep.period,
        rep.generatedBy,
        rep.generatedAt,
        rep.type,
        rep.format,
        rep.include || 'all',
        rep.summaryText || '',
      ],
    );
  }

  for (const pu of DEV_APP_DATA.pasarUangKeuntungan) {
    await db.query(
      `INSERT IGNORE INTO pasar_uang_profits (id, target_id, date, amount, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [pu.id, pu.targetId, pu.date, pu.amount, pu.note, pu.createdAt],
    );
  }

  await db.query(
    `INSERT IGNORE INTO company_settings (id, payload) VALUES ('default', ?)`,
    [JSON.stringify(DEV_APP_DATA.settings)],
  );

  // Seed sample non-admin directory users without usable passwords (admin can assign/activate)
  for (const u of DEV_APP_DATA.users) {
    if (u.role === 'admin') continue;
    await db.query(
      `INSERT IGNORE INTO users (id, name, email, password_hash, password_source, must_change_password, role, status, phone, join_date, last_login)
       VALUES (?, ?, ?, NULL, 'unclaimed', 0, ?, ?, ?, ?, ?)`,
      [String(u.id), u.name, u.email, u.role, u.status, u.phone, u.joinDate, u.lastLogin],
    );
  }

  return true;
}
