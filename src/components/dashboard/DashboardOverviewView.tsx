import { useMemo, useState } from 'react';
import type { ChartConfiguration } from 'chart.js';
import {
  ArrowUp,
  CheckCircle2,
  Clock,
  Cog,
  Coins,
  Download,
  FileText,
  HandCoins,
  Receipt,
  RefreshCw,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  calculateAverageROI,
  calculateDashboardStats,
  calculateYearlyProgress,
  downloadTextFile,
  formatCurrency,
  getProgressColor,
  isDateInPeriod,
  type DashboardCategory,
  type DashboardPeriod,
} from '../../lib/format';
import type { MenuKey, MikAppData } from '../../types/mik';
import { ChartCanvas } from '../common/ChartCanvas';

interface DashboardOverviewViewProps {
  data: MikAppData;
  onNavigate: (menu: MenuKey, openQuickForm?: string) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export function DashboardOverviewView({ data, onNavigate, onNotify }: DashboardOverviewViewProps) {
  const [period, setPeriod] = useState<DashboardPeriod>('year');
  const [category, setCategory] = useState<DashboardCategory>('all');
  const [revenueChartType, setRevenueChartType] = useState<'line' | 'bar'>('line');
  const [lastUpdated, setLastUpdated] = useState<string>(() => new Date().toLocaleTimeString('id-ID'));

  const currency = data.settings.currency;
  const stats = useMemo(() => calculateDashboardStats(data, period, category), [data, period, category]);
  const avgRoi = useMemo(() => calculateAverageROI(data), [data]);
  const yearlyProgress = useMemo(() => calculateYearlyProgress(data), [data]);

  const activeTargets = useMemo(() => data.targets.filter((t) => t.status === 'aktif'), [data.targets]);
  const completedTargetsCount = useMemo(
    () => data.targets.filter((t) => t.status === 'selesai').length,
    [data.targets],
  );
  const activeMitraCount = useMemo(() => data.mitra.filter((m) => m.status === 'aktif').length, [data.mitra]);

  const topTargets = useMemo(() => {
    return activeTargets
      .map((t) => ({
        ...t,
        progress: t.goal > 0 ? Math.round(((t.current || 0) / t.goal) * 100) : 0,
      }))
      .sort((a, b) => b.progress - a.progress)
      .slice(0, 5);
  }, [activeTargets]);

  const recentTransactions = useMemo(() => {
    const list = [
      ...(category === 'operasional' || category === 'pasaruang'
        ? []
        : data.deposits
            .filter((d) => isDateInPeriod(d.date, period))
            .map((d) => ({
              id: `dep-${d.id}`,
              date: d.date,
              type: d.type,
              amount: d.amount,
              status: d.status,
            }))),
      ...(category === 'operasional' || category === 'investasi'
        ? []
        : data.pasarUangKeuntungan
            .filter((k) => isDateInPeriod(k.date, period))
            .map((k) => ({
              id: `pu-${k.id}`,
              date: k.date,
              type: 'pasaruang' as const,
              amount: k.amount,
              status: 'verified' as const,
            }))),
      ...(category === 'operasional' || category === 'all'
        ? data.operational
            .filter((o) => isDateInPeriod(o.date, period))
            .map((o) => ({
              id: `ops-${o.id}`,
              date: o.date,
              type: 'operasional' as const,
              amount: o.amount,
              status: o.status === 'paid' ? ('verified' as const) : ('pending' as const),
            }))
        : []),
    ];
    return list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 5);
  }, [data, period, category]);

