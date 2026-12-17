'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  DownloadCloud,
  FileSpreadsheet,
  LayoutList,
  PieChart,
  Plus,
  Table2,
  X,
} from 'lucide-react';
import { downloadExcelWorkbook } from '@/lib/excel';
import { formatRupiah, getPaguSisaMeta } from '@/lib/format';
import { describeDateFilter, matchesDateFilter, type DateFilterValue } from '@/lib/date-filter';
import { TransactionDateFilterBar } from './TransactionDateFilterBar';
import type { AppDataPayload, DipaItem } from '@/lib/types';

interface Props {
  appData: AppDataPayload;
  activeYear: string;
  onRefresh: () => void;
  showBanner: (type: 'success' | 'warning' | 'error', title: string, msg: string) => void;
}

export function AnggaranPage({ appData, activeYear, onRefresh, showBanner }: Props) {
  const [activeTab, setActiveTab] = useState<'excel' | 'tabel' | 'monitoring'>('excel');
  const [listFilter, setListFilter] = useState<'ALL' | 'APBN' | 'HIBAH' | 'WA' | 'CQ'>('ALL');
  const [groupListView, setGroupListView] = useState(true);
  const [onlyShifted, setOnlyShifted] = useState(false);
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState<DateFilterValue>({ mode: 'all', dateFrom: '', dateTo: '' });
  const [saving, setSaving] = useState(false);

  // Modals
  const [dipaModal, setDipaModal] = useState<Partial<DipaItem> | null>(null);
  const [shiftModal, setShiftModal] = useState(false);
  const [shiftMode, setShiftMode] = useState<'paired' | 'single'>('paired');
  const [rkbModal, setRkbModal] = useState(false);

  // Paired Shift & Single Revisi state
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [shiftAmount, setShiftAmount] = useState('');
  const [shiftReason, setShiftReason] = useState('');
  const [singleRevValue, setSingleRevValue] = useState('0');

  // RKB state
  const [rkbTahun, setRkbTahun] = useState(activeYear);
  const [rkbSumber, setRkbSumber] = useState('APBN');
  const [rkbProg, setRkbProg] = useState('AUTO');
  const [rkbText, setRkbText] = useState('');

  const rawYearList = appData.dipa.filter((d) => String(d.tahun) === String(activeYear));

  // Transaksi pengeluaran pada tahun aktif yang sesuai filter tanggal
  const periodTxs = appData.transactions.filter(
    (t) =>
      String(t.tahun) === String(activeYear) &&
      t.jenisTransaksi === 'Kas Keluar' &&
      matchesDateFilter(t.bkuDate, dateFilter, activeYear)
  );
  const periodTxTotal = periodTxs.reduce((acc, t) => acc + t.amount, 0);
  const isDateFiltered = dateFilter.mode !== 'all';
  const activePeriodLabel = describeDateFilter(dateFilter, activeYear);

  const dipaCountByBase: Record<string, number> = {};
  for (const d of rawYearList) {
    const k = `${d.code}__${d.tahun}__${d.sumberDana}__${d.kodeProgram}`;
    dipaCountByBase[k] = (dipaCountByBase[k] || 0) + 1;
  }

  const periodRealMap = (() => {
    const byBase: Record<string, number> = {};
    const byKeg: Record<string, number> = {};
    for (const t of periodTxs) {
      const baseKey = `${t.accountCode}__${t.tahun}__${t.sumberDana}__${t.kodeProgram}`;
      byBase[baseKey] = (byBase[baseKey] || 0) + t.amount;
      if (t.kodeKegiatan) {
        byKeg[`${baseKey}__${t.kodeKegiatan}`] = (byKeg[`${baseKey}__${t.kodeKegiatan}`] || 0) + t.amount;
      }
    }
    return { byBase, byKeg };
  })();

  // Jika filter tanggal aktif, hitung ulang realisasi & sisa per akun berdasarkan rentang tanggal terpilih
  const yearList: DipaItem[] = isDateFiltered
    ? rawYearList.map((d) => {
        const baseKey = `${d.code}__${d.tahun}__${d.sumberDana}__${d.kodeProgram}`;
        const real =
          d.kodeKegiatan && (dipaCountByBase[baseKey] || 0) > 1
            ? periodRealMap.byKeg[`${baseKey}__${d.kodeKegiatan}`] || 0
            : periodRealMap.byBase[baseKey] || 0;
        return {
          ...d,
          realization: real,
          remaining: d.paguAkhir - real,
        };
      })
    : rawYearList;

  const baseList = yearList.filter((d) => {
    const q = search.toLowerCase();
    if (!q) return true;
    return (
      d.code.toLowerCase().includes(q) ||
      d.description.toLowerCase().includes(q) ||
      `${d.kodeProgram} ${d.sumberDana}`.toLowerCase().includes(q)
    );
  });

  const filteredList = baseList.filter((d) => {
    if (listFilter === 'APBN') return d.sumberDana === 'APBN';
    if (listFilter === 'HIBAH') return d.sumberDana === 'HIBAH';
    if (listFilter === 'WA') return d.kodeProgram === 'WA';
    if (listFilter === 'CQ') return d.kodeProgram === 'CQ';
    return true;
  });

  const shiftedCount = filteredList.filter((d) => d.revisi !== 0).length;
  const visibleList = onlyShifted ? filteredList.filter((d) => d.revisi !== 0) : filteredList;
  const warning80List = yearList.filter((d) => d.paguAkhir > 0 && (d.realization / d.paguAkhir) * 100 >= 80);

  const totAwal = visibleList.reduce((a, b) => a + b.paguAwal, 0);
  const totRev = visibleList.reduce((a, b) => a + b.revisi, 0);
  const totAkhir = visibleList.reduce((a, b) => a + b.paguAkhir, 0);
  const totReal = visibleList.reduce((a, b) => a + b.realization, 0);
  const totSisa = visibleList.reduce((a, b) => a + b.remaining, 0);
  const totMeta = getPaguSisaMeta(totAkhir, totSisa, totReal);

  const groupedAccounts = (() => {
    const map = new Map<
      string,
      {
        key: string;
        program: string;
        sumber: string;
        jenisBelanja: string;
        items: DipaItem[];
        totalAwal: number;
        totalRevisi: number;
        totalPagu: number;
        totalReal: number;
        totalSisa: number;
      }
    >();
    for (const d of visibleList) {
      const key = `${d.kodeProgram}__${d.sumberDana}__${d.jenisBelanja || 'Lainnya'}`;
      let grp = map.get(key);
      if (!grp) {
        grp = {
          key,
          program: d.kodeProgram,
          sumber: d.sumberDana,
          jenisBelanja: d.jenisBelanja || 'Belanja Lainnya',
          items: [],
          totalAwal: 0,
          totalRevisi: 0,
          totalPagu: 0,
          totalReal: 0,
          totalSisa: 0,
        };
        map.set(key, grp);
      }
      grp.items.push(d);
      grp.totalAwal += d.paguAwal;
      grp.totalRevisi += d.revisi;
      grp.totalPagu += d.paguAkhir;
      grp.totalReal += d.realization;
      grp.totalSisa += d.remaining;
    }
    return Array.from(map.values());
  })();

  function formatCompactNum(val: number): string {
    return Math.round(val || 0).toLocaleString('id-ID');
  }

  function openShiftModalFor(sourceAccount?: DipaItem) {
    if (yearList.length === 0) {
      showBanner('warning', 'Anggaran Kosong', 'Belum ada data anggaran pada TA aktif.');
      return;
    }
    const src = sourceAccount || yearList[0];
    const dst = yearList.find((x) => x.id !== src.id) || src;
    setFromId(String(src.id));
    setToId(String(dst.id));
    setShiftAmount('');
    setSingleRevValue(String(src.revisi));
    setShiftReason('');
    setShiftMode('paired');
    setShiftModal(true);
  }

  function exportAnggaranXlsx() {
    const waPagu = yearList.filter((d) => d.kodeProgram === 'WA').reduce((a, b) => a + b.paguAkhir, 0);
    const waReal = yearList.filter((d) => d.kodeProgram === 'WA').reduce((a, b) => a + b.realization, 0);
    const cqPagu = yearList.filter((d) => d.kodeProgram === 'CQ').reduce((a, b) => a + b.paguAkhir, 0);
    const cqReal = yearList.filter((d) => d.kodeProgram === 'CQ').reduce((a, b) => a + b.realization, 0);

    downloadExcelWorkbook(`Manajemen_Anggaran_SIMKAS_TA_${activeYear}.xlsx`, [
      {
        name: `Daftar Pagu TA ${activeYear}`,
        headers: [
          'No',
          'Kode Akun',
          'Program',
          'Sumber Dana',
          'Jenis Belanja',
          'Uraian Akun',
          'Akun Jurnal',
          'Pagu Awal (Rp)',
          'Geser / Revisi (Rp)',
          'Pagu Akhir (Rp)',
          isDateFiltered ? `Realisasi (${activePeriodLabel}) (Rp)` : 'Realisasi (Rp)',
          'Sisa Pagu (Rp)',
          'Serapan (%)',
        ],
        rows: [
          ...visibleList.map((d, i) => [
            i + 1,
            d.code,
            d.kodeProgram,
            d.sumberDana,
            d.jenisBelanja,
            d.description,
            d.akunJurnal,
            d.paguAwal,
            d.revisi,
            d.paguAkhir,
            d.realization,
            d.remaining,
            d.paguAkhir > 0 ? Number(((d.realization / d.paguAkhir) * 100).toFixed(1)) : 0,
          ]),
          ['', 'TOTAL', '', '', '', `${visibleList.length} Akun`, '', totAwal, totRev, totAkhir, totReal, totSisa, totAkhir > 0 ? Number(((totReal / totAkhir) * 100).toFixed(1)) : 0],
        ],
      },
      {
        name: 'Rekap Program WA-CQ',
        headers: ['Program', 'Uraian', 'Pagu Akhir (Rp)', 'Realisasi (Rp)', 'Sisa Pagu (Rp)', 'Serapan (%)'],
        rows: [
          ['076.01.WA', 'Program Dukungan Manajemen', waPagu, waReal, waPagu - waReal, waPagu > 0 ? Number(((waReal / waPagu) * 100).toFixed(1)) : 0],
          ['076.01.CQ', 'Program Penyelenggaraan Pemilu', cqPagu, cqReal, cqPagu - cqReal, cqPagu > 0 ? Number(((cqReal / cqPagu) * 100).toFixed(1)) : 0],
          ['TOTAL', 'Seluruh Program', waPagu + cqPagu, waReal + cqReal, waPagu + cqPagu - (waReal + cqReal), waPagu + cqPagu > 0 ? Number((((waReal + cqReal) / (waPagu + cqPagu)) * 100).toFixed(1)) : 0],
        ],
      },
    ]);
  }

  async function submitDipa(e: React.FormEvent) {
    e.preventDefault();
    if (!dipaModal) return;
    setSaving(true);
    try {
      const res = await fetch('/api/dipa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dipaModal),
      });
      const json = await res.json();
      if (json.ok) {
        setDipaModal(null);
        showBanner('success', 'Berhasil', json.message);
        onRefresh();
      } else {
        showBanner('error', 'Gagal', json.message);
      }
    } finally {
      setSaving(false);
    }
  }

  async function deleteDipa(id: number) {
    if (!confirm('Yakin ingin menghapus pos anggaran ini?')) return;
    const res = await fetch(`/api/dipa?id=${id}`, { method: 'DELETE' });
    const json = await res.json();
    if (json.ok) {
      showBanner('success', 'Berhasil', json.message);
      onRefresh();
    } else {
      showBanner('error', 'Gagal', json.message);
    }
  }

  async function submitShiftOrRevisi(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (shiftMode === 'paired') {
        const res = await fetch('/api/dipa', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'shiftBudget',
            fromId: parseInt(fromId, 10),
            toId: parseInt(toId, 10),
            amount: parseFloat(shiftAmount) || 0,
            reason: shiftReason || 'Pergeseran Anggaran (POK)',
          }),
        });
        const json = await res.json();
        if (json.ok) {
          setShiftModal(false);
          showBanner('success', 'Pergeseran Berhasil', json.message);
          onRefresh();
        } else {
          showBanner('error', 'Pergeseran Ditolak', json.message);
        }
      } else {
        const d = yearList.find((x) => String(x.id) === fromId);
        if (!d) return;
        const res = await fetch('/api/dipa', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...d,
            revisi: parseFloat(singleRevValue) || 0,
            alasanRevisi: shiftReason || 'Revisi Anggaran',
          }),
        });
        const json = await res.json();
        if (json.ok) {
          setShiftModal(false);
          showBanner('success', 'Revisi Disimpan', json.message);
          onRefresh();
        } else {
          showBanner('error', 'Gagal', json.message);
        }
      }
    } finally {
      setSaving(false);
    }
  }

  async function submitRkb(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/dipa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'importRkb',
          tahun: rkbTahun,
          sumberDana: rkbSumber,
          defaultProgram: rkbProg,
          rawText: rkbText,
        }),
      });
      const json = await res.json();
      if (json.ok) {
        setRkbModal(false);
        setRkbText('');
        showBanner('success', 'Impor RKB Berhasil', json.message);
        onRefresh();
      } else {
        showBanner('warning', 'Perhatian Impor RKB', json.message);
      }
    } finally {
      setSaving(false);
    }
  }

  const fromAcc = yearList.find((x) => String(x.id) === fromId);
  const toAcc = yearList.find((x) => String(x.id) === toId);
  const shiftNum = parseFloat(shiftAmount) || 0;

  const buckets = [
    { prog: 'WA', sumber: 'APBN', title: 'Program WA • APBN', sub: 'Dukungan Manajemen (Rupiah Murni)', badgeCls: 'bg-[#0b2447] text-white' },
    { prog: 'CQ', sumber: 'APBN', title: 'Program CQ • APBN', sub: 'Penyelenggaraan Pemilu (Rupiah Murni)', badgeCls: 'bg-[#1d4ed8] text-white' },
    { prog: 'WA', sumber: 'HIBAH', title: 'Program WA • HIBAH', sub: 'Dukungan Manajemen (Dana Hibah)', badgeCls: 'bg-[#0d5747] text-white' },
    { prog: 'CQ', sumber: 'HIBAH', title: 'Program CQ • HIBAH', sub: 'Penyelenggaraan Pemilu (Dana Hibah)', badgeCls: 'bg-teal-700 text-white' },
  ];

  return (
    <section className="page-section space-y-4">
      {/* SINGLE CLEAN HEADER BAR (zero duplicate buttons) */}
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-[#0b2447]">Manajemen Anggaran — TA {activeYear}</h2>
          <p className="text-xs text-slate-500">
            Kelola pagu DIPA/RKB, pergeseran antar akun (POK), ekspor Excel (.xlsx), dan pemantauan serapan.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode / uraian akun..."
            className="text-xs px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg w-full sm:w-52 focus:outline-none focus:ring-2 focus:ring-[#0d4a94]/30"
          />
          <div className="grid grid-cols-2 sm:flex items-center gap-1.5">
            <button
              onClick={() => openShiftModalFor()}
              className="bg-[#d97706] hover:bg-[#b45309] text-white text-[11px] sm:text-xs font-semibold px-3 py-2 rounded-lg flex items-center justify-center gap-1.5 transition"
            >
              <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
              <span>Geser (POK)</span>
            </button>
            <button
              onClick={() =>
                setDipaModal({
                  code: '',
                  description: '',
                  classification: '',
                  paguAwal: 0,
                  revisi: 0,
                  tahun: activeYear,
                  sumberDana: 'APBN',
                  kodeProgram: 'WA',
                  jenisBelanja: '52 - Belanja Barang',
                  akunJurnal: '',
                })
              }
              className="bg-[#0b2447] hover:bg-[#123568] text-white text-[11px] sm:text-xs font-semibold px-3 py-2 rounded-lg flex items-center justify-center gap-1 transition"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Input Pagu</span>
            </button>
            <button
              onClick={() => setRkbModal(true)}
              className="bg-slate-700 hover:bg-slate-800 text-white text-[11px] sm:text-xs font-semibold px-3 py-2 rounded-lg flex items-center justify-center gap-1 transition"
            >
              <DownloadCloud className="w-3.5 h-3.5 shrink-0" />
              <span>Impor RKB</span>
            </button>
            <button
              onClick={exportAnggaranXlsx}
              className="bg-[#0e7457] hover:bg-[#0a5c45] text-white text-[11px] sm:text-xs font-semibold px-3 py-2 rounded-lg flex items-center justify-center gap-1 transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
              <span>Excel (.xlsx)</span>
            </button>
          </div>
        </div>
      </div>

      {/* WARNING OTOMATIS REALISASI >= 80% */}
      {warning80List.length > 0 && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex items-start gap-2.5 shadow-sm">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <div className="font-bold">
              Peringatan Serapan Tinggi: {warning80List.length} akun anggaran sudah mencapai realisasi ≥ 80%!
            </div>
            <div className="text-[11px] text-amber-800 mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
              {warning80List.slice(0, 4).map((w) => {
                const pct = ((w.realization / w.paguAkhir) * 100).toFixed(1);
                return (
                  <span key={w.id} className="font-mono">
                    <strong>{w.code}</strong> ({pct}% • Sisa {formatRupiah(w.remaining)})
                  </span>
                );
              })}
              {warning80List.length > 4 && <span>+{warning80List.length - 4} akun lainnya</span>}
            </div>
          </div>
        </div>
      )}

      {/* SINGLE UNIFIED TOOLBAR + CONTENT CARD (eliminates double subtabs & toolbars) */}
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm text-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pb-3 border-b border-slate-200">
          {/* 3 Single-Level Views */}
          <div className="flex overflow-x-auto no-scrollbar gap-1.5">
            <button
              onClick={() => setActiveTab('excel')}
              className={`simkas-subtab-btn shrink-0 px-3 py-2 inline-flex items-center gap-1.5 ${
                activeTab === 'excel'
                  ? 'simkas-subtab-btn-active font-semibold text-white'
                  : 'font-medium text-slate-600 hover:bg-slate-100'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              <span>Sheet Excel ({visibleList.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('tabel')}
              className={`simkas-subtab-btn shrink-0 px-3 py-2 inline-flex items-center gap-1.5 ${
                activeTab === 'tabel'
                  ? 'simkas-subtab-btn-active font-semibold text-white'
                  : 'font-medium text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Tabel Detail</span>
            </button>
            <button
              onClick={() => setActiveTab('monitoring')}
              className={`simkas-subtab-btn shrink-0 px-3 py-2 inline-flex items-center gap-1.5 ${
                activeTab === 'monitoring'
                  ? 'simkas-subtab-btn-active font-semibold text-white'
                  : 'font-medium text-slate-600 hover:bg-slate-100'
              }`}
            >
              <PieChart className="w-3.5 h-3.5" />
              <span>Monitoring WA/CQ</span>
            </button>
          </div>

          {/* Unified Compact Filters */}
          {activeTab !== 'monitoring' && (
            <div className="flex flex-wrap items-center gap-2.5 text-[11px]">
              <select
                value={listFilter}
                onChange={(e) => setListFilter(e.target.value as 'ALL' | 'APBN' | 'HIBAH' | 'WA' | 'CQ')}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-semibold text-slate-700"
              >
                <option value="ALL">Semua ({baseList.length})</option>
                <option value="APBN">Sumber: APBN</option>
                <option value="HIBAH">Sumber: Hibah</option>
                <option value="WA">Program WA</option>
                <option value="CQ">Program CQ</option>
              </select>
              {activeTab === 'excel' && (
                <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={groupListView}
                    onChange={(e) => setGroupListView(e.target.checked)}
                    className="rounded border-slate-300 text-[#0d4a94]"
                  />
                  <span>Subtotal</span>
                </label>
              )}
              <label className="inline-flex items-center gap-1.5 text-amber-800 font-semibold cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={onlyShifted}
                  onChange={(e) => setOnlyShifted(e.target.checked)}
                  className="rounded border-amber-400 text-amber-600"
                />
                <span>Digeser ({shiftedCount})</span>
              </label>
            </div>
          )}
        </div>

        {/* Filter Tarik Tanggal Penggunaan Anggaran */}
        <TransactionDateFilterBar
          value={dateFilter}
          onChange={setDateFilter}
          activeYear={activeYear}
          matchedCount={periodTxs.length}
          matchedTotal={periodTxTotal}
          compact
        />

        {/* Compact Summary Row */}
        {activeTab !== 'monitoring' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
              <div className="text-[10px] uppercase tracking-wide text-slate-500">Pagu Awal</div>
              <div className="font-bold text-[#0b2447] tabular-nums truncate mt-0.5">{formatRupiah(totAwal)}</div>
            </div>
            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
              <div className="text-[10px] uppercase tracking-wide text-slate-500">Netto Geser / Revisi</div>
              <div
                className={`font-bold tabular-nums truncate mt-0.5 ${
                  totRev === 0 ? 'text-slate-700' : totRev > 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {totRev > 0 ? `+${formatRupiah(totRev)}` : formatRupiah(totRev)}{' '}
                <span className="text-[10px] font-normal text-slate-500">{totRev === 0 ? '(Seimbang)' : ''}</span>
              </div>
            </div>
            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
              <div className="text-[10px] uppercase tracking-wide text-slate-500">Pagu Akhir</div>
              <div className="font-bold text-[#0b2447] tabular-nums truncate mt-0.5">{formatRupiah(totAkhir)}</div>
            </div>
            <div className="p-2.5 bg-blue-50/70 border border-blue-200 rounded-lg">
              <div className="text-[10px] uppercase tracking-wide text-[#0d4a94] font-semibold truncate">
                {isDateFiltered ? 'Terpakai (Periode)' : 'Realisasi Total'}
              </div>
              <div className="font-extrabold text-[#0b2447] tabular-nums truncate mt-0.5">{formatRupiah(totReal)}</div>
              <div className="text-[10px] font-semibold text-[#0d4a94] truncate">
                {totMeta.pctPakaiText} {isDateFiltered ? `• ${activePeriodLabel}` : 'terpakai'}
              </div>
            </div>
            <div className="col-span-2 sm:col-span-1 p-2.5 bg-emerald-50/70 border border-emerald-200 rounded-lg">
              <div className="text-[10px] uppercase tracking-wide text-slate-500">Sisa Anggaran</div>
              <div className={`font-bold tabular-nums truncate mt-0.5 ${totMeta.textCls}`}>{formatRupiah(totSisa)}</div>
              <div className={`text-[10px] font-semibold ${totMeta.textCls}`}>Sisa {totMeta.pctSisaText}</div>
            </div>
          </div>
        )}

        {/* TAB 1: SHEET EXCEL PADAT */}
        {activeTab === 'excel' && (
          <>
            {visibleList.length === 0 ? (
              <div className="py-8 text-center text-slate-400 border border-dashed border-slate-300 rounded-lg">
                {onlyShifted ? 'Belum ada akun yang digeser pada filter ini.' : 'Tidak ada akun anggaran.'}
              </div>
            ) : (
              <div className="border border-slate-300 rounded-lg overflow-hidden bg-white">
                <div className="overflow-x-auto max-h-[68vh] overflow-y-auto mobile-scroll-table">
                  <table className="w-full border-collapse text-[11px] leading-tight tabular-nums">
                    <thead className="sticky top-0 z-20">
                      <tr className="!bg-[#0b2447] !text-white">
                        <th className="border border-slate-600 px-1.5 py-2 text-center font-bold !text-white w-8">No</th>
                        <th className="sticky left-0 z-30 bg-[#0b2447] border border-slate-600 px-2 py-2 text-left font-bold !text-white whitespace-nowrap">
                          Kode Akun
                        </th>
                        <th className="border border-slate-600 px-1.5 py-2 text-center font-bold !text-white whitespace-nowrap">Prog</th>
                        <th className="border border-slate-600 px-1.5 py-2 text-center font-bold !text-white whitespace-nowrap">Dana</th>
                        <th className="border border-slate-600 px-2 py-2 text-left font-bold !text-white min-w-[180px] sm:min-w-[220px]">
                          Uraian Akun
                        </th>
                        <th className="border border-slate-600 px-2 py-2 text-right font-bold !text-white whitespace-nowrap">Pagu Awal</th>
                        <th className="border border-slate-600 px-2 py-2 text-right font-bold !text-amber-300 whitespace-nowrap">Geser / Revisi</th>
                        <th className="border border-slate-600 px-2 py-2 text-right font-bold !text-white whitespace-nowrap">Pagu Akhir</th>
                        <th className="border border-slate-600 px-2 py-2 text-right font-bold !text-white whitespace-nowrap">Realisasi</th>
                        <th className="border border-slate-600 px-2 py-2 text-right font-bold !text-white whitespace-nowrap">Sisa Pagu</th>
                        <th className="border border-slate-600 px-1.5 py-2 text-right font-bold !text-white whitespace-nowrap">Serapan</th>
                        <th className="border border-slate-600 px-2 py-2 text-center font-bold !text-white whitespace-nowrap">Aksi</th>
                      </tr>
                    </thead>

                    <tbody>
                      {groupListView
                        ? groupedAccounts.flatMap((grp) => {
                            const grpPctPakai = grp.totalPagu > 0 ? ((grp.totalReal / grp.totalPagu) * 100).toFixed(1) : '0.0';
                            return [
                              <tr key={`${grp.key}-hdr`} className="bg-slate-200/85 font-bold text-[#0b2447]">
                                <td colSpan={5} className="border border-slate-300 px-2 py-1.5 text-left whitespace-nowrap">
                                  <span className="inline-block px-1.5 py-0.5 rounded bg-[#0b2447] text-white text-[10px] mr-1.5">
                                    {grp.program === 'CQ' ? '076.01.CQ' : '076.01.WA'}
                                  </span>
                                  <span className="inline-block px-1.5 py-0.5 rounded bg-white border border-slate-300 text-[10px] mr-1.5">
                                    {grp.sumber}
                                  </span>
                                  <span>{grp.jenisBelanja}</span>
                                  <span className="ml-1.5 font-normal text-slate-600">({grp.items.length} akun)</span>
                                </td>
                                <td className="border border-slate-300 px-2 py-1.5 text-right whitespace-nowrap">{formatCompactNum(grp.totalAwal)}</td>
                                <td className={`border border-slate-300 px-2 py-1.5 text-right whitespace-nowrap ${grp.totalRevisi > 0 ? 'text-emerald-700' : grp.totalRevisi < 0 ? 'text-rose-700' : 'text-slate-500'}`}>
                                  {grp.totalRevisi > 0 ? `+${formatCompactNum(grp.totalRevisi)}` : grp.totalRevisi < 0 ? formatCompactNum(grp.totalRevisi) : '0'}
                                </td>
                                <td className="border border-slate-300 px-2 py-1.5 text-right whitespace-nowrap">{formatCompactNum(grp.totalPagu)}</td>
                                <td className="border border-slate-300 px-2 py-1.5 text-right text-emerald-800 whitespace-nowrap">{formatCompactNum(grp.totalReal)}</td>
                                <td className="border border-slate-300 px-2 py-1.5 text-right whitespace-nowrap">{formatCompactNum(grp.totalSisa)}</td>
                                <td className="border border-slate-300 px-1.5 py-1.5 text-right whitespace-nowrap">{grpPctPakai}%</td>
                                <td className="border border-slate-300 px-1.5 py-1.5 text-center text-[10px] text-slate-500">Subtotal</td>
                              </tr>,
                              ...grp.items.map((d, idx) => {
                                const meta = getPaguSisaMeta(d.paguAkhir, d.remaining, d.realization);
                                const isOver80 = d.paguAkhir > 0 && meta.pctPakai >= 80;
                                const shifted = d.revisi !== 0;
                                const rowBg = isOver80
                                  ? 'bg-rose-50/80 hover:bg-rose-100/60'
                                  : shifted
                                  ? 'bg-amber-50/80 hover:bg-amber-100/70'
                                  : idx % 2 === 1
                                  ? 'bg-slate-50/60 hover:bg-sky-50/60'
                                  : 'bg-white hover:bg-sky-50/60';
                                const stickyBg = isOver80 ? 'bg-rose-50' : shifted ? 'bg-amber-50' : idx % 2 === 1 ? 'bg-slate-50' : 'bg-white';
                                return (
                                  <tr key={d.id} className={rowBg}>
                                    <td className="border border-slate-300 px-1.5 py-1.5 text-center text-slate-500">{idx + 1}</td>
                                    <td className={`sticky left-0 z-10 ${stickyBg} border border-slate-300 px-2 py-1.5 font-mono font-bold text-[#0b2447] whitespace-nowrap`}>
                                      {d.code}
                                    </td>
                                    <td className="border border-slate-300 px-1.5 py-1.5 text-center font-bold text-slate-700">{d.kodeProgram}</td>
                                    <td className="border border-slate-300 px-1.5 py-1.5 text-center text-slate-600">{d.sumberDana}</td>
                                    <td title={`${d.description} | Jurnal: ${d.akunJurnal}`} className="border border-slate-300 px-2 py-1.5 text-slate-800 max-w-[240px] truncate">
                                      {d.description}
                                    </td>
                                    <td className="border border-slate-300 px-2 py-1.5 text-right text-slate-700 whitespace-nowrap">{formatCompactNum(d.paguAwal)}</td>
                                    <td className={`border border-slate-300 px-2 py-1.5 text-right font-bold whitespace-nowrap ${d.revisi > 0 ? 'text-emerald-700 bg-emerald-50/60' : d.revisi < 0 ? 'text-rose-700 bg-rose-50/60' : 'text-slate-400 font-normal'}`}>
                                      {d.revisi > 0 ? `+${formatCompactNum(d.revisi)}` : d.revisi < 0 ? formatCompactNum(d.revisi) : '-'}
                                    </td>
                                    <td className="border border-slate-300 px-2 py-1.5 text-right font-bold text-[#0b2447] whitespace-nowrap">{formatCompactNum(d.paguAkhir)}</td>
                                    <td className="border border-slate-300 px-2 py-1.5 text-right text-emerald-700 whitespace-nowrap">{formatCompactNum(d.realization)}</td>
                                    <td className={`border border-slate-300 px-2 py-1.5 text-right font-bold whitespace-nowrap ${meta.textCls}`}>{formatCompactNum(d.remaining)}</td>
                                    <td className={`border border-slate-300 px-1.5 py-1.5 text-right font-bold whitespace-nowrap ${isOver80 ? 'text-rose-700' : 'text-slate-600'}`}>
                                      {meta.pctPakaiText}
                                      {isOver80 && <span className="ml-1 px-1 rounded bg-rose-600 text-white text-[9px]">!</span>}
                                    </td>
                                    <td className="border border-slate-300 px-2 py-1.5 text-center whitespace-nowrap space-x-2">
                                      <button type="button" onClick={() => openShiftModalFor(d)} className="text-amber-700 hover:underline font-bold">Geser</button>
                                      <button type="button" onClick={() => setDipaModal({ ...d })} className="text-[#0d4a94] hover:underline font-semibold">Edit</button>
                                    </td>
                                  </tr>
                                );
                              }),
                            ];
                          })
                        : visibleList.map((d, idx) => {
                            const meta = getPaguSisaMeta(d.paguAkhir, d.remaining, d.realization);
                            const isOver80 = d.paguAkhir > 0 && meta.pctPakai >= 80;
                            const shifted = d.revisi !== 0;
                            const rowBg = isOver80
                              ? 'bg-rose-50/80 hover:bg-rose-100/60'
                              : shifted
                              ? 'bg-amber-50/80 hover:bg-amber-100/70'
                              : idx % 2 === 1
                              ? 'bg-slate-50/60 hover:bg-sky-50/60'
                              : 'bg-white hover:bg-sky-50/60';
                            const stickyBg = isOver80 ? 'bg-rose-50' : shifted ? 'bg-amber-50' : idx % 2 === 1 ? 'bg-slate-50' : 'bg-white';
                            return (
                              <tr key={d.id} className={rowBg}>
                                <td className="border border-slate-300 px-1.5 py-1.5 text-center text-slate-500">{idx + 1}</td>
                                <td className={`sticky left-0 z-10 ${stickyBg} border border-slate-300 px-2 py-1.5 font-mono font-bold text-[#0b2447] whitespace-nowrap`}>{d.code}</td>
                                <td className="border border-slate-300 px-1.5 py-1.5 text-center font-bold text-slate-700">{d.kodeProgram}</td>
                                <td className="border border-slate-300 px-1.5 py-1.5 text-center text-slate-600">{d.sumberDana}</td>
                                <td title={`${d.description} | Jurnal: ${d.akunJurnal}`} className="border border-slate-300 px-2 py-1.5 text-slate-800 max-w-[240px] truncate">{d.description}</td>
                                <td className="border border-slate-300 px-2 py-1.5 text-right text-slate-700 whitespace-nowrap">{formatCompactNum(d.paguAwal)}</td>
                                <td className={`border border-slate-300 px-2 py-1.5 text-right font-bold whitespace-nowrap ${d.revisi > 0 ? 'text-emerald-700 bg-emerald-50/60' : d.revisi < 0 ? 'text-rose-700 bg-rose-50/60' : 'text-slate-400 font-normal'}`}>
                                  {d.revisi > 0 ? `+${formatCompactNum(d.revisi)}` : d.revisi < 0 ? formatCompactNum(d.revisi) : '-'}
                                </td>
                                <td className="border border-slate-300 px-2 py-1.5 text-right font-bold text-[#0b2447] whitespace-nowrap">{formatCompactNum(d.paguAkhir)}</td>
                                <td className="border border-slate-300 px-2 py-1.5 text-right text-emerald-700 whitespace-nowrap">{formatCompactNum(d.realization)}</td>
                                <td className={`border border-slate-300 px-2 py-1.5 text-right font-bold whitespace-nowrap ${meta.textCls}`}>{formatCompactNum(d.remaining)}</td>
                                <td className={`border border-slate-300 px-1.5 py-1.5 text-right font-bold whitespace-nowrap ${isOver80 ? 'text-rose-700' : 'text-slate-600'}`}>
                                  {meta.pctPakaiText}
                                  {isOver80 && <span className="ml-1 px-1 rounded bg-rose-600 text-white text-[9px]">!</span>}
                                </td>
                                <td className="border border-slate-300 px-2 py-1.5 text-center whitespace-nowrap space-x-2">
                                  <button type="button" onClick={() => openShiftModalFor(d)} className="text-amber-700 hover:underline font-bold">Geser</button>
                                  <button type="button" onClick={() => setDipaModal({ ...d })} className="text-[#0d4a94] hover:underline font-semibold">Edit</button>
                                </td>
                              </tr>
                            );
                          })}
                    </tbody>

                    <tfoot className="sticky bottom-0 z-20">
                      <tr className="bg-[#0b2447] text-white font-bold">
                        <td colSpan={5} className="border border-slate-600 px-2 py-2 text-left">JUMLAH TOTAL ({visibleList.length} Akun)</td>
                        <td className="border border-slate-600 px-2 py-2 text-right whitespace-nowrap">{formatCompactNum(totAwal)}</td>
                        <td className="border border-slate-600 px-2 py-2 text-right text-amber-300 whitespace-nowrap">
                          {totRev > 0 ? `+${formatCompactNum(totRev)}` : formatCompactNum(totRev)}
                        </td>
                        <td className="border border-slate-600 px-2 py-2 text-right whitespace-nowrap">{formatCompactNum(totAkhir)}</td>
                        <td className="border border-slate-600 px-2 py-2 text-right text-emerald-300 whitespace-nowrap">{formatCompactNum(totReal)}</td>
                        <td className="border border-slate-600 px-2 py-2 text-right whitespace-nowrap">{formatCompactNum(totSisa)}</td>
                        <td className="border border-slate-600 px-1.5 py-2 text-right whitespace-nowrap">{totMeta.pctPakaiText}</td>
                        <td className="border border-slate-600 px-2 py-2 text-center text-[10px] text-amber-200 whitespace-nowrap">
                          {totRev === 0 ? 'Seimbang' : 'Netto ≠ 0'}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}
          </>
        )}

        {/* TAB 2: TABEL DETAIL (+ Mobile Cards) */}
        {activeTab === 'tabel' && (
          <>
            <div className="md:hidden space-y-2.5">
              {visibleList.length === 0 ? (
                <div className="py-8 text-center text-slate-400">Tidak ada data anggaran.</div>
              ) : (
                visibleList.map((d) => {
                  const meta = getPaguSisaMeta(d.paguAkhir, d.remaining, d.realization);
                  const isOver80 = d.paguAkhir > 0 && meta.pctPakai >= 80;
                  return (
                    <div key={d.id} className={`p-3.5 rounded-xl border space-y-2 ${isOver80 ? 'border-rose-300 bg-rose-50/40' : 'border-slate-200 bg-white'}`}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono font-bold text-[#0b2447]">{d.code}</span>
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${d.kodeProgram === 'CQ' ? 'bg-blue-100 text-blue-800' : 'bg-[#0b2447] text-white'}`}>{d.kodeProgram}</span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700">{d.sumberDana}</span>
                          {isOver80 && <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-600 text-white">≥80%</span>}
                        </div>
                      </div>
                      <div className="font-semibold text-slate-800">{d.description}</div>
                      <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-slate-100 text-[11px] tabular-nums">
                        <div><div className="text-slate-400">Pagu Akhir</div><div className="font-bold text-[#0b2447]">{formatRupiah(d.paguAkhir)}</div></div>
                        <div className="text-right"><div className="text-slate-400">Realisasi ({meta.pctPakaiText})</div><div className="font-semibold text-emerald-700">{formatRupiah(d.realization)}</div></div>
                      </div>
                      <div className="flex justify-end gap-3 pt-1.5 border-t border-slate-100 text-[11px] font-semibold">
                        <button onClick={() => openShiftModalFor(d)} className="text-amber-700">Geser</button>
                        <button onClick={() => setDipaModal({ ...d })} className="text-[#0d4a94]">Edit</button>
                        <button onClick={() => deleteDipa(d.id)} className="text-red-600">Hapus</button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="hidden md:block overflow-x-auto mobile-scroll-table">
              <table className="w-full text-left tabular-nums">
                <thead>
                  <tr>
                    <th className="py-2 px-3">Kode Akun</th>
                    <th className="py-2 px-3">Uraian &amp; Akun Jurnal</th>
                    <th className="py-2 px-3">Program</th>
                    <th className="py-2 px-3">Sumber</th>
                    <th className="py-2 px-3 text-right">Pagu Awal</th>
                    <th className="py-2 px-3 text-right">Revisi</th>
                    <th className="py-2 px-3 text-right">Pagu Akhir</th>
                    <th className="py-2 px-3 text-right">Realisasi</th>
                    <th className="py-2 px-3 text-right">Sisa &amp; Serapan</th>
                    <th className="py-2 px-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleList.length === 0 ? (
                    <tr><td colSpan={10} className="py-6 text-center text-slate-400">Tidak ada data anggaran.</td></tr>
                  ) : (
                    visibleList.map((d) => {
                      const meta = getPaguSisaMeta(d.paguAkhir, d.remaining, d.realization);
                      const isOver80 = d.paguAkhir > 0 && meta.pctPakai >= 80;
                      return (
                        <tr key={d.id} className={`border-b border-slate-100 ${isOver80 ? 'bg-rose-50/60' : 'hover:bg-slate-50'}`}>
                          <td className="py-2.5 px-3 font-mono font-bold text-[#0b2447]">
                            {d.code}
                            <div className="text-[10px] font-sans font-normal text-slate-400">{d.jenisBelanja}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div>{d.description}</div>
                            <div className="text-[10px] text-[#0d4a94]">Jurnal: {d.akunJurnal}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${d.kodeProgram === 'CQ' ? 'bg-blue-100 text-blue-800' : 'bg-[#0b2447] text-white'}`}>{d.kodeProgram}</span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${d.sumberDana === 'HIBAH' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'}`}>{d.sumberDana}</span>
                          </td>
                          <td className="py-2.5 px-3 text-right">{formatRupiah(d.paguAwal)}</td>
                          <td className={`py-2.5 px-3 text-right font-semibold ${d.revisi > 0 ? 'text-emerald-700' : d.revisi < 0 ? 'text-rose-700' : 'text-slate-400'}`}>
                            {d.revisi !== 0 ? formatRupiah(d.revisi) : '-'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold">{formatRupiah(d.paguAkhir)}</td>
                          <td className="py-2.5 px-3 text-right text-emerald-700 font-semibold">
                            {formatRupiah(d.realization)}
                            <div className={`text-[10px] ${isOver80 ? 'text-rose-700 font-bold' : 'text-slate-400 font-normal'}`}>
                              {meta.pctPakaiText} {isOver80 ? '• Peringatan ≥80%' : 'terpakai'}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right min-w-[130px]">
                            <div className={`font-bold ${meta.textCls}`}>{formatRupiah(d.remaining)}</div>
                            <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-1">
                              <div className={`${meta.barCls} h-1.5 rounded-full`} style={{ width: `${meta.barWidth}%` }} />
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-center whitespace-nowrap space-x-2">
                            <button onClick={() => openShiftModalFor(d)} className="text-amber-700 hover:underline font-semibold">Geser</button>
                            <button onClick={() => setDipaModal({ ...d })} className="text-[#0d4a94] hover:underline">Edit</button>
                            <button onClick={() => deleteDipa(d.id)} className="text-red-600 hover:underline">Hapus</button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* TAB 3: MONITORING WA/CQ */}
        {activeTab === 'monitoring' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            {buckets.map((b) => {
              const items = baseList.filter((d) => d.kodeProgram === b.prog && d.sumberDana === b.sumber);
              const bPagu = items.reduce((a, x) => a + x.paguAkhir, 0);
              const bReal = items.reduce((a, x) => a + x.realization, 0);
              const bSisa = bPagu - bReal;
              const bMeta = getPaguSisaMeta(bPagu, bSisa, bReal);
              return (
                <div key={b.title} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2 tabular-nums">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${b.badgeCls}`}>{b.title}</span>
                    <span className="text-[11px] text-slate-500 font-semibold">{items.length} Akun</span>
                  </div>
                  <div className="text-[11px] text-slate-500">{b.sub}</div>
                  <div className="pt-1 space-y-0.5">
                    <div className="text-[11px] text-slate-500">
                      {isDateFiltered ? `Terpakai (${activePeriodLabel}):` : 'Realisasi:'}{' '}
                      <strong className="text-[#0b2447]">{formatRupiah(bReal)}</strong> ({bMeta.pctPakaiText})
                    </div>
                    <div className="text-xs text-slate-500">Sisa Pagu:</div>
                    <div className={`text-base font-extrabold ${bMeta.textCls}`}>{formatRupiah(bSisa)}</div>
                    <div className={`text-[11px] font-bold ${bMeta.textCls}`}>
                      Sisa {bMeta.pctSisaText} <span className="text-slate-400 font-normal">dari {formatRupiah(bPagu)}</span>
                    </div>
                  </div>
                  <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div className={`${bMeta.barCls} h-2 rounded-full`} style={{ width: `${bMeta.barWidth}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* MODAL: GESER ANGGARAN ANTAR AKUN (POK 1-KLIK) + REVISI TUNGGAL */}
      {shiftModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/55 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-xl overflow-hidden border border-slate-200">
            <div className="bg-[#0b2447] text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <ArrowRightLeft className="w-4 h-4 text-[#f0b429]" />
                <span>Pergeseran &amp; Revisi Anggaran (TA {activeYear})</span>
              </h3>
              <button onClick={() => setShiftModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={submitShiftOrRevisi} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setShiftMode('paired')}
                  className={`py-2 rounded-md font-semibold transition ${shiftMode === 'paired' ? 'bg-[#0b2447] text-white' : 'text-slate-600'}`}
                >
                  Geser Antar Akun (POK Seimbang)
                </button>
                <button
                  type="button"
                  onClick={() => setShiftMode('single')}
                  className={`py-2 rounded-md font-semibold transition ${shiftMode === 'single' ? 'bg-[#0b2447] text-white' : 'text-slate-600'}`}
                >
                  Revisi Satu Akun (+/-)
                </button>
              </div>

              {shiftMode === 'paired' ? (
                <>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">1. Akun Asal (Dikurangi -) *</label>
                    <select value={fromId} onChange={(e) => setFromId(e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg">
                      {yearList.map((d) => (
                        <option key={d.id} value={d.id}>
                          [{d.kodeProgram}/{d.sumberDana}] {d.code} — {d.description} (Sisa: {formatRupiah(d.remaining)})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">2. Akun Tujuan (Ditambah +) *</label>
                    <select value={toId} onChange={(e) => setToId(e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg">
                      {yearList.map((d) => (
                        <option key={d.id} value={d.id}>
                          [{d.kodeProgram}/{d.sumberDana}] {d.code} — {d.description} (Pagu: {formatRupiah(d.paguAkhir)})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">3. Nominal Digeser (Rp) *</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={shiftAmount}
                      onChange={(e) => setShiftAmount(e.target.value)}
                      placeholder="Misal: 5000000"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-bold text-[#0b2447]"
                    />
                  </div>
                  {fromAcc && toAcc && shiftNum > 0 && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5 tabular-nums text-[11px]">
                      <div className="font-bold text-[#0b2447]">Simulasi Pergeseran (Netto = Rp 0 / Seimbang):</div>
                      <div className="flex justify-between">
                        <span>Asal ({fromAcc.code}): {formatRupiah(fromAcc.paguAkhir)}</span>
                        <span className="font-bold text-rose-700">→ {formatRupiah(fromAcc.paguAkhir - shiftNum)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Tujuan ({toAcc.code}): {formatRupiah(toAcc.paguAkhir)}</span>
                        <span className="font-bold text-emerald-700">→ {formatRupiah(toAcc.paguAkhir + shiftNum)}</span>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Pilih Akun Anggaran *</label>
                    <select
                      value={fromId}
                      onChange={(e) => {
                        setFromId(e.target.value);
                        const found = yearList.find((x) => String(x.id) === e.target.value);
                        if (found) setSingleRevValue(String(found.revisi));
                      }}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                    >
                      {yearList.map((d) => (
                        <option key={d.id} value={d.id}>
                          [{d.kodeProgram}] {d.code} — {d.description} ({formatRupiah(d.paguAwal)})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Total Nilai Revisi (+/- Rp) *</label>
                    <input
                      type="number"
                      required
                      value={singleRevValue}
                      onChange={(e) => setSingleRevValue(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-bold text-[#0b2447]"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nomor / Alasan Revisi POK *</label>
                <input
                  required
                  value={shiftReason}
                  onChange={(e) => setShiftReason(e.target.value)}
                  placeholder="Misal: Revisi POK ke-1 Pergeseran Belanja Bahan ke Perjadin"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="pt-3 border-t flex justify-end gap-2">
                <button type="button" onClick={() => setShiftModal(false)} className="px-4 py-2 bg-slate-100 rounded-lg font-medium">
                  Batal
                </button>
                <button disabled={saving} type="submit" className="px-5 py-2 bg-[#0b2447] hover:bg-[#123568] text-white font-semibold rounded-lg">
                  {saving ? 'Memproses...' : shiftMode === 'paired' ? 'Simpan Pergeseran Seimbang' : 'Simpan Revisi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: INPUT / EDIT DIPA */}
      {dipaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/55 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
            <div className="bg-[#0b2447] text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="font-bold text-sm">Formulir Pagu Anggaran &amp; Pemetaan Jurnal</h3>
              <button onClick={() => setDipaModal(null)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={submitDipa} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kode Akun *</label>
                  <input required value={dipaModal.code || ''} onChange={(e) => setDipaModal({ ...dipaModal, code: e.target.value })} placeholder="521111" className="w-full px-3 py-2 bg-slate-50 border rounded-lg font-mono font-bold" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Program</label>
                  <select value={dipaModal.kodeProgram || 'WA'} onChange={(e) => setDipaModal({ ...dipaModal, kodeProgram: e.target.value })} className="w-full px-3 py-2 bg-slate-50 border rounded-lg font-bold">
                    <option value="WA">WA</option>
                    <option value="CQ">CQ</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Sumber</label>
                  <select value={dipaModal.sumberDana || 'APBN'} onChange={(e) => setDipaModal({ ...dipaModal, sumberDana: e.target.value })} className="w-full px-3 py-2 bg-slate-50 border rounded-lg font-semibold">
                    <option value="APBN">APBN</option>
                    <option value="HIBAH">HIBAH</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tahun</label>
                  <input value={dipaModal.tahun || activeYear} onChange={(e) => setDipaModal({ ...dipaModal, tahun: e.target.value })} className="w-full px-3 py-2 bg-slate-50 border rounded-lg font-semibold" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Jenis Belanja</label>
                  <select value={dipaModal.jenisBelanja || '52 - Belanja Barang'} onChange={(e) => setDipaModal({ ...dipaModal, jenisBelanja: e.target.value })} className="w-full px-3 py-2 bg-slate-50 border rounded-lg">
                    <option value="51 - Belanja Pegawai">51 - Belanja Pegawai</option>
                    <option value="52 - Belanja Barang">52 - Belanja Barang</option>
                    <option value="53 - Belanja Modal">53 - Belanja Modal</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Uraian Akun *</label>
                  <input required value={dipaModal.description || ''} onChange={(e) => setDipaModal({ ...dipaModal, description: e.target.value })} className="w-full px-3 py-2 bg-slate-50 border rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Klasifikasi</label>
                  <input value={dipaModal.classification || ''} onChange={(e) => setDipaModal({ ...dipaModal, classification: e.target.value })} className="w-full px-3 py-2 bg-slate-50 border rounded-lg" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Pemetaan Akun Jurnal</label>
                  <input value={dipaModal.akunJurnal || ''} onChange={(e) => setDipaModal({ ...dipaModal, akunJurnal: e.target.value })} className="w-full px-3 py-2 bg-slate-50 border rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Pagu Awal (Rp) *</label>
                  <input type="number" min="0" required value={dipaModal.paguAwal ?? 0} onChange={(e) => setDipaModal({ ...dipaModal, paguAwal: parseFloat(e.target.value) || 0 })} className="w-full px-3 py-2 bg-slate-50 border rounded-lg font-bold text-[#0b2447]" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Revisi (+/- Rp)</label>
                  <input type="number" value={dipaModal.revisi ?? 0} onChange={(e) => setDipaModal({ ...dipaModal, revisi: parseFloat(e.target.value) || 0 })} className="w-full px-3 py-2 bg-slate-50 border rounded-lg font-bold text-[#0d4a94]" />
                </div>
              </div>
              <div className="pt-3 border-t flex justify-end space-x-2">
                <button type="button" onClick={() => setDipaModal(null)} className="px-4 py-2 bg-slate-100 rounded-lg font-medium">Batal</button>
                <button disabled={saving} type="submit" className="px-5 py-2 bg-[#0b2447] hover:bg-[#123568] text-white font-semibold rounded-lg">
                  {saving ? 'Menyimpan...' : 'Simpan Anggaran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: IMPOR RKB */}
      {rkbModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/55 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-200">
            <div className="bg-[#0e7457] text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="font-bold text-sm">Impor RKB Anggaran (Paste Excel / Tabel)</h3>
              <button onClick={() => setRkbModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={submitRkb} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tahun RKB</label>
                  <input required value={rkbTahun} onChange={(e) => setRkbTahun(e.target.value)} className="w-full px-3 py-2 bg-slate-50 border rounded-lg font-bold" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Sumber Dana</label>
                  <select value={rkbSumber} onChange={(e) => setRkbSumber(e.target.value)} className="w-full px-3 py-2 bg-slate-50 border rounded-lg font-semibold">
                    <option value="APBN">APBN</option>
                    <option value="HIBAH">HIBAH</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Program Default</label>
                  <select value={rkbProg} onChange={(e) => setRkbProg(e.target.value)} className="w-full px-3 py-2 bg-slate-50 border rounded-lg font-semibold">
                    <option value="AUTO">Deteksi Otomatis (WA &amp; CQ)</option>
                    <option value="WA">Semua ke WA</option>
                    <option value="CQ">Semua ke CQ</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Paste Baris Akun &amp; Pagu dari Excel / PDF</label>
                <textarea
                  rows={7}
                  required
                  value={rkbText}
                  onChange={(e) => setRkbText(e.target.value)}
                  placeholder={'076.01.WA Dukungan Manajemen\n521111\tBelanja Keperluan Perkantoran\t72.000.000'}
                  className="w-full px-3 py-2 bg-slate-50 border rounded-lg font-mono text-[11px]"
                />
              </div>
              <div className="pt-3 border-t flex justify-end space-x-2">
                <button type="button" onClick={() => setRkbModal(false)} className="px-4 py-2 bg-slate-100 rounded-lg font-medium">Batal</button>
                <button disabled={saving} type="submit" className="px-5 py-2 bg-[#0e7457] hover:bg-[#0a5c45] text-white font-semibold rounded-lg flex items-center space-x-1.5">
                  <DownloadCloud className="w-4 h-4" />
                  <span>{saving ? 'Mengimpor...' : 'Proses Impor RKB'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
