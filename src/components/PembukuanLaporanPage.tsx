'use client';

import { useState } from 'react';
import { downloadCsv, formatRupiah } from '@/lib/format';
import type { AppDataPayload } from '@/lib/types';

interface Props {
  mode: 'pembukuan' | 'laporan';
  appData: AppDataPayload;
  activeYear: string;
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

export function PembukuanLaporanPage({ mode, appData, activeYear }: Props) {
  const [bookSub, setBookSub] = useState<'bku' | 'pajak' | 'jurnal' | 'bukubesar'>('bku');
  const [lapSub, setLapSub] = useState<
    'lra' | 'program' | 'sumber' | 'transaksi' | 'gu' | 'hibah' | 'posisikas'
  >('lra');
  const [lapTahun, setLapTahun] = useState(activeYear);
  const [bulan, setBulan] = useState('all');
  const [sumber, setSumber] = useState('all');
  const [program, setProgram] = useState('all');
  const [akun, setAkun] = useState('all');

  const effectiveYear = mode === 'laporan' ? lapTahun : activeYear;

  const txs = appData.transactions.filter((t) => {
    if (effectiveYear !== 'all' && String(t.tahun) !== String(effectiveYear)) return false;
    if (bulan !== 'all' && t.bkuDate.substring(5, 7) !== bulan) return false;
    if (sumber !== 'all' && t.sumberDana !== sumber) return false;
    if (program !== 'all' && t.kodeProgram !== program) return false;
    if (akun !== 'all' && t.accountCode !== akun) return false;
    return true;
  });

  const dipas = appData.dipa.filter((d) => {
    if (effectiveYear !== 'all' && String(d.tahun) !== String(effectiveYear)) return false;
    if (sumber !== 'all' && d.sumberDana !== sumber) return false;
    if (program !== 'all' && d.kodeProgram !== program) return false;
    if (akun !== 'all' && d.code !== akun) return false;
    return true;
  });

  const gus = appData.guList.filter((g) => effectiveYear === 'all' || String(g.tahun) === String(effectiveYear));
  const sphls = appData.sphlList.filter((s) => effectiveYear === 'all' || String(s.tahun) === String(effectiveYear));

  function exportReport() {
    if (lapSub === 'lra') {
      downloadCsv(
        `LRA_SIMKAS_${effectiveYear}.csv`,
        ['Kode Akun', 'Uraian', 'Program', 'Sumber', 'Pagu Akhir', 'Realisasi', 'Sisa'],
        dipas.map((d) => [d.code, d.description, d.kodeProgram, d.sumberDana, d.paguAkhir, d.realization, d.remaining])
      );
    } else if (lapSub === 'gu') {
      downloadCsv(
        `Laporan_GU_SIMKAS_${effectiveYear}.csv`,
        ['No GU', 'Tanggal', 'Siklus', 'Program', 'Jumlah Tx', 'Nilai WA', 'Nilai CQ', 'Total Nilai', 'Status'],
        gus.map((g) => [g.noGu, g.tanggalBuat, g.siklusKe, g.kodeProgram, g.jumlahTransaksi, g.nilaiWa, g.nilaiCq, g.totalNilai, g.status])
      );
    } else if (lapSub === 'hibah') {
      downloadCsv(
        `Laporan_Hibah_SIMKAS_${effectiveYear}.csv`,
        ['No SPHL', 'Tanggal', 'Rekening', 'Nama Hibah', 'Tahap', 'Jumlah Tx', 'Total Nilai', 'Status'],
        sphls.map((s) => [s.noSphl, s.tanggalBuat, s.noRekening, s.namaHibah, s.tahapKe, s.jumlahTransaksi, s.totalNilai, s.status])
      );
    } else {
      downloadCsv(
        `Laporan_Transaksi_SIMKAS_${effectiveYear}.csv`,
        ['No BKU', 'Tanggal', 'Akun', 'Uraian', 'Program', 'Sumber', 'Jenis', 'Nilai', 'Pajak', 'Status'],
        txs.map((t) => [t.bkuNo, t.bkuDate, t.accountCode, t.description, t.kodeProgram, t.sumberDana, t.jenisTransaksi, t.amount, t.pajak, t.statusVerifikasi])
      );
    }
  }

  if (mode === 'pembukuan') {
    const taxTxs = txs.filter((t) => t.pajak > 0);
    let runningBalance = 0;

    return (
      <section className="page-section space-y-5">
        <div className="bg-white/95 p-5 rounded-3xl border border-slate-200/70 shadow-sm">
          <h2 className="text-lg font-extrabold text-[#0f294a]">Pembukuan &amp; Akuntansi</h2>
          <p className="text-xs text-slate-500">
            Buku Kas Umum, Buku Pembantu Pajak, Jurnal Umum, dan Buku Besar dengan pemetaan Akun Jurnal.
          </p>
        </div>

        <div className="flex overflow-x-auto no-scrollbar gap-1.5 bg-white/95 p-2 rounded-2xl border border-slate-200/70 shadow-sm text-xs">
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
                  : 'font-medium text-slate-600 hover:bg-sky-50'
              }`}
            >
              {l}
            </button>
          ))}
        </div>

        <div className="bg-white/95 p-5 sm:p-6 rounded-3xl border border-slate-200/70 shadow-sm text-xs overflow-x-auto">
          {bookSub === 'bku' && (
            <table className="w-full text-left">
              <thead>
                <tr className="text-[#0f294a]">
                  <th className="py-2 px-3">Tanggal</th>
                  <th className="py-2 px-3">No. BKU</th>
                  <th className="py-2 px-3">Uraian</th>
                  <th className="py-2 px-3 text-right">Debit (Masuk)</th>
                  <th className="py-2 px-3 text-right">Kredit (Keluar)</th>
                  <th className="py-2 px-3 text-right">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {txs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-400">
                      Belum ada catatan BKU pada TA {activeYear}.
                    </td>
                  </tr>
                ) : (
                  txs.map((t) => {
                    const debit = t.jenisTransaksi === 'Kas Masuk' ? t.amount : 0;
                    const kredit = t.jenisTransaksi === 'Kas Keluar' ? t.amount : 0;
                    runningBalance += debit - kredit;
                    return (
                      <tr key={t.id} className="border-b border-slate-100">
                        <td className="py-2.5 px-3">{t.bkuDate}</td>
                        <td className="py-2.5 px-3 font-mono font-bold text-[#0f294a]">{t.bkuNo}</td>
                        <td className="py-2.5 px-3">{t.description}</td>
                        <td className="py-2.5 px-3 text-right text-emerald-700 font-semibold">
                          {debit > 0 ? formatRupiah(debit) : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-right text-rose-700 font-semibold">
                          {kredit > 0 ? formatRupiah(kredit) : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold">{formatRupiah(runningBalance)}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {bookSub === 'pajak' && (
            <table className="w-full text-left">
              <thead>
                <tr className="text-[#0f294a]">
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
                      <td className="py-2.5 px-3 text-right">{formatRupiah(t.amount)}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-amber-700">{formatRupiah(t.pajak)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {(bookSub === 'jurnal' || bookSub === 'bukubesar') && (
            <table className="w-full text-left">
              <thead>
                <tr className="text-[#0f294a]">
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
                      <td className="py-2 px-3 font-semibold text-[#0f294a]">
                        {t.accountCode} — Beban {t.description}
                      </td>
                      <td className="py-2 px-3 text-right font-bold">{formatRupiah(t.amount)}</td>
                      <td className="py-2 px-3 text-right">-</td>
                    </tr>,
                    <tr key={`${t.id}-k`} className="border-b border-slate-200 bg-slate-50/50">
                      <td className="py-2 px-3" />
                      <td className="py-2 px-3" />
                      <td className="py-2 px-3 pl-8 text-slate-600">Kas di Bendahara ({t.noRekening})</td>
                      <td className="py-2 px-3 text-right">-</td>
                      <td className="py-2 px-3 text-right font-bold">{formatRupiah(t.amount)}</td>
                    </tr>,
                  ])
                )}
              </tbody>
            </table>
          )}
        </div>
      </section>
    );
  }

  // LAPORAN KEUANGAN (7 sub-tabs matching original index.html)
  const paguWa = dipas.filter((d) => d.kodeProgram === 'WA').reduce((a, b) => a + b.paguAkhir, 0);
  const realWa = dipas.filter((d) => d.kodeProgram === 'WA').reduce((a, b) => a + b.realization, 0);
  const paguCq = dipas.filter((d) => d.kodeProgram === 'CQ').reduce((a, b) => a + b.paguAkhir, 0);
  const realCq = dipas.filter((d) => d.kodeProgram === 'CQ').reduce((a, b) => a + b.realization, 0);

  const paguApbn = dipas.filter((d) => d.sumberDana === 'APBN').reduce((a, b) => a + b.paguAkhir, 0);
  const realApbn = dipas.filter((d) => d.sumberDana === 'APBN').reduce((a, b) => a + b.realization, 0);
  const paguHibah = dipas.filter((d) => d.sumberDana === 'HIBAH').reduce((a, b) => a + b.paguAkhir, 0);
  const realHibah = dipas.filter((d) => d.sumberDana === 'HIBAH').reduce((a, b) => a + b.realization, 0);

  const years = appData.years.length ? appData.years.map((y) => y.tahun) : ['2027'];
  const uniqueAccounts = Array.from(new Map(appData.dipa.map((d) => [d.code, d])).values());

  return (
    <section className="page-section space-y-5">
      <div className="bg-white/95 p-5 rounded-3xl border border-slate-200/70 shadow-sm no-print">
        <h2 className="text-lg font-extrabold text-[#0f294a]">Laporan Keuangan</h2>
        <p className="text-xs text-slate-500">
          Filter laporan terpadu berdasarkan tanggal transaksi, ekspor Excel (CSV), dan Cetak PDF.
        </p>
        <div className="mt-4 p-4 bg-gradient-to-r from-sky-50/80 to-blue-50/70 rounded-2xl border border-sky-200/70 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 items-end text-xs">
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Tahun</label>
            <select
              value={lapTahun}
              onChange={(e) => setLapTahun(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-sky-200 rounded-lg"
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
            <label className="block font-semibold text-slate-600 mb-1">Periode Bulan</label>
            <select
              value={bulan}
              onChange={(e) => setBulan(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-sky-200 rounded-lg"
            >
              <option value="all">Semua Bulan</option>
              {MONTHS.map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Sumber Dana</label>
            <select
              value={sumber}
              onChange={(e) => setSumber(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-sky-200 rounded-lg"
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
              className="w-full px-3 py-2 bg-white border border-sky-200 rounded-lg font-semibold"
            >
              <option value="all">Semua (WA &amp; CQ)</option>
              <option value="WA">WA - Dukungan Manajemen</option>
              <option value="CQ">CQ - Penyelenggaraan Pemilu</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Kode Akun</label>
            <select
              value={akun}
              onChange={(e) => setAkun(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-sky-200 rounded-lg"
            >
              <option value="all">Semua</option>
              {uniqueAccounts.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.code} - {d.description}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => setLapSub(lapSub)}
            className="bg-[#0f294a] hover:bg-sky-800 text-white font-semibold py-2 px-3 rounded-lg"
          >
            Tampilkan Laporan
          </button>
          <div className="flex space-x-1.5">
            <button
              onClick={exportReport}
              className="w-1/2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2 px-2 rounded-lg"
            >
              Excel
            </button>
            <button
              onClick={() => window.print()}
              className="w-1/2 bg-sky-600 hover:bg-sky-700 text-white font-semibold py-2 px-2 rounded-lg"
            >
              PDF
            </button>
          </div>
        </div>
      </div>

      {/* Exact 7 sub-tabs matching original index.html (horizontal scroll on mobile) */}
      <div className="no-print flex overflow-x-auto no-scrollbar gap-1.5 bg-white/95 p-2 rounded-2xl border border-slate-200/70 shadow-sm text-xs">
        {([
          ['lra', 'Realisasi Anggaran'],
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
                : 'font-medium text-slate-600 hover:bg-sky-50'
            }`}
          >
            {l}
          </button>
        ))}
      </div>

      <div className="bg-white/95 p-6 rounded-3xl border border-slate-200/70 shadow-sm text-xs overflow-x-auto">
        <div className="mb-4 pb-3 border-b">
          <div className="font-extrabold text-sm text-[#0f294a]">
            {appData.satker.name} (Kode Satker: {appData.satker.code})
          </div>
          <div className="text-slate-500">
            Tahun Anggaran {effectiveYear === 'all' ? 'Semua Tahun' : effectiveYear}
          </div>
        </div>

        {lapSub === 'lra' && (
          <table className="w-full text-left">
            <thead>
              <tr className="text-[#0f294a]">
                <th className="py-2 px-3">Kode</th>
                <th className="py-2 px-3">Uraian</th>
                <th className="py-2 px-3">Program</th>
                <th className="py-2 px-3">Sumber</th>
                <th className="py-2 px-3 text-right">Pagu Akhir</th>
                <th className="py-2 px-3 text-right">Realisasi</th>
                <th className="py-2 px-3 text-right">Sisa</th>
              </tr>
            </thead>
            <tbody>
              {dipas.map((d) => (
                <tr key={d.id} className="border-b border-slate-100">
                  <td className="py-2 px-3 font-mono font-bold">{d.code}</td>
                  <td className="py-2 px-3">{d.description}</td>
                  <td className="py-2 px-3">{d.kodeProgram}</td>
                  <td className="py-2 px-3">{d.sumberDana}</td>
                  <td className="py-2 px-3 text-right font-semibold">{formatRupiah(d.paguAkhir)}</td>
                  <td className="py-2 px-3 text-right text-emerald-700 font-semibold">{formatRupiah(d.realization)}</td>
                  <td className="py-2 px-3 text-right font-bold">{formatRupiah(d.remaining)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {lapSub === 'program' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl border bg-sky-50/40 space-y-1.5">
              <div className="font-bold text-[#0f294a]">076.01.WA — Dukungan Manajemen</div>
              <div>Pagu: <strong>{formatRupiah(paguWa)}</strong></div>
              <div>Realisasi: <strong className="text-emerald-700">{formatRupiah(realWa)}</strong> ({paguWa > 0 ? ((realWa / paguWa) * 100).toFixed(1) : '0.0'}%)</div>
              <div>Sisa: <strong>{formatRupiah(paguWa - realWa)}</strong></div>
            </div>
            <div className="p-4 rounded-2xl border bg-indigo-50/40 space-y-1.5">
              <div className="font-bold text-indigo-800">076.01.CQ — Penyelenggaraan Pemilu</div>
              <div>Pagu: <strong>{formatRupiah(paguCq)}</strong></div>
              <div>Realisasi: <strong className="text-emerald-700">{formatRupiah(realCq)}</strong> ({paguCq > 0 ? ((realCq / paguCq) * 100).toFixed(1) : '0.0'}%)</div>
              <div>Sisa: <strong>{formatRupiah(paguCq - realCq)}</strong></div>
            </div>
          </div>
        )}

        {lapSub === 'sumber' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl border bg-sky-50/40 space-y-1.5">
              <div className="font-bold text-[#0f294a]">APBN — Rupiah Murni (01)</div>
              <div>Total Pagu: <strong>{formatRupiah(paguApbn)}</strong></div>
              <div>Realisasi: <strong className="text-emerald-700">{formatRupiah(realApbn)}</strong> ({paguApbn > 0 ? ((realApbn / paguApbn) * 100).toFixed(1) : '0.0'}%)</div>
              <div>Sisa Pagu: <strong>{formatRupiah(paguApbn - realApbn)}</strong></div>
            </div>
            <div className="p-4 rounded-2xl border bg-emerald-50/40 space-y-1.5">
              <div className="font-bold text-emerald-800">HIBAH — Hibah Langsung Dalam Negeri (04)</div>
              <div>Total Pagu: <strong>{formatRupiah(paguHibah)}</strong></div>
              <div>Realisasi: <strong className="text-emerald-700">{formatRupiah(realHibah)}</strong> ({paguHibah > 0 ? ((realHibah / paguHibah) * 100).toFixed(1) : '0.0'}%)</div>
              <div>Sisa Pagu: <strong>{formatRupiah(paguHibah - realHibah)}</strong></div>
            </div>
          </div>
        )}

        {lapSub === 'transaksi' && (
          <table className="w-full text-left">
            <thead>
              <tr className="text-[#0f294a]">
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
                <tr><td colSpan={6} className="py-6 text-center text-slate-400">Tidak ada rincian transaksi.</td></tr>
              ) : (
                txs.map((t) => (
                  <tr key={t.id} className="border-b border-slate-100">
                    <td className="py-2 px-3">{t.bkuDate}</td>
                    <td className="py-2 px-3 font-mono font-bold">{t.bkuNo}</td>
                    <td className="py-2 px-3 font-mono">{t.accountCode}</td>
                    <td className="py-2 px-3">{t.description}</td>
                    <td className="py-2 px-3">{t.sumberDana}</td>
                    <td className="py-2 px-3 text-right font-bold">{formatRupiah(t.amount)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {lapSub === 'gu' && (
          <table className="w-full text-left">
            <thead>
              <tr className="text-[#0f294a]">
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
                <tr><td colSpan={7} className="py-6 text-center text-slate-400">Belum ada laporan GU.</td></tr>
              ) : (
                gus.map((g) => (
                  <tr key={g.id} className="border-b border-slate-100">
                    <td className="py-2 px-3 font-mono font-bold text-[#0f294a]">{g.noGu}</td>
                    <td className="py-2 px-3">{g.tanggalBuat}</td>
                    <td className="py-2 px-3">Siklus {g.siklusKe}</td>
                    <td className="py-2 px-3 text-right">{formatRupiah(g.nilaiWa)}</td>
                    <td className="py-2 px-3 text-right">{formatRupiah(g.nilaiCq)}</td>
                    <td className="py-2 px-3 text-right font-bold">{formatRupiah(g.totalNilai)}</td>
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
              <tr className="text-[#0f294a]">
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
                <tr><td colSpan={7} className="py-6 text-center text-slate-400">Belum ada laporan SP2HL / Hibah.</td></tr>
              ) : (
                sphls.map((s) => (
                  <tr key={s.id} className="border-b border-slate-100">
                    <td className="py-2 px-3 font-mono font-bold text-[#0f294a]">{s.noSphl}</td>
                    <td className="py-2 px-3">{s.tanggalBuat}</td>
                    <td className="py-2 px-3 font-mono">{s.noRekening}</td>
                    <td className="py-2 px-3">{s.namaHibah}</td>
                    <td className="py-2 px-3">{s.jumlahTransaksi} tx</td>
                    <td className="py-2 px-3 text-right font-bold">{formatRupiah(s.totalNilai)}</td>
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
              <tr className="text-[#0f294a]">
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
                  <td className="py-2 px-3 text-right">{formatRupiah(r.saldoAwal)}</td>
                  <td className="py-2 px-3 text-right">{formatRupiah(r.mutasiNet)}</td>
                  <td className="py-2 px-3 text-right font-bold text-emerald-700">{formatRupiah(r.saldoAkhir)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
