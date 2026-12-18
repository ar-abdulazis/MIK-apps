export type UserRole = 'admin' | 'manager' | 'investor' | 'mitra';

export type MenuKey =
  | 'dashboard'
  | 'katalog'
  | 'manage-targets'
  | 'setoran'
  | 'rekap'
  | 'operasional'
  | 'manajemen-user'
  | 'lapak'
  | 'dokumen'
  | 'laporan'
  | 'kepemilikan'
  | 'konten-publik'
  | 'pengaturan'
  | 'profil';

export type ResourceKey =
  | 'users'
  | 'targets'
  | 'deposits'
  | 'mitra'
  | 'operational'
  | 'opportunities'
  | 'documents'
  | 'products'
  | 'reports'
  | 'public_content';

export type PermissionAction = 'create' | 'read' | 'update' | 'delete' | 'approve' | 'export' | 'download';

export interface UserAccount {
  id: number | string;
  loginId?: string;
  name: string;
  email: string;
  role: UserRole;
  status: 'active' | 'inactive' | 'pending';
  lastLogin: string;
  phone: string;
  joinDate: string;
  twoFactorEnabled?: boolean;
}

export interface InvestmentTarget {
  id: string;
  name: string;
  goal: number;
  current: number;
  deadline: string;
  status: 'aktif' | 'selesai';
  allocatedToPasarUang: number;
  linkedOpportunity: string | null;
  createdBy: string;
  createdAt: string;
}

export interface DepositTransaction {
  id: number | string;
  targetId: string;
  date: string;
  investor: string;
  amount: number;
  note: string;
  type: 'modal' | 'dividen';
  status: 'verified' | 'pending' | 'rejected' | 'reversed' | 'offline-pending';
  reversedFromId?: number | string;
}

export interface MitraPartner {
  id: string;
  name: string;
  email: string;
  phone: string;
  joinDate: string;
  status: 'aktif' | 'pending';
  totalInvest: number;
  verified: boolean;
}

export interface OperationalExpense {
  id: number | string;
  date: string;
  category: 'Listrik' | 'Air' | 'Internet' | 'Gaji' | 'Sewa' | 'Peralatan' | string;
  amount: number;
  note: string;
  status: 'paid' | 'pending' | 'reversed' | 'offline-pending';
  paidBy: string;
}

export interface BusinessOpportunity {
  id: string;
  title: string;
  capitalRequired: number;
  currentFund: number;
  estRoi: string;
  duration: string;
  description: string;
  status: 'open' | 'closed';
  createdBy: string;
  createdAt: string;
}

export interface ProductItem {
  id: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  sold: number;
  revenue: number;
  status: 'active' | 'inactive';
  description?: string;
}

export interface DocumentRecord {
  id: string;
  name: string;
  type: 'PDF' | 'DOCX' | 'XLSX' | 'PNG' | 'JPG' | string;
  size: string;
  uploadedBy: string;
  uploadDate: string;
  category: 'Legal' | 'Kontrak' | 'Laporan' | 'Proposal';
  status: 'verified' | 'pending';
  description: string;
  previewContent?: string;
}

export interface ReportRecord {
  id: string;
  name: string;
  period: string;
  generatedBy: string;
  generatedAt: string;
  type: 'Keuangan' | 'Investasi' | 'Operasional' | 'Kinerja' | string;
  format: 'PDF' | 'XLSX' | 'CSV';
  include?: string;
  summaryText?: string;
}

export interface PasarUangProfit {
  id: string;
  targetId: string;
  date: string;
  amount: number;
  note: string;
  createdAt: string;
}

export interface CompanySettings {
  companyName: string;
  email: string;
  phone: string;
  address: string;
  website: string;
  currency: 'IDR' | 'USD' | 'EUR';
  timezone: 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura';
  dateFormat: 'DD/MM/YYYY' | 'YYYY-MM-DD' | 'MM/DD/YYYY';
  language: 'id' | 'en';
  itemsPerPage: '10' | '25' | '50' | '100';
  notificationEmail: boolean;
  notificationPush: boolean;
  notificationDeposit: boolean;
  notificationTarget: boolean;
  twoFactorAuth: boolean;
  autoBackup: boolean;
  activityLog: boolean;
}

export interface ActivityFeedItem {
  id: string;
  text: string;
  date: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  role: UserRole;
  action: string;
  detail: string;
}

export interface ToastNotice {
  id: string;
  message: string;
  type: 'success' | 'error' | 'warning' | 'info';
}

