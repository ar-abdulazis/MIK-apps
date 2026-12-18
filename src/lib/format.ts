import type { CompanySettings, MikAppData } from '../types/mik';

export function formatCurrency(val: number, currency: CompanySettings['currency'] = 'IDR'): string {
  const safeVal = Number.isFinite(val) ? val : 0;
  if (currency === 'USD') {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(
      safeVal / 15500,
    );
  }
  if (currency === 'EUR') {
    return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(
      safeVal / 16800,
    );
  }
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  })
    .format(safeVal)
    .replace('Rp', 'Rp ');
}

export function formatCompactNumber(num: number): string {
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(1)}B`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return num.toString();
}

export function formatDateDisplay(isoDate: string, format: CompanySettings['dateFormat'] = 'DD/MM/YYYY'): string {
  if (!isoDate || isoDate === '-') return '-';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  const dd = String(parsed.getDate()).padStart(2, '0');
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  const yyyy = parsed.getFullYear();
  if (format === 'YYYY-MM-DD') return `${yyyy}-${mm}-${dd}`;
  if (format === 'MM/DD/YYYY') return `${mm}/${dd}/${yyyy}`;
  return `${dd}/${mm}/${yyyy}`;
}

export function getProgressColor(progress: number): string {
  if (progress >= 80) return '#10B981';
  if (progress >= 50) return '#F59E0B';
  return '#EF4444';
}

export type DashboardPeriod = 'today' | 'week' | 'month' | 'quarter' | 'year';
export type DashboardCategory = 'all' | 'investasi' | 'operasional' | 'pasaruang';

export function isDateInPeriod(dateStr: string, period: DashboardPeriod): boolean {
  const target = new Date(dateStr);
  if (Number.isNaN(target.getTime())) return true;
  const now = new Date();
  const diffDays = (now.getTime() - target.getTime()) / (1000 * 60 * 60 * 24);
  switch (period) {
    case 'today':
      return target.toDateString() === now.toDateString();
    case 'week':
      return diffDays <= 7;
    case 'month':
      return target.getMonth() === now.getMonth() && target.getFullYear() === now.getFullYear();
    case 'quarter': {
      const qNow = Math.floor(now.getMonth() / 3);
      const qTarget = Math.floor(target.getMonth() / 3);
      return qNow === qTarget && target.getFullYear() === now.getFullYear();
    }
    case 'year':
    default:
      return target.getFullYear() === now.getFullYear() || diffDays <= 365;
  }
}

export function calculateDashboardStats(
  data: MikAppData,
  period: DashboardPeriod = 'year',
  category: DashboardCategory = 'all',
) {
  const now = new Date();
  const thisMonth = now.getMonth();

  const verifiedDeposits = data.deposits.filter((d) => d.status === 'verified' && isDateInPeriod(d.date, period));
  const pasarUangInPeriod = data.pasarUangKeuntungan.filter((k) => isDateInPeriod(k.date, period));
  const paidOpsInPeriod = data.operational.filter((o) => o.status === 'paid' && isDateInPeriod(o.date, period));

  const dividenRevenue =
    category === 'operasional' || category === 'pasaruang'
      ? 0
      : verifiedDeposits.filter((d) => d.type === 'dividen').reduce((sum, d) => sum + d.amount, 0);

  const pasarUangRevenue =
    category === 'operasional' ? 0 : pasarUangInPeriod.reduce((sum, k) => sum + k.amount, 0);

  const totalRevenue = dividenRevenue + pasarUangRevenue;

  const monthlyIncome =
    data.deposits
      .filter((d) => d.type === 'dividen' && d.status === 'verified' && new Date(d.date).getMonth() === thisMonth)
      .reduce((sum, d) => sum + d.amount, 0) +
    data.pasarUangKeuntungan
      .filter((k) => new Date(k.date).getMonth() === thisMonth)
      .reduce((sum, k) => sum + k.amount, 0);

  const monthlyExpense = data.operational
    .filter((o) => o.status === 'paid' && new Date(o.date).getMonth() === thisMonth)
    .reduce((sum, o) => sum + o.amount, 0);

  const totalCapital =
    category === 'operasional' || category === 'pasaruang'
      ? 0
      : data.deposits
          .filter((d) => d.type === 'modal' && d.status === 'verified')
          .reduce((sum, d) => sum + d.amount, 0);

  const totalOps =
    category === 'investasi' || category === 'pasaruang'
      ? 0
      : paidOpsInPeriod.reduce((sum, o) => sum + o.amount, 0);

  const totalPasarUangAllocated = data.targets.reduce((sum, t) => sum + (t.allocatedToPasarUang || 0), 0);

  return {
    totalRevenue,
    monthlyIncome,
    monthlyExpense,
    netMonthly: monthlyIncome - monthlyExpense,
    targetsCompleted: data.targets.filter((t) => t.status === 'selesai').length,
    totalCapital,
    totalOps,
    netProfit: totalRevenue - totalOps,
    cashOnHand: totalCapital + totalRevenue - totalOps - totalPasarUangAllocated,
  };
}

export function calculateAverageROI(data: MikAppData): string {
  const closedOpps = data.opportunities.filter((o) => o.status === 'closed');
  if (closedOpps.length === 0) return '15.5';
  const sum = closedOpps.reduce((acc, op) => {
    const clean = op.estRoi.replace('%', '');
    const parsed = parseFloat(clean.split('-')[0] || clean);
    return acc + (Number.isFinite(parsed) ? parsed : 0);
  }, 0);
  return (sum / closedOpps.length).toFixed(1);
}

export function calculateYearlyProgress(data: MikAppData): number {
  const targetTahunan = 500_000_000;
  const totalModal = data.deposits
    .filter((d) => d.type === 'modal' && d.status === 'verified')
    .reduce((sum, d) => sum + d.amount, 0);
  return Math.min(Math.floor((totalModal / targetTahunan) * 100), 100);
}

export interface InvestorOwnershipStat {
  name: string;
  amount: number;
  percent: string;
  investmentCount: number;
  roi: string;
}

export function calculateMitraStats(data: MikAppData): InvestorOwnershipStat[] {
  const investorTotals: Record<string, number> = {};
  const investorCount: Record<string, number> = {};

  data.deposits
    .filter((d) => d.type === 'modal' && d.status !== 'reversed' && d.status !== 'rejected')
    .forEach((d) => {
      investorTotals[d.investor] = (investorTotals[d.investor] || 0) + d.amount;
      investorCount[d.investor] = (investorCount[d.investor] || 0) + 1;
    });

  const total = Object.values(investorTotals).reduce((a, b) => a + b, 0);
  if (total === 0) return [];

  return Object.entries(investorTotals)
    .map(([name, amount]) => {
      const divSum = data.deposits
        .filter((d) => d.investor === name && d.type === 'dividen' && d.status === 'verified')
        .reduce((s, d) => s + d.amount, 0);
      return {
        name,
        amount,
        percent: ((amount / total) * 100).toFixed(1),
        investmentCount: investorCount[name] || 0,
        roi: amount > 0 ? ((divSum / amount) * 100).toFixed(1) : '0',
      };
    })
    .sort((a, b) => b.amount - a.amount);
}

export function calculateTargetDistribution(data: MikAppData) {
  return data.targets
    .filter((t) => t.status === 'aktif' || t.status === 'selesai')
    .map((t) => ({
      name: t.name,
      amount: t.current || 0,
      goal: t.goal,
      progress: t.goal > 0 ? ((t.current / t.goal) * 100).toFixed(0) : '0',
      status: t.status,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export function downloadTextFile(filename: string, content: string, mimeType = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
