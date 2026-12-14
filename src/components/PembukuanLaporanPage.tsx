'use client';

import { useState } from 'react';
import { FileSpreadsheet, Printer } from 'lucide-react';
import { downloadCsv, formatRupiah } from '@/lib/format';
import type { AppDataPayload } from '@/lib/types';

interface Props {
  mode: 'pembukuan' | 'laporan';
  appData: AppDataPayload;
  activeYear: string;
}

export function PembukuanLaporanPage({ mode, appData, activeYear }: Props) {
  const [bookSub, setBookSub] = useState<'bku' | 'pajak' | 'jurnal' | 'bukubesar'>('bku');
  const [lapSub, setLapSub] = useState<'lra' | 'program' | 'sumber' | 'transaksi' | 'gu' | 'hibah' | 'posisikas'>('lra');
  const [bulan, setBulan] = useState('all');
  const [sumber, setSumber] = useState('all');
  const [program, setProgram] = useState('all');

  const txs = appData.transactions.filter((t) => {
    if (String(t.tahun) !== String(activeYear)) return false;
    if (bulan !== 'all' && t.bkuDate.substring(5, 7) !== bulan) return false;
    if (sumber !== 'all' && t.sumberDana !== sumber) return false;
    if (program !== 'all' && t.kodeProgram !== program) return false;
    return true;
  });

  const dipas = appData.dipa.filter((d) => {
    if (String(d.tahun) !== String(activeYear)) return false;
    if (sumber !== 'all' && d.sumberDana !== sumber) return false;
    if (program !== 'all' && d.kodeProgram !== program) return false;
    return true;
  });

  function exportReport() {
    if (lapSub === 'lra') {
      downloadCsv(
        `LRA_SIMKAS_${activeYear}.csv`,
        ['Kode Akun', 'Uraian', 'Program', 'Sumber', 'Pagu Akhir', 'Realisasi', 'Sisa'],
        dipas.map((d) => [d.code, d.description, d.kodeProgram, d.sumberDana, d.paguAkhir, d.realization, d.remaining])
      );
    } else {
      downloadCsv(
        `Laporan_Transaksi_SIMKAS_${activeYear}.csv`,
        ['No BKU', 'Tanggal', 'Akun', 'Uraian', 'Program', 'Sumber', 'Jenis', 'Nilai', 'Pajak', 'Status'],
        txs.map((t) => [t.bkuNo, t.bkuDate, t.accountCode, t.description, t.kodeProgram, t.sumberDana, t.jenisTransaksi, t.amount, t.pajak, t.statusVerifikasi])
      );
    }
  }

  if (mode === 'pembukuan') {
    const taxTxs = txs.filter((t) => t.pajak > 0);
    let runningBalance = 0;

    return (
      <section className="space-y-5">
        <div className="bg-white/95 p-5 rounded-3xl border border-slate-200/70 shadow-sm">
          <h2 className="text-lg font-extrabold text-[#0f294a]">Pembukuan &amp; Akuntansi (TA {activeYear})</h2>
          <p className="text-xs text-slate-500">Buku Kas Umum (BKU), Buku Pembantu Pajak, Jurnal Umum, dan Buku Besar.</p>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-white/95 p-2 rounded-2xl border border-slate-200/70 shadow-sm text-xs">
          {([['bku', 'Buku Kas Umum'], ['pajak', 'Buku Pembantu Pajak'], ['jurnal', 'Jurnal Umum'], ['bukubesar', 'Buku Besar']] as const).map(([k, l]) => (
            <button key={k} onClick={() => setBookSub(k)} className={`px-3 py-2 rounded-xl ${bookSub === k ? 'font-semibold bg-gradient-to-r from-[#0f294a] to-[#1d4ed8] text-white' : 'font-medium text-slate-600 hover:bg-sky-50'}`}>
              {l}
            </button>
          ))}
        </div>

        <div className="bg-white/95 p-5 rounded-3xl border border-slate-200/70 shadow-sm text-xs overflow-x-auto">
          {bookSub === 'bku' && (
            <table className="w-full text-left">
              <thead>
                <tr className="bg-sky-50 text-[#0f294a]">
                  <th className="py-2 px-3">Tanggal</th><th className="py-2 px-3">No. BKU</th><th className="py-2 px-3">Uraian</th><th className="py-2 px-3 text-right">Debit (Masuk)</th><th className="py-2 px-3 text-right">Kredit (Keluar)</th><th className="py-2 px-3 text-right">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {txs.length === 0 ? (
                  <tr><td colSpan={6} className="py-6 text-center text-slate-400">Belum ada catatan BKU pada TA {activeYear}.</td></tr>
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
                        <td className="py-2.5 px-3 text-right text-emerald-700 font-semibold">{debit > 0 ? formatRupiah(debit) : '-'}</td>
                        <td className="py-2.5 px-3 text-right text-rose-700 font-semibold">{kredit > 0 ? formatRupiah(kredit) : '-'}</td>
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
                <tr className="bg-sky-50 text-[#0f294a]">
                  <th className="py-2 px-3">Tanggal</th><th className="py-2 px-3">No. BKU</th><th className="py-2 px-3">Jenis Pajak</th><th className="py-2 px-3">Uraian</th><th className="py-2 px-3 text-right">Nilai Bruto</th><th className="py-2 px-3 text-right">Potongan Pajak</th>
                </tr>
              </thead>
              <tbody>
                {taxTxs.length === 0 ? (
                  <tr><td colSpan={6} className="py-6 text-center text-slate-400">Belum ada transaksi berpajak pada TA {activeYear}.</td></tr>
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
                <tr className="bg-sky-50 text-[#0f294a]">
                  <th className="py-2 px-3">Tanggal</th><th className="py-2 px-3">Referensi</th><th className="py-2 px-3">Akun Jurnal</th><th className="py-2 px-3 text-right">Debit</th><th className="py-2 px-3 text-right">Kredit</th>
                </tr>
              </thead>
              <tbody>
                {txs.length === 0 ? (
                  <tr><td colSpan={5} className="py-6 text-center text-slate-400">Belum ada jurnal pada TA {activeYear}.</td></tr>
                ) : (
                  txs.flatMap((t) => [
                    <tr key={`${t.id}-d`} className="border-b border-slate-50">
                      <td className="py-2 px-3">{t.bkuDate}</td>
                      <td className="py-2 px-3 font-mono">{t.bkuNo}</td>
                      <td className="py-2 px-3 font-semibold text-[#0f294a]">{t.accountCode} — Beban {t.description}</td>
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

  // LAPORAN KEUANGAN
  const paguWa = dipas.filter((d) => d.kodeProgram === 'WA').reduce((a, b) => a + b.paguAkhir, 0);
  const realWa = dipas.filter((d) => d.kodeProgram === 'WA').reduce((a, b) => a + b.realization, 0);
  const paguCq = dipas.filter((d) => d.kodeProgram === 'CQ').reduce((a, b) => a + b.paguAkhir, 0);
  const realCq = dipas.filter((d) => d.kodeProgram === 'CQ').reduce((a, b) => a + b.realization, 0);

  return (
    <section className="space-y-5">
      <div className="bg-white/95 p-5 rounded-3xl border border-slate-200/70 shadow-sm no-print space-y-4">
        <div>
          <h2 className="text-lg font-extrabold text-[#0f294a]">Laporan Keuangan — TA {activeYear}</h2>
          <p className="text-xs text-slate-500">Filter laporan terpadu, ekspor Excel (CSV), dan cetak PDF.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs items-end">
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Periode Bulan</label>
            <select value={bulan} onChange={(e) => setBulan(e.target.value)} className="w-full px-3 py-2 bg-sky-50/50 border rounded-lg">
              <option value="all">Semua Bulan</option>
              {['01','02','03','04','05','06','07','08','09','10','11','12'].map((m) => (
                <option key={m} value={m}>Bulan {m}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Sumber Dana</label>
            <select value={sumber} onChange={(e) => setSumber(e.target.value)} className="w-full px-3 py-2 bg-sky-50/50 border rounded-lg">
              <option value="all">Semua</option>
              <option value="APBN">APBN</option>
              <option value="HIBAH">HIBAH</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Program PMK</label>
            <select value={program} onChange={(e) => setProgram(e.target.value)} className="w-full px-3 py-2 bg-sky-50/50 border rounded-lg">
              <option value="all">Semua (WA &amp; CQ)</option>
              <option value="WA">WA - Dukungan Manajemen</option>
              <option value="CQ">CQ - Penyelenggaraan Pemilu</option>
            </select>
          </div>
          <button onClick={exportReport} className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2 px-3 rounded-lg flex items-center justify-center space-x-1.5">
            <FileSpreadsheet className="w-4 h-4" />
            <span>Ekspor Excel (CSV)</span>
          </button>
          <button onClick={() => window.print()} className="bg-sky-600 hover:bg-sky-700 text-white font-semibold py-2 px-3 rounded-lg flex items-center justify-center space-x-1.5">
            <Printer className="w-4 h-4" />
            <span>Cetak PDF</span>
          </button>
        </div>
      </div>

      <div className="no-print flex flex-wrap gap-1.5 bg-white/95 p-2 rounded-2xl border border-slate-200/70 shadow-sm text-xs">
        {([
          ['lra', 'Realisasi Anggaran'],
          ['program', 'Per Program (WA vs CQ)'],
          ['transaksi', 'Rincian Transaksi'],
          ['posisikas', 'Posisi Kas & Rekening'],
        ] as const).map(([k, l]) => (
          <button key={k} onClick={() => setLapSub(k)} className={`px-3 py-2 rounded-xl ${lapSub === k ? 'font-semibold bg-gradient-to-r from-[#0f294a] to-[#1d4ed8] text-white' : 'font-medium text-slate-600 hover:bg-sky-50'}`}>
            {l}
          </button>
        ))}
      </div>

      <div className="bg-white/95 p-6 rounded-3xl border border-slate-200/70 shadow-sm text-xs overflow-x-auto">
        <div className="mb-4 pb-3 border-b">
          <div className="font-extrabold text-sm text-[#0f294a]">{appData.satker.name} (Kode Satker: {appData.satker.code})</div>
          <div className="text-slate-500">Tahun Anggaran {activeYear}</div>
        </div>

        {lapSub === 'lra' && (
          <table className="w-full text-left">
            <thead>
              <tr className="bg-sky-50 text-[#0f294a]">
                <th className="py-2 px-3">Kode</th><th className="py-2 px-3">Uraian</th><th className="py-2 px-3">Program</th><th className="py-2 px-3">Sumber</th><th className="py-2 px-3 text-right">Pagu Akhir</th><th className="py-2 px-3 text-right">Realisasi</th><th className="py-2 px-3 text-right">Sisa</th>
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
            <div className="p-4 rounded-2xl border bg-sky-50/40 space-y-1">
              <div className="font-bold text-[#0f294a]">076.01.WA — Dukungan Manajemen</div>
              <div>Pagu: <strong>{formatRupiah(paguWa)}</strong></div>
              <div>Realisasi: <strong className="text-emerald-700">{formatRupiah(realWa)}</strong></div>
              <div>Sisa: <strong>{formatRupiah(paguWa - realWa)}</strong></div>
            </div>
            <div className="p-4 rounded-2xl border bg-indigo-50/40 space-y-1">
              <div className="font-bold text-indigo-800">076.01.CQ — Penyelenggaraan Pemilu</div>
              <div>Pagu: <strong>{formatRupiah(paguCq)}</strong></div>
              <div>Realisasi: <strong className="text-emerald-700">{formatRupiah(realCq)}</strong></div>
              <div>Sisa: <strong>{formatRupiah(paguCq - realCq)}</strong></div>
            </div>
          </div>
        )}

        {lapSub === 'transaksi' && (
          <table className="w-full text-left">
            <thead>
              <tr className="bg-sky-50 text-[#0f294a]">
                <th className="py-2 px-3">Tanggal</th><th className="py-2 px-3">No. BKU</th><th className="py-2 px-3">Akun</th><th className="py-2 px-3">Uraian</th><th className="py-2 px-3">Sumber</th><th className="py-2 px-3 text-right">Nilai</th>
              </tr>
            </thead>
            <tbody>
              {txs.map((t) => (
                <tr key={t.id} className="border-b border-slate-100">
                  <td className="py-2 px-3">{t.bkuDate}</td>
                  <td className="py-2 px-3 font-mono font-bold">{t.bkuNo}</td>
                  <td className="py-2 px-3 font-mono">{t.accountCode}</td>
                  <td className="py-2 px-3">{t.description}</td>
                  <td className="py-2 px-3">{t.sumberDana}</td>
                  <td className="py-2 px-3 text-right font-bold">{formatRupiah(t.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {lapSub === 'posisikas' && (
          <table className="w-full text-left">
            <thead>
              <tr className="bg-sky-50 text-[#0f294a]">
                <th className="py-2 px-3">No. Rekening</th><th className="py-2 px-3">Bank</th><th className="py-2 px-3">Nama Rekening</th><th className="py-2 px-3">Sumber</th><th className="py-2 px-3 text-right">Saldo Awal</th><th className="py-2 px-3 text-right">Mutasi Net</th><th className="py-2 px-3 text-right">Saldo Akhir</th>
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