export interface MikAppData {
  users: UserAccount[];
  targets: InvestmentTarget[];
  deposits: DepositTransaction[];
  mitra: MitraPartner[];
  operational: OperationalExpense[];
  opportunities: BusinessOpportunity[];
  products: ProductItem[];
  documents: DocumentRecord[];
  reports: ReportRecord[];
  pasarUangKeuntungan: PasarUangProfit[];
  settings: CompanySettings;
  auditLogs: AuditLogEntry[];
}

export type PublicSectionId = 'features' | 'how-it-works' | 'live-feed' | 'faq' | 'contact' | 'cta';

export type PublicButtonAction = 'register' | 'login' | 'demo' | 'external' | 'anchor';

export type PublicFeatureIcon =
  | 'chart'
  | 'users'
  | 'trending'
  | 'shield'
  | 'wallet'
  | 'rocket'
  | 'globe'
  | 'check'
  | 'layers';

export interface PublicButtonConfig {
  label: string;
  action: PublicButtonAction;
  url?: string;
}

export interface PublicNavLink {
  id: string;
  label: string;
  href: string;
}

export interface PublicFeatureItem {
  id: string;
  icon: PublicFeatureIcon;
  title: string;
  description: string;
}

export interface PublicHowItWorksStep {
  id: string;
  num: string;
  title: string;
  description: string;
}

export interface PublicFaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface PublicFooterLink {
  id: string;
  label: string;
  kind: 'anchor' | 'external' | 'modal';
  target: string;
}

export interface PublicFooterGroup {
  id: string;
  title: string;
  links: PublicFooterLink[];
}

export interface PublicPolicyPage {
  title: string;
  body: string;
}

export type PublicPolicyKey =
  | 'demo'
  | 'forgot'
  | 'harga'
  | 'faq'
  | 'tentang'
  | 'blog'
  | 'kontak'
  | 'privacy'
  | 'terms';

export interface PublicCompanyProfile {
  companyName: string;
  email: string;
  phone: string;
  address: string;
  website: string;
}

export interface PublicContent {
  identity: {
    appName: string;
    tagline: string;
    logoUrl: string;
    logoAlt: string;
    metaTitle: string;
    metaDescription: string;
    useCompanyNameFromSettings: boolean;
  };
  navbar: {
    links: PublicNavLink[];
    loginLabel: string;
    registerLabel: string;
  };
  hero: {
    visible: boolean;
    headingPrefix: string;
    typedWords: string[];
    headingMiddle: string;
    headingHighlight: string;
    subtitle: string;
    imageUrl: string;
    imageAlt: string;
    primaryButton: PublicButtonConfig;
    secondaryButton: PublicButtonConfig;
    tertiaryButton: PublicButtonConfig;
    showStats: boolean;
    statsLabels: {
      capital: string;
      mitra: string;
      targets: string;
    };
  };
  sectionOrder: PublicSectionId[];
  features: {
    visible: boolean;
    title: string;
    subtitle: string;
    items: PublicFeatureItem[];
  };
  howItWorks: {
    visible: boolean;
    title: string;
    subtitle: string;
    steps: PublicHowItWorksStep[];
  };
  liveFeed: {
    visible: boolean;
    title: string;
    refreshLabel: string;
    emptyText: string;
  };
  faq: {
    visible: boolean;
    title: string;
    subtitle: string;
    items: PublicFaqItem[];
  };
  contact: {
    visible: boolean;
    title: string;
    subtitle: string;
    useCompanySettings: boolean;
    email: string;
    phone: string;
    address: string;
    website: string;
    whatsapp: string;
    note: string;
  };
  cta: {
    visible: boolean;
    title: string;
    subtitle: string;
    button: PublicButtonConfig;
    imageUrl: string;
    imageAlt: string;
  };
  floatingCta: {
    visible: boolean;
    text: string;
    button: PublicButtonConfig;
  };
  footer: {
    description: string;
    copyright: string;
    showBackToTop: boolean;
    groups: PublicFooterGroup[];
  };
  policies: Record<PublicPolicyKey, PublicPolicyPage>;
}

export interface PublicContentVersionSummary {
  id: string;
  versionNumber: number;
  status: 'published' | 'restored';
  summary: string;
  createdBy: string;
  createdAt: string;
}

export interface PublicContentAdminResponse {
  draft: PublicContent;
  published: PublicContent;
  publishedVersion: number;
  draftUpdatedAt: string | null;
  draftUpdatedBy: string | null;
  publishedAt: string | null;
  publishedBy: string | null;
  hasUnpublishedChanges: boolean;
  versions: PublicContentVersionSummary[];
  companyProfile: PublicCompanyProfile;
}

export interface PublicContentResponse {
  content: PublicContent;
  publishedVersion: number;
  publishedAt: string | null;
  companyProfile: PublicCompanyProfile;
}

