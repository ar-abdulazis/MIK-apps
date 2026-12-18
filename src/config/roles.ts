import type { MenuKey, PermissionAction, ResourceKey, UserRole } from '../types/mik';

export interface RoleDefinition {
  name: string;
  level: number;
  menus: MenuKey[];
  permissions: Partial<Record<ResourceKey, PermissionAction[]>>;
}

export const ROLE_CONFIG: Record<UserRole, RoleDefinition> = {
  admin: {
    name: 'Administrator',
    level: 100,
    menus: [
      'dashboard',
      'katalog',
      'manage-targets',
      'setoran',
      'rekap',
      'operasional',
      'manajemen-user',
      'lapak',
      'dokumen',
      'laporan',
      'kepemilikan',
      'konten-publik',
      'pengaturan',
      'profil',
    ],
    permissions: {
      users: ['create', 'read', 'update', 'delete', 'approve'],
      targets: ['create', 'read', 'update', 'delete'],
      deposits: ['create', 'read', 'update', 'delete'],
      mitra: ['create', 'read', 'update', 'delete'],
      operational: ['create', 'read', 'update', 'delete'],
      opportunities: ['create', 'read', 'update', 'delete'],
      documents: ['create', 'read', 'update', 'delete'],
      products: ['create', 'read', 'update', 'delete'],
      reports: ['create', 'read', 'export', 'download', 'delete'],
      public_content: ['create', 'read', 'update', 'approve'],
    },
  },
  manager: {
    name: 'Manager',
    level: 80,
    menus: ['dashboard', 'katalog', 'setoran', 'operasional', 'laporan', 'kepemilikan', 'konten-publik', 'profil'],
    permissions: {
      targets: ['read'],
      deposits: ['create', 'read', 'update'],
      mitra: ['read'],
      operational: ['create', 'read', 'update'],
      opportunities: ['read', 'create'],
      reports: ['read', 'export', 'download'],
      public_content: ['read', 'update', 'approve'],
    },
  },
  investor: {
    name: 'Investor',
    level: 50,
    menus: ['dashboard', 'katalog', 'rekap', 'laporan', 'kepemilikan', 'profil'],
    permissions: {
      targets: ['read'],
      deposits: ['read'],
      mitra: ['read'],
      operational: ['read'],
      opportunities: ['read'],
      reports: ['read'],
    },
  },
  mitra: {
    name: 'Mitra Operasional',
    level: 40,
    menus: ['dashboard', 'operasional', 'laporan', 'kepemilikan', 'profil'],
    permissions: {
      targets: ['read'],
      deposits: ['create'],
      operational: ['create', 'read'],
      opportunities: ['read'],
      reports: ['read'],
    },
  },
};

export interface MenuDefinition {
  key: MenuKey;
  title: string;
  desc: string;
  section: 'main' | 'other';
  hasBadge?: boolean;
}

export const MENU_DEFINITIONS: Record<MenuKey, MenuDefinition> = {
  dashboard: { key: 'dashboard', title: 'Dashboard', desc: 'Ikhtisar kinerja investasi', section: 'main' },
  katalog: { key: 'katalog', title: 'Peluang Bisnis', desc: 'Jelajahi peluang investasi tersedia', section: 'main' },
  'manage-targets': { key: 'manage-targets', title: 'Kelola Target', desc: 'Atur target penggalangan dana', section: 'main' },
  setoran: { key: 'setoran', title: 'Setoran Modal', desc: 'Catat setoran dan pembagian hasil', section: 'main' },
  rekap: { key: 'rekap', title: 'Rekap Mitra', desc: 'Data lengkap seluruh mitra', section: 'main' },
  operasional: { key: 'operasional', title: 'Operasional', desc: 'Catat pengeluaran dan biaya rutin', section: 'main' },
  'manajemen-user': { key: 'manajemen-user', title: 'Manajemen User', desc: 'Kelola pengguna dan hak akses', section: 'main' },
  kepemilikan: { key: 'kepemilikan', title: 'Kepemilikan Aset', desc: 'Laporan kepemilikan aset per investor', section: 'main' },
  lapak: { key: 'lapak', title: 'Lapak', desc: 'Manajemen produk dan inventory', section: 'other', hasBadge: true },
  dokumen: { key: 'dokumen', title: 'Dokumen', desc: 'Arsip dokumen legal dan kontrak', section: 'other' },
  laporan: { key: 'laporan', title: 'Laporan', desc: 'Analisis dan export data', section: 'other' },
  'konten-publik': {
    key: 'konten-publik',
    title: 'Konten Halaman Publik',
    desc: 'Kelola draf, pratinjau, publikasi, dan riwayat landing page',
    section: 'other',
  },
  pengaturan: { key: 'pengaturan', title: 'Pengaturan', desc: 'Konfigurasi sistem dan preferensi', section: 'other' },
  profil: { key: 'profil', title: 'Profil Saya', desc: 'Kelola data pribadi dan keamanan', section: 'other' },
};

export const ROLE_SUBTITLES: Record<UserRole, string> = {
  admin: 'Anda memiliki akses penuh ke semua fitur',
  manager: 'Kelola investasi dan operasional bisnis',
  investor: 'Pantau perkembangan investasi Anda',
  mitra: 'Catat operasional harian',
};

export function hasPermission(role: UserRole, resource: ResourceKey, action: PermissionAction): boolean {
  if (role === 'admin') return true;
  return ROLE_CONFIG[role]?.permissions[resource]?.includes(action) ?? false;
}

export function canAccessMenu(role: UserRole, menu: MenuKey): boolean {
  if (menu === 'profil') return true;
  return ROLE_CONFIG[role]?.menus.includes(menu) ?? false;
}
