'use client';

import { useState } from 'react';
import { Send } from 'lucide-react';
import { formatRupiah } from '@/lib/format';
import type { AppDataPayload } from '@/lib/types';

interface Props {
  appData: AppDataPayload;
  activeYear: string;
  onRefresh: () => void;
  showBanner: (type: 'success' | 'warning' | 'error', title: string, msg: string) => void;
}

export function HibahPage({ appData, activeYear, onRefresh, showBanner }: Props) {
  const [sub, setSub] = useState<'transaksi' | 'sp2hl' | 'saldo'>('transaksi');
  const [saving, setSaving] = useState(false);

  const hibahTxs = appData.transactions.filter(
    (t) => String(t.tahun) === String(activeYear) && t.sumberDana === 'HIBAH'
  );
  const pendingHibah = hibahTxs.filter((t) => t.jenisTransaksi === 'Kas Keluar' && !t.noSphl);
  const sphls = appData.sphlList.filter((s) => String(s.tahun) === String(activeYear));
  const rekHibah = appData.accountsBank.filter((r) => r.sumberDana === 'HIBAH');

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
        onRefresh();
      } else {
        showBanner('error', 'Gagal', json.message);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-5">
      <div className="bg-white/95 p-5 rounded-3xl border border-slate-200/70 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-[#0f294a]">Penggunaan Dana Hibah (SP2HL / SPHL)</h2>
          <p className="text-xs text-slate-500">Catat transaksi hibah, ajukan SP2HL kapan saja, dan pantau saldo rekening hibah.</p>
        </div>
        {pendingHibah.length > 0 && (
          <button
            disabled={saving}
            onClick={() => callSphl({ action: 'submitBatch', tahun: activeYear })}
            className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-semibold px-4 py-2 rounded-full shadow-md flex items-center space-x-1.5"
          >
            <Send className="w-4 h-4" />
            <span>Ajukan SP2HL ({pendingHibah.length} Transaksi)</span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5 bg-white/95 p-2 rounded-2xl border border-slate-200/70 shadow-sm text-xs">
        <button onClick={() => setSub('transaksi')} className={`px-3 py-2 rounded-xl ${sub === 'transaksi' ? 'font-semibold bg-gradient-to-r from-[#0f294a] to-[#1d4ed8] text-white' : 'font-medium text-slate-600 hover:bg-sky-50'}`}>
          Transaksi &amp; Ajukan SP2HL ({hibahTxs.length})
        </button>
        <button onClick={() => setSub('sp2hl')} className={`px-3 py-2 rounded-xl ${sub === 'sp2hl' ? 'font-semibold bg-gradient-to-r from-[#0f294a] to-[#1d4ed8] text-white' : 'font-medium text-slate-600 hover:bg-sky-50'}`}>
          Daftar SP2HL / SPHL ({sphls.length})
        </button>
        <button onClick={() => setSub('saldo')} className={`px-3 py-2 rounded-xl ${sub === 'saldo' ? 'font-semibold bg-gradient-to-r from-[#0f294a] to-[#1d4ed8] text-white' : 'font-medium text-slate-600 hover:bg-sky-50'}`}>
          Saldo &amp; Rekening Hibah ({rekHibah.length})
        </button>
      </div>

      <div className="bg-white/95 p-5 rounded-3xl border border-slate-200/70 shadow-sm text-xs overflow-x-auto">
        {sub === 'transaksi' && (
          <table className="w-full text-left">
            <thead>
              <tr className="bg-sky-50 text-[#0f294a]">
                <th className="py-2 px-3">No. BKU</th><th className="py-2 px-3">Tanggal</th><th className="py-2 px-3">Akun</th><th className="py-2 px-3">Uraian</th><th className="py-2 px-3">No. SPHL</th><th className="py-2 px-3 text-right">Nilai</th>
              </tr>
            </thead>
            <tbody>
              {hibahTxs.length === 0 ? (
                <tr><td colSpan={6} className="py-6 text-center text-slate-400">Belum ada transaksi Dana Hibah pada TA {activeYear}.</td></tr>
              ) : (
                hibahTxs.map((t) => (
                  <tr key={t.id} className="border-b border-slate-100">
                    <td className="py-2.5 px-3 font-mono font-bold text-[#0f294a]">{t.bkuNo}</td>
                    <td className="py-2.5 px-3">{t.bkuDate}</td>
                    <td className="py-2.5 px-3 font-mono">{t.accountCode}</td>
                    <td className="py-2.5 px-3">{t.description}</td>
                    <td className="py-2.5 px-3">{t.noSphl || <span className="text-amber-700 font-semibold">Belum Diajukan</span>}</td>
                    <td className="py-2.5 px-3 text-right font-bold">{formatRupiah(t.amount)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {sub === 'sp2hl' && (
          <table className="w-full text-left">
            <thead>
              <tr className="bg-sky-50 text-[#0f294a]">
                <th className="py-2 px-3">No. SPHL</th><th className="py-2 px-3">Tanggal</th><th className="py-2 px-3">Rekening</th><th className="py-2 px-3">Transaksi</th><th className="py-2 px-3 text-right">Total Nilai</th><th className="py-2 px-3">Status</th><th className="py-2 px-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {sphls.length === 0 ? (
                <tr><td colSpan={7} className="py-6 text-center text-slate-400">Belum ada pengajuan SP2HL / SPHL.</td></tr>
              ) : (
                sphls.map((s) => (
                  <tr key={s.id} className="border-b border-slate-100">
                    <td className="py-2.5 px-3 font-mono font-bold text-[#0f294a]">{s.noSphl}</td>
                    <td className="py-2.5 px-3">{s.tanggalBuat}</td>
                    <td className="py-2.5 px-3">{s.noRekening}</td>
                    <td className="py-2.5 px-3">{s.jumlahTransaksi} tx</td>
                    <td className="py-2.5 px-3 text-right font-bold">{formatRupiah(s.totalNilai)}</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">{s.status}</span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {s.status !== 'Disahkan (SPHL Terbit)' && (
                        <button onClick={() => callSphl({ action: 'update', noSphl: s.noSphl, status: 'Disahkan (SPHL Terbit)' })} className="text-emerald-700 hover:underline font-semibold">
                          Tandai Disahkan
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {sub === 'saldo' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {rekHibah.map((r) => (
              <div key={r.id} className="p-4 rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50/50 to-white space-y-1.5">
                <div className="font-mono font-bold text-[#0f294a]">{r.noRekening}</div>
                <div className="font-semibold text-slate-700">{r.namaBank} — {r.namaRekening}</div>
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
