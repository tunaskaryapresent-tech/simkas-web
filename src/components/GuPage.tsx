'use client';

import { useState } from 'react';
import { CheckCircle, FileSpreadsheet, Plus, Trash2 } from 'lucide-react';
import { downloadCsv, formatRupiah } from '@/lib/format';
import type { AppDataPayload } from '@/lib/types';

interface Props {
  appData: AppDataPayload;
  activeYear: string;
  onRefresh: () => void;
  showBanner: (type: 'success' | 'warning' | 'error', title: string, msg: string) => void;
}

export function GuPage({ appData, activeYear, onRefresh, showBanner }: Props) {
  const [noGu, setNoGu] = useState(`GU-01`);
  const [siklusKe, setSiklusKe] = useState('1');
  const [keterangan, setKeterangan] = useState('');
  const [selectedGu, setSelectedGu] = useState<string>('');
  const [selectedTxIds, setSelectedTxIds] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);

  const gus = appData.guList.filter((g) => String(g.tahun) === String(activeYear));
  const unassignedApbn = appData.transactions.filter(
    (t) =>
      String(t.tahun) === String(activeYear) &&
      t.sumberDana === 'APBN' &&
      t.jenisTransaksi === 'Kas Keluar' &&
      t.mekanismeBayar === 'UP/GUP' &&
      !t.noGu
  );

  async function callGu(body: Record<string, unknown>) {
    setSaving(true);
    try {
      const res = await fetch('/api/gu', {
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

  function exportGuCsv() {
    const headers = ['No GU', 'Tahun', 'Tanggal', 'Siklus', 'Program', 'Jumlah Transaksi', 'Total Nilai (Rp)', 'Nilai WA', 'Nilai CQ', 'Status', 'Keterangan'];
    const rows = gus.map((g) => [g.noGu, g.tahun, g.tanggalBuat, g.siklusKe, g.kodeProgram, g.jumlahTransaksi, g.totalNilai, g.nilaiWa, g.nilaiCq, g.status, g.keterangan]);
    downloadCsv(`Rekap_GU_TA_${activeYear}.csv`, headers, rows);
  }

  return (
    <section className="space-y-5">
      <div className="bg-white/95 p-5 rounded-3xl border border-slate-200/70 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-[#0f294a]">Ganti Uang Persediaan (GU)</h2>
          <p className="text-xs text-slate-500">Pengelompokan transaksi APBN ke siklus GU untuk pengajuan ke SAKTI.</p>
        </div>
        <button
          onClick={exportGuCsv}
          className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-semibold px-4 py-2 rounded-full shadow-md flex items-center space-x-1.5"
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>Ekspor Bahan GU ke Excel (CSV)</span>
        </button>
      </div>

      {/* Form Buat GU Baru */}
      <div className="bg-white/95 p-5 rounded-3xl border border-slate-200/70 shadow-sm text-xs space-y-4">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await callGu({ action: 'create', noGu, tahun: activeYear, siklusKe: parseInt(siklusKe, 10) || 1, keterangan, sumberDana: 'APBN' });
            if (res?.ok) {
              const nextNum = gus.length + 2;
              setNoGu(`GU-${String(nextNum).padStart(2, '0')}`);
              setSiklusKe(String(nextNum));
              setKeterangan('');
            }
          }}
          className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end p-4 bg-sky-50/60 border border-sky-200 rounded-2xl"
        >
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Nomor GU *</label>
            <input required value={noGu} onChange={(e) => setNoGu(e.target.value)} className="w-full px-3 py-2 bg-white border rounded-lg font-mono font-bold" />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Siklus Ke</label>
            <input type="number" min="1" value={siklusKe} onChange={(e) => setSiklusKe(e.target.value)} className="w-full px-3 py-2 bg-white border rounded-lg" />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Keterangan</label>
            <input value={keterangan} onChange={(e) => setKeterangan(e.target.value)} placeholder="GUP Operasional Bulan..." className="w-full px-3 py-2 bg-white border rounded-lg" />
          </div>
          <button disabled={saving} type="submit" className="bg-[#0f294a] hover:bg-sky-800 text-white font-semibold rounded-lg px-4 py-2 flex items-center justify-center space-x-1.5">
            <Plus className="w-4 h-4" />
            <span>Buat Siklus GU</span>
          </button>
        </form>

        {/* Tabel Daftar GU */}
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-sky-50 text-[#0f294a]">
                <th className="py-2 px-3">No. GU</th>
                <th className="py-2 px-3">Tanggal</th>
                <th className="py-2 px-3">Transaksi</th>
                <th className="py-2 px-3 text-right">Total Nilai</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {gus.length === 0 ? (
                <tr><td colSpan={6} className="py-6 text-center text-slate-400">Belum ada siklus GU untuk TA {activeYear}.</td></tr>
              ) : (
                gus.map((g) => (
                  <tr key={g.id} className="border-b border-slate-100 hover:bg-sky-50/40">
                    <td className="py-2.5 px-3 font-mono font-bold text-[#0f294a]">{g.noGu}</td>
                    <td className="py-2.5 px-3">{g.tanggalBuat}</td>
                    <td className="py-2.5 px-3">{g.jumlahTransaksi} tx (WA: {formatRupiah(g.nilaiWa)} • CQ: {formatRupiah(g.nilaiCq)})</td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#0f294a]">{formatRupiah(g.totalNilai)}</td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${g.status === 'Disahkan SAKTI' || g.status === 'SP2D Cair' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                        {g.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center whitespace-nowrap space-x-2">
                      {g.status !== 'Disahkan SAKTI' && g.status !== 'SP2D Cair' && (
                        <button
                          onClick={() => callGu({ action: 'approveAndNextCycle', noGu: g.noGu })}
                          className="text-emerald-700 hover:underline font-semibold inline-flex items-center"
                        >
                          <CheckCircle className="w-3.5 h-3.5 mr-0.5" />
                          Sahkan SAKTI &amp; Buka Siklus Baru
                        </button>
                      )}
                      <button
                        onClick={() => callGu({ action: 'delete', noGu: g.noGu })}
                        className="text-red-600 hover:underline inline-flex items-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Assign Transaksi APBN ke GU */}
        {unassignedApbn.length > 0 && (
          <div className="pt-4 border-t space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-[#0f294a]">Transaksi APBN (UP/GUP) Belum Masuk Siklus GU ({unassignedApbn.length})</h3>
              <div className="flex items-center gap-2">
                <select value={selectedGu} onChange={(e) => setSelectedGu(e.target.value)} className="px-3 py-1.5 bg-sky-50 border rounded-lg font-semibold">
                  <option value="">-- Pilih Target GU --</option>
                  {gus.filter((g) => g.status !== 'Disahkan SAKTI' && g.status !== 'SP2D Cair').map((g) => (
                    <option key={g.id} value={g.noGu}>{g.noGu}</option>
                  ))}
                </select>
                <button
                  disabled={saving || !selectedGu || selectedTxIds.length === 0}
                  onClick={async () => {
                    const res = await callGu({ action: 'assign', noGu: selectedGu, txIds: selectedTxIds });
                    if (res?.ok) setSelectedTxIds([]);
                  }}
                  className="px-3.5 py-1.5 bg-[#0f294a] disabled:opacity-50 text-white font-semibold rounded-lg"
                >
                  Masukkan ({selectedTxIds.length}) ke GU
                </button>
              </div>
            </div>
            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              {unassignedApbn.map((t) => (
                <label key={t.id} className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 hover:bg-sky-50/40 cursor-pointer">
                  <div className="flex items-center space-x-2.5">
                    <input
                      type="checkbox"
                      checked={selectedTxIds.includes(t.id)}
                      onChange={(e) =>
                        setSelectedTxIds((prev) => (e.target.checked ? [...prev, t.id] : prev.filter((id) => id !== t.id)))
                      }
                    />
                    <span className="font-mono font-bold text-[#0f294a]">{t.bkuNo}</span>
                    <span>{t.description}</span>
                  </div>
                  <span className="font-bold">{formatRupiah(t.amount)}</span>
                </label>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
