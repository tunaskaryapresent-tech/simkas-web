'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, FileSpreadsheet, Printer, Save, SlidersHorizontal } from 'lucide-react';
import { downloadExcelWorkbook } from '@/lib/excel';
import type { AppDataPayload, RegisterKasRecord } from '@/lib/types';

const BULAN_LIST = [
  ['01', 'Januari'],
  ['02', 'Februari'],
  ['03', 'Maret'],
  ['04', 'April'],
  ['05', 'Mei'],
  ['06', 'Juni'],
  ['07', 'Juli'],
  ['08', 'Agustus'],
  ['09', 'September'],
  ['10', 'Oktober'],
  ['11', 'November'],
  ['12', 'Desember'],
] as const;

const BULAN_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function formatRpBap(val: number): string {
  const n = Number(val) || 0;
  if (n === 0) return '-';
  return n.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatNumPlain(val: number): string {
  const n = Number(val) || 0;
  return n.toLocaleString('id-ID', { maximumFractionDigits: 0 });
}

function formatDateShortIndo(dateStr: string): string {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const yr = parts[0].slice(-2);
  const mIdx = Math.max(0, Math.min(11, parseInt(parts[1], 10) - 1));
  const dd = parts[2].padStart(2, '0');
  return `${dd}-${BULAN_SHORT[mIdx]}-${yr}`;
}

function formatDateLongIndo(dateStr: string): string {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const yr = parts[0];
  const mIdx = Math.max(0, Math.min(11, parseInt(parts[1], 10) - 1));
  const dd = parts[2].padStart(2, '0');
  return `${dd} ${BULAN_LIST[mIdx]?.[1] || ''} ${yr}`;
}

function formatDateSlash(dateStr: string): string {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getDefaultClosingDate(tahun: string, bulan: string): string {
  const y = parseInt(tahun, 10) || 2027;
  const m = parseInt(bulan, 10) || 1;
  const nextMonth = m === 12 ? 1 : m + 1;
  const nextYear = m === 12 ? y + 1 : y;
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`;
}

function makeDefaultRegister(
  tahun: string,
  bulan: string,
  dasarPemeriksaan: string,
  autoPengeluaran: number,
  autoKasBank: number
): RegisterKasRecord {
  return {
    tanggalPenutupan: getDefaultClosingDate(tahun, bulan),
    dasarPemeriksaan: dasarPemeriksaan || 'Surat Keputusan Nomor 2 Tahun 2025',
    penerimaanBuku: autoPengeluaran,
    pengeluaranBukuOverride: null,
    uangDiterima: 0,
    uangDigunakan: 0,
    kertas100k: 0,
    kertas50k: 0,
    kertas20k: 0,
    kertas10k: 0,
    kertas5k: 0,
    kertas2k: 0,
    kertas1k: 0,
    logam1000: 0,
    logam500: 0,
    logam200: 0,
    logam100: 0,
    kasBank: autoKasBank,
    spby1No: '',
    spby1Tgl: '',
    spby1Val: 0,
    spby2No: '',
    spby2Tgl: '',
    spby2Val: 0,
    umk1No: '',
    umk1Tgl: '',
    umk1Val: 0,
    umk2No: '',
    umk2Tgl: '',
    umk2Val: 0,
    catatanPemeriksa: '',
  };
}

// ============================================================================
// 1. REGISTER PEMERIKSAAN KAS/UANG (APBN & HIBAH) — PERSIS FORMAT PDF RESMI
// ============================================================================
export function RegisterPemeriksaanKasView({
  appData,
  activeYear,
  onRefresh,
  showBanner,
}: {
  appData: AppDataPayload;
  activeYear: string;
  onRefresh?: () => void;
  showBanner?: (type: 'success' | 'warning' | 'error', title: string, msg: string) => void;
}) {
  const [sumber, setSumber] = useState<'APBN' | 'HIBAH'>('APBN');
  const [tahun, setTahun] = useState(activeYear);
  const [bulan, setBulan] = useState(() => String(new Date().getMonth() + 1).padStart(2, '0'));
  const [showEditor, setShowEditor] = useState(true);
  const [saving, setSaving] = useState(false);

  const regKey = `${tahun}_${bulan}_${sumber}`;

  // Hitung pengeluaran aktual dari transaksi SIMKAS sesuai periode & sumber dana
  const autoPengeluaran = appData.transactions
    .filter(
      (t) =>
        String(t.tahun) === String(tahun) &&
        t.sumberDana === sumber &&
        t.bkuDate.substring(5, 7) === bulan
    )
    .reduce((acc, t) => acc + t.amount, 0);

  const autoKasBank = 0;

  const [form, setForm] = useState<RegisterKasRecord>(() =>
    appData.registerKasMap?.[regKey] ||
    makeDefaultRegister(
      tahun,
      bulan,
      appData.satker.dasarPemeriksaan || 'Surat Keputusan Nomor 2 Tahun 2025',
      autoPengeluaran,
      autoKasBank
    )
  );

  useEffect(() => {
    const saved = appData.registerKasMap?.[regKey];
    if (saved) {
      setForm(saved);
    } else {
      setForm(
        makeDefaultRegister(
          tahun,
          bulan,
          appData.satker.dasarPemeriksaan || 'Surat Keputusan Nomor 2 Tahun 2025',
          autoPengeluaran,
          autoKasBank
        )
      );
    }
  }, [regKey, appData.registerKasMap, appData.satker.dasarPemeriksaan, tahun, bulan, autoPengeluaran]);

  const pengeluaranBuku =
    form.pengeluaranBukuOverride !== null && form.pengeluaranBukuOverride !== undefined
      ? form.pengeluaranBukuOverride
      : autoPengeluaran;

  const saldoBuku = (form.penerimaanBuku || 0) - pengeluaranBuku;
  const saldoUang = (form.uangDiterima || 0) - (form.uangDigunakan || 0);
  // Menyesuaikan rumus resmi lembar Pemeriksaan Kas KPU Kab. Sukabumi
  const nilaiD = saldoBuku === saldoUang ? saldoUang : Math.abs(saldoBuku - saldoUang);

  const totalKertas =
    form.kertas100k * 100000 +
    form.kertas50k * 50000 +
    form.kertas20k * 20000 +
    form.kertas10k * 10000 +
    form.kertas5k * 5000 +
    form.kertas2k * 2000 +
    form.kertas1k * 1000;

  const totalLogam =
    form.logam1000 * 1000 +
    form.logam500 * 500 +
    form.logam200 * 200 +
    form.logam100 * 100;

  const totalSpby = (form.spby1Val || 0) + (form.spby2Val || 0);
  const totalUmk = (form.umk1Val || 0) + (form.umk2Val || 0);
  const totalE = totalKertas + totalLogam + (form.kasBank || 0) + totalSpby + totalUmk;

  const bulanLabel = BULAN_LIST.find(([k]) => k === bulan)?.[1] || 'Januari';
  const years = appData.years.length ? appData.years.map((y) => y.tahun) : ['2027', '2026'];

  const satkerName = appData.satker.name || 'KPU Kabupaten Sukabumi';
  const satkerCity = appData.satker.city || 'Sukabumi';
  const kpaName = appData.satker.kpaName || 'ARIS SETIAWAN, S.Kom., M.Si';
  const kpaNip = appData.satker.kpaNip || '198308112010121007';
  const bendaharaName = appData.satker.bendaharaName || 'Eri Sopyan';
  const bendaharaNip = appData.satker.bendaharaNip || '197407052014071003';

  async function handleSaveRegister() {
    setSaving(true);
    try {
      const res = await fetch('/api/master', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'saveRegisterKas',
          regKey,
          record: form,
        }),
      });
      const json = await res.json();
      if (json.ok) {
        showBanner?.('success', 'Register Tersimpan', json.message);
        onRefresh?.();
      } else {
        showBanner?.('error', 'Gagal Simpan', json.message);
      }
    } finally {
      setSaving(false);
    }
  }

  function handleExportXlsx() {
    downloadExcelWorkbook(`Pemeriksaan_Kas_${sumber}_${bulanLabel}_${tahun}.xlsx`, [
      {
        name: `Pemeriksaan Kas ${sumber}`,
        headers: ['Bagian', 'Uraian', 'Pecahan / Keterangan', 'Jumlah Lembar', 'Nilai (Rp)'],
        rows: [
          ['A. Umum', 'Tanggal penutupan kas/uang', formatDateShortIndo(form.tanggalPenutupan), '', ''],
          ['A. Umum', 'Nama pemegang kas/uang', bendaharaName, '', ''],
          ['A. Umum', 'Nama pemeriksa kas/uang', kpaName, '', ''],
          ['A. Umum', 'Dasar Pemeriksaan', form.dasarPemeriksaan, '', ''],
          ['B. Saldo Buku', 'Jumlah penerimaan', '', '', form.penerimaanBuku],
          ['B. Saldo Buku', 'Jumlah pengeluaran', '', '', pengeluaranBuku],
          ['B. Saldo Buku', 'Saldo buku', '', '', saldoBuku],
          ['C. Saldo Uang', 'Jumlah uang yang diterima', '', '', form.uangDiterima],
          ['C. Saldo Uang', 'Jumlah uang yang telah digunakan', '', '', form.uangDigunakan],
          ['C. Saldo Uang', 'Saldo uang', '', '', saldoUang],
          ['D. Selisih', 'Jumlah selisih saldo buku dan sisa uang', '', '', nilaiD],
          ['E.1.a Uang Kertas', 'Pecahan Rp 100.000', 100000, form.kertas100k, form.kertas100k * 100000],
          ['E.1.a Uang Kertas', 'Pecahan Rp 50.000', 50000, form.kertas50k, form.kertas50k * 50000],
          ['E.1.a Uang Kertas', 'Pecahan Rp 20.000', 20000, form.kertas20k, form.kertas20k * 20000],
          ['E.1.a Uang Kertas', 'Pecahan Rp 10.000', 10000, form.kertas10k, form.kertas10k * 10000],
          ['E.1.a Uang Kertas', 'Pecahan Rp 5.000', 5000, form.kertas5k, form.kertas5k * 5000],
          ['E.1.a Uang Kertas', 'Pecahan Rp 2.000', 2000, form.kertas2k, form.kertas2k * 2000],
          ['E.1.a Uang Kertas', 'Pecahan Rp 1.000', 1000, form.kertas1k, form.kertas1k * 1000],
          ['E.1.b Uang Logam', 'Pecahan Rp 1.000', 1000, form.logam1000, form.logam1000 * 1000],
          ['E.1.b Uang Logam', 'Pecahan Rp 500', 500, form.logam500, form.logam500 * 500],
          ['E.1.b Uang Logam', 'Pecahan Rp 200', 200, form.logam200, form.logam200 * 200],
          ['E.1.b Uang Logam', 'Pecahan Rp 100', 100, form.logam100, form.logam100 * 100],
          ['E.1.c Kas Bank', 'Uang Pada Kas Bank Bendahara', '', '', form.kasBank],
          ['E.2 SPBy', 'Jumlah bukti pembelian yang belum sempat terbayarkan', '', '', totalSpby],
          ['E.3 UMK', 'Jumlah SPBy UMK yang belum diterima pertanggungjawabannya', '', '', totalUmk],
          ['Total E', 'Penjelasan perbedaan selisih saldo buku dan saldo uang', '', '', totalE],
        ],
      },
    ]);
  }

  return (
    <div className="space-y-4">
      {/* Control & Interactive Input Drawer (Hidden when Printing) */}
      <div className="no-print bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-white p-0.5 rounded-lg border border-slate-300 font-semibold">
              <button
                type="button"
                onClick={() => setSumber('APBN')}
                className={`px-3 py-1.5 rounded-md transition ${
                  sumber === 'APBN' ? 'bg-[#0b2447] text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Register Kas APBN
              </button>
              <button
                type="button"
                onClick={() => setSumber('HIBAH')}
                className={`px-3 py-1.5 rounded-md transition ${
                  sumber === 'HIBAH' ? 'bg-[#0e7457] text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Register Kas HIBAH
              </button>
            </div>
            <select
              value={bulan}
              onChange={(e) => setBulan(e.target.value)}
              className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg font-semibold"
            >
              {BULAN_LIST.map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
            <select
              value={tahun}
              onChange={(e) => setTahun(e.target.value)}
              className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg font-semibold"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowEditor((v) => !v)}
              className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-[#0b2447] font-semibold rounded-lg inline-flex items-center gap-1.5"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{showEditor ? 'Sembunyikan Isian' : 'Edit Isian & Pecahan'}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showEditor ? 'rotate-180' : ''}`} />
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveRegister}
              className="px-3 py-1.5 bg-[#0d4a94] hover:bg-[#093975] disabled:opacity-60 text-white font-semibold rounded-lg inline-flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Register'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportXlsx}
              className="px-3 py-1.5 bg-[#0e7457] hover:bg-[#0a5c45] text-white font-semibold rounded-lg inline-flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 bg-[#0b2447] hover:bg-[#123568] text-white font-semibold rounded-lg inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak / PDF</span>
            </button>
          </div>
        </div>

        {showEditor && (
          <div className="pt-3 border-t border-slate-200 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tanggal Penutupan Kas</label>
                <input
                  type="date"
                  value={form.tanggalPenutupan}
                  onChange={(e) => setForm({ ...form, tanggalPenutupan: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div className="sm:col-span-1 lg:col-span-3">
                <label className="block font-semibold text-slate-700 mb-1">Dasar Pemeriksaan</label>
                <input
                  value={form.dasarPemeriksaan}
                  onChange={(e) => setForm({ ...form, dasarPemeriksaan: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">B. Jumlah Penerimaan (Rp)</label>
                <input
                  type="number"
                  min="0"
                  value={form.penerimaanBuku}
                  onChange={(e) => setForm({ ...form, penerimaanBuku: parseFloat(e.target.value) || 0 })}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg tabular-nums font-semibold"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  B. Jumlah Pengeluaran (Rp)
                  <span className="ml-1 text-[10px] font-normal text-slate-400">(Auto: {formatNumPlain(autoPengeluaran)})</span>
                </label>
                <input
                  type="number"
                  min="0"
                  value={pengeluaranBuku}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      pengeluaranBukuOverride: e.target.value === '' ? null : parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg tabular-nums font-semibold"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">C. Uang yang Diterima (Rp)</label>
                <input
                  type="number"
                  min="0"
                  value={form.uangDiterima}
                  onChange={(e) => setForm({ ...form, uangDiterima: parseFloat(e.target.value) || 0 })}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg tabular-nums font-semibold"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">C. Uang Telah Digunakan (Rp)</label>
                <input
                  type="number"
                  min="0"
                  value={form.uangDigunakan}
                  onChange={(e) => setForm({ ...form, uangDigunakan: parseFloat(e.target.value) || 0 })}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg tabular-nums font-semibold"
                />
              </div>
            </div>

            {/* Input Pecahan Uang Kertas & Logam */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-2">
                <div className="font-bold text-[#0b2447]">E.1.a Pecahan Uang Kertas (Lembar)</div>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                  {(
                    [
                      ['kertas100k', '100rb'],
                      ['kertas50k', '50rb'],
                      ['kertas20k', '20rb'],
                      ['kertas10k', '10rb'],
                      ['kertas5k', '5rb'],
                      ['kertas2k', '2rb'],
                      ['kertas1k', '1rb'],
                    ] as const
                  ).map(([field, label]) => (
                    <div key={field}>
                      <label className="block text-[10px] text-slate-500 mb-0.5">{label}</label>
                      <input
                        type="number"
                        min="0"
                        value={form[field]}
                        onChange={(e) => setForm({ ...form, [field]: parseInt(e.target.value, 10) || 0 })}
                        className="w-full px-2 py-1 bg-slate-50 border border-slate-300 rounded text-center font-bold tabular-nums"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-2">
                <div className="font-bold text-[#0b2447]">E.1.b Uang Logam (Keping) &amp; E.1.c Kas Bank</div>
                <div className="grid grid-cols-5 gap-2">
                  {(
                    [
                      ['logam1000', '1.000'],
                      ['logam500', '500'],
                      ['logam200', '200'],
                      ['logam100', '100'],
                    ] as const
                  ).map(([field, label]) => (
                    <div key={field}>
                      <label className="block text-[10px] text-slate-500 mb-0.5">{label}</label>
                      <input
                        type="number"
                        min="0"
                        value={form[field]}
                        onChange={(e) => setForm({ ...form, [field]: parseInt(e.target.value, 10) || 0 })}
                        className="w-full px-2 py-1 bg-slate-50 border border-slate-300 rounded text-center font-bold tabular-nums"
                      />
                    </div>
                  ))}
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">Kas Bank</label>
                    <input
                      type="number"
                      min="0"
                      value={form.kasBank}
                      onChange={(e) => setForm({ ...form, kasBank: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2 py-1 bg-slate-50 border border-slate-300 rounded font-bold tabular-nums"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-2">
                <div className="font-bold text-[#0b2447]">E.2 SPBy Belum Terbayarkan &amp; E.3 SPBy UMK</div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    placeholder="No. SPBy 1"
                    value={form.spby1No}
                    onChange={(e) => setForm({ ...form, spby1No: e.target.value })}
                    className="px-2 py-1 bg-slate-50 border border-slate-300 rounded"
                  />
                  <input
                    placeholder="Tgl SPBy 1"
                    value={form.spby1Tgl}
                    onChange={(e) => setForm({ ...form, spby1Tgl: e.target.value })}
                    className="px-2 py-1 bg-slate-50 border border-slate-300 rounded"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Nilai Rp"
                    value={form.spby1Val || ''}
                    onChange={(e) => setForm({ ...form, spby1Val: parseFloat(e.target.value) || 0 })}
                    className="px-2 py-1 bg-slate-50 border border-slate-300 rounded tabular-nums"
                  />
                  <input
                    placeholder="No. SPBy UMK 1"
                    value={form.umk1No}
                    onChange={(e) => setForm({ ...form, umk1No: e.target.value })}
                    className="px-2 py-1 bg-slate-50 border border-slate-300 rounded"
                  />
                  <input
                    placeholder="Tgl UMK 1"
                    value={form.umk1Tgl}
                    onChange={(e) => setForm({ ...form, umk1Tgl: e.target.value })}
                    className="px-2 py-1 bg-slate-50 border border-slate-300 rounded"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Nilai Rp"
                    value={form.umk1Val || ''}
                    onChange={(e) => setForm({ ...form, umk1Val: parseFloat(e.target.value) || 0 })}
                    className="px-2 py-1 bg-slate-50 border border-slate-300 rounded tabular-nums"
                  />
                </div>
              </div>
              <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-1.5">
                <label className="block font-bold text-[#0b2447]">F. Catatan Pemeriksa</label>
                <textarea
                  rows={2}
                  value={form.catatanPemeriksa}
                  onChange={(e) => setForm({ ...form, catatanPemeriksa: e.target.value })}
                  placeholder="Catatan pemeriksa atas perbedaan/selisih saldo buku dan saldo uang..."
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ==================================================================== */}
      {/* DOKUMEN RESMI SIAP CETAK (PERSIS FORMAT PDF PEMERIKSAAN KAS/UANG)    */}
      {/* ==================================================================== */}
      <div className="bg-white border border-slate-900 p-6 sm:p-8 text-[11px] leading-[1.45] text-slate-950 font-sans max-w-[900px] mx-auto print:max-w-none print:border print:border-black print:p-6">
        {/* Judul Tengah Persis PDF */}
        <div className="text-center font-bold uppercase tracking-wide space-y-0.5 mb-5">
          <div className="text-[12px]">
            {sumber === 'HIBAH' ? 'PEMERIKSAAN KAS/UANG HIBAH' : 'PEMERIKSAAN KAS/UANG'}
          </div>
          <div className="text-[12px]">BENDAHARA PENGELUARAN</div>
          <div className="text-[12px]">{satkerName.toUpperCase()}</div>
          <div className="text-[12px]">
            {sumber === 'HIBAH' ? `${bulanLabel} TAHUN ${tahun}` : `${bulanLabel.toUpperCase()} TAHUN ${tahun}`}
          </div>
        </div>

        {/* Bagian A: Umum */}
        <div className="mb-3">
          <div className="font-bold flex gap-3">
            <span className="w-4">A</span>
            <span>Umum</span>
          </div>
          <div className="pl-7 space-y-0.5 mt-0.5">
            <div className="grid grid-cols-12">
              <div className="col-span-5 sm:col-span-4">- Tanggal penutupan kas/uang</div>
              <div className="col-span-7 sm:col-span-8">
                <span className="mr-3">:</span>
                <span>{formatDateShortIndo(form.tanggalPenutupan)}</span>
              </div>
            </div>
            <div className="grid grid-cols-12">
              <div className="col-span-5 sm:col-span-4">- Nama pemegang kas/uang</div>
              <div className="col-span-7 sm:col-span-8">
                <span className="mr-3">:</span>
                <span>{bendaharaName}</span>
              </div>
            </div>
            <div className="grid grid-cols-12">
              <div className="col-span-5 sm:col-span-4">- Nama pemeriksa kas/uang</div>
              <div className="col-span-7 sm:col-span-8">
                <span className="mr-3">:</span>
                <span>{kpaName}</span>
              </div>
            </div>
            <div className="grid grid-cols-12">
              <div className="col-span-5 sm:col-span-4">- Dasar Pemeriksaan</div>
              <div className="col-span-7 sm:col-span-8">
                <span className="mr-3">:</span>
                <span>{form.dasarPemeriksaan}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bagian B: Saldo Buku */}
        <div className="mb-3">
          <div className="font-bold flex gap-3">
            <span className="w-4">B</span>
            <span>Saldo Buku</span>
          </div>
          <div className="pl-7 space-y-0.5 mt-0.5">
            <div className="flex items-center justify-between">
              <span>- Jumlah penerimaan</span>
              <span className="w-44 flex justify-between tabular-nums">
                <span>: Rp</span>
                <span>{formatRpBap(form.penerimaanBuku)}</span>
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>- Jumlah pengeluaran</span>
              <span className="w-44 flex justify-between tabular-nums border-b border-slate-800 pb-0.5">
                <span>: Rp</span>
                <span>{formatRpBap(pengeluaranBuku)}</span>
              </span>
            </div>
            <div className="flex items-center justify-between pt-0.5">
              <span className="pl-2.5">Saldo buku</span>
              <span className="w-44 flex justify-between tabular-nums font-semibold">
                <span>: Rp</span>
                <span>{formatRpBap(saldoBuku)}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Bagian C: Saldo Uang */}
        <div className="mb-3">
          <div className="font-bold flex gap-3">
            <span className="w-4">C</span>
            <span>Saldo Uang</span>
          </div>
          <div className="pl-7 space-y-0.5 mt-0.5">
            <div className="flex items-center justify-between">
              <span>- Jumlah uang yang diterima</span>
              <span className="w-44 flex justify-between tabular-nums">
                <span>: Rp</span>
                <span>{formatRpBap(form.uangDiterima)}</span>
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>- Jumlah uang yang telah digunakan</span>
              <span className="w-44 flex justify-between tabular-nums border-b border-slate-800 pb-0.5">
                <span>: Rp</span>
                <span>{formatRpBap(form.uangDigunakan)}</span>
              </span>
            </div>
            <div className="flex items-center justify-between pt-0.5">
              <span className="pl-2.5">Saldo uang</span>
              <span className="w-44 flex justify-between tabular-nums font-semibold">
                <span>: Rp</span>
                <span>{formatRpBap(saldoUang)}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Bagian D */}
        <div className="mb-3 flex items-center justify-between font-bold">
          <div className="flex gap-3">
            <span className="w-4">D</span>
            <span>Jumlah selisih saldo buku dan sisa uang</span>
          </div>
          <span className="w-44 flex justify-between tabular-nums">
            <span>: Rp</span>
            <span>{formatRpBap(nilaiD)}</span>
          </span>
        </div>

        {/* Bagian E */}
        <div className="mb-3">
          <div className="flex items-center justify-between font-bold">
            <div className="flex gap-3">
              <span className="w-4">E</span>
              <span>Penjelasan perbedaan selisih saldo buku dan saldo uang</span>
            </div>
            <span className="w-44 flex justify-between tabular-nums">
              <span>: Rp</span>
              <span>{formatRpBap(totalE)}</span>
            </span>
          </div>

          {/* E.1 Uang terdiri dari */}
          <div className="pl-7 mt-1 space-y-2">
            <div>
              <div className="font-bold">1 &nbsp; Uang terdiri dari :</div>

              {/* a. Uang kertas */}
              <div className="pl-5 mt-1 space-y-0.5">
                <div className="flex items-center justify-between">
                  <span>a. &nbsp; Uang kertas</span>
                  <span className="w-44 flex justify-between tabular-nums">
                    <span>: Rp</span>
                    <span>{formatRpBap(totalKertas)}</span>
                  </span>
                </div>
                {(
                  [
                    [100000, form.kertas100k],
                    [50000, form.kertas50k],
                    [20000, form.kertas20k],
                    [10000, form.kertas10k],
                    [5000, form.kertas5k],
                    [2000, form.kertas2k],
                    [1000, form.kertas1k],
                  ] as const
                ).map(([denom, qty]) => (
                  <div key={`k-${denom}`} className="pl-5 grid grid-cols-12 items-center tabular-nums">
                    <span className="col-span-4">- lembar uang kertas</span>
                    <span className="col-span-2 flex justify-between pr-2">
                      <span>Rp</span>
                      <span>{formatRpBap(denom)}</span>
                    </span>
                    <span className="col-span-2 text-right pr-3">{qty} lembar</span>
                    <span className="col-span-2 flex justify-between pr-2">
                      <span>: Rp</span>
                      <span>{formatRpBap(denom * qty)}</span>
                    </span>
                    <span className="col-span-2" />
                  </div>
                ))}
              </div>

              {/* b. Uang logam */}
              <div className="pl-5 mt-2 space-y-0.5">
                <div className="flex items-center justify-between">
                  <span>b. &nbsp; Uang logam</span>
                  <span className="w-44 flex justify-between tabular-nums">
                    <span>: Rp</span>
                    <span>{formatRpBap(totalLogam)}</span>
                  </span>
                </div>
                {(
                  [
                    [1000, form.logam1000],
                    [500, form.logam500],
                    [200, form.logam200],
                    [100, form.logam100],
                  ] as const
                ).map(([denom, qty]) => (
                  <div key={`l-${denom}`} className="pl-5 grid grid-cols-12 items-center tabular-nums">
                    <span className="col-span-4">- Uang logam</span>
                    <span className="col-span-2 flex justify-between pr-2">
                      <span>Rp</span>
                      <span>{formatRpBap(denom)}</span>
                    </span>
                    <span className="col-span-2 text-right pr-3">{qty} lembar</span>
                    <span className="col-span-2 flex justify-between pr-2">
                      <span>: Rp</span>
                      <span>{formatRpBap(denom * qty)}</span>
                    </span>
                    <span className="col-span-2" />
                  </div>
                ))}
              </div>

              {/* c. Uang Pada Kas Bank Bendahara */}
              <div className="pl-5 mt-2 space-y-0.5">
                <div className="flex items-center justify-between">
                  <span>c. &nbsp; Uang Pada Kas Bank Bendahara</span>
                  <span className="w-44 flex justify-between tabular-nums">
                    <span>&nbsp; Rp</span>
                    <span>{formatRpBap(form.kasBank)}</span>
                  </span>
                </div>
                <div className="pl-5 grid grid-cols-12 items-center tabular-nums">
                  <span className="col-span-6">- Uang Kas Bank</span>
                  <span className="col-span-4 flex justify-between pr-2">
                    <span>Rp</span>
                    <span>{formatRpBap(form.kasBank)}</span>
                  </span>
                  <span className="col-span-2" />
                </div>
              </div>
            </div>

            {/* E.2 Bukti pembelian/perikatan */}
            <div className="pt-1">
              <div className="font-bold">2 &nbsp; Bukti pembelian/perikatan yang belum sempat terbayarkan</div>
              <div className="pl-5 space-y-0.5 mt-0.5">
                <div className="grid grid-cols-12 tabular-nums">
                  <span className="col-span-8">
                    - SPBy nomor {form.spby1No || '......'} tanggal {form.spby1Tgl || '...............'}
                  </span>
                  <span className="col-span-2 flex justify-between pr-2">
                    <span>: Rp</span>
                    <span>{formatRpBap(form.spby1Val)}</span>
                  </span>
                  <span className="col-span-2" />
                </div>
                <div className="grid grid-cols-12 tabular-nums">
                  <span className="col-span-8">
                    - SPBy nomor {form.spby2No || '......'} tanggal {form.spby2Tgl || '...............'}
                  </span>
                  <span className="col-span-2 flex justify-between pr-2 border-b border-slate-700 pb-0.5">
                    <span>: Rp</span>
                    <span>{formatRpBap(form.spby2Val)}</span>
                  </span>
                  <span className="col-span-2" />
                </div>
                <div className="flex items-center justify-between pt-0.5">
                  <span className="pl-2.5">Jumlah bukti pembelian yang belum sempat terbayarkan</span>
                  <span className="w-44 flex justify-between tabular-nums">
                    <span>: Rp</span>
                    <span>{formatRpBap(totalSpby)}</span>
                  </span>
                </div>
              </div>
            </div>

            {/* E.3 Uang muka */}
            <div className="pt-1">
              <div className="font-bold">3 &nbsp; Uang muka yang belum diterima pertanggungjawabannya</div>
              <div className="pl-5 space-y-0.5 mt-0.5">
                <div className="grid grid-cols-12 tabular-nums">
                  <span className="col-span-8">
                    - SPBy UMK nomor {form.umk1No || '......'} tanggal {form.umk1Tgl || '...............'}
                  </span>
                  <span className="col-span-2 flex justify-between pr-2">
                    <span>: Rp</span>
                    <span>{formatRpBap(form.umk1Val)}</span>
                  </span>
                  <span className="col-span-2" />
                </div>
                <div className="grid grid-cols-12 tabular-nums">
                  <span className="col-span-8">
                    - SPBy UMK nomor {form.umk2No || '......'} tanggal {form.umk2Tgl || '...............'}
                  </span>
                  <span className="col-span-2 flex justify-between pr-2 border-b border-slate-700 pb-0.5">
                    <span>: Rp</span>
                    <span>{formatRpBap(form.umk2Val)}</span>
                  </span>
                  <span className="col-span-2" />
                </div>
                <div className="flex items-center justify-between pt-0.5">
                  <span className="pl-2.5">Jumlah SPBy UMK yang belum diterima pertanggungjawabannya</span>
                  <span className="w-44 flex justify-between tabular-nums">
                    <span>: Rp</span>
                    <span>{formatRpBap(totalUmk)}</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Garis Pemisah Persis PDF */}
        <hr className="border-t border-slate-900 my-4" />

        {/* Bagian F: Catatan Pemeriksa */}
        <div className="mb-8 min-h-[44px]">
          <div className="font-bold flex gap-3">
            <span className="w-4">F</span>
            <span>Catatan pemeriksa atas perbedaan/selisih saldo buku dan saldo uang</span>
          </div>
          <div className="pl-7 mt-1">
            {form.catatanPemeriksa ? (
              <span>1. {form.catatanPemeriksa}</span>
            ) : (
              <span>1 ........................................................................................................................</span>
            )}
          </div>
        </div>

        {/* Blok Penandatangan 2 Kolom Persis PDF Pemeriksaan Kas */}
        <div className="grid grid-cols-2 gap-8 text-center break-inside-avoid pt-2">
          <div>
            <div className="h-4" />
            <div className="font-bold uppercase">PEMERIKSA KAS/UANG</div>
            <div>Kuasa Pengguna Anggaran</div>
            <div>{satkerName}</div>
            <div className="h-16" />
            <div className="font-bold underline">{kpaName}</div>
            <div>NIP. {kpaNip}</div>
          </div>
          <div>
            <div>
              {satkerCity}, {formatDateLongIndo(form.tanggalPenutupan)}
            </div>
            <div className="font-bold uppercase">PEMEGANG KAS/UANG</div>
            <div>Bendahara Pengeluaran</div>
            <div>{satkerName}</div>
            <div className="h-16" />
            <div className="font-bold underline">{bendaharaName}</div>
            <div>NIP. {bendaharaNip}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2. LAPORAN VERIFIKASI BUKTI PERTANGGUNGJAWABAN (APBN & HIBAH) — PERSIS PDF
// ============================================================================
export function LaporanVerifikasiBuktiView({
  appData,
  activeYear,
}: {
  appData: AppDataPayload;
  activeYear: string;
}) {
  const [sumber, setSumber] = useState<'APBN' | 'HIBAH'>('APBN');
  const [tahun, setTahun] = useState(activeYear);
  const [bulan, setBulan] = useState('all');
  const [tglCetak, setTglCetak] = useState(() => new Date().toISOString().split('T')[0]);

  const rows = appData.transactions.filter((t) => {
    if (String(t.tahun) !== String(tahun)) return false;
    if (t.sumberDana !== sumber) return false;
    if (bulan !== 'all' && t.bkuDate.substring(5, 7) !== bulan) return false;
    return true;
  });

  const totalNilai = rows.reduce((acc, r) => acc + r.amount, 0);
  const bulanLabel =
    bulan === 'all' ? 'SEMUA BULAN' : (BULAN_LIST.find(([k]) => k === bulan)?.[1] || '').toUpperCase();
  const years = appData.years.length ? appData.years.map((y) => y.tahun) : ['2027', '2026'];

  const satkerName = appData.satker.name || 'KPU Kabupaten Sukabumi';
  const satkerCity = appData.satker.city || 'Sukabumi';
  const kpaName = appData.satker.kpaName || 'ARIS SETIAWAN, S.Kom., M.Si';
  const kpaNip = appData.satker.kpaNip || '198308112010121007';
  const ppkName = appData.satker.ppkName || 'NANANG SETIADI, S.Sos.';
  const ppkNip = appData.satker.ppkNip || '19740210 2002121005';

  function handleExportXlsx() {
    downloadExcelWorkbook(`Laporan_Verifikasi_Bukti_${sumber}_${bulanLabel}_${tahun}.xlsx`, [
      {
        name: `Verifikasi ${sumber}`,
        headers: [
          'No.',
          'BKU Tanggal',
          'BKU Nomor',
          'Kode Akun',
          'Uraian Belanja',
          'Penerima',
          'Nilai (Rp)',
          'Jenis Bukti Pertanggungjawaban',
          'Hasil Verifikasi (sesuai/tidak sesuai)',
        ],
        rows: [
          ...rows.map((t, idx) => [
            idx + 1,
            formatDateSlash(t.bkuDate),
            t.bkuNo,
            t.accountCode,
            t.description,
            t.recipient,
            t.amount,
            t.proofType || 'Kwitansi, SPBy, dan kwitansi belanja',
            t.verification || 'Sesuai',
          ]),
          ['', '', '', '', '', 'JUMLAH', totalNilai, '', ''],
        ],
      },
    ]);
  }

  return (
    <div className="space-y-4">
      {/* Control Bar (Hidden on Print) */}
      <div className="no-print bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-white p-0.5 rounded-lg border border-slate-300 font-semibold">
            <button
              type="button"
              onClick={() => setSumber('APBN')}
              className={`px-3 py-1.5 rounded-md transition ${
                sumber === 'APBN' ? 'bg-[#0b2447] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Verifikasi APBN
            </button>
            <button
              type="button"
              onClick={() => setSumber('HIBAH')}
              className={`px-3 py-1.5 rounded-md transition ${
                sumber === 'HIBAH' ? 'bg-[#0e7457] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Verifikasi HIBAH
            </button>
          </div>

          <select
            value={bulan}
            onChange={(e) => setBulan(e.target.value)}
            className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg font-semibold"
          >
            <option value="all">Semua Bulan</option>
            {BULAN_LIST.map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={tahun}
            onChange={(e) => setTahun(e.target.value)}
            className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg font-semibold"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">Tgl TTD:</span>
            <input
              type="date"
              value={tglCetak}
              onChange={(e) => setTglCetak(e.target.value)}
              className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportXlsx}
            className="px-3 py-1.5 bg-[#0e7457] hover:bg-[#0a5c45] text-white font-semibold rounded-lg inline-flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-1.5 bg-[#0b2447] hover:bg-[#123568] text-white font-semibold rounded-lg inline-flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak / PDF</span>
          </button>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* DOKUMEN RESMI LAPORAN VERIFIKASI BUKTI PERTANGGUNGJAWABAN            */}
      {/* ==================================================================== */}
      <div className="bg-white p-4 sm:p-6 text-slate-950 space-y-4 print:p-0">
        {/* Judul Tengah Persis PDF 3 */}
        <div className="text-center font-bold uppercase text-[12px] leading-snug space-y-0.5">
          <div>
            {sumber === 'HIBAH'
              ? 'LAPORAN VERIFIKASI BUKTI PERTANGGUNGJAWABAN DANA HIBAH'
              : 'LAPORAN VERIFIKASI BUKTI PERTANGGUNGJAWABAN'}
          </div>
          <div>PADA KOMISI PEMILIHAN UMUM KABUPATEN SUKABUMI</div>
          <div>
            BULAN {bulanLabel} TAHUN {tahun}
          </div>
        </div>

        {/* Tabel Header Bertingkat 2 Baris Persis PDF 3 */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-700 text-[10.5px]">
            <thead>
              <tr className="bg-[#cfdbe8] text-slate-950 font-bold text-center">
                <th rowSpan={2} className="border border-slate-700 px-2 py-1.5 w-8">
                  No.
                </th>
                <th colSpan={2} className="border border-slate-700 px-2 py-1">
                  BKU
                </th>
                <th rowSpan={2} className="border border-slate-700 px-2 py-1.5 w-16">
                  Kode Akun
                </th>
                <th rowSpan={2} className="border border-slate-700 px-2 py-1.5">
                  Uraian Belanja
                </th>
                <th rowSpan={2} className="border border-slate-700 px-2 py-1.5 w-36">
                  Penerima
                </th>
                <th rowSpan={2} className="border border-slate-700 px-2 py-1.5 w-24">
                  Nilai (Rp)
                </th>
                <th rowSpan={2} className="border border-slate-700 px-2 py-1.5 w-36">
                  Jenis Bukti Pertanggungjawaban
                </th>
                <th rowSpan={2} className="border border-slate-700 px-2 py-1.5 w-24">
                  Hasil Verifikasi (sesuai/tidak sesuai)
                </th>
              </tr>
              <tr className="bg-[#cfdbe8] text-slate-950 font-bold text-center">
                <th className="border border-slate-700 px-2 py-1 w-20">Tanggal</th>
                <th className="border border-slate-700 px-2 py-1 w-36">Nomor</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="border border-slate-700 px-3 py-6 text-center text-slate-500">
                    Belum ada transaksi belanja {sumber} pada periode ini (TA {tahun}).
                  </td>
                </tr>
              ) : (
                rows.map((t, idx) => (
                  <tr key={t.id} className="align-middle">
                    <td className="border border-slate-700 px-2 py-1.5 text-center tabular-nums">{idx + 1}</td>
                    <td className="border border-slate-700 px-2 py-1.5 text-center tabular-nums whitespace-nowrap">
                      {formatDateSlash(t.bkuDate)}
                    </td>
                    <td className="border border-slate-700 px-2 py-1.5 text-center font-mono text-[10px] whitespace-nowrap">
                      {t.bkuNo}
                    </td>
                    <td className="border border-slate-700 px-2 py-1.5 text-center font-mono">{t.accountCode}</td>
                    <td className="border border-slate-700 px-2.5 py-1.5 leading-snug">{t.description}</td>
                    <td className="border border-slate-700 px-2 py-1.5 text-center">{t.recipient}</td>
                    <td className="border border-slate-700 px-2 py-1.5 text-right tabular-nums whitespace-nowrap">
                      {formatNumPlain(t.amount)}
                    </td>
                    <td className="border border-slate-700 px-2 py-1.5 text-center">
                      {t.proofType || 'Kwitansi, SPBy, dan kwitansi belanja'}
                    </td>
                    <td className="border border-slate-700 px-2 py-1.5 text-center">
                      {t.verification || 'Sesuai'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr className="bg-[#cfdbe8] font-bold text-slate-950">
                <td colSpan={6} className="border border-slate-700 px-2 py-1.5 text-center uppercase">
                  JUMLAH
                </td>
                <td className="border border-slate-700 px-2 py-1.5 text-right tabular-nums">
                  {formatNumPlain(totalNilai)}
                </td>
                <td className="border border-slate-700 px-2 py-1.5" />
                <td className="border border-slate-700 px-2 py-1.5" />
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Blok Penandatangan 2 Kolom Persis PDF 3 (Sekretaris & PPK) */}
        <div className="grid grid-cols-2 gap-8 text-center text-[11px] pt-6 break-inside-avoid">
          <div>
            <div>Mengetahui,</div>
            <div>Sekretaris</div>
            <div>{satkerName}</div>
            <div className="h-16" />
            <div className="font-bold underline">{kpaName}</div>
            <div>NIP. {kpaNip}</div>
          </div>
          <div>
            <div>
              {satkerCity}, {formatDateLongIndo(tglCetak)}
            </div>
            <div>Pejabat Pembuat Komitmen</div>
            <div className="h-4" />
            <div className="h-16" />
            <div className="font-bold underline">{ppkName}</div>
            <div>NIP. {ppkNip}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
