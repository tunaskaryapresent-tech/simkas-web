'use client';

import { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';
import {
  Activity,
  BarChart3,
  Building2,
  CalendarCheck,
  Coins,
  FileText,
  HeartHandshake,
  History,
  Layers,
  Percent,
  PieChart,
  RotateCw,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { formatRupiah } from '@/lib/format';
import type { AppDataPayload, DashboardStatsPayload } from '@/lib/types';

interface Props {
  appData: AppDataPayload;
  stats: DashboardStatsPayload;
  activeYear: string;
  period: string;
  onPeriodChange: (p: string) => void;
  onRefresh: () => void;
  onGoToTransactions: () => void;
}

export function DashboardPage({
  appData,
  stats,
  activeYear,
  period,
  onPeriodChange,
  onRefresh,
  onGoToTransactions,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  const pctApbn = stats.paguApbn > 0 ? ((stats.realisasiApbn / stats.paguApbn) * 100).toFixed(1) : '0.0';
  const pctHibah = stats.paguHibah > 0 ? ((stats.realisasiHibah / stats.paguHibah) * 100).toFixed(1) : '0.0';
  const pctTotal = stats.totalDipa > 0 ? ((stats.totalRealization / stats.totalDipa) * 100).toFixed(1) : '0.0';
  const pctWa = stats.paguWa > 0 ? ((stats.realisasiWa / stats.paguWa) * 100).toFixed(1) : '0.0';
  const pctCq = stats.paguCq > 0 ? ((stats.realisasiCq / stats.paguCq) * 100).toFixed(1) : '0.0';

  const recentTxs = appData.transactions
    .filter((t) => String(t.tahun) === String(activeYear))
    .slice()
    .reverse()
    .slice(0, 6);

  useEffect(() => {
    if (!canvasRef.current) return;
    if (chartRef.current) chartRef.current.destroy();
    chartRef.current = new Chart(canvasRef.current, {
      type: 'bar',
      data: {
        labels: ['APBN', 'Hibah'],
        datasets: [
          {
            label: 'Realisasi',
            data: [stats.realisasiApbn, stats.realisasiHibah],
            backgroundColor: '#0f294a',
            borderRadius: 6,
          },
          {
            label: 'Sisa Pagu',
            data: [
              Math.max(0, stats.paguApbn - stats.realisasiApbn),
              Math.max(0, stats.paguHibah - stats.realisasiHibah),
            ],
            backgroundColor: '#bae6fd',
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } } },
        scales: { x: { stacked: true }, y: { stacked: true, ticks: { font: { size: 10 } } } },
      },
    });
    return () => {
      if (chartRef.current) chartRef.current.destroy();
    };
  }, [stats.realisasiApbn, stats.paguApbn, stats.realisasiHibah, stats.paguHibah]);

  return (
    <section className="page-section space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white/90 backdrop-blur-md px-4 sm:px-5 py-3.5 sm:py-4 rounded-2xl sm:rounded-3xl shadow-sm border border-slate-200/70">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#0f294a] tracking-tight">
            Dashboard Tahun Anggaran {activeYear}
          </h2>
          <p className="text-[11px] text-slate-500">
            Ringkasan APBN, Dana Hibah, Realisasi Program PMK (WA &amp; CQ), dan Aktivitas Kas.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={period}
            onChange={(e) => onPeriodChange(e.target.value)}
            className="flex-1 sm:flex-none text-xs bg-sky-50/70 border border-slate-200 rounded-full px-3.5 py-2 font-semibold text-[#0f294a] focus:outline-none focus:ring-2 focus:ring-sky-400"
          >
            <option value="all">Sepanjang Tahun</option>
            <option value="quarter">Triwulan Ini</option>
            <option value="month">Bulan Berjalan</option>
            <option value="week">Minggu Ini</option>
          </select>
          <button
            onClick={onRefresh}
            className="p-2 bg-sky-50 text-[#0f294a] border border-sky-200 rounded-full hover:bg-sky-100 transition shadow-sm"
            title="Muat Ulang"
          >
            <RotateCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Row 1: 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="modern-card bg-gradient-to-br from-white via-white to-sky-50/70 p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl border border-slate-200/70 shadow-sm flex items-center space-x-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 text-white flex items-center justify-center shrink-0 shadow-lg shadow-sky-500/25">
            <Wallet className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-slate-500 font-medium">Pagu APBN</div>
            <div className="text-lg sm:text-xl font-extrabold text-[#0f294a] truncate">{formatRupiah(stats.paguApbn)}</div>
            <div className="text-[11px] text-sky-600 font-semibold">Rupiah Murni TA Aktif</div>
          </div>
        </div>
        <div className="modern-card bg-gradient-to-br from-white via-white to-emerald-50/70 p-4 rounded-3xl border border-slate-200/70 shadow-sm flex items-center space-x-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white flex items-center justify-center shrink-0 shadow-lg shadow-emerald-500/25">
            <HeartHandshake className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-slate-500 font-medium">Pagu Hibah</div>
            <div className="text-lg sm:text-xl font-extrabold text-[#0f294a] truncate">{formatRupiah(stats.paguHibah)}</div>
            <div className="text-[11px] text-emerald-600 font-semibold">Alokasi Hibah Tersedia</div>
          </div>
        </div>
        <div className="modern-card bg-gradient-to-br from-white via-white to-blue-50/70 p-4 rounded-3xl border border-slate-200/70 shadow-sm flex items-center space-x-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-lg shadow-blue-500/25">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-slate-500 font-medium">Realisasi APBN</div>
            <div className="text-lg sm:text-xl font-extrabold text-[#0f294a] truncate">{formatRupiah(stats.realisasiApbn)}</div>
            <div className="text-[11px] text-emerald-600 font-semibold">{pctApbn}% dari pagu APBN</div>
          </div>
        </div>
        <div className="modern-card bg-gradient-to-br from-white via-white to-indigo-50/70 p-4 rounded-3xl border border-slate-200/70 shadow-sm flex items-center space-x-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shrink-0 shadow-lg shadow-indigo-500/25">
            <Activity className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-slate-500 font-medium">Realisasi Hibah</div>
            <div className="text-lg sm:text-xl font-extrabold text-[#0f294a] truncate">{formatRupiah(stats.realisasiHibah)}</div>
            <div className="text-[11px] text-indigo-600 font-semibold">{pctHibah}% dari pagu Hibah</div>
          </div>
        </div>
      </div>

      {/* Row 2: APBN Gradient Banner */}
      <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-r from-[#0f294a] via-[#0284c7] to-[#38bdf8] p-4 sm:p-6 text-white shadow-lg shadow-sky-900/15">
        <div className="pointer-events-none absolute -right-10 -top-12 w-48 h-48 rounded-full bg-white/15 blur-2xl" />
        <div className="pointer-events-none absolute left-1/3 -bottom-16 w-44 h-44 rounded-full bg-sky-300/20 blur-2xl" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex-1 min-w-0 space-y-2">
            <div className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-semibold">
              Pagu APBN
            </div>
            <div className="text-xl sm:text-3xl font-extrabold tracking-tight break-words">{formatRupiah(stats.paguApbn)}</div>
            <div className="flex items-center space-x-3 text-xs">
              <span className="text-white/90">Realisasi APBN</span>
              <span className="px-2 py-0.5 rounded-full bg-white/20 font-bold text-white">{pctApbn}%</span>
            </div>
            <div className="w-full max-w-xl bg-white/25 h-2.5 rounded-full overflow-hidden">
              <div
                className="bg-gradient-to-r from-[#0f294a] to-sky-950 h-2.5 rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, parseFloat(pctApbn))}%` }}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3 w-full lg:w-auto shrink-0 lg:pr-24">
            <div className="bg-[#091c36]/80 backdrop-blur-md border border-white/25 px-3 sm:px-5 py-3 sm:py-3.5 rounded-2xl text-center text-white sm:min-w-[155px] shadow-md">
              <div className="text-[11px] text-sky-100 font-semibold">Realisasi</div>
              <div className="text-sm sm:text-lg font-extrabold text-white mt-0.5 truncate">{formatRupiah(stats.realisasiApbn)}</div>
            </div>
            <div className="bg-gradient-to-br from-amber-300 to-yellow-400 text-[#0f294a] px-3 sm:px-5 py-3 sm:py-3.5 rounded-2xl text-center sm:min-w-[155px] shadow-md">
              <div className="text-[11px] font-bold">Sisa Anggaran</div>
              <div className="text-sm sm:text-lg font-extrabold mt-0.5 truncate">
                {formatRupiah(Math.max(0, stats.paguApbn - stats.realisasiApbn))}
              </div>
            </div>
          </div>
        </div>
        <div className="hidden lg:flex absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none items-center justify-center w-24 h-24 rounded-full bg-white/10 border border-white/20">
          <PieChart className="w-12 h-12 text-white/60" />
        </div>
      </div>

      {/* Row 3: Hibah Gradient Banner */}
      <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-r from-[#065f46] via-[#0d9488] to-[#2dd4bf] p-4 sm:p-6 text-white shadow-lg shadow-emerald-900/15">
        <div className="pointer-events-none absolute -right-10 -top-12 w-48 h-48 rounded-full bg-white/15 blur-2xl" />
        <div className="pointer-events-none absolute left-1/3 -bottom-16 w-44 h-44 rounded-full bg-emerald-300/20 blur-2xl" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex-1 min-w-0 space-y-2">
            <div className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-semibold">
              Pagu Hibah
            </div>
            <div className="text-xl sm:text-3xl font-extrabold tracking-tight break-words">{formatRupiah(stats.paguHibah)}</div>
            <div className="flex items-center space-x-3 text-xs">
              <span className="text-white/90">Realisasi Hibah</span>
              <span className="px-2 py-0.5 rounded-full bg-white/20 font-bold text-white">{pctHibah}%</span>
            </div>
            <div className="w-full max-w-xl bg-white/25 h-2.5 rounded-full overflow-hidden">
              <div
                className="bg-teal-950 h-2.5 rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, parseFloat(pctHibah))}%` }}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3 w-full lg:w-auto shrink-0 lg:pr-24">
            <div className="bg-[#054437]/85 backdrop-blur-md border border-white/25 px-3 sm:px-5 py-3 sm:py-3.5 rounded-2xl text-center text-white sm:min-w-[155px] shadow-md">
              <div className="text-[11px] text-emerald-100 font-semibold">Realisasi</div>
              <div className="text-sm sm:text-lg font-extrabold text-white mt-0.5 truncate">{formatRupiah(stats.realisasiHibah)}</div>
            </div>
            <div className="bg-gradient-to-br from-amber-300 to-yellow-400 text-[#0f294a] px-3 sm:px-5 py-3 sm:py-3.5 rounded-2xl text-center sm:min-w-[155px] shadow-md">
              <div className="text-[11px] font-bold">Sisa Anggaran</div>
              <div className="text-sm sm:text-lg font-extrabold mt-0.5 truncate">
                {formatRupiah(Math.max(0, stats.paguHibah - stats.realisasiHibah))}
              </div>
            </div>
          </div>
        </div>
        <div className="hidden lg:flex absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none items-center justify-center w-24 h-24 rounded-full bg-white/10 border border-white/20">
          <Coins className="w-12 h-12 text-white/60" />
        </div>
      </div>

      {/* Row 4: Chart & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white/95 p-5 rounded-3xl border border-slate-200/70 shadow-sm space-y-4">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center shadow-sm">
              <BarChart3 className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-sm text-[#0f294a]">Realisasi per Sumber Dana</h3>
          </div>
          <div className="space-y-3 text-xs">
            <div className="flex items-center gap-3">
              <span className="w-12 font-semibold text-[#0f294a]">APBN</span>
              <div className="flex-1 bg-slate-100 h-3 rounded-full overflow-hidden">
                <div
                  className="bg-gradient-to-r from-sky-500 to-blue-600 h-3 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, parseFloat(pctApbn))}%` }}
                />
              </div>
              <span className="w-12 text-right font-bold text-[#0f294a]">{pctApbn}%</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="w-12 font-semibold text-[#0f294a]">Hibah</span>
              <div className="flex-1 bg-slate-100 h-3 rounded-full overflow-hidden">
                <div
                  className="bg-gradient-to-r from-emerald-500 to-teal-500 h-3 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, parseFloat(pctHibah))}%` }}
                />
              </div>
              <span className="w-12 text-right font-bold text-emerald-700">{pctHibah}%</span>
            </div>
          </div>
          <div className="h-44 pt-2 border-t border-slate-100">
            <canvas ref={canvasRef} />
          </div>
        </div>

        <div className="bg-white/95 p-5 rounded-3xl border border-slate-200/70 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#0f294a] to-indigo-600 text-white flex items-center justify-center shadow-sm">
                <History className="w-4 h-4" />
              </div>
              <h3 className="font-bold text-sm text-[#0f294a]">Aktivitas Terakhir</h3>
            </div>
            <button
              onClick={onGoToTransactions}
              className="text-xs px-3 py-1 rounded-full bg-sky-50 text-sky-700 hover:bg-sky-100 font-semibold transition"
            >
              Lihat Semua
            </button>
          </div>
          <div className="space-y-2.5 max-h-64 overflow-y-auto">
            {recentTxs.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                Belum ada aktivitas transaksi pada tahun anggaran ini.
              </div>
            ) : (
              recentTxs.map((tx) => {
                const isHibah = tx.sumberDana === 'HIBAH';
                return (
                  <div
                    key={tx.id}
                    className="p-3 rounded-xl border border-slate-100 hover:bg-sky-50/40 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          isHibah ? 'bg-emerald-100 text-emerald-700' : 'bg-sky-100 text-sky-700'
                        }`}
                      >
                        {isHibah ? <HeartHandshake className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center space-x-1.5">
                          <span className="font-bold text-[#0f294a]">
                            {tx.jenisTransaksi === 'Kas Masuk'
                              ? isHibah
                                ? 'Penerimaan Hibah'
                                : 'Kas Masuk APBN'
                              : isHibah
                              ? 'Pengeluaran Hibah'
                              : 'Transaksi APBN'}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              tx.kodeProgram === 'CQ' ? 'bg-indigo-100 text-indigo-800' : 'bg-[#0f294a] text-white'
                            }`}
                          >
                            {tx.kodeProgram}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          {tx.bkuNo} — {tx.noGu ? `${tx.noGu} • ` : ''}
                          {tx.description}
                        </div>
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <div className="font-bold text-[#0f294a]">{formatRupiah(tx.amount)}</div>
                      <div className="text-[11px] text-slate-400">{tx.bkuDate}</div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Row 5: Cash / GU / Monthly Stats (2x2 on mobile!) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="modern-card bg-white/95 p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl border border-slate-200/70 shadow-sm">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-slate-500 font-medium">
            <span className="truncate">Realisasi Total</span>
            <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-sky-100 text-sky-600 flex items-center justify-center shrink-0">
              <Percent className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </span>
          </div>
          <div className="text-lg sm:text-xl font-extrabold text-[#0f294a] mt-1">{pctTotal}%</div>
          <div className="w-full bg-sky-100 h-2 rounded-full mt-2 overflow-hidden">
            <div
              className="bg-gradient-to-r from-sky-500 to-blue-600 h-2 rounded-full"
              style={{ width: `${Math.min(100, parseFloat(pctTotal))}%` }}
            />
          </div>
        </div>
        <div className="modern-card bg-white/95 p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl border border-slate-200/70 shadow-sm">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-slate-500 font-medium">
            <span className="truncate">Saldo Rekening</span>
            <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
              <Building2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </span>
          </div>
          <div className="text-sm sm:text-xl font-extrabold text-emerald-700 mt-1 truncate">{formatRupiah(stats.totalSaldoRekening)}</div>
          <div className="text-[10px] sm:text-[11px] text-slate-500 mt-1 truncate">{stats.jumlahRekening} Rekening Aktif</div>
        </div>
        <div className="modern-card bg-white/95 p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl border border-slate-200/70 shadow-sm">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-slate-500 font-medium">
            <span className="truncate">Jumlah GU</span>
            <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
              <Layers className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </span>
          </div>
          <div className="text-lg sm:text-xl font-extrabold text-[#0f294a] mt-1">{stats.jumlahGu} GU</div>
          <div className="text-[10px] sm:text-[11px] text-sky-600 mt-1 truncate">Khusus APBN</div>
        </div>
        <div className="modern-card bg-white/95 p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl border border-slate-200/70 shadow-sm">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-slate-500 font-medium">
            <span className="truncate">Bulan Berjalan</span>
            <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <CalendarCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </span>
          </div>
          <div className="text-sm sm:text-xl font-extrabold text-[#0f294a] mt-1 truncate">{formatRupiah(stats.currentMonthTxAmount)}</div>
          <div className="text-[10px] sm:text-[11px] text-slate-500 mt-1 truncate">{stats.currentMonthTxCount} Transaksi</div>
        </div>
      </div>

      {/* Row 6: WA vs CQ Program Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="modern-card bg-white/95 p-5 rounded-3xl border border-slate-200/70 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-gradient-to-r from-[#0f294a] to-[#1d4ed8] text-white shadow-sm">
                076.01.WA
              </span>
              <h3 className="font-bold text-xs sm:text-sm text-[#0f294a]">Program Dukungan Manajemen (WA)</h3>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-sky-50 text-xs font-bold text-[#0f294a]">{pctWa}%</span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs pt-1">
            <div className="p-3 bg-gradient-to-br from-sky-50 to-blue-50/70 rounded-2xl border border-sky-100">
              <div className="text-slate-500">Total Pagu WA</div>
              <div className="font-extrabold text-[#0f294a] mt-0.5">{formatRupiah(stats.paguWa)}</div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                APBN: {formatRupiah(stats.paguApbnWa)} • Hibah: {formatRupiah(stats.paguHibahWa)}
              </div>
            </div>
            <div className="p-3 bg-gradient-to-br from-emerald-50 to-teal-50/70 rounded-2xl border border-emerald-100">
              <div className="text-slate-500">Realisasi WA</div>
              <div className="font-extrabold text-emerald-700 mt-0.5">{formatRupiah(stats.realisasiWa)}</div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                APBN: {formatRupiah(stats.realApbnWa)} • Hibah: {formatRupiah(stats.realHibahWa)}
              </div>
            </div>
          </div>
        </div>

        <div className="modern-card bg-white/95 p-5 rounded-3xl border border-slate-200/70 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-sm">
                076.01.CQ
              </span>
              <h3 className="font-bold text-xs sm:text-sm text-[#0f294a]">Program Penyelenggaraan Pemilu (CQ)</h3>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-xs font-bold text-indigo-700">{pctCq}%</span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs pt-1">
            <div className="p-3 bg-gradient-to-br from-sky-50 to-blue-50/70 rounded-2xl border border-sky-100">
              <div className="text-slate-500">Total Pagu CQ</div>
              <div className="font-extrabold text-[#0f294a] mt-0.5">{formatRupiah(stats.paguCq)}</div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                APBN: {formatRupiah(stats.paguApbnCq)} • Hibah: {formatRupiah(stats.paguHibahCq)}
              </div>
            </div>
            <div className="p-3 bg-gradient-to-br from-indigo-50 to-violet-50/70 rounded-2xl border border-indigo-100">
              <div className="text-slate-500">Realisasi CQ</div>
              <div className="font-extrabold text-indigo-700 mt-0.5">{formatRupiah(stats.realisasiCq)}</div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                APBN: {formatRupiah(stats.realApbnCq)} • Hibah: {formatRupiah(stats.realHibahCq)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
