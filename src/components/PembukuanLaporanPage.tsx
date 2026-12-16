'use client';

import { useState } from 'react';
import { ChevronDown, FileSpreadsheet, Printer, SlidersHorizontal } from 'lucide-react';
import { formatRupiah } from '@/lib/format';
import { downloadExcelWorkbook } from '@/lib/excel';
import {
  describeDateFilter,
  getDefaultRangeForYear,
  matchesDateFilter,
  type DateFilterMode,
  type DateFilterValue,
} from '@/lib/date-filter';
import { TransactionDateFilterBar } from './TransactionDateFilterBar';
import { PrintOfficialHeader, PrintSignatureBlock } from './PrintOfficial';
import { LaporanVerifikasiBuktiView, RegisterPemeriksaanKasView } from './OfficialReports';
import type { AppDataPayload } from '@/lib/types';

interface Props {
  mode: 'pembukuan' | 'laporan';
  appData: AppDataPayload;
  activeYear: string;
  onRefresh?: () => void;
  showBanner?: (type: 'success' | 'warning' | 'error', title: string, msg: string) => void;
}

const MONTHS = [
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

const BOOK_TITLES: Record<'bku' | 'pajak' | 'jurnal' | 'bukubesar', string> = {
  bku: 'BUKU KAS UMUM (PENGELUARAN)',
  pajak: 'BUKU PEMBANTU PAJAK',
  jurnal: 'JURNAL UMUM PENGELUARAN',
  bukubesar: 'BUKU BESAR AKUNTANSI',
};

const LAP_TITLES: Record<'lra' | 'program' | 'sumber' | 'transaksi' | 'gu' | 'hibah' | 'posisikas', string> = {
  lra: 'LAPORAN REALISASI ANGGARAN (LRA)',
  program: 'LAPORAN REALISASI PER PROGRAM (076.01.WA & 076.01.CQ)',
  sumber: 'LAPORAN REALISASI PER SUMBER DANA (APBN & HIBAH)',
  transaksi: 'LAPORAN RINCIAN TRANSAKSI PENGELUARAN',
  gu: 'LAPORAN GANTI UANG PERSEDIAAN (GUP)',
  hibah: 'LAPORAN PENGGUNAAN DANA HIBAH (SP2HL / SPHL)',
  posisikas: 'LAPORAN POSISI KAS & REKENING BENDAHARA',
};

export function PembukuanLaporanPage({ mode, appData, activeYear, onRefresh, showBanner }: Props) {
  const [bookSub, setBookSub] = useState<'bku' | 'pajak' | 'jurnal' | 'bukubesar'>('bku');
  const [lapSub, setLapSub] = useState<
    'lra' | 'registerkas' | 'verifikasi' | 'program' | 'sumber' | 'transaksi' | 'gu' | 'hibah' | 'posisikas'
  >('lra');
  const [lapTahun, setLapTahun] = useState(activeYear);
  const [periodeKey, setPeriodeKey] = useState<string>('all'); // 'all' | 'ytd' | 'this_month' | 'last_month' | 'range' | '01'..'12'
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [bookDateFilter, setBookDateFilter] = useState<DateFilterValue>({ mode: 'all', dateFrom: '', dateTo: '' });
  const [bookSumber, setBookSumber] = useState<'all' | 'APBN' | 'HIBAH'>('all');
  const [sumber, setSumber] = useState('all');
  const [program, setProgram] = useState('all');
  const [akun, setAkun] = useState('all');
  const [showMobileFilter, setShowMobileFilter] = useState(false);

  const effectiveYear = mode === 'laporan' ? lapTahun : activeYear;

  const lapDateFilter: DateFilterValue = (() => {
    if (periodeKey === 'all' || periodeKey === 'ytd' || periodeKey === 'this_month' || periodeKey === 'last_month' || periodeKey === 'range') {
      return { mode: periodeKey as DateFilterMode, dateFrom, dateTo };
    }
    return { mode: 'month', month: periodeKey, dateFrom: '', dateTo: '' };
  })();

  const activeDateFilter = mode === 'pembukuan' ? bookDateFilter : lapDateFilter;
  const effectiveSumber = mode === 'pembukuan' ? bookSumber : sumber;

  const txs = appData.transactions.filter((t) => {
    if (effectiveYear !== 'all' && String(t.tahun) !== String(effectiveYear)) return false;
    if (!matchesDateFilter(t.bkuDate, activeDateFilter, effectiveYear)) return false;
    if (effectiveSumber !== 'all' && t.sumberDana !== effectiveSumber) return false;
    if (mode === 'laporan' && program !== 'all' && t.kodeProgram !== program) return false;
    if (mode === 'laporan' && akun !== 'all' && t.accountCode !== akun) return false;
    return true;
  });

  // Hitung realisasi per akun sesuai periode terpilih jika filter tanggal aktif
  const filteredRealByAccount = (() => {
    const byBase: Record<string, number> = {};
    const byKeg: Record<string, number> = {};
    for (const t of txs) {
      if (t.jenisTransaksi !== 'Kas Keluar') continue;
      const baseKey = `${t.accountCode}__${t.tahun}__${t.sumberDana}__${t.kodeProgram}`;
      byBase[baseKey] = (byBase[baseKey] || 0) + t.amount;
      if (t.kodeKegiatan) {
        byKeg[`${baseKey}__${t.kodeKegiatan}`] = (byKeg[`${baseKey}__${t.kodeKegiatan}`] || 0) + t.amount;
      }
    }
    return { byBase, byKeg };
  })();

  const dipaCountByBase: Record<string, number> = {};
  for (const d of appData.dipa) {
    const k = `${d.code}__${d.tahun}__${d.sumberDana}__${d.kodeProgram}`;
    dipaCountByBase[k] = (dipaCountByBase[k] || 0) + 1;
  }

  const dipas = appData.dipa
    .filter((d) => {
      if (effectiveYear !== 'all' && String(d.tahun) !== String(effectiveYear)) return false;
      if (sumber !== 'all' && d.sumberDana !== sumber) return false;
      if (program !== 'all' && d.kodeProgram !== program) return false;
      if (akun !== 'all' && d.code !== akun) return false;
      return true;
    })
    .map((d) => {
      if (activeDateFilter.mode === 'all') return d;
      const baseKey = `${d.code}__${d.tahun}__${d.sumberDana}__${d.kodeProgram}`;
      const real =
        d.kodeKegiatan && (dipaCountByBase[baseKey] || 0) > 1
          ? filteredRealByAccount.byKeg[`${baseKey}__${d.kodeKegiatan}`] || 0
          : filteredRealByAccount.byBase[baseKey] || 0;
      return {
        ...d,
        realization: real,
        remaining: d.paguAkhir - real,
      };
    });

  const gus = appData.guList.filter((g) => {
    if (effectiveYear !== 'all' && String(g.tahun) !== String(effectiveYear)) return false;
    if (activeDateFilter.mode !== 'all' && !matchesDateFilter(g.tanggalBuat, activeDateFilter, effectiveYear)) return false;
    return true;
  });
  const sphls = appData.sphlList.filter((s) => {
    if (effectiveYear !== 'all' && String(s.tahun) !== String(effectiveYear)) return false;
    if (activeDateFilter.mode !== 'all' && !matchesDateFilter(s.tanggalBuat, activeDateFilter, effectiveYear)) return false;
    return true;
  });
  const taxTxs = txs.filter((t) => t.pajak > 0);
  const totalTxAmount = txs.reduce((acc, t) => acc + t.amount, 0);
  const activePeriodLabel = describeDateFilter(activeDateFilter, effectiveYear);

  function exportPembukuanXlsx() {
    let running = 0;
    const bkuRows = txs.map((t) => {
      running += t.amount;
      return [t.bkuDate, t.bkuNo, t.accountCode, t.sumberDana, t.kodeProgram, t.description, t.amount, running];
    });
    const pajakRows = taxTxs.map((t) => [t.bkuDate, t.bkuNo, t.jenisPajak, t.description, t.amount, t.pajak]);
    const jurnalRows = txs.flatMap((t) => [
      [t.bkuDate, t.bkuNo, `${t.accountCode} - Beban ${t.description}`, t.amount, 0],
      [t.bkuDate, t.bkuNo, `Kas di Bendahara (${t.noRekening})`, 0, t.amount],
    ]);

    downloadExcelWorkbook(`Pembukuan_SIMKAS_TA_${activeYear}.xlsx`, [
      {
        name: 'Buku Kas Umum',
        headers: ['Tanggal', 'No BKU', 'Kode Akun', 'Sumber Dana', 'Program', 'Uraian Belanja', 'Pengeluaran (Rp)', 'Akumulasi (Rp)'],
        rows: bkuRows,
      },
      {
        name: 'Buku Pembantu Pajak',
        headers: ['Tanggal', 'No BKU', 'Jenis Pajak', 'Uraian', 'Nilai Bruto (Rp)', 'Potongan Pajak (Rp)'],
        rows: pajakRows,
      },
      {
        name: 'Jurnal Umum',
        headers: ['Tanggal', 'Referensi', 'Akun Jurnal', 'Debit (Rp)', 'Kredit (Rp)'],
        rows: jurnalRows,
      },
    ]);
  }

  function exportLaporanXlsx() {
    downloadExcelWorkbook(`Laporan_Keuangan_SIMKAS_${effectiveYear}.xlsx`, [
      {
        name: 'LRA',
        headers: ['Kode Akun', 'Uraian', 'Program', 'Sumber Dana', 'Pagu Akhir (Rp)', 'Realisasi (Rp)', 'Sisa Pagu (Rp)', 'Serapan (%)'],
        rows: dipas.map((d) => [
          d.code,
          d.description,
          d.kodeProgram,
          d.sumberDana,
          d.paguAkhir,
          d.realization,
          d.remaining,
          d.paguAkhir > 0 ? Number(((d.realization / d.paguAkhir) * 100).toFixed(2)) : 0,
        ]),
      },
      {
        name: 'Rincian Transaksi',
        headers: ['Tanggal', 'No BKU', 'Kode Akun', 'Program', 'Sumber Dana', 'Mekanisme', 'Penerima', 'Uraian', 'Nilai (Rp)', 'Pajak (Rp)', 'Status'],
        rows: txs.map((t) => [
          t.bkuDate,
          t.bkuNo,
          t.accountCode,
          t.kodeProgram,
          t.sumberDana,
          t.mekanismeBayar,
          t.recipient,
          t.description,
          t.amount,
          t.pajak,
          t.statusVerifikasi,
        ]),
      },
      {
        name: 'Laporan GU',
        headers: ['No GU', 'Tanggal', 'Siklus', 'Program', 'Jumlah Tx', 'Nilai WA (Rp)', 'Nilai CQ (Rp)', 'Total Nilai (Rp)', 'Status'],
        rows: gus.map((g) => [g.noGu, g.tanggalBuat, g.siklusKe, g.kodeProgram, g.jumlahTransaksi, g.nilaiWa, g.nilaiCq, g.totalNilai, g.status]),
      },
      {
        name: 'Laporan Hibah',
        headers: ['No SPHL', 'Tanggal', 'Rekening', 'Nama Hibah', 'Tahap', 'Jumlah Tx', 'Total Nilai (Rp)', 'Status'],
        rows: sphls.map((s) => [s.noSphl, s.tanggalBuat, s.noRekening, s.namaHibah, s.tahapKe, s.jumlahTransaksi, s.totalNilai, s.status]),
      },
      {
        name: 'Posisi Kas',
        headers: ['No Rekening', 'Bank', 'Nama Rekening', 'Sumber Dana', 'Saldo Awal (Rp)', 'Mutasi Net (Rp)', 'Saldo Akhir (Rp)'],
        rows: appData.accountsBank.map((r) => [r.noRekening, r.namaBank, r.namaRekening, r.sumberDana, r.saldoAwal, r.mutasiNet, r.saldoAkhir]),
      },
      {
        name: 'Buku Pajak',
        headers: ['Tanggal', 'No BKU', 'Jenis Pajak', 'Uraian', 'Nilai Bruto (Rp)', 'Potongan Pajak (Rp)'],
        rows: taxTxs.map((t) => [t.bkuDate, t.bkuNo, t.jenisPajak, t.description, t.amount, t.pajak]),
      },
    ]);
  }

  if (mode === 'pembukuan') {
    let runningKeluar = 0;
    const totalPajak = taxTxs.reduce((acc, t) => acc + t.pajak, 0);

    return (
      <section className="page-section space-y-4">
        <div className="no-print bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#0b2447]">Pembukuan &amp; Akuntansi</h2>
            <p className="text-xs text-slate-500">
              Buku Kas Umum Pengeluaran, Buku Pembantu Pajak, Jurnal Umum, dan Buku Besar siap cetak resmi.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={exportPembukuanXlsx}
              className="px-3.5 py-2 bg-[#0e7457] hover:bg-[#0a5c45] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 transition"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Excel (.xlsx)</span>
            </button>
            <button
              onClick={() => window.print()}
              className="px-3.5 py-2 bg-[#0b2447] hover:bg-[#123568] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 transition"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak / PDF</span>
            </button>
          </div>
        </div>

        <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white p-1.5 rounded-xl border border-slate-200 shadow-sm text-xs">
          <div className="flex overflow-x-auto no-scrollbar gap-1.5">
            {([
              ['bku', 'Buku Kas Umum'],
              ['pajak', 'Buku Pembantu Pajak'],
              ['jurnal', 'Jurnal Umum'],
              ['bukubesar', 'Buku Besar'],
            ] as const).map(([k, l]) => (
              <button
                key={k}
                onClick={() => setBookSub(k)}
                className={`simkas-subtab-btn shrink-0 px-3 py-2 ${
                  bookSub === k
                    ? 'simkas-subtab-btn-active font-semibold text-white'
                    : 'font-medium text-slate-600 hover:bg-slate-100'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
          <select
            value={bookSumber}
            onChange={(e) => setBookSumber(e.target.value as 'all' | 'APBN' | 'HIBAH')}
            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-[#0b2447] text-xs shrink-0"
          >
            <option value="all">Semua Sumber Dana</option>
            <option value="APBN">Khusus APBN</option>
            <option value="HIBAH">Khusus HIBAH</option>
          </select>
        </div>

        <TransactionDateFilterBar
          value={bookDateFilter}
          onChange={setBookDateFilter}
          activeYear={activeYear}
          matchedCount={txs.length}
          matchedTotal={totalTxAmount}
        />

        <div className="bg-white p-4 sm:p-6 rounded-xl border border-slate-200 shadow-sm text-xs overflow-x-auto print:border-0 print:shadow-none print:p-0">
          <PrintOfficialHeader
            satker={appData.satker}
            title={BOOK_TITLES[bookSub]}
            subtitle={`Tahun Anggaran ${activeYear} • Periode: ${activePeriodLabel}${bookSumber !== 'all' ? ` • ${bookSumber}` : ''}`}
          />

          {bookSub === 'bku' && (
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
                  <th className="py-2 px-3">Tanggal</th>
                  <th className="py-2 px-3">No. BKU</th>
                  <th className="py-2 px-3">Akun / Sumber</th>
                  <th className="py-2 px-3">Uraian Pengeluaran</th>
                  <th className="py-2 px-3 text-right">Pengeluaran (Rp)</th>
                  <th className="py-2 px-3 text-right">Akumulasi (Rp)</th>
                </tr>
              </thead>
              <tbody>
                {txs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-400">
                      Belum ada catatan BKU pengeluaran pada TA {activeYear}.
                    </td>
                  </tr>
                ) : (
                  txs.map((t) => {
                    runningKeluar += t.amount;
                    return (
                      <tr key={t.id} className="border-b border-slate-100">
                        <td className="py-2.5 px-3 whitespace-nowrap">{t.bkuDate}</td>
                        <td className="py-2.5 px-3 font-mono font-bold text-[#0b2447] whitespace-nowrap">{t.bkuNo}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="font-mono font-semibold text-[#0d4a94]">{t.accountCode}</span>
                          <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 font-semibold">{t.sumberDana}</span>
                        </td>
                        <td className="py-2.5 px-3">{t.description}</td>
                        <td className="py-2.5 px-3 text-right text-rose-700 font-semibold tabular-nums">
                          {formatRupiah(t.amount)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-[#0b2447] tabular-nums">
                          {formatRupiah(runningKeluar)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {txs.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-100 font-bold text-[#0b2447] border-t-2 border-slate-300">
                    <td colSpan={4} className="py-2.5 px-3">TOTAL PENGELUARAN BKU TA {activeYear}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{formatRupiah(runningKeluar)}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{formatRupiah(runningKeluar)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          )}

          {bookSub === 'pajak' && (
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
                  <th className="py-2 px-3">Tanggal</th>
                  <th className="py-2 px-3">No. BKU</th>
                  <th className="py-2 px-3">Jenis Pajak</th>
                  <th className="py-2 px-3">Uraian</th>
                  <th className="py-2 px-3 text-right">Nilai Bruto</th>
                  <th className="py-2 px-3 text-right">Potongan Pajak</th>
                </tr>
              </thead>
              <tbody>
                {taxTxs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-400">
                      Belum ada transaksi berpajak pada TA {activeYear}.
                    </td>
                  </tr>
                ) : (
                  taxTxs.map((t) => (
                    <tr key={t.id} className="border-b border-slate-100">
                      <td className="py-2.5 px-3">{t.bkuDate}</td>
                      <td className="py-2.5 px-3 font-mono font-bold">{t.bkuNo}</td>
                      <td className="py-2.5 px-3 font-semibold text-amber-700">{t.jenisPajak}</td>
                      <td className="py-2.5 px-3">{t.description}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums">{formatRupiah(t.amount)}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-amber-700 tabular-nums">{formatRupiah(t.pajak)}</td>
                    </tr>
                  ))
                )}
              </tbody>
              {taxTxs.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-100 font-bold text-[#0b2447] border-t-2 border-slate-300">
                    <td colSpan={5} className="py-2.5 px-3">TOTAL POTONGAN PAJAK</td>
                    <td className="py-2.5 px-3 text-right text-amber-800 tabular-nums">{formatRupiah(totalPajak)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          )}

          {(bookSub === 'jurnal' || bookSub === 'bukubesar') && (
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
                  <th className="py-2 px-3">Tanggal</th>
                  <th className="py-2 px-3">Referensi</th>
                  <th className="py-2 px-3">Akun Jurnal</th>
                  <th className="py-2 px-3 text-right">Debit</th>
                  <th className="py-2 px-3 text-right">Kredit</th>
                </tr>
              </thead>
              <tbody>
                {txs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-400">
                      Belum ada jurnal pada TA {activeYear}.
                    </td>
                  </tr>
                ) : (
                  txs.flatMap((t) => [
                    <tr key={`${t.id}-d`} className="border-b border-slate-50">
                      <td className="py-2 px-3">{t.bkuDate}</td>
                      <td className="py-2 px-3 font-mono">{t.bkuNo}</td>
                      <td className="py-2 px-3 font-semibold text-[#0b2447]">
                        {t.accountCode} — Beban {t.description}
                      </td>
                      <td className="py-2 px-3 text-right font-bold tabular-nums">{formatRupiah(t.amount)}</td>
                      <td className="py-2 px-3 text-right">-</td>
                    </tr>,
                    <tr key={`${t.id}-k`} className="border-b border-slate-200 bg-slate-50/50">
                      <td className="py-2 px-3" />
                      <td className="py-2 px-3" />
                      <td className="py-2 px-3 pl-8 text-slate-600">Kas di Bendahara ({t.noRekening})</td>
                      <td className="py-2 px-3 text-right">-</td>
                      <td className="py-2 px-3 text-right font-bold tabular-nums">{formatRupiah(t.amount)}</td>
                    </tr>,
                  ])
                )}
              </tbody>
            </table>
          )}

          <PrintSignatureBlock satker={appData.satker} showKpa={false} />
        </div>
      </section>
    );
  }

  // LAPORAN KEUANGAN (7 sub-tabs + Multi-Sheet .xlsx + Official Print Template)
  const paguWa = dipas.filter((d) => d.kodeProgram === 'WA').reduce((a, b) => a + b.paguAkhir, 0);
  const realWa = dipas.filter((d) => d.kodeProgram === 'WA').reduce((a, b) => a + b.realization, 0);
  const paguCq = dipas.filter((d) => d.kodeProgram === 'CQ').reduce((a, b) => a + b.paguAkhir, 0);
  const realCq = dipas.filter((d) => d.kodeProgram === 'CQ').reduce((a, b) => a + b.realization, 0);

  const paguApbn = dipas.filter((d) => d.sumberDana === 'APBN').reduce((a, b) => a + b.paguAkhir, 0);
  const realApbn = dipas.filter((d) => d.sumberDana === 'APBN').reduce((a, b) => a + b.realization, 0);
  const paguHibah = dipas.filter((d) => d.sumberDana === 'HIBAH').reduce((a, b) => a + b.paguAkhir, 0);
  const realHibah = dipas.filter((d) => d.sumberDana === 'HIBAH').reduce((a, b) => a + b.realization, 0);

  const totalPaguLra = dipas.reduce((a, b) => a + b.paguAkhir, 0);
  const totalRealLra = dipas.reduce((a, b) => a + b.realization, 0);

  const years = appData.years.length ? appData.years.map((y) => y.tahun) : ['2027'];
  const uniqueAccounts = Array.from(new Map(appData.dipa.map((d) => [d.code, d])).values());
  const selectedMonthLabel = activePeriodLabel;
  const activeFilterCount = [
    lapTahun !== activeYear,
    periodeKey !== 'all',
    sumber !== 'all',
    program !== 'all',
    akun !== 'all',
  ].filter(Boolean).length;

  return (
    <section className="page-section space-y-4">
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm no-print">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#0b2447]">Laporan Keuangan</h2>
            <p className="text-xs text-slate-500">
              Filter laporan terpadu, ekspor Excel multi-sheet (.xlsx), dan cetak PDF resmi siap tanda tangan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowMobileFilter((v) => !v)}
              className="lg:hidden bg-slate-100 hover:bg-slate-200 text-[#0b2447] font-semibold py-2 px-3 rounded-lg text-xs inline-flex items-center gap-1.5 border border-slate-200 transition"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filter</span>
              {activeFilterCount > 0 && (
                <span className="px-1.5 py-0.2 rounded bg-[#0b2447] text-white text-[10px] font-bold">
                  {activeFilterCount}
                </span>
              )}
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showMobileFilter ? 'rotate-180' : ''}`} />
            </button>
            <button
              onClick={exportLaporanXlsx}
              className="bg-[#0e7457] hover:bg-[#0a5c45] text-white font-semibold py-2 px-3.5 rounded-lg text-xs inline-flex items-center gap-1.5 transition"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Excel (.xlsx)</span>
            </button>
            <button
              onClick={() => window.print()}
              className="bg-[#0b2447] hover:bg-[#123568] text-white font-semibold py-2 px-3.5 rounded-lg text-xs inline-flex items-center gap-1.5 transition"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak / PDF</span>
            </button>
          </div>
        </div>

        <div
          className={`${
            showMobileFilter ? 'grid' : 'hidden lg:grid'
          } mt-3 lg:mt-4 p-3.5 bg-slate-50 rounded-lg border border-slate-200 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 items-end text-xs`}
        >
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Tahun</label>
            <select
              value={lapTahun}
              onChange={(e) => setLapTahun(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
            >
              <option value="all">Semua Tahun</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Periode Tanggal / Bulan</label>
            <select
              value={periodeKey}
              onChange={(e) => {
                const next = e.target.value;
                setPeriodeKey(next);
                if (next === 'range' && !dateFrom && !dateTo) {
                  const def = getDefaultRangeForYear(effectiveYear);
                  setDateFrom(def.dateFrom);
                  setDateTo(def.dateTo);
                }
              }}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-semibold text-[#0b2447]"
            >
              <option value="all">Semua Periode</option>
              <option value="ytd">Sampai Bulan Ini</option>
              <option value="this_month">Bulan Ini</option>
              <option value="last_month">Bulan Lalu</option>
              <option value="range">Range Tanggal (Dari – Sampai)</option>
              <optgroup label="Per Bulan Spesifik">
                {MONTHS.map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Sumber Dana</label>
            <select
              value={sumber}
              onChange={(e) => setSumber(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
            >
              <option value="all">Semua</option>
              <option value="APBN">APBN</option>
              <option value="HIBAH">HIBAH</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Program PMK</label>
            <select
              value={program}
              onChange={(e) => setProgram(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-semibold"
            >
              <option value="all">Semua (WA &amp; CQ)</option>
              <option value="WA">WA - Dukungan Manajemen</option>
              <option value="CQ">CQ - Penyelenggaraan Pemilu</option>
            </select>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label className="block font-semibold text-slate-600 mb-1">Kode Akun</label>
            <select
              value={akun}
              onChange={(e) => setAkun(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
            >
              <option value="all">Semua Akun</option>
              {uniqueAccounts.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.code} - {d.description}
                </option>
              ))}
            </select>
          </div>
          {periodeKey === 'range' && (
            <div className="col-span-2 sm:col-span-3 lg:col-span-5 pt-2.5 border-t border-slate-200 flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[140px] max-w-[200px]">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Dari Tanggal</label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div className="flex-1 min-w-[140px] max-w-[200px]">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Sampai Tanggal</label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div className="text-[11px] text-slate-500 pb-1.5">
                Menampilkan <strong>{txs.length} transaksi</strong> ({formatRupiah(totalTxAmount)}) pada rentang terpilih.
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 9 Sub-tabs termasuk Register Pemeriksaan Kas & Laporan Verifikasi Bukti */}
      <div className="no-print flex overflow-x-auto no-scrollbar gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200 shadow-sm text-xs">
        {([
          ['lra', 'Realisasi Anggaran'],
          ['registerkas', 'Register Pemeriksaan Kas'],
          ['verifikasi', 'Laporan Verifikasi Bukti'],
          ['program', 'Per Program (WA vs CQ)'],
          ['sumber', 'Per Sumber Dana'],
          ['transaksi', 'Rincian Transaksi'],
          ['gu', 'Laporan GU'],
          ['hibah', 'Laporan Hibah'],
          ['posisikas', 'Posisi Kas & Rekening'],
        ] as const).map(([k, l]) => (
          <button
            key={k}
            onClick={() => setLapSub(k)}
            className={`simkas-subtab-btn shrink-0 px-3 py-2 ${
              lapSub === k
                ? 'simkas-subtab-btn-active font-semibold text-white'
                : 'font-medium text-slate-600 hover:bg-slate-100'
            }`}
          >
            {l}
          </button>
        ))}
      </div>

      {/* Dedicated Exact Official Templates (Register Kas & Laporan Verifikasi) */}
      {lapSub === 'registerkas' && (
        <RegisterPemeriksaanKasView
          appData={appData}
          activeYear={activeYear}
          onRefresh={onRefresh}
          showBanner={showBanner}
        />
      )}

      {lapSub === 'verifikasi' && (
        <LaporanVerifikasiBuktiView appData={appData} activeYear={activeYear} />
      )}

      {/* Printable Official Document Area (Standard Reports) */}
      {lapSub !== 'registerkas' && lapSub !== 'verifikasi' && (
      <div className="bg-white p-4 sm:p-6 rounded-xl border border-slate-200 shadow-sm text-xs overflow-x-auto print:border-0 print:shadow-none print:p-0">
        <PrintOfficialHeader
          satker={appData.satker}
          title={LAP_TITLES[lapSub]}
          subtitle={`TA ${effectiveYear === 'all' ? 'Semua Tahun' : effectiveYear} • Periode: ${selectedMonthLabel}`}
        />

        {lapSub === 'lra' && (
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
                <th className="py-2 px-3">Kode</th>
                <th className="py-2 px-3">Uraian</th>
                <th className="py-2 px-3">Program</th>
                <th className="py-2 px-3">Sumber</th>
                <th className="py-2 px-3 text-right">Pagu Akhir</th>
                <th className="py-2 px-3 text-right">Realisasi</th>
                <th className="py-2 px-3 text-right">Sisa</th>
                <th className="py-2 px-3 text-right">%</th>
              </tr>
            </thead>
            <tbody>
              {dipas.map((d) => {
                const pct = d.paguAkhir > 0 ? (d.realization / d.paguAkhir) * 100 : 0;
                return (
                  <tr key={d.id} className="border-b border-slate-100">
                    <td className="py-2 px-3 font-mono font-bold">{d.code}</td>
                    <td className="py-2 px-3">{d.description}</td>
                    <td className="py-2 px-3">{d.kodeProgram}</td>
                    <td className="py-2 px-3">{d.sumberDana}</td>
                    <td className="py-2 px-3 text-right font-semibold tabular-nums">{formatRupiah(d.paguAkhir)}</td>
                    <td className="py-2 px-3 text-right text-emerald-700 font-semibold tabular-nums">{formatRupiah(d.realization)}</td>
                    <td className="py-2 px-3 text-right font-bold tabular-nums">{formatRupiah(d.remaining)}</td>
                    <td className={`py-2 px-3 text-right font-bold tabular-nums ${pct >= 80 ? 'text-amber-700' : 'text-slate-600'}`}>
                      {pct.toFixed(1)}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 font-extrabold text-[#0b2447] border-t-2 border-slate-300">
                <td colSpan={4} className="py-2.5 px-3">TOTAL REALISASI ANGGARAN</td>
                <td className="py-2.5 px-3 text-right tabular-nums">{formatRupiah(totalPaguLra)}</td>
                <td className="py-2.5 px-3 text-right text-emerald-700 tabular-nums">{formatRupiah(totalRealLra)}</td>
                <td className="py-2.5 px-3 text-right tabular-nums">{formatRupiah(totalPaguLra - totalRealLra)}</td>
                <td className="py-2.5 px-3 text-right tabular-nums">
                  {totalPaguLra > 0 ? ((totalRealLra / totalPaguLra) * 100).toFixed(1) : '0.0'}%
                </td>
              </tr>
            </tfoot>
          </table>
        )}

        {lapSub === 'program' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
              <div className="font-bold text-[#0b2447]">076.01.WA — Dukungan Manajemen</div>
              <div>Pagu: <strong className="tabular-nums">{formatRupiah(paguWa)}</strong></div>
              <div>
                Realisasi: <strong className="text-emerald-700 tabular-nums">{formatRupiah(realWa)}</strong> (
                {paguWa > 0 ? ((realWa / paguWa) * 100).toFixed(1) : '0.0'}%)
              </div>
              <div>Sisa: <strong className="tabular-nums">{formatRupiah(paguWa - realWa)}</strong></div>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
              <div className="font-bold text-[#0d4a94]">076.01.CQ — Penyelenggaraan Pemilu</div>
              <div>Pagu: <strong className="tabular-nums">{formatRupiah(paguCq)}</strong></div>
              <div>
                Realisasi: <strong className="text-emerald-700 tabular-nums">{formatRupiah(realCq)}</strong> (
                {paguCq > 0 ? ((realCq / paguCq) * 100).toFixed(1) : '0.0'}%)
              </div>
              <div>Sisa: <strong className="tabular-nums">{formatRupiah(paguCq - realCq)}</strong></div>
            </div>
          </div>
        )}

        {lapSub === 'sumber' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
              <div className="font-bold text-[#0b2447]">APBN — Rupiah Murni (01)</div>
              <div>Total Pagu: <strong className="tabular-nums">{formatRupiah(paguApbn)}</strong></div>
              <div>
                Realisasi: <strong className="text-emerald-700 tabular-nums">{formatRupiah(realApbn)}</strong> (
                {paguApbn > 0 ? ((realApbn / paguApbn) * 100).toFixed(1) : '0.0'}%)
              </div>
              <div>Sisa Pagu: <strong className="tabular-nums">{formatRupiah(paguApbn - realApbn)}</strong></div>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 bg-emerald-50/40 space-y-1.5">
              <div className="font-bold text-emerald-800">HIBAH — Hibah Langsung Dalam Negeri (04)</div>
              <div>Total Pagu: <strong className="tabular-nums">{formatRupiah(paguHibah)}</strong></div>
              <div>
                Realisasi: <strong className="text-emerald-700 tabular-nums">{formatRupiah(realHibah)}</strong> (
                {paguHibah > 0 ? ((realHibah / paguHibah) * 100).toFixed(1) : '0.0'}%)
              </div>
              <div>Sisa Pagu: <strong className="tabular-nums">{formatRupiah(paguHibah - realHibah)}</strong></div>
            </div>
          </div>
        )}

        {lapSub === 'transaksi' && (
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
                <th className="py-2 px-3">Tanggal</th>
                <th className="py-2 px-3">No. BKU</th>
                <th className="py-2 px-3">Akun</th>
                <th className="py-2 px-3">Uraian</th>
                <th className="py-2 px-3">Sumber</th>
                <th className="py-2 px-3 text-right">Nilai</th>
              </tr>
            </thead>
            <tbody>
              {txs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    Tidak ada rincian transaksi.
                  </td>
                </tr>
              ) : (
                txs.map((t) => (
                  <tr key={t.id} className="border-b border-slate-100">
                    <td className="py-2 px-3">{t.bkuDate}</td>
                    <td className="py-2 px-3 font-mono font-bold">{t.bkuNo}</td>
                    <td className="py-2 px-3 font-mono">{t.accountCode}</td>
                    <td className="py-2 px-3">{t.description}</td>
                    <td className="py-2 px-3">{t.sumberDana}</td>
                    <td className="py-2 px-3 text-right font-bold tabular-nums">{formatRupiah(t.amount)}</td>
                  </tr>
                ))
              )}
            </tbody>
            {txs.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100 font-extrabold text-[#0b2447] border-t-2 border-slate-300">
                  <td colSpan={5} className="py-2.5 px-3">
                    TOTAL TRANSAKSI ({txs.length} transaksi • {selectedMonthLabel})
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{formatRupiah(totalTxAmount)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        )}

        {lapSub === 'gu' && (
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
                <th className="py-2 px-3">No. GU</th>
                <th className="py-2 px-3">Tanggal</th>
                <th className="py-2 px-3">Siklus</th>
                <th className="py-2 px-3 text-right">Nilai WA</th>
                <th className="py-2 px-3 text-right">Nilai CQ</th>
                <th className="py-2 px-3 text-right">Total Nilai</th>
                <th className="py-2 px-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {gus.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400">
                    Belum ada laporan GU.
                  </td>
                </tr>
              ) : (
                gus.map((g) => (
                  <tr key={g.id} className="border-b border-slate-100">
                    <td className="py-2 px-3 font-mono font-bold text-[#0b2447]">{g.noGu}</td>
                    <td className="py-2 px-3">{g.tanggalBuat}</td>
                    <td className="py-2 px-3">Siklus {g.siklusKe}</td>
                    <td className="py-2 px-3 text-right tabular-nums">{formatRupiah(g.nilaiWa)}</td>
                    <td className="py-2 px-3 text-right tabular-nums">{formatRupiah(g.nilaiCq)}</td>
                    <td className="py-2 px-3 text-right font-bold tabular-nums">{formatRupiah(g.totalNilai)}</td>
                    <td className="py-2 px-3">{g.status}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {lapSub === 'hibah' && (
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
                <th className="py-2 px-3">No. SPHL</th>
                <th className="py-2 px-3">Tanggal</th>
                <th className="py-2 px-3">Rekening</th>
                <th className="py-2 px-3">Nama Hibah</th>
                <th className="py-2 px-3">Transaksi</th>
                <th className="py-2 px-3 text-right">Total Nilai</th>
                <th className="py-2 px-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {sphls.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400">
                    Belum ada laporan SP2HL / Hibah.
                  </td>
                </tr>
              ) : (
                sphls.map((s) => (
                  <tr key={s.id} className="border-b border-slate-100">
                    <td className="py-2 px-3 font-mono font-bold text-[#0b2447]">{s.noSphl}</td>
                    <td className="py-2 px-3">{s.tanggalBuat}</td>
                    <td className="py-2 px-3 font-mono">{s.noRekening}</td>
                    <td className="py-2 px-3">{s.namaHibah}</td>
                    <td className="py-2 px-3">{s.jumlahTransaksi} tx</td>
                    <td className="py-2 px-3 text-right font-bold tabular-nums">{formatRupiah(s.totalNilai)}</td>
                    <td className="py-2 px-3">{s.status}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {lapSub === 'posisikas' && (
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
                <th className="py-2 px-3">No. Rekening</th>
                <th className="py-2 px-3">Bank</th>
                <th className="py-2 px-3">Nama Rekening</th>
                <th className="py-2 px-3">Sumber</th>
                <th className="py-2 px-3 text-right">Saldo Awal</th>
                <th className="py-2 px-3 text-right">Mutasi Net</th>
                <th className="py-2 px-3 text-right">Saldo Akhir</th>
              </tr>
            </thead>
            <tbody>
              {appData.accountsBank.map((r) => (
                <tr key={r.id} className="border-b border-slate-100">
                  <td className="py-2 px-3 font-mono font-bold">{r.noRekening}</td>
                  <td className="py-2 px-3">{r.namaBank}</td>
                  <td className="py-2 px-3">{r.namaRekening}</td>
                  <td className="py-2 px-3">{r.sumberDana}</td>
                  <td className="py-2 px-3 text-right tabular-nums">{formatRupiah(r.saldoAwal)}</td>
                  <td className="py-2 px-3 text-right tabular-nums">{formatRupiah(r.mutasiNet)}</td>
                  <td className="py-2 px-3 text-right font-bold text-emerald-700 tabular-nums">{formatRupiah(r.saldoAkhir)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <PrintSignatureBlock satker={appData.satker} showKpa={true} />
      </div>
      )}
    </section>
  );
}