  const alerts = useMemo(() => {
    const items: Array<{ id: string; type: 'warning' | 'info'; title: string; message: string; time: string }> = [];
    const now = new Date();
    activeTargets.forEach((t) => {
      const deadline = new Date(t.deadline);
      const daysLeft = Math.ceil((deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      if (daysLeft <= 7 && daysLeft > 0 && t.current < t.goal) {
        items.push({
          id: `dl-${t.id}`,
          type: 'warning',
          title: 'Target Mendekati Deadline',
          message: `"${t.name}" tersisa ${daysLeft} hari`,
          time: 'Perlu perhatian',
        });
      }
    });
    const pendingDeposits = data.deposits.filter((d) => d.status === 'pending').length;
    if (pendingDeposits > 0) {
      items.push({
        id: 'pending-dep',
        type: 'info',
        title: 'Menunggu Verifikasi',
        message: `${pendingDeposits} transaksi setoran perlu diverifikasi`,
        time: 'Antrean aktif',
      });
    }
    return items.slice(0, 3);
  }, [activeTargets, data.deposits]);

  const revenueChartConfig = useMemo<ChartConfiguration>(() => {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const labels: string[] = [];
    const monthlyTotals = [0, 0, 0, 0, 0, 0];
    const now = new Date();

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      labels.push(monthNames[d.getMonth()]);
    }

    data.deposits
      .filter((d) => d.status === 'verified')
      .forEach((d) => {
        const dt = new Date(d.date);
        const diff = (now.getFullYear() - dt.getFullYear()) * 12 + (now.getMonth() - dt.getMonth());
        if (diff >= 0 && diff < 6) {
          monthlyTotals[5 - diff] += d.type === 'modal' ? d.amount : d.amount * 2;
        }
      });

    data.pasarUangKeuntungan.forEach((k) => {
      const dt = new Date(k.date);
      const diff = (now.getFullYear() - dt.getFullYear()) * 12 + (now.getMonth() - dt.getMonth());
      if (diff >= 0 && diff < 6) {
        monthlyTotals[5 - diff] += k.amount;
      }
    });

    const baseline = monthlyTotals.some((v) => v > 0)
      ? monthlyTotals
      : [25000000, 40000000, 55000000, 70000000, 85000000, 100000000];
    const targetSeries = baseline.map((v) => Math.round(v * 1.2));

    return {
      type: revenueChartType,
      data: {
        labels,
        datasets: [
          {
            label: 'Pendapatan & Modal',
            data: baseline,
            borderColor: '#6366F1',
            backgroundColor: revenueChartType === 'bar' ? '#6366F1' : 'rgba(99,102,241,0.12)',
            borderWidth: 3,
            fill: revenueChartType === 'line',
            tension: 0.35,
            borderRadius: revenueChartType === 'bar' ? 8 : 0,
          },
          {
            label: 'Proyeksi Target',
            data: targetSeries,
            borderColor: '#10B981',
            backgroundColor: 'rgba(16,185,129,0.2)',
            borderWidth: 2,
            borderDash: [5, 5],
            fill: false,
            tension: 0.35,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${formatCurrency(Number(ctx.raw), currency)}`,
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: '#F1F5F9' },
            ticks: { callback: (val) => `Rp${(Number(val) / 1_000_000).toFixed(1)}Jt` },
          },
          x: { grid: { display: false } },
        },
      },
    };
  }, [data.deposits, data.pasarUangKeuntungan, revenueChartType, currency]);

  const distributionConfig = useMemo<ChartConfiguration>(() => {
    const active = activeTargets.filter((t) => t.current > 0);
    const labels = active.length > 0 ? active.map((t) => t.name.slice(0, 18)) : ['Belum ada target aktif'];
    const values = active.length > 0 ? active.map((t) => t.current) : [1];
    const colors = active.length > 0 ? ['#6366F1', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'] : ['#E2E8F0'];

    return {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{ data: values, backgroundColor: colors, borderWidth: 0 }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '65%',
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                if (active.length === 0) return 'Belum ada dana terkumpul';
                const val = Number(ctx.raw ?? 0);
                const total = ctx.dataset.data.reduce<number>((a, b) => a + Number(b ?? 0), 0);
                const pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0';
                return `${ctx.label}: ${formatCurrency(val, currency)} (${pct}%)`;
              },
            },
          },
        },
      },
    };
  }, [activeTargets, currency]);

  const handleRefresh = () => {
    setLastUpdated(new Date().toLocaleTimeString('id-ID'));
    onNotify('Data dashboard diperbarui.', 'success');
  };

  const handleExportDashboard = () => {
    const rows = [
      ['Metrik', 'Nilai'],
      ['Periode Filter', period],
      ['Kategori Filter', category],
      ['Total Revenue', String(stats.totalRevenue)],
      ['Net Profit', String(stats.netProfit)],
      ['Total Modal Terverifikasi', String(stats.totalCapital)],
      ['Total Biaya Operasional', String(stats.totalOps)],
      ['Proyek Aktif', String(activeTargets.length)],
      ['Mitra Aktif', String(activeMitraCount)],
    ];
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    downloadTextFile(`mik-dashboard-${period}.csv`, csv);
    onNotify('Ringkasan dashboard berhasil diekspor ke CSV.', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Filter Section */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-5">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as DashboardPeriod)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none"
            aria-label="Filter periode dashboard"
          >
            <option value="today">Hari Ini</option>
            <option value="week">Minggu Ini</option>
            <option value="month">Bulan Ini</option>
            <option value="quarter">Kuartal Ini</option>
            <option value="year">Tahun Ini</option>
          </select>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as DashboardCategory)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none"
            aria-label="Filter kategori dashboard"
          >
            <option value="all">Semua Kategori</option>
            <option value="investasi">Investasi</option>
            <option value="operasional">Operasional</option>
            <option value="pasaruang">Pasar Uang</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-indigo-500 hover:text-indigo-600"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          <button
            type="button"
            onClick={handleExportDashboard}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-indigo-500 hover:text-indigo-600"
          >
            <Download className="h-3.5 w-3.5" /> Export
          </button>
        </div>
      </div>

      {/* Alerts Container */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {alerts.length === 0 ? (
          <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs md:col-span-2 lg:col-span-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-800">Semua dalam kondisi baik</p>
              <p className="text-xs text-slate-500">Tidak ada target mendesak atau antrean verifikasi tertunda.</p>
            </div>
          </div>
        ) : (
          alerts.map((al) => (
            <div
              key={al.id}
              className={`flex items-center gap-3 rounded-2xl border bg-white p-4 shadow-xs ${
                al.type === 'warning' ? 'border-amber-200' : 'border-sky-200'
              }`}
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  al.type === 'warning' ? 'bg-amber-100 text-amber-700' : 'bg-sky-100 text-sky-700'
                }`}
              >
                <Clock className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-slate-800">{al.title}</p>
                <p className="truncate text-xs text-slate-500">{al.message}</p>
                <span className="mt-0.5 block text-[10px] font-medium text-slate-400">{al.time}</span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('setoran')}
          className="flex items-center gap-4 rounded-3xl border border-slate-100 bg-white p-6 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
        >
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <TrendingUp className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase">Total Revenue</span>
            <span className="font-mono-num mt-1 block truncate text-2xl font-extrabold text-slate-800">
              {formatCurrency(stats.totalRevenue, currency)}
            </span>
            <span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
              <ArrowUp className="h-3 w-3" /> Data terverifikasi
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('setoran')}
          className="flex items-center gap-4 rounded-3xl border border-slate-100 bg-white p-6 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
        >
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <Coins className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase">Net Profit</span>
            <span
              className={`font-mono-num mt-1 block truncate text-2xl font-extrabold ${
                stats.netProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'
              }`}
            >
              {formatCurrency(stats.netProfit, currency)}
            </span>
            <span className="mt-1 inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
              ROI {avgRoi}%
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('manage-targets')}
          className="flex items-center gap-4 rounded-3xl border border-slate-100 bg-white p-6 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
        >
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-800">
            <BullseyeIcon />
          </div>
          <div className="min-w-0 flex-1">
            <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase">Proyek Aktif</span>
            <span className="font-mono-num mt-1 block text-2xl font-extrabold text-slate-800">
              {activeTargets.length}
            </span>
            <span className="mt-1 block text-xs text-slate-500">{completedTargetsCount} selesai</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('rekap')}
          className="flex items-center gap-4 rounded-3xl border border-slate-100 bg-white p-6 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
        >
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-pink-50 text-pink-700">
            <Users className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase">Mitra Aktif</span>
            <span className="font-mono-num mt-1 block text-2xl font-extrabold text-slate-800">{activeMitraCount}</span>
            <span className="mt-1 block text-xs text-slate-500">Total {data.mitra.length} terdaftar</span>
          </div>
        </button>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-xs">
          <div className="mb-5 flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-800">Tren Pendapatan 6 Bulan</h3>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setRevenueChartType('line')}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  revenueChartType === 'line'
                    ? 'bg-indigo-500 text-white'
                    : 'border border-slate-200 text-slate-600 hover:border-indigo-400'
                }`}
              >
                Line
              </button>
              <button
                type="button"
                onClick={() => setRevenueChartType('bar')}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  revenueChartType === 'bar'
                    ? 'bg-indigo-500 text-white'
                    : 'border border-slate-200 text-slate-600 hover:border-indigo-400'
                }`}
              >
                Bar
              </button>
            </div>
          </div>
          <ChartCanvas config={revenueChartConfig} />
          <div className="mt-4 flex justify-center gap-6 border-t border-slate-100 pt-4 text-xs text-slate-500">
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded bg-indigo-500" /> Pendapatan
            </span>
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded bg-emerald-500" /> Target
            </span>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-xs">
          <div className="mb-5 flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-800">Distribusi Investasi</h3>
            <span className="rounded-full bg-sky-100 px-3 py-1 text-[11px] font-semibold text-sky-800">
              Per Target
            </span>
          </div>
          <ChartCanvas config={distributionConfig} />
          <div className="mt-4 flex justify-center gap-6 border-t border-slate-100 pt-4 text-xs text-slate-500">
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded bg-indigo-500" /> Modal Terkumpul
            </span>
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded bg-amber-500" /> Sisa Target
            </span>
          </div>
        </div>
      </div>

      {/* Tables Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="overflow-hidden rounded-3xl border border-slate-100 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h3 className="text-base font-bold text-slate-800">Target dengan Progress Terbaik</h3>
            <button
              type="button"
              onClick={() => onNavigate('manage-targets')}
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              Lihat Semua →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Nama Target</th>
                  <th className="px-4 py-3">Progress</th>
                  <th className="px-4 py-3">Terkumpul</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topTargets.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                      Belum ada target aktif
                    </td>
                  </tr>
                ) : (
                  topTargets.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-800">{t.name}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.min(t.progress, 100)}%`,
                                background: getProgressColor(t.progress),
                              }}
                            />
                          </div>
                          <span className="font-mono-num font-semibold">{t.progress}%</span>
                        </div>
                      </td>
                      <td className="font-mono-num px-4 py-3 font-bold">{formatCurrency(t.current, currency)}</td>
                      <td className="font-mono-num px-4 py-3 font-bold">{formatCurrency(t.goal, currency)}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-800">
                          {t.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="overflow-hidden rounded-3xl border border-slate-100 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h3 className="text-base font-bold text-slate-800">Transaksi Terbaru</h3>
            <button
              type="button"
              onClick={() => onNavigate('setoran')}
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              Lihat Semua →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Jenis</th>
                  <th className="px-4 py-3">Jumlah</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-slate-400">
                      Belum ada transaksi pada filter ini
                    </td>
                  </tr>
                ) : (
                  recentTransactions.map((tx) => {
                    const label =
                      tx.type === 'modal'
                        ? 'Setoran'
                        : tx.type === 'dividen'
                          ? 'Dividen'
                          : tx.type === 'pasaruang'
                            ? 'Pasar Uang'
                            : 'Biaya Ops';
                    const badgeClass =
                      tx.type === 'modal'
                        ? 'bg-sky-100 text-sky-800'
                        : tx.type === 'dividen'
                          ? 'bg-emerald-100 text-emerald-800'
                          : tx.type === 'pasaruang'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800';
                    return (
                      <tr key={tx.id} className="hover:bg-slate-50/70">
                        <td className="font-mono-num px-4 py-3 text-slate-600">{tx.date}</td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2.5 py-0.5 font-semibold ${badgeClass}`}>{label}</span>
                        </td>
                        <td className="font-mono-num px-4 py-3 font-bold text-slate-800">
                          {formatCurrency(tx.amount, currency)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-semibold ${
                              tx.status === 'verified'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {tx.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Summary Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-3xl border border-slate-100 bg-white p-6">
          <h4 className="mb-4 text-base font-bold text-slate-800">
            Ringkasan Bulan {new Date().toLocaleString('id-ID', { month: 'long' })}
          </h4>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Pendapatan</span>
              <span className="font-mono-num font-bold text-emerald-600">
                {formatCurrency(stats.monthlyIncome, currency)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Pengeluaran</span>
              <span className="font-mono-num font-bold text-rose-600">
                {formatCurrency(stats.monthlyExpense, currency)}
              </span>
            </div>
            <div className="h-px bg-slate-100" />
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Net Income</span>
              <span
                className={`font-mono-num font-bold ${stats.netMonthly >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}
              >
                {formatCurrency(stats.netMonthly, currency)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Target Tercapai</span>
              <span className="font-mono-num font-bold text-slate-800">{stats.targetsCompleted} target</span>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-100 bg-white p-6">
          <h4 className="mb-4 text-base font-bold text-slate-800">Aksi Cepat</h4>
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Setoran', icon: <HandCoins className="h-5 w-5 text-indigo-600" />, menu: 'setoran' as MenuKey, form: 'deposit' },
              { label: 'Biaya', icon: <Receipt className="h-5 w-5 text-indigo-600" />, menu: 'operasional' as MenuKey, form: 'operational' },
              { label: 'Target', icon: <BullseyeIcon className="h-5 w-5 text-indigo-600" />, menu: 'manage-targets' as MenuKey, form: 'target' },
              { label: 'Mitra', icon: <UserPlus className="h-5 w-5 text-indigo-600" />, menu: 'rekap' as MenuKey, form: 'mitra' },
              { label: 'Laporan', icon: <FileText className="h-5 w-5 text-indigo-600" />, menu: 'laporan' as MenuKey },
              { label: 'Setting', icon: <Cog className="h-5 w-5 text-indigo-600" />, menu: 'pengaturan' as MenuKey },
            ].map((act) => (
              <button
                key={act.label}
                type="button"
                onClick={() => onNavigate(act.menu, act.form)}
                className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-2 py-4 text-xs font-semibold text-slate-800 transition hover:-translate-y-0.5 hover:border-indigo-400 hover:bg-indigo-50"
              >
                {act.icon}
                <span>{act.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-slate-100 bg-white p-6 text-center">
          <h4 className="mb-4 text-base font-bold text-slate-800">Capaian Tahunan</h4>
          <div className="relative mx-auto mb-4 h-36 w-36">
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
              <circle cx="50" cy="50" r="45" fill="none" stroke="#F1F5F9" strokeWidth="8" />
              <circle
                cx="50"
                cy="50"
                r="45"
                fill="none"
                stroke="#4F46E5"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={`${yearlyProgress * 2.83} 283`}
              />
            </svg>
            <div className="font-mono-num absolute inset-0 flex items-center justify-center text-3xl font-extrabold text-slate-800">
              {yearlyProgress}%
            </div>
          </div>
          <p className="text-xs text-slate-500">Target Tahunan: {formatCurrency(500_000_000, currency)}</p>
        </div>
      </div>

      {/* Real-time status strip */}
      <div className="flex items-center gap-3 rounded-full border border-slate-100 bg-white px-5 py-3 text-xs text-slate-500">
        <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
        <span>Data ringkasan — Terakhir update: {lastUpdated}</span>
        <button
          type="button"
          onClick={handleRefresh}
          className="ml-auto rounded-full p-1.5 text-indigo-600 transition hover:bg-indigo-50"
          aria-label="Segarkan data"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function BullseyeIcon({ className = 'h-6 w-6' }: { className?: string }) {
  return <BullseyeFallback className={className} />;
}

function BullseyeFallback({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" />
    </svg>
  );
}
