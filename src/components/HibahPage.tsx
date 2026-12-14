'use client';

import { useState } from 'react';
import { Paperclip, PlusCircle, Send } from 'lucide-react';
import { formatRupiah } from '@/lib/format';
import type { AppDataPayload } from '@/lib/types';

interface Props {
  appData: AppDataPayload;
  activeYear: string;
  onRefresh: () => void;
  showBanner: (type: 'success' | 'warning' | 'error', title: string, msg: string) => void;
  onQuickInputHibah?: () => void;
}

export function HibahPage({ appData, activeYear, onRefresh, showBanner, onQuickInputHibah }: Props) {
  const [sub, setSub] = useState<'transaksi' | 'sp2hl' | 'saldo'>('transaksi');
  const [statusFilter, setStatusFilter] = useState<'BELUM' | 'SUDAH' | 'ALL'>('BELUM');
  const [rekFilter, setRekFilter] = useState('ALL');
  const [catatanSp2hl, setCatatanSp2hl] = useState('');
  const [saving, setSaving] = useState(false);

  const hibahTxs = appData.transactions.filter(
    (t) => String(t.tahun) === String(activeYear) && t.sumberDana === 'HIBAH' && t.jenisTransaksi === 'Kas Keluar'
  );
  const pendingHibah = hibahTxs.filter((t) => !t.noSphl);
  const submittedHibah = hibahTxs.filter((t) => Boolean(t.noSphl));
  const sphls = appData.sphlList.filter((s) => String(s.tahun) === String(activeYear));
  const rekHibah = appData.accountsBank.filter((r) => r.sumberDana === 'HIBAH');

  const nextTahap = sphls.length + 1;
  const totalPending = pendingHibah.reduce((a, t) => a + t.amount, 0);
  const totalSubmitted = submittedHibah.reduce((a, t) => a + t.amount, 0);
  const totalHibah = hibahTxs.reduce((a, t) => a + t.amount, 0);

  const visibleTxs = hibahTxs.filter((t) => {
    if (statusFilter === 'BELUM' && t.noSphl) return false;
    if (statusFilter === 'SUDAH' && !t.noSphl) return false;
    if (rekFilter !== 'ALL' && t.noRekening !== rekFilter) return false;
    return true;
  });

  async function callSphl(body: Record<string, unknown>) {
    setSaving(true);
    try {
      const res = await fetch('/api/sphl', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (json.ok) {
        showBanner('success', 'Berhasil', json.message);
        setCatatanSp2hl('');
        onRefresh();
      } else {
        showBanner('error', 'Gagal', json.message);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="page-section space-y-5">
      <div className="bg-white/95 p-5 rounded-3xl border border-slate-200/70 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-[#0f294a]">Penggunaan Dana Hibah</h2>
          <p className="text-xs text-slate-500">
            Catat transaksi hibah, ajukan SP2HL kapan saja, dan pantau saldo rekening hibah.
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white/95 p-2 rounded-2xl border border-slate-200/70 shadow-sm text-xs">
        <div className="flex overflow-x-auto no-scrollbar gap-1.5">
          <button
            onClick={() => setSub('transaksi')}
            className={`simkas-subtab-btn shrink-0 px-3 py-2 ${
              sub === 'transaksi' ? 'simkas-subtab-btn-active font-semibold text-white' : 'font-medium text-slate-600 hover:bg-sky-50'
            }`}
          >
            Transaksi &amp; Ajukan SP2HL
          </button>
          <button
            onClick={() => setSub('sp2hl')}
            className={`simkas-subtab-btn shrink-0 px-3 py-2 ${
              sub === 'sp2hl' ? 'simkas-subtab-btn-active font-semibold text-white' : 'font-medium text-slate-600 hover:bg-sky-50'
            }`}
          >
            Daftar SP2HL / SPHL
          </button>
          <button
            onClick={() => setSub('saldo')}
            className={`simkas-subtab-btn shrink-0 px-3 py-2 ${
              sub === 'saldo' ? 'simkas-subtab-btn-active font-semibold text-white' : 'font-medium text-slate-600 hover:bg-sky-50'
            }`}
          >
            Saldo &amp; Rekening Hibah
          </button>
        </div>
        {onQuickInputHibah && (
          <button
            onClick={onQuickInputHibah}
            className="w-full sm:w-auto justify-center bg-gradient-to-r from-[#0f294a] to-[#1d4ed8] hover:from-[#163863] hover:to-[#2563eb] text-white text-xs font-semibold px-4 py-2 rounded-full shadow-md shadow-blue-900/20 flex items-center space-x-1.5 transition shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Input Transaksi Hibah</span>
          </button>
        )}
      </div>

      <div className="bg-white/95 p-5 sm:p-6 rounded-3xl border border-slate-200/70 shadow-sm text-xs space-y-4">
        {sub === 'transaksi' && (
          <>
            {/* 3 Summary Cards matching original Apps Script */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200">
                <div className="text-slate-500">Siap Diajukan SP2HL</div>
                <div className="text-base font-extrabold text-amber-800 mt-0.5">{formatRupiah(totalPending)}</div>
                <div className="text-[11px] text-slate-500">{pendingHibah.length} transaksi belum SP2HL</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200">
                <div className="text-slate-500">Sudah Masuk SP2HL</div>
                <div className="text-base font-extrabold text-emerald-700 mt-0.5">{formatRupiah(totalSubmitted)}</div>
                <div className="text-[11px] text-slate-500">{submittedHibah.length} transaksi sudah diajukan</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-sky-50/70 border border-sky-200">
                <div className="text-slate-500">Total Pengeluaran Hibah TA {activeYear}</div>
                <div className="text-base font-extrabold text-[#0f294a] mt-0.5">{formatRupiah(totalHibah)}</div>
                <div className="text-[11px] text-slate-500">{hibahTxs.length} transaksi tercatat</div>
              </div>
            </div>

            {/* Green-tinted Ajukan SP2HL Banner */}
            <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <div className="font-extrabold text-emerald-900 text-sm">Ajukan SP2HL ke-{nextTahap}</div>
                <div className="text-[11px] text-emerald-700">
                  {pendingHibah.length > 0
                    ? `${pendingHibah.length} transaksi hibah (${formatRupiah(totalPending)}) siap diajukan ke KPPN.`
                    : 'Belum ada transaksi hibah yang siap diajukan.'}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={catatanSp2hl}
                  onChange={(e) => setCatatanSp2hl(e.target.value)}
                  placeholder="Catatan SP2HL (opsional)"
                  className="px-3 py-2 bg-white border border-emerald-200 rounded-xl w-56"
                />
                <button
                  disabled={saving || pendingHibah.length === 0}
                  onClick={() =>
                    callSphl({
                      action: 'submitBatch',
                      tahun: activeYear,
                      noRekening: rekFilter !== 'ALL' ? rekFilter : '',
                      keterangan: catatanSp2hl,
                    })
                  }
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold rounded-xl inline-flex items-center space-x-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Ajukan SP2HL ke-{nextTahap}</span>
                </button>
              </div>
            </div>

            {/* Filter Pills + Rekening Dropdown */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setStatusFilter('BELUM')}
                  className={`px-3 py-1.5 rounded-xl font-semibold ${statusFilter === 'BELUM' ? 'bg-[#0f294a] text-white' : 'bg-sky-50 text-slate-600'}`}
                >
                  Belum SP2HL ({pendingHibah.length})
                </button>
                <button
                  onClick={() => setStatusFilter('SUDAH')}
                  className={`px-3 py-1.5 rounded-xl font-semibold ${statusFilter === 'SUDAH' ? 'bg-[#0f294a] text-white' : 'bg-sky-50 text-slate-600'}`}
                >
                  Sudah SP2HL ({submittedHibah.length})
                </button>
                <button
                  onClick={() => setStatusFilter('ALL')}
                  className={`px-3 py-1.5 rounded-xl font-semibold ${statusFilter === 'ALL' ? 'bg-[#0f294a] text-white' : 'bg-sky-50 text-slate-600'}`}
                >
                  Semua ({hibahTxs.length})
                </button>
              </div>
              <select
                value={rekFilter}
                onChange={(e) => setRekFilter(e.target.value)}
                className="px-3 py-1.5 bg-sky-50 border border-sky-200 rounded-xl font-semibold text-[#0f294a]"
              >
                <option value="ALL">Semua Rekening Hibah</option>
                {rekHibah.map((r) => (
                  <option key={r.id} value={r.noRekening}>
                    {r.noRekening} — {r.namaRekening}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-[#0f294a]">
                    <th className="py-2 px-3">No. Bukti &amp; Tgl</th>
                    <th className="py-2 px-3">Program, Akun &amp; Rekening</th>
                    <th className="py-2 px-3">Uraian &amp; Berkas</th>
                    <th className="py-2 px-3 text-right">Nilai</th>
                    <th className="py-2 px-3">Status SP2HL</th>
                    <th className="py-2 px-3">Dokumen</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleTxs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-400">
                        Belum ada transaksi Dana Hibah untuk filter ini pada TA {activeYear}.
                      </td>
                    </tr>
                  ) : (
                    visibleTxs.map((t) => {
                      const [docName, docUrl] = t.lampiran.includes('|') ? t.lampiran.split('|') : [t.lampiran, ''];
                      return (
                        <tr key={t.id} className="border-b border-slate-100">
                          <td className="py-2.5 px-3">
                            <div className="font-mono font-bold text-[#0f294a]">{t.bkuNo}</div>
                            <div className="text-[11px] text-slate-500">{t.bkuDate}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-mono font-semibold text-[#0f294a]">
                              [{t.kodeProgram}] {t.accountCode}
                            </div>
                            <div className="text-[10px] text-slate-500">{t.noRekening}</div>
                          </td>
                          <td className="py-2.5 px-3">{t.description}</td>
                          <td className="py-2.5 px-3 text-right font-bold">{formatRupiah(t.amount)}</td>
                          <td className="py-2.5 px-3">
                            {t.noSphl ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                                {t.noSphl}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800">
                                Belum SP2HL
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            {docName ? (
                              docUrl ? (
                                <a href={docUrl} target="_blank" rel="noreferrer" className="text-sky-600 hover:underline inline-flex items-center space-x-1">
                                  <Paperclip className="w-3 h-3" />
                                  <span>{docName}</span>
                                </a>
                              ) : (
                                docName
                              )
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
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

        {sub === 'sp2hl' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-[#0f294a]">
                  <th className="py-2 px-3">No. SPHL</th>
                  <th className="py-2 px-3">Tanggal</th>
                  <th className="py-2 px-3">Rekening</th>
                  <th className="py-2 px-3">Transaksi</th>
                  <th className="py-2 px-3 text-right">Total Nilai</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {sphls.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-400">
                      Belum ada pengajuan SP2HL / SPHL.
                    </td>
                  </tr>
                ) : (
                  sphls.map((s) => (
                    <tr key={s.id} className="border-b border-slate-100">
                      <td className="py-2.5 px-3 font-mono font-bold text-[#0f294a]">{s.noSphl}</td>
                      <td className="py-2.5 px-3">{s.tanggalBuat}</td>
                      <td className="py-2.5 px-3">{s.noRekening}</td>
                      <td className="py-2.5 px-3">{s.jumlahTransaksi} tx</td>
                      <td className="py-2.5 px-3 text-right font-bold">{formatRupiah(s.totalNilai)}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                          {s.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {s.status !== 'Disahkan (SPHL Terbit)' && (
                          <button
                            onClick={() => callSphl({ action: 'update', noSphl: s.noSphl, status: 'Disahkan (SPHL Terbit)' })}
                            className="text-emerald-700 hover:underline font-semibold"
                          >
                            Tandai Disahkan
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {sub === 'saldo' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {rekHibah.map((r) => (
              <div key={r.id} className="p-4 rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50/50 to-white space-y-1.5">
                <div className="font-mono font-bold text-[#0f294a]">{r.noRekening}</div>
                <div className="font-semibold text-slate-700">
                  {r.namaBank} — {r.namaRekening}
                </div>
                <div className="flex justify-between pt-2 border-t border-emerald-100">
                  <span className="text-slate-500">Saldo Awal: {formatRupiah(r.saldoAwal)}</span>
                  <span className="font-extrabold text-emerald-700">Saldo Akhir: {formatRupiah(r.saldoAkhir)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
