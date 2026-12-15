'use client';

import { useState } from 'react';
import { DownloadCloud, FileDiff, FileSpreadsheet, LayoutList, Plus, Table2, X } from 'lucide-react';
import { downloadCsv, formatRupiah, getPaguSisaMeta } from '@/lib/format';
import type { AppDataPayload, DipaItem } from '@/lib/types';

interface Props {
  appData: AppDataPayload;
  activeYear: string;
  onRefresh: () => void;
  showBanner: (type: 'success' | 'warning' | 'error', title: string, msg: string) => void;
}

export function AnggaranPage({ appData, activeYear, onRefresh, showBanner }: Props) {
  const [sub, setSub] = useState<'daftar' | 'monitoring'>('daftar');
  const [viewMode, setViewMode] = useState<'tabel' | 'list'>('tabel');
  const [groupListView, setGroupListView] = useState(true);
  const [onlyShifted, setOnlyShifted] = useState(false);
  const [search, setSearch] = useState('');
  const [listFilter, setListFilter] = useState<'ALL' | 'APBN' | 'HIBAH' | 'WA' | 'CQ'>('ALL');
  const [saving, setSaving] = useState(false);

  // Modals
  const [dipaModal, setDipaModal] = useState<Partial<DipaItem> | null>(null);
  const [revisiModal, setRevisiModal] = useState(false);
  const [rkbModal, setRkbModal] = useState(false);

  // Revisi state
  const [revId, setRevId] = useState<string>('');
  const [revNilai, setRevNilai] = useState('0');
  const [revAlasan, setRevAlasan] = useState('');

  // RKB state
  const [rkbTahun, setRkbTahun] = useState(activeYear);
  const [rkbSumber, setRkbSumber] = useState('APBN');
  const [rkbProg, setRkbProg] = useState('AUTO');
  const [rkbText, setRkbText] = useState('');

  const baseList = appData.dipa.filter((d) => {
    const matchYear = String(d.tahun) === String(activeYear);
    const q = search.toLowerCase();
    const matchQ =
      !q ||
      d.code.toLowerCase().includes(q) ||
      d.description.toLowerCase().includes(q) ||
      `${d.kodeProgram} ${d.sumberDana}`.toLowerCase().includes(q);
    return matchYear && matchQ;
  });

  const filteredList = baseList.filter((d) => {
    if (listFilter === 'APBN') return d.sumberDana === 'APBN';
    if (listFilter === 'HIBAH') return d.sumberDana === 'HIBAH';
    if (listFilter === 'WA') return d.kodeProgram === 'WA';
    if (listFilter === 'CQ') return d.kodeProgram === 'CQ';
    return true;
  });

  const totAwal = filteredList.reduce((a, b) => a + b.paguAwal, 0);
  const totRev = filteredList.reduce((a, b) => a + b.revisi, 0);
  const totAkhir = filteredList.reduce((a, b) => a + b.paguAkhir, 0);
  const totReal = filteredList.reduce((a, b) => a + b.realization, 0);
  const totSisa = filteredList.reduce((a, b) => a + b.remaining, 0);
  const totMeta = getPaguSisaMeta(totAkhir, totSisa, totReal);

  const shiftedCount = filteredList.filter((d) => d.revisi !== 0).length;
  const excelList = onlyShifted ? filteredList.filter((d) => d.revisi !== 0) : filteredList;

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
    for (const d of excelList) {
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

  function openQuickRevisi(d: DipaItem) {
    setRevId(String(d.id));
    setRevNilai(String(d.revisi));
    setRevAlasan('');
    setRevisiModal(true);
  }

  function formatCompactNum(val: number): string {
    return Math.round(val || 0).toLocaleString('id-ID');
  }

  function exportListAkunCsv() {
    downloadCsv(
      `List_Akun_Anggaran_TA_${activeYear}.csv`,
      ['No', 'Kode Akun', 'Uraian Akun', 'Program', 'Sumber Dana', 'Jenis Belanja', 'Klasifikasi', 'Akun Jurnal', 'Pagu Awal', 'Revisi', 'Pagu Akhir', 'Realisasi', 'Sisa Pagu'],
      filteredList.map((d, i) => [
        i + 1,
        d.code,
        d.description,
        d.kodeProgram,
        d.sumberDana,
        d.jenisBelanja,
        d.classification,
        d.akunJurnal,
        d.paguAwal,
        d.revisi,
        d.paguAkhir,
        d.realization,
        d.remaining,
      ])
    );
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

  async function submitRevisi(e: React.FormEvent) {
    e.preventDefault();
    const d = baseList.find((x) => String(x.id) === revId);
    if (!d) return;
    setSaving(true);
    try {
      const res = await fetch('/api/dipa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...d,
          revisi: parseFloat(revNilai) || 0,
          alasanRevisi: revAlasan,
        }),
      });
      const json = await res.json();
      if (json.ok) {
        setRevisiModal(false);
        showBanner('success', 'Berhasil', json.message);
        onRefresh();
      } else {
        showBanner('error', 'Gagal', json.message);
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

  const buckets = [
    { prog: 'WA', sumber: 'APBN', title: 'Program WA • APBN', sub: 'Dukungan Manajemen (Rupiah Murni)', badgeCls: 'bg-[#0f294a] text-white' },
    { prog: 'CQ', sumber: 'APBN', title: 'Program CQ • APBN', sub: 'Penyelenggaraan Pemilu (Rupiah Murni)', badgeCls: 'bg-indigo-600 text-white' },
    { prog: 'WA', sumber: 'HIBAH', title: 'Program WA • HIBAH', sub: 'Dukungan Manajemen (Dana Hibah)', badgeCls: 'bg-emerald-700 text-white' },
    { prog: 'CQ', sumber: 'HIBAH', title: 'Program CQ • HIBAH', sub: 'Penyelenggaraan Pemilu (Dana Hibah)', badgeCls: 'bg-teal-600 text-white' },
  ];

  return (
    <section className="page-section space-y-5">
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#0f294a]">Manajemen Anggaran</h2>
          <p className="text-xs text-slate-500">Input pagu, daftar anggaran, revisi pagu, serta monitoring sisa pagu APBN dan Hibah.</p>
        </div>
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode atau uraian akun..."
            className="text-xs px-3.5 py-2.5 sm:py-2 bg-sky-50/70 border border-sky-200 rounded-full w-full sm:w-56 focus:outline-none focus:ring-2 focus:ring-sky-400"
          />
          <div className="grid grid-cols-3 sm:flex sm:flex-wrap gap-1.5 sm:gap-2">
            <button
              onClick={() => setRkbModal(true)}
              className="bg-[#0e7457] hover:bg-[#0a5c45] text-white text-[11px] sm:text-xs font-semibold px-2.5 sm:px-3.5 py-2 rounded-lg flex items-center justify-center space-x-1 transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="truncate">Impor RKB</span>
            </button>
            <button
              onClick={() => {
                if (baseList.length === 0) {
                  showBanner('warning', 'Anggaran Kosong', 'Belum ada data anggaran pada TA aktif.');
                  return;
                }
                setRevId(String(baseList[0].id));
                setRevNilai(String(baseList[0].revisi));
                setRevAlasan('');
                setRevisiModal(true);
              }}
              className="bg-[#1e64b7] hover:bg-[#165299] text-white text-[11px] sm:text-xs font-semibold px-2.5 sm:px-3.5 py-2 rounded-lg flex items-center justify-center space-x-1 transition"
            >
              <FileDiff className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="truncate">Revisi</span>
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
              className="bg-[#0b2447] hover:bg-[#123568] text-white text-[11px] sm:text-xs font-semibold px-2.5 sm:px-3.5 py-2 rounded-lg flex items-center justify-center space-x-1 transition"
            >
              <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="truncate">Input Pagu</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex overflow-x-auto no-scrollbar gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200 shadow-sm text-xs">
        <button
          onClick={() => setSub('daftar')}
          className={`simkas-subtab-btn shrink-0 px-3 py-2 ${sub === 'daftar' ? 'simkas-subtab-btn-active font-semibold text-white' : 'font-medium text-slate-600 hover:bg-sky-50'}`}
        >
          Daftar Anggaran
        </button>
        <button
          onClick={() => setSub('monitoring')}
          className={`simkas-subtab-btn shrink-0 px-3 py-2 ${sub === 'monitoring' ? 'simkas-subtab-btn-active font-semibold text-white' : 'font-medium text-slate-600 hover:bg-sky-50'}`}
        >
          Monitoring Sisa Pagu
        </button>
      </div>

      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm text-xs">
        {sub === 'daftar' ? (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex overflow-x-auto no-scrollbar items-center gap-1.5 pb-0.5">
                {(['ALL', 'APBN', 'HIBAH', 'WA', 'CQ'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setListFilter(f)}
                    className={`shrink-0 px-3 py-1.5 rounded-lg font-semibold transition ${listFilter === f ? 'bg-[#0b2447] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                  >
                    {f === 'ALL' ? `Semua (${baseList.length})` : f === 'WA' ? 'Program WA' : f === 'CQ' ? 'Program CQ' : f === 'HIBAH' ? 'Hibah' : f}
                  </button>
                ))}
              </div>

              {/* View Mode Switcher: Versi Tabel vs Versi List Akun Lengkap */}
              <div className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg self-start sm:self-auto shrink-0">
                <button
                  type="button"
                  onClick={() => setViewMode('tabel')}
                  className={`px-3 py-1.5 rounded-md font-semibold inline-flex items-center gap-1.5 transition ${
                    viewMode === 'tabel'
                      ? 'bg-white text-[#0b2447] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Table2 className="w-3.5 h-3.5" />
                  <span>Tabel</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`px-3 py-1.5 rounded-md font-semibold inline-flex items-center gap-1.5 transition ${
                    viewMode === 'list'
                      ? 'bg-[#0d4a94] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <LayoutList className="w-3.5 h-3.5" />
                  <span>List Akun Lengkap</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
              <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-lg"><div className="text-[11px] text-slate-500">Pagu Awal</div><div className="font-bold text-[#0b2447] tabular-nums truncate">{formatRupiah(totAwal)}</div></div>
              <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-lg"><div className="text-[11px] text-slate-500">Total Revisi</div><div className="font-bold text-[#0d4a94] tabular-nums truncate">{formatRupiah(totRev)}</div></div>
              <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-lg"><div className="text-[11px] text-slate-500">Pagu Akhir</div><div className="font-bold text-[#0b2447] tabular-nums truncate">{formatRupiah(totAkhir)}</div></div>
              <div className="p-3 bg-emerald-50/70 border border-emerald-200/70 rounded-lg">
                <div className="text-[11px] text-slate-500">Sisa Anggaran</div>
                <div className={`font-bold tabular-nums truncate ${totMeta.textCls}`}>{formatRupiah(totSisa)}</div>
                <div className={`text-[10px] font-bold ${totMeta.textCls}`}>Sisa {totMeta.pctSisaText} lagi</div>
              </div>
            </div>

            {viewMode === 'list' ? (
              /* VERSI KEDUA: LIST AKUN LENGKAP BERGAYA KOTAK EXCEL PADAT */
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg">
                  <div className="flex flex-wrap items-center gap-3 text-[11px]">
                    <span className="font-bold text-[#0b2447]">
                      Sheet Akun Lengkap ({excelList.length}/{filteredList.length} Akun • TA {activeYear})
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={groupListView}
                        onChange={(e) => setGroupListView(e.target.checked)}
                        className="rounded border-slate-300 text-[#0d4a94]"
                      />
                      <span>Subtotal per Kelompok</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-amber-800 font-semibold cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={onlyShifted}
                        onChange={(e) => setOnlyShifted(e.target.checked)}
                        className="rounded border-amber-400 text-amber-600"
                      />
                      <span>Hanya Akun Digeser ({shiftedCount})</span>
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="hidden sm:inline text-[10px] text-slate-500">
                      Satuan: Rupiah (Rp)
                    </span>
                    <button
                      type="button"
                      onClick={exportListAkunCsv}
                      className="px-2.5 py-1 bg-[#0e7457] hover:bg-[#0a5c45] text-white font-semibold rounded inline-flex items-center gap-1 transition text-[11px]"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Ekspor Excel (CSV)</span>
                    </button>
                  </div>
                </div>

                {excelList.length === 0 ? (
                  <div className="py-8 text-center text-slate-400 border border-dashed border-slate-300 rounded-lg">
                    {onlyShifted
                      ? 'Belum ada akun yang mengalami pergeseran / revisi anggaran pada filter ini.'
                      : 'Tidak ada akun anggaran yang sesuai filter.'}
                  </div>
                ) : (
                  <div className="border border-slate-300 rounded-lg overflow-hidden bg-white shadow-sm">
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
                            <th className="border border-slate-600 px-2 py-2 text-left font-bold !text-white min-w-[180px] sm:min-w-[230px]">
                              Uraian Akun
                            </th>
                            <th className="border border-slate-600 px-2 py-2 text-right font-bold !text-white whitespace-nowrap">
                              Pagu Awal
                            </th>
                            <th className="border border-slate-600 px-2 py-2 text-right font-bold !text-amber-300 whitespace-nowrap">
                              Geser / Revisi (+/-)
                            </th>
                            <th className="border border-slate-600 px-2 py-2 text-right font-bold !text-white whitespace-nowrap">
                              Pagu Akhir
                            </th>
                            <th className="border border-slate-600 px-2 py-2 text-right font-bold !text-white whitespace-nowrap">
                              Realisasi
                            </th>
                            <th className="border border-slate-600 px-2 py-2 text-right font-bold !text-white whitespace-nowrap">
                              Sisa Pagu
                            </th>
                            <th className="border border-slate-600 px-1.5 py-2 text-right font-bold !text-white whitespace-nowrap">
                              % Sisa
                            </th>
                            <th className="border border-slate-600 px-2 py-2 text-center font-bold !text-white whitespace-nowrap">
                              Aksi
                            </th>
                          </tr>
                        </thead>

                        <tbody>
                          {groupListView
                            ? groupedAccounts.flatMap((grp) => {
                                const grpPctSisa =
                                  grp.totalPagu > 0 ? ((grp.totalSisa / grp.totalPagu) * 100).toFixed(1) : '0.0';
                                return [
                                  <tr key={`${grp.key}-hdr`} className="bg-slate-200/85 font-bold text-[#0b2447]">
                                    <td
                                      colSpan={5}
                                      className="border border-slate-300 px-2 py-1.5 text-left whitespace-nowrap"
                                    >
                                      <span className="inline-block px-1.5 py-0.5 rounded bg-[#0b2447] text-white text-[10px] mr-1.5">
                                        {grp.program === 'CQ' ? '076.01.CQ' : '076.01.WA'}
                                      </span>
                                      <span className="inline-block px-1.5 py-0.5 rounded bg-white border border-slate-300 text-[10px] mr-1.5">
                                        {grp.sumber}
                                      </span>
                                      <span>{grp.jenisBelanja}</span>
                                      <span className="ml-1.5 font-normal text-slate-600">({grp.items.length} akun)</span>
                                    </td>
                                    <td className="border border-slate-300 px-2 py-1.5 text-right whitespace-nowrap">
                                      {formatCompactNum(grp.totalAwal)}
                                    </td>
                                    <td
                                      className={`border border-slate-300 px-2 py-1.5 text-right whitespace-nowrap ${
                                        grp.totalRevisi > 0
                                          ? 'text-emerald-700'
                                          : grp.totalRevisi < 0
                                          ? 'text-rose-700'
                                          : 'text-slate-500'
                                      }`}
                                    >
                                      {grp.totalRevisi > 0
                                        ? `+${formatCompactNum(grp.totalRevisi)}`
                                        : grp.totalRevisi < 0
                                        ? formatCompactNum(grp.totalRevisi)
                                        : '0'}
                                    </td>
                                    <td className="border border-slate-300 px-2 py-1.5 text-right whitespace-nowrap">
                                      {formatCompactNum(grp.totalPagu)}
                                    </td>
                                    <td className="border border-slate-300 px-2 py-1.5 text-right text-emerald-800 whitespace-nowrap">
                                      {formatCompactNum(grp.totalReal)}
                                    </td>
                                    <td className="border border-slate-300 px-2 py-1.5 text-right whitespace-nowrap">
                                      {formatCompactNum(grp.totalSisa)}
                                    </td>
                                    <td className="border border-slate-300 px-1.5 py-1.5 text-right whitespace-nowrap">
                                      {grpPctSisa}%
                                    </td>
                                    <td className="border border-slate-300 px-1.5 py-1.5 text-center text-[10px] text-slate-500">
                                      Subtotal
                                    </td>
                                  </tr>,
                                  ...grp.items.map((d, idx) => {
                                    const meta = getPaguSisaMeta(d.paguAkhir, d.remaining, d.realization);
                                    const shifted = d.revisi !== 0;
                                    const rowBg = shifted
                                      ? 'bg-amber-50/80 hover:bg-amber-100/70'
                                      : idx % 2 === 1
                                      ? 'bg-slate-50/60 hover:bg-sky-50/60'
                                      : 'bg-white hover:bg-sky-50/60';
                                    const stickyBg = shifted
                                      ? 'bg-amber-50'
                                      : idx % 2 === 1
                                      ? 'bg-slate-50'
                                      : 'bg-white';
                                    return (
                                      <tr key={d.id} className={rowBg}>
                                        <td className="border border-slate-300 px-1.5 py-1.5 text-center text-slate-500">
                                          {idx + 1}
                                        </td>
                                        <td
                                          className={`sticky left-0 z-10 ${stickyBg} border border-slate-300 px-2 py-1.5 font-mono font-bold text-[#0b2447] whitespace-nowrap`}
                                        >
                                          {d.code}
                                        </td>
                                        <td className="border border-slate-300 px-1.5 py-1.5 text-center font-bold text-slate-700">
                                          {d.kodeProgram}
                                        </td>
                                        <td className="border border-slate-300 px-1.5 py-1.5 text-center text-slate-600">
                                          {d.sumberDana}
                                        </td>
                                        <td
                                          title={`${d.description} | Jurnal: ${d.akunJurnal}`}
                                          className="border border-slate-300 px-2 py-1.5 text-slate-800 max-w-[260px] truncate"
                                        >
                                          {d.description}
                                        </td>
                                        <td className="border border-slate-300 px-2 py-1.5 text-right text-slate-700 whitespace-nowrap">
                                          {formatCompactNum(d.paguAwal)}
                                        </td>
                                        <td
                                          className={`border border-slate-300 px-2 py-1.5 text-right font-bold whitespace-nowrap ${
                                            d.revisi > 0
                                              ? 'text-emerald-700 bg-emerald-50/60'
                                              : d.revisi < 0
                                              ? 'text-rose-700 bg-rose-50/60'
                                              : 'text-slate-400 font-normal'
                                          }`}
                                        >
                                          {d.revisi > 0
                                            ? `+${formatCompactNum(d.revisi)}`
                                            : d.revisi < 0
                                            ? formatCompactNum(d.revisi)
                                            : '-'}
                                        </td>
                                        <td className="border border-slate-300 px-2 py-1.5 text-right font-bold text-[#0b2447] whitespace-nowrap">
                                          {formatCompactNum(d.paguAkhir)}
                                        </td>
                                        <td className="border border-slate-300 px-2 py-1.5 text-right text-emerald-700 whitespace-nowrap">
                                          {formatCompactNum(d.realization)}
                                        </td>
                                        <td
                                          className={`border border-slate-300 px-2 py-1.5 text-right font-bold whitespace-nowrap ${meta.textCls}`}
                                        >
                                          {formatCompactNum(d.remaining)}
                                        </td>
                                        <td
                                          className={`border border-slate-300 px-1.5 py-1.5 text-right font-semibold whitespace-nowrap ${meta.textCls}`}
                                        >
                                          {meta.pctSisaText}
                                        </td>
                                        <td className="border border-slate-300 px-2 py-1.5 text-center whitespace-nowrap space-x-2">
                                          <button
                                            type="button"
                                            onClick={() => openQuickRevisi(d)}
                                            className="text-amber-700 hover:underline font-bold"
                                          >
                                            Geser
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setDipaModal({ ...d })}
                                            className="text-[#0d4a94] hover:underline font-semibold"
                                          >
                                            Edit
                                          </button>
                                        </td>
                                      </tr>
                                    );
                                  }),
                                ];
                              })
                            : excelList.map((d, idx) => {
                                const meta = getPaguSisaMeta(d.paguAkhir, d.remaining, d.realization);
                                const shifted = d.revisi !== 0;
                                const rowBg = shifted
                                  ? 'bg-amber-50/80 hover:bg-amber-100/70'
                                  : idx % 2 === 1
                                  ? 'bg-slate-50/60 hover:bg-sky-50/60'
                                  : 'bg-white hover:bg-sky-50/60';
                                const stickyBg = shifted
                                  ? 'bg-amber-50'
                                  : idx % 2 === 1
                                  ? 'bg-slate-50'
                                  : 'bg-white';
                                return (
                                  <tr key={d.id} className={rowBg}>
                                    <td className="border border-slate-300 px-1.5 py-1.5 text-center text-slate-500">
                                      {idx + 1}
                                    </td>
                                    <td
                                      className={`sticky left-0 z-10 ${stickyBg} border border-slate-300 px-2 py-1.5 font-mono font-bold text-[#0b2447] whitespace-nowrap`}
                                    >
                                      {d.code}
                                    </td>
                                    <td className="border border-slate-300 px-1.5 py-1.5 text-center font-bold text-slate-700">
                                      {d.kodeProgram}
                                    </td>
                                    <td className="border border-slate-300 px-1.5 py-1.5 text-center text-slate-600">
                                      {d.sumberDana}
                                    </td>
                                    <td
                                      title={`${d.description} | Jurnal: ${d.akunJurnal}`}
                                      className="border border-slate-300 px-2 py-1.5 text-slate-800 max-w-[260px] truncate"
                                    >
                                      {d.description}
                                    </td>
                                    <td className="border border-slate-300 px-2 py-1.5 text-right text-slate-700 whitespace-nowrap">
                                      {formatCompactNum(d.paguAwal)}
                                    </td>
                                    <td
                                      className={`border border-slate-300 px-2 py-1.5 text-right font-bold whitespace-nowrap ${
                                        d.revisi > 0
                                          ? 'text-emerald-700 bg-emerald-50/60'
                                          : d.revisi < 0
                                          ? 'text-rose-700 bg-rose-50/60'
                                          : 'text-slate-400 font-normal'
                                      }`}
                                    >
                                      {d.revisi > 0
                                        ? `+${formatCompactNum(d.revisi)}`
                                        : d.revisi < 0
                                        ? formatCompactNum(d.revisi)
                                        : '-'}
                                    </td>
                                    <td className="border border-slate-300 px-2 py-1.5 text-right font-bold text-[#0b2447] whitespace-nowrap">
                                      {formatCompactNum(d.paguAkhir)}
                                    </td>
                                    <td className="border border-slate-300 px-2 py-1.5 text-right text-emerald-700 whitespace-nowrap">
                                      {formatCompactNum(d.realization)}
                                    </td>
                                    <td
                                      className={`border border-slate-300 px-2 py-1.5 text-right font-bold whitespace-nowrap ${meta.textCls}`}
                                    >
                                      {formatCompactNum(d.remaining)}
                                    </td>
                                    <td
                                      className={`border border-slate-300 px-1.5 py-1.5 text-right font-semibold whitespace-nowrap ${meta.textCls}`}
                                    >
                                      {meta.pctSisaText}
                                    </td>
                                    <td className="border border-slate-300 px-2 py-1.5 text-center whitespace-nowrap space-x-2">
                                      <button
                                        type="button"
                                        onClick={() => openQuickRevisi(d)}
                                        className="text-amber-700 hover:underline font-bold"
                                      >
                                        Geser
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setDipaModal({ ...d })}
                                        className="text-[#0d4a94] hover:underline font-semibold"
                                      >
                                        Edit
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                        </tbody>

                        {/* Sticky Grand Total Excel Footer Row */}
                        <tfoot className="sticky bottom-0 z-20">
                          <tr className="bg-[#0b2447] text-white font-bold">
                            <td colSpan={5} className="border border-slate-600 px-2 py-2 text-left">
                              JUMLAH TOTAL ({excelList.length} Akun)
                            </td>
                            <td className="border border-slate-600 px-2 py-2 text-right whitespace-nowrap">
                              {formatCompactNum(excelList.reduce((a, b) => a + b.paguAwal, 0))}
                            </td>
                            <td className="border border-slate-600 px-2 py-2 text-right text-amber-300 whitespace-nowrap">
                              {(() => {
                                const net = excelList.reduce((a, b) => a + b.revisi, 0);
                                return net > 0 ? `+${formatCompactNum(net)}` : formatCompactNum(net);
                              })()}
                            </td>
                            <td className="border border-slate-600 px-2 py-2 text-right whitespace-nowrap">
                              {formatCompactNum(excelList.reduce((a, b) => a + b.paguAkhir, 0))}
                            </td>
                            <td className="border border-slate-600 px-2 py-2 text-right text-emerald-300 whitespace-nowrap">
                              {formatCompactNum(excelList.reduce((a, b) => a + b.realization, 0))}
                            </td>
                            <td className="border border-slate-600 px-2 py-2 text-right whitespace-nowrap">
                              {formatCompactNum(excelList.reduce((a, b) => a + b.remaining, 0))}
                            </td>
                            <td className="border border-slate-600 px-1.5 py-2 text-right whitespace-nowrap">
                              {totMeta.pctSisaText}
                            </td>
                            <td className="border border-slate-600 px-2 py-2 text-center text-[10px] text-amber-200 whitespace-nowrap">
                              {excelList.reduce((a, b) => a + b.revisi, 0) === 0 ? 'Seimbang' : 'Netto ≠ 0'}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                {/* Mobile Card List (md:hidden) */}
                <div className="md:hidden space-y-2.5">
              {filteredList.length === 0 ? (
                <div className="py-8 text-center text-slate-400">Tidak ada data anggaran.</div>
              ) : (
                filteredList.map((d) => {
                  const meta = getPaguSisaMeta(d.paguAkhir, d.remaining, d.realization);
                  return (
                    <div key={d.id} className="p-3.5 rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white to-sky-50/30 space-y-2.5 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono font-bold text-[#0f294a]">{d.code}</span>
                            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${d.kodeProgram === 'CQ' ? 'bg-indigo-100 text-indigo-800' : 'bg-[#0f294a] text-white'}`}>
                              {d.kodeProgram}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${d.sumberDana === 'HIBAH' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-[#0f294a]'}`}>
                              {d.sumberDana}
                            </span>
                          </div>
                          <div className="font-semibold text-slate-800 mt-1 leading-snug">{d.description}</div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-[11px]">
                        <div>
                          <div className="text-slate-400">Pagu Akhir</div>
                          <div className="font-bold text-[#0f294a]">{formatRupiah(d.paguAkhir)}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-slate-400">Realisasi ({meta.pctPakaiText})</div>
                          <div className="font-semibold text-emerald-700">{formatRupiah(d.realization)}</div>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-500">Sisa Anggaran</span>
                          <span className={`font-bold ${meta.textCls}`}>{formatRupiah(d.remaining)} ({meta.pctSisaText})</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                          <div className={`${meta.barCls} h-1.5 rounded-full`} style={{ width: `${meta.barWidth}%` }} />
                        </div>
                      </div>
                      <div className="flex justify-end gap-3 pt-1.5 border-t border-slate-100 text-[11px] font-semibold">
                        <button onClick={() => setDipaModal({ ...d })} className="text-sky-600">Edit</button>
                        <button onClick={() => deleteDipa(d.id)} className="text-red-600">Hapus</button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Table (hidden md:block) */}
            <div className="hidden md:block overflow-x-auto mobile-scroll-table">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-sky-50 text-[#0f294a]">
                    <th className="py-2 px-3">Kode Akun</th>
                    <th className="py-2 px-3">Uraian &amp; Akun Jurnal</th>
                    <th className="py-2 px-3">Program</th>
                    <th className="py-2 px-3">Sumber</th>
                    <th className="py-2 px-3 text-right">Pagu Awal</th>
                    <th className="py-2 px-3 text-right">Revisi</th>
                    <th className="py-2 px-3 text-right">Pagu Akhir</th>
                    <th className="py-2 px-3 text-right">Realisasi</th>
                    <th className="py-2 px-3 text-right">Sisa &amp; % Lagi</th>
                    <th className="py-2 px-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredList.length === 0 ? (
                    <tr><td colSpan={10} className="py-6 text-center text-slate-400">Tidak ada data anggaran.</td></tr>
                  ) : (
                    filteredList.map((d) => {
                      const meta = getPaguSisaMeta(d.paguAkhir, d.remaining, d.realization);
                      return (
                        <tr key={d.id} className="border-b border-slate-100 hover:bg-sky-50/40">
                          <td className="py-2.5 px-3 font-mono font-bold text-[#0f294a]">
                            {d.code}
                            <div className="text-[10px] font-sans font-normal text-slate-400">{d.jenisBelanja}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div>{d.description}</div>
                            <div className="text-[10px] text-sky-700">Jurnal: {d.akunJurnal}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${d.kodeProgram === 'CQ' ? 'bg-indigo-100 text-indigo-800' : 'bg-[#0f294a] text-white'}`}>
                              {d.kodeProgram}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${d.sumberDana === 'HIBAH' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-[#0f294a]'}`}>
                              {d.sumberDana}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">{formatRupiah(d.paguAwal)}</td>
                          <td className="py-2.5 px-3 text-right text-sky-700">{formatRupiah(d.revisi)}</td>
                          <td className="py-2.5 px-3 text-right font-bold">{formatRupiah(d.paguAkhir)}</td>
                          <td className="py-2.5 px-3 text-right text-emerald-700 font-semibold">
                            {formatRupiah(d.realization)}
                            <div className="text-[10px] font-normal text-slate-400">{meta.pctPakaiText} terpakai</div>
                          </td>
                          <td className="py-2.5 px-3 text-right min-w-[140px]">
                            <div className={`font-bold ${meta.textCls}`}>{formatRupiah(d.remaining)}</div>
                            <div className={`text-[10px] font-bold ${meta.textCls}`}>Sisa {meta.pctSisaText} lagi</div>
                            <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-1">
                              <div className={`${meta.barCls} h-1.5 rounded-full`} style={{ width: `${meta.barWidth}%` }} />
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-center whitespace-nowrap space-x-2">
                            <button onClick={() => setDipaModal({ ...d })} className="text-sky-600 hover:underline">Edit</button>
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
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              {buckets.map((b) => {
                const items = baseList.filter((d) => d.kodeProgram === b.prog && d.sumberDana === b.sumber);
                const bPagu = items.reduce((a, x) => a + x.paguAkhir, 0);
                const bReal = items.reduce((a, x) => a + x.realization, 0);
                const bSisa = bPagu - bReal;
                const bMeta = getPaguSisaMeta(bPagu, bSisa, bReal);
                return (
                  <div key={b.title} className="p-4 rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-sky-50/40 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${b.badgeCls}`}>{b.title}</span>
                      <span className="text-[11px] text-slate-500 font-semibold">{items.length} Akun</span>
                    </div>
                    <div className="text-[11px] text-slate-500">{b.sub}</div>
                    <div className="pt-1">
                      <div className="text-xs text-slate-500">Sisa Pagu:</div>
                      <div className={`text-base font-extrabold ${bMeta.textCls}`}>{formatRupiah(bSisa)}</div>
                      <div className={`text-[11px] font-bold ${bMeta.textCls}`}>
                        Sisa {bMeta.pctSisaText} lagi <span className="text-slate-400 font-normal">dari {formatRupiah(bPagu)}</span>
                      </div>
                    </div>
                    <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div className={`${bMeta.barCls} h-2 rounded-full`} style={{ width: `${bMeta.barWidth}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Modal Input/Edit DIPA */}
      {dipaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
            <div className="bg-gradient-to-r from-[#0f294a] to-[#1e40af] text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-bold text-sm">Formulir Pagu Anggaran &amp; Pemetaan Jurnal</h3>
              <button onClick={() => setDipaModal(null)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={submitDipa} className="p-6 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kode Akun *</label>
                  <input required value={dipaModal.code || ''} onChange={(e) => setDipaModal({ ...dipaModal, code: e.target.value })} placeholder="521111" className="w-full px-3 py-2 bg-sky-50/50 border rounded-lg font-mono font-bold" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Program</label>
                  <select value={dipaModal.kodeProgram || 'WA'} onChange={(e) => setDipaModal({ ...dipaModal, kodeProgram: e.target.value })} className="w-full px-3 py-2 bg-sky-50/50 border rounded-lg font-bold">
                    <option value="WA">WA</option>
                    <option value="CQ">CQ</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Sumber</label>
                  <select value={dipaModal.sumberDana || 'APBN'} onChange={(e) => setDipaModal({ ...dipaModal, sumberDana: e.target.value })} className="w-full px-3 py-2 bg-sky-50/50 border rounded-lg font-semibold">
                    <option value="APBN">APBN</option>
                    <option value="HIBAH">HIBAH</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tahun</label>
                  <input value={dipaModal.tahun || activeYear} onChange={(e) => setDipaModal({ ...dipaModal, tahun: e.target.value })} className="w-full px-3 py-2 bg-sky-50/50 border rounded-lg font-semibold" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Jenis Belanja</label>
                  <select value={dipaModal.jenisBelanja || '52 - Belanja Barang'} onChange={(e) => setDipaModal({ ...dipaModal, jenisBelanja: e.target.value })} className="w-full px-3 py-2 bg-sky-50/50 border rounded-lg">
                    <option value="51 - Belanja Pegawai">51 - Belanja Pegawai</option>
                    <option value="52 - Belanja Barang">52 - Belanja Barang</option>
                    <option value="53 - Belanja Modal">53 - Belanja Modal</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Uraian Akun *</label>
                  <input required value={dipaModal.description || ''} onChange={(e) => setDipaModal({ ...dipaModal, description: e.target.value })} className="w-full px-3 py-2 bg-sky-50/50 border rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Klasifikasi</label>
                  <input value={dipaModal.classification || ''} onChange={(e) => setDipaModal({ ...dipaModal, classification: e.target.value })} className="w-full px-3 py-2 bg-sky-50/50 border rounded-lg" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Pemetaan Akun Jurnal</label>
                  <input value={dipaModal.akunJurnal || ''} onChange={(e) => setDipaModal({ ...dipaModal, akunJurnal: e.target.value })} className="w-full px-3 py-2 bg-sky-50/50 border rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Pagu Awal (Rp) *</label>
                  <input type="number" min="0" required value={dipaModal.paguAwal ?? 0} onChange={(e) => setDipaModal({ ...dipaModal, paguAwal: parseFloat(e.target.value) || 0 })} className="w-full px-3 py-2 bg-sky-50/50 border rounded-lg font-bold text-[#0f294a]" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Revisi (+/- Rp)</label>
                  <input type="number" value={dipaModal.revisi ?? 0} onChange={(e) => setDipaModal({ ...dipaModal, revisi: parseFloat(e.target.value) || 0 })} className="w-full px-3 py-2 bg-sky-50/50 border rounded-lg font-bold text-sky-700" />
                </div>
              </div>
              <div className="pt-3 border-t flex justify-end space-x-2">
                <button type="button" onClick={() => setDipaModal(null)} className="px-4 py-2 bg-slate-100 rounded-xl font-medium">Batal</button>
                <button disabled={saving} type="submit" className="px-5 py-2 bg-[#0f294a] hover:bg-sky-800 text-white font-semibold rounded-xl">
                  {saving ? 'Menyimpan...' : 'Simpan Anggaran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Revisi */}
      {revisiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
            <div className="bg-gradient-to-r from-[#0f294a] to-[#0284c7] text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-bold text-sm">Input Revisi Anggaran (TA {activeYear})</h3>
              <button onClick={() => setRevisiModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={submitRevisi} className="p-6 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Pilih Akun Anggaran *</label>
                <select
                  value={revId}
                  onChange={(e) => {
                    setRevId(e.target.value);
                    const found = baseList.find((x) => String(x.id) === e.target.value);
                    if (found) setRevNilai(String(found.revisi));
                  }}
                  className="w-full px-3 py-2 bg-sky-50/50 border rounded-lg"
                >
                  {baseList.map((d) => (
                    <option key={d.id} value={d.id}>
                      [{d.kodeProgram}] {d.code} - {d.description} ({formatRupiah(d.paguAwal)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nilai Revisi (+/- Rp) *</label>
                <input type="number" required value={revNilai} onChange={(e) => setRevNilai(e.target.value)} className="w-full px-3 py-2 bg-sky-50/50 border rounded-lg font-bold text-[#0f294a]" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Alasan Revisi *</label>
                <input required value={revAlasan} onChange={(e) => setRevAlasan(e.target.value)} placeholder="Revisi POK / Pergeseran antar akun" className="w-full px-3 py-2 bg-sky-50/50 border rounded-lg" />
              </div>
              <div className="pt-3 border-t flex justify-end space-x-2">
                <button type="button" onClick={() => setRevisiModal(false)} className="px-4 py-2 bg-slate-100 rounded-xl font-medium">Batal</button>
                <button disabled={saving} type="submit" className="px-5 py-2 bg-[#0f294a] text-white font-semibold rounded-xl">
                  {saving ? 'Menyimpan...' : 'Simpan Revisi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Impor RKB */}
      {rkbModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-200">
            <div className="bg-gradient-to-r from-[#0f294a] to-[#059669] text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-bold text-sm">Impor RKB Anggaran (Paste Excel / Tabel)</h3>
              <button onClick={() => setRkbModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={submitRkb} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tahun RKB</label>
                  <input required value={rkbTahun} onChange={(e) => setRkbTahun(e.target.value)} className="w-full px-3 py-2 bg-sky-50 border rounded-lg font-bold" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Sumber Dana</label>
                  <select value={rkbSumber} onChange={(e) => setRkbSumber(e.target.value)} className="w-full px-3 py-2 bg-sky-50 border rounded-lg font-semibold">
                    <option value="APBN">APBN</option>
                    <option value="HIBAH">HIBAH</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Program Default</label>
                  <select value={rkbProg} onChange={(e) => setRkbProg(e.target.value)} className="w-full px-3 py-2 bg-sky-50 border rounded-lg font-semibold">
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
                  className="w-full px-3 py-2 bg-sky-50/50 border rounded-lg font-mono text-[11px]"
                />
              </div>
              <div className="pt-3 border-t flex justify-end space-x-2">
                <button type="button" onClick={() => setRkbModal(false)} className="px-4 py-2 bg-slate-100 rounded-xl font-medium">Batal</button>
                <button disabled={saving} type="submit" className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl flex items-center space-x-1.5">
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
