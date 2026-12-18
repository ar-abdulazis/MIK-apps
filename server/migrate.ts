import dotenv from 'dotenv';
import { closeDbPool, getDbPool, getDbStatus } from './db.ts';
import { runMigrations } from './migrations.ts';
import { ensureAdminBootstrapState, seedDevelopmentDataIfEnabled } from './seed.ts';

dotenv.config();

async function main(): Promise<void> {
  const status = await getDbStatus();
  if (!status.configured) {
    console.error('[db:migrate] Konfigurasi MySQL belum lengkap.');
    console.error(`[db:migrate] ${status.error || 'Atur MYSQL_URL atau MYSQL_HOST, MYSQL_USER, MYSQL_DATABASE.'}`);
    process.exitCode = 1;
    return;
  }

  const db = await getDbPool();
  if (!db) {
    console.error(`[db:migrate] Gagal terhubung ke MySQL: ${status.error || 'Koneksi ditolak.'}`);
    process.exitCode = 1;
    return;
  }

  const migrationResult = await runMigrations(db);
  console.log(
    `[db:migrate] Migrasi selesai. Diterapkan baru: ${migrationResult.applied.length}, sudah ada: ${migrationResult.alreadyApplied.length}.`,
  );
  if (migrationResult.applied.length > 0) {
    console.log(`[db:migrate] Daftar baru: ${migrationResult.applied.join(', ')}`);
  }

  const boot = await ensureAdminBootstrapState(db);
  if (boot.bootstrapError) {
    console.error(`[db:migrate] Peringatan bootstrap admin-dev: ${boot.bootstrapError}`);
    process.exitCode = 1;
  } else if (boot.bootstrappedNow) {
    console.log('[db:migrate] Akun administrator awal admin-dev berhasil dibuat (wajib ganti kata sandi saat login pertama).');
  } else if (boot.needsBootstrap) {
    console.log('[db:migrate] Belum ada akun admin aktif. Atur MIK_BOOTSTRAP_ADMIN_PASSWORD di secret environment backend lalu jalankan ulang.');
  } else {
    console.log('[db:migrate] Bootstrap admin-dev sudah selesai sebelumnya (tidak ditimpa).');
  }

  const seeded = await seedDevelopmentDataIfEnabled(db, false);
  if (seeded) {
    console.log('[db:migrate] Data seed development berhasil dimuat.');
  }

  await closeDbPool();
}

main().catch(async (err) => {
  const code = err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : 'UNKNOWN';
  console.error(`[db:migrate] Terjadi kesalahan saat migrasi (kode: ${code}).`);
  await closeDbPool();
  process.exit(1);
});
