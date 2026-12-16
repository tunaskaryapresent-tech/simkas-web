'use client';

import { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';
import {
  AlertTriangle,
  BarChart3,
  Building2,
  CalendarCheck,
  FileText,
  HeartHandshake,
  History,
  Layers,
  Percent,
  RotateCw,
} from 'lucide-react';
import { formatRupiah } from '@/lib/format';
import { getDefaultRangeForYear, matchesDateFilter, type DateFilterMode } from '@/lib/date-filter';
import type { AppDataPayload, DashboardStatsPayload } from '@/lib/types';

interface Props {
  appData: AppDataPayload;
  stats: DashboardStatsPayload;
  activeYear: string;
  period: string;
  dateFrom: string;
  dateTo: string;
  onPeriodChange: (p: string) => void;
  onDateRangeChange: (from: string, to: string) => void;
  onRefresh: () => void;
  onGoToTransactions: () => void;
}

export function DashboardPage({
  appData,
  stats,
  activeYear,
  period,
  dateFrom,
  dateTo,
  onPeriodChange,
  onDateRangeChange,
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
    .filter((t) => {
      if (String(t.tahun) !== String(activeYear)) return false;
      if (period === 'ytd' || period === 'this_month' || period === 'last_month' || period === 'range') {
        return matchesDateFilter(
          t.bkuDate,
          { mode: period as DateFilterMode, dateFrom, dateTo },
          activeYear
        );
      }
      if (period === 'month') {
        return matchesDateFilter(t.bkuDate, { mode: 'this_month', dateFrom: '', dateTo: '' }, activeYear);
      }
      return true;
    })
    .slice()
    .reverse()
    .slice(0, 6);

  const warning80Accounts = appData.dipa
    .filter((d) => String(d.tahun) === String(activeYear) && d.paguAkhir > 0 && (d.realization / d.paguAkhir) * 100 >= 80)
    .sort((a, b) => b.realization / b.paguAkhir - a.realization / a.paguAkhir);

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
            backgroundColor: '#0d4a94',
            borderRadius: 4,
          },
          {
            label: 'Sisa Pagu',
            data: [
              Math.max(0, stats.paguApbn - stats.realisasiApbn),
              Math.max(0, stats.paguHibah - stats.realisasiHibah),
            ],
            backgroundColor: '#cbd5e1',
            borderRadius: 4,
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
    <section className="page-section space-y-4 sm:space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white px-4 sm:px-5 py-3.5 sm:py-4 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-[#0b2447] tracking-tight">
            Dashboard Tahun Anggaran {activeYear}
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-500">
            Ikhtisar Pagu &amp; Realisasi APBN, Dana Hibah, Program PMK (WA &amp; CQ), dan Posisi Kas.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={period}
            onChange={(e) => {
              const next = e.target.value;
              if (next === 'range' && !dateFrom && !dateTo) {
                const def = getDefaultRangeForYear(activeYear);
                onDateRangeChange(def.dateFrom, def.dateTo);
              }
              onPeriodChange(next);
            }}
            className="flex-1 sm:flex-none text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0d4a94]/30"
          >
            <option value="all">Sepanjang Tahun</option>
            <option value="ytd">Sampai Bulan Ini</option>
            <option value="this_month">Bulan Ini</option>
            <option value="last_month">Bulan Lalu</option>
            <option value="quarter">Triwulan Ini</option>
            <option value="week">Minggu Ini</option>
            <option value="range">Range Tanggal</option>
          </select>
          {period === 'range' && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <input
                type="date"
                aria-label="Dari Tanggal"
                value={dateFrom}
                onChange={(e) => onDateRangeChange(e.target.value, dateTo)}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
              />
              <span className="text-slate-400">s.d.</span>
              <input
                type="date"
                aria-label="Sampai Tanggal"
                value={dateTo}
                onChange={(e) => onDateRangeChange(dateFrom, e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
              />
            </div>
          )}
          <button
            onClick={onRefresh}
            className="p-2 bg-slate-50 text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-100 transition"
            title="Muat Ulang"
          >
            <RotateCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Peringatan Otomatis Serapan Anggaran >= 80% */}
      {warning80Accounts.length > 0 && (
        <div className="bg-amber-50 border border-amber-300 border-l-4 border-l-amber-600 rounded-xl p-4 shadow-sm space-y-2.5">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="text-xs sm:text-sm font-bold text-amber-900">
                Peringatan Serapan Anggaran &ge; 80% ({warning80Accounts.length} Akun TA {activeYear})
              </div>
              <p className="text-[11px] text-amber-800 mt-0.5">
                Akun berikut telah mendekati atau mencapai batas pagu. Pertimbangkan pengendalian belanja atau pergeseran POK di Manajemen Anggaran.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {warning80Accounts.slice(0, 6).map((acc) => {
              const pct = acc.paguAkhir > 0 ? (acc.realization / acc.paguAkhir) * 100 : 0;
              const isOver = pct >= 100;
              return (
                <div
                  key={acc.id}
                  className={`px-3 py-2 rounded-lg border text-[11px] flex items-center justify-between gap-2 ${
                    isOver ? 'bg-rose-50 border-rose-300 text-rose-900' : 'bg-white border-amber-200 text-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-mono font-bold text-[#0b2447] truncate">
                      {acc.code} <span className="font-sans font-medium text-slate-500">({acc.kodeProgram} • {acc.sumberDana})</span>
                    </div>
                    <div className="text-[10px] text-slate-600 truncate">{acc.description}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className={`px-1.5 py-0.5 rounded font-bold tabular-nums ${isOver ? 'bg-rose-600 text-white' : 'bg-amber-200 text-amber-900'}`}>
                      {pct.toFixed(1)}%
                    </span>
                    <div className="text-[10px] text-slate-500 tabular-nums mt-0.5">Sisa {formatRupiah(acc.remaining)}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SINGLE AUTHORITATIVE PAGU & REALISASI SECTION (APBN + HIBAH — NO DUPLICATION) */}
      <div className="space-y-3.5">
        {/* Banner 1: Pagu & Realisasi APBN */}
        <div className="rounded-xl bg-[#0d3b7a] border border-[#0b2f63] p-4 sm:p-5 text-white shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-white/15 text-[10px] font-bold uppercase tracking-wider text-sky-100">
                  Pagu APBN • Rupiah Murni
                </span>
                <span className="text-[11px] text-sky-200 font-medium">TA {activeYear}</span>
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums break-words">
                {formatRupiah(stats.paguApbn)}
              </div>
              <div className="flex items-center justify-between max-w-xl text-xs">
                <span className="text-sky-100/90">Serapan Realisasi APBN</span>
                <span className="font-bold text-white tabular-nums">{pctApbn}%</span>
              </div>
              <div className="w-full max-w-xl bg-white/20 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-[#e5a11c] h-2 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, parseFloat(pctApbn))}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex items-stretch gap-2.5 sm:gap-3 w-full lg:w-auto shrink-0">
              <div className="bg-[#07244d] border border-white/15 px-3.5 sm:px-5 py-3 rounded-lg text-left sm:min-w-[165px]">
                <div className="text-[10px] uppercase tracking-wider text-sky-200 font-semibold">Realisasi APBN</div>
                <div className="text-sm sm:text-lg font-bold text-white mt-1 tabular-nums truncate">
                  {formatRupiah(stats.realisasiApbn)}
                </div>
              </div>
              <div className="bg-[#f0b429] text-[#092244] px-3.5 sm:px-5 py-3 rounded-lg text-left sm:min-w-[165px]">
                <div className="text-[10px] uppercase tracking-wider font-bold text-[#092244]/80">Sisa Anggaran</div>
                <div className="text-sm sm:text-lg font-extrabold mt-1 tabular-nums truncate">
                  {formatRupiah(Math.max(0, stats.paguApbn - stats.realisasiApbn))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Banner 2: Pagu & Realisasi Hibah */}
        <div className="rounded-xl bg-[#0d5747] border border-[#0a4538] p-4 sm:p-5 text-white shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-white/15 text-[10px] font-bold uppercase tracking-wider text-emerald-100">
                  Pagu Hibah • HLN / HDN
                </span>
                <span className="text-[11px] text-emerald-200 font-medium">TA {activeYear}</span>
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums break-words">
                {formatRupiah(stats.paguHibah)}
              </div>
              <div className="flex items-center justify-between max-w-xl text-xs">
                <span className="text-emerald-100/90">Serapan Realisasi Hibah</span>
                <span className="font-bold text-white tabular-nums">{pctHibah}%</span>
              </div>
              <div className="w-full max-w-xl bg-white/20 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-[#f0b429] h-2 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, parseFloat(pctHibah))}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex items-stretch gap-2.5 sm:gap-3 w-full lg:w-auto shrink-0">
              <div className="bg-[#073a2f] border border-white/15 px-3.5 sm:px-5 py-3 rounded-lg text-left sm:min-w-[165px]">
                <div className="text-[10px] uppercase tracking-wider text-emerald-200 font-semibold">Realisasi Hibah</div>
                <div className="text-sm sm:text-lg font-bold text-white mt-1 tabular-nums truncate">
                  {formatRupiah(stats.realisasiHibah)}
                </div>
              </div>
              <div className="bg-[#f0b429] text-[#092244] px-3.5 sm:px-5 py-3 rounded-lg text-left sm:min-w-[165px]">
                <div className="text-[10px] uppercase tracking-wider font-bold text-[#092244]/80">Sisa Anggaran</div>
                <div className="text-sm sm:text-lg font-extrabold mt-1 tabular-nums truncate">
                  {formatRupiah(Math.max(0, stats.paguHibah - stats.realisasiHibah))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Operational KPI Strip (4 distinct non-duplicate indicators, 2x2 on mobile) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="modern-card bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-slate-500 font-medium">
            <span className="truncate">Realisasi Total</span>
            <Percent className="w-4 h-4 text-[#0d4a94] shrink-0" />
          </div>
          <div className="text-lg sm:text-xl font-bold text-[#0b2447] mt-1.5 tabular-nums">{pctTotal}%</div>
          <div className="w-full bg-slate-100 h-1.5 rounded-full mt-2 overflow-hidden">
            <div
              className="bg-[#0d4a94] h-1.5 rounded-full"
              style={{ width: `${Math.min(100, parseFloat(pctTotal))}%` }}
            />
          </div>
        </div>

        <div className="modern-card bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-slate-500 font-medium">
            <span className="truncate">Saldo Rekening</span>
            <Building2 className="w-4 h-4 text-emerald-700 shrink-0" />
          </div>
          <div className="text-sm sm:text-xl font-bold text-emerald-700 mt-1.5 tabular-nums truncate">
            {formatRupiah(stats.totalSaldoRekening)}
          </div>
          <div className="text-[10px] sm:text-[11px] text-slate-500 mt-1 truncate">
            {stats.jumlahRekening} Rekening Aktif
          </div>
        </div>

        <div className="modern-card bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-slate-500 font-medium">
            <span className="truncate">Jumlah GU Dibuat</span>
            <Layers className="w-4 h-4 text-slate-600 shrink-0" />
          </div>
          <div className="text-lg sm:text-xl font-bold text-[#0b2447] mt-1.5 tabular-nums">{stats.jumlahGu} GU</div>
          <div className="text-[10px] sm:text-[11px] text-slate-500 mt-1 truncate">Khusus Sumber Dana APBN</div>
        </div>

        <div className="modern-card bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-slate-500 font-medium">
            <span className="truncate">Bulan Berjalan</span>
            <CalendarCheck className="w-4 h-4 text-amber-600 shrink-0" />
          </div>
          <div className="text-sm sm:text-xl font-bold text-[#0b2447] mt-1.5 tabular-nums truncate">
            {formatRupiah(stats.currentMonthTxAmount)}
          </div>
          <div className="text-[10px] sm:text-[11px] text-slate-500 mt-1 truncate">
            {stats.currentMonthTxCount} Transaksi tercatat
          </div>
        </div>
      </div>

      {/* Program PMK Breakdown (076.01.WA vs 076.01.CQ) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="modern-card bg-white p-4 sm:p-5 rounded-xl border border-slate-200 border-l-4 border-l-[#0d4a94] shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center space-x-2 min-w-0">
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#0b2447] text-white shrink-0">
                076.01.WA
              </span>
              <h3 className="font-bold text-xs sm:text-sm text-[#0b2447] truncate">
                Program Dukungan Manajemen (WA)
              </h3>
            </div>
            <span className="px-2 py-0.5 rounded bg-slate-100 text-xs font-bold text-[#0b2447] tabular-nums shrink-0">
              {pctWa}%
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs pt-1">
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80">
              <div className="text-[11px] text-slate-500">Total Pagu WA</div>
              <div className="font-bold text-[#0b2447] mt-0.5 tabular-nums">{formatRupiah(stats.paguWa)}</div>
              <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                APBN: {formatRupiah(stats.paguApbnWa)} • Hibah: {formatRupiah(stats.paguHibahWa)}
              </div>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80">
              <div className="text-[11px] text-slate-500">Realisasi WA</div>
              <div className="font-bold text-emerald-700 mt-0.5 tabular-nums">{formatRupiah(stats.realisasiWa)}</div>
              <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                APBN: {formatRupiah(stats.realApbnWa)} • Hibah: {formatRupiah(stats.realHibahWa)}
              </div>
            </div>
          </div>
        </div>

        <div className="modern-card bg-white p-4 sm:p-5 rounded-xl border border-slate-200 border-l-4 border-l-[#3b6cb7] shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center space-x-2 min-w-0">
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#1d4ed8] text-white shrink-0">
                076.01.CQ
              </span>
              <h3 className="font-bold text-xs sm:text-sm text-[#0b2447] truncate">
                Program Penyelenggaraan Pemilu (CQ)
              </h3>
            </div>
            <span className="px-2 py-0.5 rounded bg-slate-100 text-xs font-bold text-[#1d4ed8] tabular-nums shrink-0">
              {pctCq}%
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs pt-1">
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80">
              <div className="text-[11px] text-slate-500">Total Pagu CQ</div>
              <div className="font-bold text-[#0b2447] mt-0.5 tabular-nums">{formatRupiah(stats.paguCq)}</div>
              <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                APBN: {formatRupiah(stats.paguApbnCq)} • Hibah: {formatRupiah(stats.paguHibahCq)}
              </div>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80">
              <div className="text-[11px] text-slate-500">Realisasi CQ</div>
              <div className="font-bold text-emerald-700 mt-0.5 tabular-nums">{formatRupiah(stats.realisasiCq)}</div>
              <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                APBN: {formatRupiah(stats.realApbnCq)} • Hibah: {formatRupiah(stats.realHibahCq)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Chart & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center space-x-2">
            <BarChart3 className="w-4 h-4 text-[#0d4a94]" />
            <h3 className="font-bold text-sm text-[#0b2447]">Grafik Realisasi per Sumber Dana</h3>
          </div>
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center gap-3">
              <span className="w-12 font-semibold text-slate-700">APBN</span>
              <div className="flex-1 bg-slate-100 h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-[#0d4a94] h-2.5 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, parseFloat(pctApbn))}%` }}
                />
              </div>
              <span className="w-12 text-right font-bold text-slate-700 tabular-nums">{pctApbn}%</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="w-12 font-semibold text-slate-700">Hibah</span>
              <div className="flex-1 bg-slate-100 h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-[#0d5747] h-2.5 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, parseFloat(pctHibah))}%` }}
                />
              </div>
              <span className="w-12 text-right font-bold text-emerald-700 tabular-nums">{pctHibah}%</span>
            </div>
          </div>
          <div className="h-44 pt-2 border-t border-slate-100">
            <canvas ref={canvasRef} />
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <History className="w-4 h-4 text-[#0d4a94]" />
              <h3 className="font-bold text-sm text-[#0b2447]">Aktivitas Terakhir</h3>
            </div>
            <button
              onClick={onGoToTransactions}
              className="text-xs px-3 py-1 rounded-md bg-slate-100 text-[#0d4a94] hover:bg-slate-200 font-semibold transition"
            >
              Lihat BKU
            </button>
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {recentTxs.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Belum ada aktivitas transaksi pada tahun anggaran ini.
              </div>
            ) : (
              recentTxs.map((tx) => {
                const isHibah = tx.sumberDana === 'HIBAH';
                return (
                  <div
                    key={tx.id}
                    className="p-3 rounded-lg border border-slate-100 hover:bg-slate-50 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          isHibah ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-blue-50 text-[#0d4a94] border border-blue-200'
                        }`}
                      >
                        {isHibah ? <HeartHandshake className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center space-x-1.5">
                          <span className="font-semibold text-[#0b2447]">
                            {isHibah ? 'Pengeluaran Hibah' : 'Pengeluaran APBN'}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              tx.kodeProgram === 'CQ' ? 'bg-blue-100 text-blue-800' : 'bg-[#0b2447] text-white'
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
                      <div className="font-bold text-[#0b2447] tabular-nums">{formatRupiah(tx.amount)}</div>
                      <div className="text-[11px] text-slate-400">{tx.bkuDate}</div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
