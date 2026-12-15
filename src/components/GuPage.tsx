'use client';

import { useState } from 'react';
import { CheckCircle, FileSpreadsheet, Plus, PlusCircle, Trash2 } from 'lucide-react';
import { formatRupiah } from '@/lib/format';
import { downloadExcelWorkbook } from '@/lib/excel';
import type { AppDataPayload } from '@/lib/types';

interface Props {
  appData: AppDataPayload;
  activeYear: string;
  onRefresh: () => void;
  showBanner: (type: 'success' | 'warning' | 'error', title: string, msg: string) => void;
  onQuickInputApbn?: () => void;
}

export function GuPage({ appData, activeYear, onRefresh, showBanner, onQuickInputApbn }: Props) {
  const [sub, setSub] = useState<'daftar' | 'rekap'>('daftar');
  const [noGu, setNoGu] = useState('GU-01');
  const [siklusKe, setSiklusKe] = useState('1');
  const [keterangan, setKeterangan] = useState('');
  const [monitorGuNo, setMonitorGuNo] = useState<string>('');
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

  const totalNilaiGu = gus.reduce((acc, g) => acc + g.totalNilai, 0);
  const totalWaGu = gus.reduce((acc, g) => acc + g.nilaiWa, 0);
  const totalCqGu = gus.reduce((acc, g) => acc + g.nilaiCq, 0);
  const totalUnassigned = unassignedApbn.reduce((acc, t) => acc + t.amount, 0);

  const yearRecord = appData.years.find((y) => String(y.tahun) === String(activeYear));
  const batasSekaliGu = yearRecord?.batasSekaliGu || 0;

  const activeMonitorGu =
    gus.find((g) => g.noGu === monitorGuNo) ||
    gus.find((g) => g.status !== 'Disahkan SAKTI' && g.status !== 'SP2D Cair') ||
    gus[gus.length - 1] ||
    null;

  const monitorPct =
    activeMonitorGu && batasSekaliGu > 0
      ? Math.min(100, (activeMonitorGu.totalNilai / batasSekaliGu) * 100)
      : 0;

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

  function exportGuXlsx() {
    const guTxs = appData.transactions.filter(
      (t) => String(t.tahun) === String(activeYear) && t.sumberDana === 'APBN' && Boolean(t.noGu)
    );
    downloadExcelWorkbook(`Rekap_Bahan_GU_TA_${activeYear}.xlsx`, [
      {
        name: 'Rekap Siklus GU',
        headers: [
          'No GU',
          'Tahun',
          'Tanggal',
          'Siklus Ke',
          'Program',
          'Jumlah Transaksi',
          'Nilai WA (Rp)',
          'Nilai CQ (Rp)',
          'Total Nilai (Rp)',
          'Status',
          'Keterangan',
        ],
        rows: gus.map((g) => [
          g.noGu,
          g.tahun,
          g.tanggalBuat,
          g.siklusKe,
          g.kodeProgram,
          g.jumlahTransaksi,
          g.nilaiWa,
          g.nilaiCq,
          g.totalNilai,
          g.status,
          g.keterangan || '-',
        ]),
      },
      {
        name: 'Rincian Transaksi GU',
        headers: [
          'No GU',
          'Tanggal BKU',
          'No BKU',
          'Kode Akun',
          'Program',
          'Uraian Belanja',
          'Penerima',
          'Nilai (Rp)',
          'Pajak (Rp)',
          'Status Verifikasi',
        ],
        rows: guTxs.map((t) => [
          t.noGu,
          t.bkuDate,
          t.bkuNo,
          t.accountCode,
          t.kodeProgram,
          t.description,
          t.recipient,
          t.amount,
          t.pajak,
          t.statusVerifikasi,
        ]),
      },
    ]);
  }

  return (
    <section className="page-section space-y-5">
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-[#0f294a]">Ganti Uang Persediaan (GU)</h2>
          <p className="text-xs text-slate-500">
            Pengelompokan transaksi APBN ke GU-1, GU-2, dst. untuk bahan pengajuan ke SAKTI.
          </p>
        </div>
        <button
          onClick={exportGuXlsx}
          className="bg-[#0e7457] hover:bg-[#0a5c45] text-white text-xs font-semibold px-4 py-2 rounded-lg flex items-center space-x-1.5 transition"
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>Ekspor Bahan GU (.xlsx)</span>
        </button>
      </div>

      {/* Sub-tab bar matching original index.html */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white p-1.5 rounded-xl border border-slate-200 shadow-sm text-xs">
        <div className="flex overflow-x-auto no-scrollbar gap-1.5">
          <button
            onClick={() => setSub('daftar')}
            className={`simkas-subtab-btn shrink-0 px-3 py-2 ${
              sub === 'daftar'
                ? 'simkas-subtab-btn-active font-semibold text-white'
                : 'font-medium text-slate-600 hover:bg-sky-50'
            }`}
          >
            Daftar GU
          </button>
          <button
            onClick={() => setSub('rekap')}
            className={`simkas-subtab-btn shrink-0 px-3 py-2 ${
              sub === 'rekap'
                ? 'simkas-subtab-btn-active font-semibold text-white'
                : 'font-medium text-slate-600 hover:bg-sky-50'
            }`}
          >
            Rekapitulasi &amp; Ekspor GU
          </button>
        </div>
        {onQuickInputApbn && (
          <button
            onClick={onQuickInputApbn}
            className="w-full sm:w-auto justify-center bg-[#0d4a94] hover:bg-[#093975] text-white text-xs font-semibold px-4 py-2 rounded-lg flex items-center space-x-1.5 transition shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Input Transaksi APBN</span>
          </button>
        )}
      </div>

      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm text-xs space-y-5">
        {sub === 'daftar' ? (
          <>
            {/* Monitor Siklus GU Aktif Panel (matching original Apps Script) */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-sky-50/80 via-white to-blue-50/50 border border-sky-200/80 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="font-extrabold text-sm text-[#0f294a]">
                    Monitor Siklus GU Aktif (TA {activeYear})
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Batas sekali GU TA {activeYear}:{' '}
                    <strong className="text-[#0f294a]">
                      {batasSekaliGu > 0 ? formatRupiah(batasSekaliGu) : 'Rp 0 (Belum Ditetapkan — Atur di Master Tahun)'}
                    </strong>
                  </p>
                </div>
                {gus.length > 0 && (
                  <select
                    value={activeMonitorGu?.noGu || ''}
                    onChange={(e) => setMonitorGuNo(e.target.value)}
                    className="px-3 py-1.5 bg-white border border-sky-200 rounded-xl font-semibold text-[#0f294a]"
                  >
                    {gus.map((g) => (
                      <option key={g.id} value={g.noGu}>
                        {g.noGu} (Siklus {g.siklusKe} • {g.status})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {activeMonitorGu ? (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span>
                      Akumulasi <strong>{activeMonitorGu.noGu}</strong>:{' '}
                      <strong className="text-[#0f294a]">{formatRupiah(activeMonitorGu.totalNilai)}</strong> (
                      {activeMonitorGu.jumlahTransaksi} transaksi)
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                      {batasSekaliGu > 0 ? `${monitorPct.toFixed(1)}% dari Batas GU` : activeMonitorGu.status}
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-[#0f294a] to-sky-500 h-2.5 rounded-full transition-all"
                      style={{ width: `${batasSekaliGu > 0 ? monitorPct : activeMonitorGu.totalNilai > 0 ? 100 : 0}%` }}
                    />
                  </div>
                  {activeMonitorGu.status !== 'Disahkan SAKTI' && activeMonitorGu.status !== 'SP2D Cair' && (
                    <div className="pt-1 flex justify-end">
                      <button
                        disabled={saving}
                        onClick={() => callGu({ action: 'approveAndNextCycle', noGu: activeMonitorGu.noGu })}
                        className="px-4 py-2 bg-[#0f294a] hover:bg-sky-900 text-white font-semibold rounded-xl shadow-sm inline-flex items-center space-x-1.5"
                      >
                        <CheckCircle className="w-4 h-4 text-emerald-300" />
                        <span>Tandai Disahkan SAKTI &amp; Buka Siklus GU Berikutnya</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-[11px] text-slate-500">
                  Belum ada siklus GU aktif pada TA {activeYear}. Buat siklus baru di bawah untuk mulai mengelompokkan transaksi APBN.
                </div>
              )}
            </div>

            {/* 3 Summary Tiles (matching original Apps Script) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-2xl bg-sky-50/80 border border-sky-100">
                <div className="text-slate-500">Jumlah Siklus UP / GU</div>
                <div className="text-base font-extrabold text-[#0f294a] mt-0.5">{gus.length} Siklus</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-100">
                <div className="text-slate-500">Total Akumulasi Pengajuan GU</div>
                <div className="text-base font-extrabold text-emerald-700 mt-0.5">{formatRupiah(totalNilaiGu)}</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-100">
                <div className="text-slate-500">Belanja APBN Belum Masuk GU</div>
                <div className="text-base font-extrabold text-amber-800 mt-0.5">
                  {formatRupiah(totalUnassigned)} ({unassignedApbn.length} tx)
                </div>
              </div>
            </div>

            {/* Create GU Form */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await callGu({
                  action: 'create',
                  noGu,
                  tahun: activeYear,
                  siklusKe: parseInt(siklusKe, 10) || 1,
                  keterangan,
                  sumberDana: 'APBN',
                });
                if (res?.ok) {
                  const nextNum = gus.length + 2;
                  setNoGu(`GU-${String(nextNum).padStart(2, '0')}`);
                  setSiklusKe(String(nextNum));
                  setKeterangan('');
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end p-4 bg-slate-50/80 border border-slate-200 rounded-2xl"
            >
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nomor GU *</label>
                <input
                  required
                  value={noGu}
                  onChange={(e) => setNoGu(e.target.value)}
                  className="w-full px-3 py-2 bg-white border rounded-lg font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Siklus Ke</label>
                <input
                  type="number"
                  min="1"
                  value={siklusKe}
                  onChange={(e) => setSiklusKe(e.target.value)}
                  className="w-full px-3 py-2 bg-white border rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Keterangan</label>
                <input
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                  placeholder="GUP Operasional Bulan..."
                  className="w-full px-3 py-2 bg-white border rounded-lg"
                />
              </div>
              <button
                disabled={saving}
                type="submit"
                className="bg-[#0f294a] hover:bg-sky-800 text-white font-semibold rounded-lg px-4 py-2 flex items-center justify-center space-x-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Buat Siklus GU</span>
              </button>
            </form>

            {/* 8-Column GU Table matching original */}
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-[#0f294a]">
                    <th className="py-2 px-3">No. GU &amp; Siklus</th>
                    <th className="py-2 px-3">Tanggal</th>
                    <th className="py-2 px-3">Program &amp; Rekening</th>
                    <th className="py-2 px-3">Rincian WA / CQ</th>
                    <th className="py-2 px-3 text-right">Total Nilai</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3">Keterangan</th>
                    <th className="py-2 px-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {gus.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-6 text-center text-slate-400">
                        Belum ada siklus GU untuk TA {activeYear}.
                      </td>
                    </tr>
                  ) : (
                    gus.map((g) => (
                      <tr key={g.id} className="border-b border-slate-100 hover:bg-sky-50/40">
                        <td className="py-2.5 px-3">
                          <div className="font-mono font-bold text-[#0f294a]">{g.noGu}</div>
                          <div className="text-[10px] text-slate-400">Siklus ke-{g.siklusKe} ({g.jumlahTransaksi} tx)</div>
                        </td>
                        <td className="py-2.5 px-3">{g.tanggalBuat}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-[#0f294a]">{g.kodeProgram}</div>
                          <div className="text-[10px] text-slate-400 font-mono">{g.noRekening || '-'}</div>
                        </td>
                        <td className="py-2.5 px-3 text-[11px]">
                          <div>WA: {formatRupiah(g.nilaiWa)}</div>
                          <div className="text-indigo-700">CQ: {formatRupiah(g.nilaiCq)}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-[#0f294a]">
                          {formatRupiah(g.totalNilai)}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              g.status === 'Disahkan SAKTI' || g.status === 'SP2D Cair'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {g.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">{g.keterangan || '-'}</td>
                        <td className="py-2.5 px-3 text-center whitespace-nowrap space-x-2">
                          {g.status !== 'Disahkan SAKTI' && g.status !== 'SP2D Cair' && (
                            <button
                              onClick={() => callGu({ action: 'approveAndNextCycle', noGu: g.noGu })}
                              className="text-emerald-700 hover:underline font-semibold inline-flex items-center"
                            >
                              <CheckCircle className="w-3.5 h-3.5 mr-0.5" />
                              Sahkan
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

            {unassignedApbn.length > 0 && (
              <div className="pt-4 border-t space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-[#0f294a]">
                    Transaksi APBN (UP/GUP) Belum Masuk Siklus GU ({unassignedApbn.length})
                  </h3>
                  <div className="flex items-center gap-2">
                    <select
                      value={selectedGu}
                      onChange={(e) => setSelectedGu(e.target.value)}
                      className="px-3 py-1.5 bg-sky-50 border rounded-lg font-semibold"
                    >
                      <option value="">-- Pilih Target GU --</option>
                      {gus
                        .filter((g) => g.status !== 'Disahkan SAKTI' && g.status !== 'SP2D Cair')
                        .map((g) => (
                          <option key={g.id} value={g.noGu}>
                            {g.noGu}
                          </option>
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
                    <label
                      key={t.id}
                      className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 hover:bg-sky-50/40 cursor-pointer"
                    >
                      <div className="flex items-center space-x-2.5">
                        <input
                          type="checkbox"
                          checked={selectedTxIds.includes(t.id)}
                          onChange={(e) =>
                            setSelectedTxIds((prev) =>
                              e.target.checked ? [...prev, t.id] : prev.filter((id) => id !== t.id)
                            )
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
          </>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-100">
                <div className="text-slate-500">Total Akumulasi GU ({gus.length} Siklus)</div>
                <div className="text-base font-extrabold text-[#0f294a] mt-0.5">{formatRupiah(totalNilaiGu)}</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-100">
                <div className="text-slate-500">Total Program WA (076.01.WA)</div>
                <div className="text-base font-extrabold text-[#0f294a] mt-0.5">{formatRupiah(totalWaGu)}</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-100">
                <div className="text-slate-500">Total Program CQ (076.01.CQ)</div>
                <div className="text-base font-extrabold text-indigo-700 mt-0.5">{formatRupiah(totalCqGu)}</div>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-[#0f294a]">
                    <th className="py-2 px-3">No. GU</th>
                    <th className="py-2 px-3">Siklus</th>
                    <th className="py-2 px-3">Tanggal</th>
                    <th className="py-2 px-3 text-right">Nilai WA</th>
                    <th className="py-2 px-3 text-right">Nilai CQ</th>
                    <th className="py-2 px-3 text-right">Total GU</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {gus.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-slate-400">
                        Belum ada data rekapitulasi GU.
                      </td>
                    </tr>
                  ) : (
                    gus.map((g) => (
                      <tr key={g.id} className="border-b border-slate-100">
                        <td className="py-2.5 px-3 font-mono font-bold text-[#0f294a]">{g.noGu}</td>
                        <td className="py-2.5 px-3">Siklus ke-{g.siklusKe}</td>
                        <td className="py-2.5 px-3">{g.tanggalBuat}</td>
                        <td className="py-2.5 px-3 text-right">{formatRupiah(g.nilaiWa)}</td>
                        <td className="py-2.5 px-3 text-right">{formatRupiah(g.nilaiCq)}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-[#0f294a]">
                          {formatRupiah(g.totalNilai)}
                        </td>
                        <td className="py-2.5 px-3">{g.status}</td>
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
