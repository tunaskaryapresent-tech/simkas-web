'use client';

import { useState } from 'react';
import { CheckCircle2, Lock, Unlock } from 'lucide-react';
import { formatRupiah } from '@/lib/format';
import type { AppDataPayload, SessionUser } from '@/lib/types';

interface Props {
  appData: AppDataPayload;
  activeYear: string;
  user: SessionUser;
  onRefresh: () => void;
  showBanner: (type: 'success' | 'warning' | 'error', title: string, msg: string) => void;
}

export function RekeningPage({ appData, activeYear, user, onRefresh, showBanner }: Props) {
  const [sub, setSub] = useState<'daftar' | 'mutasi'>('daftar');
  const [noRekening, setNoRekening] = useState(appData.accountsBank[0]?.noRekening || '');
  const [tanggal, setTanggal] = useState(`${activeYear}-01-15`);
  const [tipe, setTipe] = useState('Kredit');
  const [uraian, setUraian] = useState('');
  const [nominal, setNominal] = useState('');
  const [referensiBank, setReferensiBank] = useState('');
  const [periodToToggle, setPeriodToToggle] = useState(`${activeYear}-01`);
  const [saving, setSaving] = useState(false);

  const muts = appData.bankMutations.filter((m) => String(m.tahun) === String(activeYear));

  async function callMutasi(body: Record<string, unknown>) {
    setSaving(true);
    try {
      const res = await fetch('/api/bank-mutations', {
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
      return json;
    } finally {
      setSaving(false);
    }
  }

  async function togglePeriod() {
    const res = await fetch('/api/master', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggleClosedPeriod', periodKey: periodToToggle }),
    });
    const json = await res.json();
    if (json.ok) {
      showBanner('success', 'Periode Diperbarui', json.message);
      onRefresh();
    } else {
      showBanner('error', 'Ditolak', json.message);
    }
  }

  return (
    <section className="space-y-5">
      <div className="bg-white/95 p-5 rounded-3xl border border-slate-200/70 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-[#0f294a]">Manajemen Rekening Bank &amp; Rekonsiliasi</h2>
          <p className="text-xs text-slate-500">Pemantauan saldo rekening APBN &amp; Hibah, mutasi bank, dan tutup periode akuntansi.</p>
        </div>
        {user.role === 'Administrator' && (
          <div className="flex items-center gap-2 text-xs">
            <input type="month" value={periodToToggle} onChange={(e) => setPeriodToToggle(e.target.value)} className="px-2.5 py-1.5 bg-sky-50 border rounded-lg" />
            <button onClick={togglePeriod} className="px-3 py-1.5 bg-[#0f294a] text-white font-semibold rounded-lg inline-flex items-center space-x-1">
              {appData.closedPeriods.includes(periodToToggle) ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              <span>{appData.closedPeriods.includes(periodToToggle) ? 'Buka Periode' : 'Tutup Periode'}</span>
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5 bg-white/95 p-2 rounded-2xl border border-slate-200/70 shadow-sm text-xs">
        <button onClick={() => setSub('daftar')} className={`px-3 py-2 rounded-xl ${sub === 'daftar' ? 'font-semibold bg-gradient-to-r from-[#0f294a] to-[#1d4ed8] text-white' : 'font-medium text-slate-600 hover:bg-sky-50'}`}>
          Daftar &amp; Saldo Rekening
        </button>
        <button onClick={() => setSub('mutasi')} className={`px-3 py-2 rounded-xl ${sub === 'mutasi' ? 'font-semibold bg-gradient-to-r from-[#0f294a] to-[#1d4ed8] text-white' : 'font-medium text-slate-600 hover:bg-sky-50'}`}>
          Mutasi Bank &amp; Rekonsiliasi ({muts.length})
        </button>
      </div>

      <div className="bg-white/95 p-5 rounded-3xl border border-slate-200/70 shadow-sm text-xs">
        {sub === 'daftar' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {appData.accountsBank.map((r) => (
              <div key={r.id} className="p-4 rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-sky-50/40 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-[#0f294a]">{r.noRekening}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${r.sumberDana === 'HIBAH' ? 'bg-emerald-100 text-emerald-800' : 'bg-sky-100 text-[#0f294a]'}`}>
                    {r.sumberDana}
                  </span>
                </div>
                <div className="font-semibold text-slate-700">{r.namaBank} — {r.namaRekening}</div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t text-[11px]">
                  <div><div className="text-slate-400">Saldo Awal</div><div className="font-bold">{formatRupiah(r.saldoAwal)}</div></div>
                  <div><div className="text-slate-400">Mutasi Net</div><div className="font-bold text-sky-700">{formatRupiah(r.mutasiNet)}</div></div>
                  <div className="text-right"><div className="text-slate-400">Saldo Akhir</div><div className="font-extrabold text-emerald-700">{formatRupiah(r.saldoAkhir)}</div></div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await callMutasi({ action: 'save', tanggal, noRekening, tipe, uraian, nominal: parseFloat(nominal) || 0, referensiBank });
                if (res?.ok) { setUraian(''); setNominal(''); setReferensiBank(''); }
              }}
              className="grid grid-cols-1 sm:grid-cols-6 gap-2 p-4 bg-sky-50/60 border border-sky-200 rounded-2xl items-end"
            >
              <input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} className="px-2.5 py-2 bg-white border rounded-lg" />
              <select value={noRekening} onChange={(e) => setNoRekening(e.target.value)} className="px-2.5 py-2 bg-white border rounded-lg">
                {appData.accountsBank.map((r) => (
                  <option key={r.id} value={r.noRekening}>{r.noRekening}</option>
                ))}
              </select>
              <select value={tipe} onChange={(e) => setTipe(e.target.value)} className="px-2.5 py-2 bg-white border rounded-lg">
                <option value="Kredit">Kredit (Masuk)</option>
                <option value="Debit">Debit (Keluar)</option>
              </select>
              <input required value={uraian} onChange={(e) => setUraian(e.target.value)} placeholder="Uraian mutasi" className="px-2.5 py-2 bg-white border rounded-lg" />
              <input required type="number" min="1" value={nominal} onChange={(e) => setNominal(e.target.value)} placeholder="Nominal Rp" className="px-2.5 py-2 bg-white border rounded-lg font-bold" />
              <button disabled={saving} type="submit" className="bg-[#0f294a] text-white font-semibold rounded-lg py-2 px-3">Catat Mutasi</button>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-sky-50 text-[#0f294a]">
                    <th className="py-2 px-3">ID &amp; Tgl</th><th className="py-2 px-3">Rekening</th><th className="py-2 px-3">Tipe</th><th className="py-2 px-3">Uraian</th><th className="py-2 px-3 text-right">Nominal</th><th className="py-2 px-3">Status</th><th className="py-2 px-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {muts.length === 0 ? (
                    <tr><td colSpan={7} className="py-6 text-center text-slate-400">Belum ada mutasi bank tercatat.</td></tr>
                  ) : (
                    muts.map((m) => (
                      <tr key={m.id} className="border-b border-slate-100">
                        <td className="py-2.5 px-3 font-mono">{m.idMutasi}<div className="text-[10px] text-slate-400">{m.tanggal}</div></td>
                        <td className="py-2.5 px-3 font-mono">{m.noRekening}</td>
                        <td className="py-2.5 px-3">{m.tipe}</td>
                        <td className="py-2.5 px-3">{m.uraian}</td>
                        <td className="py-2.5 px-3 text-right font-bold">{formatRupiah(m.nominal)}</td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${m.statusRekonsiliasi === 'Cocok' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                            {m.statusRekonsiliasi}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {m.statusRekonsiliasi !== 'Cocok' && (
                            <button onClick={() => callMutasi({ action: 'reconcile', id: m.id, statusRekonsiliasi: 'Cocok' })} className="text-emerald-700 hover:underline font-semibold inline-flex items-center">
                              <CheckCircle2 className="w-3.5 h-3.5 mr-0.5" /> Cocokkan
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
