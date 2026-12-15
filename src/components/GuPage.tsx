'use client';

import { useState } from 'react';
import {
  CheckCircle,
  CheckCircle2,
  FileSpreadsheet,
  Paperclip,
  Plus,
  PlusCircle,
  Printer,
  Trash2,
  Upload,
} from 'lucide-react';
import { formatRupiah } from '@/lib/format';
import { downloadExcelWorkbook } from '@/lib/excel';
import { KwitansiPrintModal, TransactionFormModal } from './TransactionModals';
import type { AppDataPayload, SessionUser, TransactionItem } from '@/lib/types';

interface Props {
  appData: AppDataPayload;
  activeYear: string;
  user: SessionUser;
  onRefresh: () => void;
  showBanner: (type: 'success' | 'warning' | 'error', title: string, msg: string) => void;
}

export function GuPage({ appData, activeYear, user, onRefresh, showBanner }: Props) {
  const [sub, setSub] = useState<'daftar' | 'belanja' | 'rekap'>('daftar');
  const [noGu, setNoGu] = useState('GU-01');
  const [siklusKe, setSiklusKe] = useState('1');
  const [keterangan, setKeterangan] = useState('');
  const [monitorGuNo, setMonitorGuNo] = useState<string>('');
  const [selectedGu, setSelectedGu] = useState<string>('');
  const [selectedTxIds, setSelectedTxIds] = useState<number[]>([]);
  const [searchTx, setSearchTx] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Modal Input / Edit Belanja APBN & Kwitansi
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editTx, setEditTx] = useState<TransactionItem | null>(null);
  const [printTx, setPrintTx] = useState<TransactionItem | null>(null);

  const canVerify = user.role === 'Administrator' || user.role === 'Verifikator' || user.role === 'Bendahara';

  const gus = appData.guList.filter((g) => String(g.tahun) === String(activeYear));
  const apbnTxs = appData.transactions.filter(
    (t) => String(t.tahun) === String(activeYear) && t.sumberDana === 'APBN'
  );
  const filteredApbnTxs = apbnTxs.filter((t) => {
    const q = searchTx.toLowerCase();
    if (!q) return true;
    return `${t.bkuNo} ${t.description} ${t.accountCode} ${t.recipient} ${t.noGu}`.toLowerCase().includes(q);
  });

  const unassignedApbn = apbnTxs.filter((t) => t.mekanismeBayar === 'UP/GUP' && !t.noGu);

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

  async function verifyTx(id: number, statusVerifikasi: string) {
    const res = await fetch('/api/transactions', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, statusVerifikasi }),
    });
    const json = await res.json();
    if (json.ok) {
      showBanner('success', 'Verifikasi', json.message);
      onRefresh();
    } else {
      showBanner('error', 'Gagal', json.message);
    }
  }

  async function deleteTx(id: number) {
    if (!confirm('Yakin ingin menghapus transaksi APBN ini?')) return;
    const res = await fetch(`/api/transactions?id=${id}`, { method: 'DELETE' });
    const json = await res.json();
    if (json.ok) {
      showBanner('success', 'Terhapus', json.message);
      onRefresh();
    } else {
      showBanner('error', 'Ditolak', json.message);
    }
  }

  async function handleQuickUpload(file: File, tx: TransactionItem) {
    setUploading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result || '');
          resolve(result.includes(',') ? result.split(',')[1] : result);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type,
          base64Data: base64,
          txId: tx.id,
          bkuNo: tx.bkuNo,
          sumberDana: 'APBN',
          tahun: activeYear,
        }),
      });
      const json = await res.json();
      if (json.ok) {
        showBanner('success', 'Upload Berhasil', json.message);
        onRefresh();
      } else {
        showBanner('error', 'Upload Gagal', json.message);
      }
    } finally {
      setUploading(false);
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
    <>
      <section className={`page-section space-y-4 ${printTx ? 'print:hidden' : ''}`}>
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#0b2447]">Ganti Uang Persediaan (GU) &amp; Belanja APBN</h2>
            <p className="text-xs text-slate-500">
              Catat belanja APBN (UP/GUP, LS, TUP), kelompokkan ke siklus GU-1, GU-2, dst., dan ekspor bahan SAKTI.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                setEditTx(null);
                setTxModalOpen(true);
              }}
              className="bg-[#0b2447] hover:bg-[#123568] text-white text-xs font-semibold px-3.5 py-2 rounded-lg flex items-center space-x-1.5 transition"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Input Belanja APBN</span>
            </button>
            <button
              onClick={exportGuXlsx}
              className="bg-[#0e7457] hover:bg-[#0a5c45] text-white text-xs font-semibold px-3.5 py-2 rounded-lg flex items-center space-x-1.5 transition"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Ekspor Bahan GU (.xlsx)</span>
            </button>
          </div>
        </div>

        {/* Sub-tab bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white p-1.5 rounded-xl border border-slate-200 shadow-sm text-xs">
          <div className="flex overflow-x-auto no-scrollbar gap-1.5">
            <button
              onClick={() => setSub('daftar')}
              className={`simkas-subtab-btn shrink-0 px-3 py-2 ${
                sub === 'daftar'
                  ? 'simkas-subtab-btn-active font-semibold text-white'
                  : 'font-medium text-slate-600 hover:bg-slate-100'
              }`}
            >
              Daftar GU ({gus.length})
            </button>
            <button
              onClick={() => setSub('belanja')}
              className={`simkas-subtab-btn shrink-0 px-3 py-2 ${
                sub === 'belanja'
                  ? 'simkas-subtab-btn-active font-semibold text-white'
                  : 'font-medium text-slate-600 hover:bg-slate-100'
              }`}
            >
              Daftar Belanja APBN ({apbnTxs.length})
            </button>
            <button
              onClick={() => setSub('rekap')}
              className={`simkas-subtab-btn shrink-0 px-3 py-2 ${
                sub === 'rekap'
                  ? 'simkas-subtab-btn-active font-semibold text-white'
                  : 'font-medium text-slate-600 hover:bg-slate-100'
              }`}
            >
              Rekapitulasi &amp; Ekspor GU
            </button>
          </div>
          {sub === 'belanja' && (
            <input
              value={searchTx}
              onChange={(e) => setSearchTx(e.target.value)}
              placeholder="Cari BKU / akun / uraian / GU..."
              className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs w-full sm:w-56 focus:outline-none focus:ring-2 focus:ring-[#0d4a94]/25"
            />
          )}
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm text-xs space-y-5">
          {sub === 'daftar' && (
            <>
              {/* Monitor Siklus GU Aktif Panel */}
              <div className="p-4 sm:p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="font-extrabold text-sm text-[#0b2447]">
                      Monitor Siklus GU Aktif (TA {activeYear})
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Batas sekali GU TA {activeYear}:{' '}
                      <strong className="text-[#0b2447]">
                        {batasSekaliGu > 0 ? formatRupiah(batasSekaliGu) : 'Rp 0 (Belum Ditetapkan — Atur di Master Tahun)'}
                      </strong>
                    </p>
                  </div>
                  {gus.length > 0 && (
                    <select
                      value={activeMonitorGu?.noGu || ''}
                      onChange={(e) => setMonitorGuNo(e.target.value)}
                      className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg font-semibold text-[#0b2447]"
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
                        <strong className="text-[#0b2447] tabular-nums">{formatRupiah(activeMonitorGu.totalNilai)}</strong> (
                        {activeMonitorGu.jumlahTransaksi} transaksi)
                      </span>
                      <span className="px-2.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                        {batasSekaliGu > 0 ? `${monitorPct.toFixed(1)}% dari Batas GU` : activeMonitorGu.status}
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="bg-[#0d4a94] h-2.5 rounded-full transition-all"
                        style={{ width: `${batasSekaliGu > 0 ? monitorPct : activeMonitorGu.totalNilai > 0 ? 100 : 0}%` }}
                      />
                    </div>
                    {activeMonitorGu.status !== 'Disahkan SAKTI' && activeMonitorGu.status !== 'SP2D Cair' && (
                      <div className="pt-1 flex justify-end">
                        <button
                          disabled={saving}
                          onClick={() => callGu({ action: 'approveAndNextCycle', noGu: activeMonitorGu.noGu })}
                          className="px-4 py-2 bg-[#0b2447] hover:bg-[#123568] text-white font-semibold rounded-lg shadow-sm inline-flex items-center space-x-1.5"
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

              {/* 3 Summary Tiles */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Jumlah Siklus UP / GU</div>
                  <div className="text-base font-extrabold text-[#0b2447] mt-0.5 tabular-nums">{gus.length} Siklus</div>
                </div>
                <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                  <div className="text-slate-500">Total Akumulasi Pengajuan GU</div>
                  <div className="text-base font-extrabold text-emerald-700 mt-0.5 tabular-nums">{formatRupiah(totalNilaiGu)}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200">
                  <div className="text-slate-500">Belanja APBN Belum Masuk GU</div>
                  <div className="text-base font-extrabold text-amber-800 mt-0.5 tabular-nums">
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
                className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end p-4 bg-slate-50 border border-slate-200 rounded-xl"
              >
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nomor GU *</label>
                  <input
                    required
                    value={noGu}
                    onChange={(e) => setNoGu(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Siklus Ke</label>
                  <input
                    type="number"
                    min="1"
                    value={siklusKe}
                    onChange={(e) => setSiklusKe(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Keterangan</label>
                  <input
                    value={keterangan}
                    onChange={(e) => setKeterangan(e.target.value)}
                    placeholder="GUP Operasional Bulan..."
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <button
                  disabled={saving}
                  type="submit"
                  className="bg-[#0b2447] hover:bg-[#123568] text-white font-semibold rounded-lg px-4 py-2 flex items-center justify-center space-x-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Buat Siklus GU</span>
                </button>
              </form>

              {/* 8-Column GU Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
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
                        <tr key={g.id} className="border-b border-slate-100 hover:bg-slate-50/80">
                          <td className="py-2.5 px-3">
                            <div className="font-mono font-bold text-[#0b2447]">{g.noGu}</div>
                            <div className="text-[10px] text-slate-400">Siklus ke-{g.siklusKe} ({g.jumlahTransaksi} tx)</div>
                          </td>
                          <td className="py-2.5 px-3">{g.tanggalBuat}</td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-[#0b2447]">{g.kodeProgram}</div>
                            <div className="text-[10px] text-slate-400 font-mono">{g.noRekening || '-'}</div>
                          </td>
                          <td className="py-2.5 px-3 text-[11px] tabular-nums">
                            <div>WA: {formatRupiah(g.nilaiWa)}</div>
                            <div className="text-[#0d4a94]">CQ: {formatRupiah(g.nilaiCq)}</div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-[#0b2447] tabular-nums">
                            {formatRupiah(g.totalNilai)}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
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
                              className="text-rose-600 hover:underline inline-flex items-center"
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
                    <h3 className="font-bold text-[#0b2447]">
                      Belanja APBN (UP/GUP) Belum Masuk Siklus GU ({unassignedApbn.length})
                    </h3>
                    <div className="flex items-center gap-2">
                      <select
                        value={selectedGu}
                        onChange={(e) => setSelectedGu(e.target.value)}
                        className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-semibold"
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
                        className="px-3.5 py-1.5 bg-[#0b2447] disabled:opacity-50 text-white font-semibold rounded-lg"
                      >
                        Masukkan ({selectedTxIds.length}) ke GU
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {unassignedApbn.map((t) => (
                      <label
                        key={t.id}
                        className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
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
                          <span className="font-mono font-bold text-[#0b2447]">{t.bkuNo}</span>
                          <span>{t.description}</span>
                        </div>
                        <span className="font-bold tabular-nums">{formatRupiah(t.amount)}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {sub === 'belanja' && (
            <div className="space-y-3">
              {/* Mobile Cards */}
              <div className="md:hidden space-y-2.5">
                {filteredApbnTxs.length === 0 ? (
                  <div className="py-8 text-center text-slate-400">
                    Belum ada transaksi belanja APBN pada TA {activeYear}. Klik &ldquo;Input Belanja APBN&rdquo; untuk mencatat.
                  </div>
                ) : (
                  filteredApbnTxs
                    .slice()
                    .reverse()
                    .map((t) => {
                      const [docName, docUrl] = t.lampiran.includes('|') ? t.lampiran.split('|') : [t.lampiran, ''];
                      return (
                        <div key={t.id} className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-mono font-bold text-[#0b2447] truncate">{t.bkuNo}</div>
                              <div className="text-[10px] text-slate-500">
                                {t.bkuDate} • Akun {t.accountCode} • {t.mekanismeBayar}
                              </div>
                            </div>
                            <div className="text-right shrink-0 tabular-nums">
                              <div className="font-bold text-[#0b2447]">{formatRupiah(t.amount)}</div>
                              {t.pajak > 0 && <div className="text-[10px] text-amber-700">Pajak: {formatRupiah(t.pajak)}</div>}
                            </div>
                          </div>
                          <div className="text-slate-700">{t.description}</div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#0b2447] text-white">
                              {t.kodeProgram}
                            </span>
                            {t.noGu && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-blue-50 text-[#0d4a94]">
                                {t.noGu}
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                t.statusVerifikasi === 'Terverifikasi'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {t.statusVerifikasi}
                            </span>
                            {docName && docUrl && (
                              <a href={docUrl} target="_blank" rel="noreferrer" className="text-[10px] text-[#0d4a94] underline inline-flex items-center gap-0.5">
                                <Paperclip className="w-3 h-3" />
                                {docName}
                              </a>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-100 text-[11px] font-semibold">
                            <label className="cursor-pointer text-emerald-700 inline-flex items-center gap-1">
                              <Upload className="w-3 h-3" />
                              <span>{uploading ? '...' : 'Berkas'}</span>
                              <input
                                type="file"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) handleQuickUpload(f, t);
                                }}
                              />
                            </label>
                            <button onClick={() => setPrintTx(t)} className="text-slate-700 inline-flex items-center gap-1">
                              <Printer className="w-3.5 h-3.5" />
                              Kwitansi
                            </button>
                            {canVerify && t.statusVerifikasi !== 'Terverifikasi' && (
                              <button onClick={() => verifyTx(t.id, 'Terverifikasi')} className="text-emerald-700">
                                Verif
                              </button>
                            )}
                            <button
                              onClick={() => {
                                setEditTx(t);
                                setTxModalOpen(true);
                              }}
                              className="text-[#0d4a94]"
                            >
                              Edit
                            </button>
                            <button onClick={() => deleteTx(t.id)} className="text-rose-600">
                              Hapus
                            </button>
                          </div>
                        </div>
                      );
                    })
                )}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
                      <th className="py-2.5 px-3">No. BKU &amp; Tgl</th>
                      <th className="py-2.5 px-3">Prog / Mekanisme</th>
                      <th className="py-2.5 px-3">Akun, Uraian &amp; Penerima</th>
                      <th className="py-2.5 px-3 text-right">Nilai &amp; Pajak</th>
                      <th className="py-2.5 px-3">No. GU</th>
                      <th className="py-2.5 px-3">Status &amp; Berkas</th>
                      <th className="py-2.5 px-3 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredApbnTxs.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-400">
                          Belum ada transaksi belanja APBN pada TA {activeYear}. Klik &ldquo;Input Belanja APBN&rdquo; untuk mencatat.
                        </td>
                      </tr>
                    ) : (
                      filteredApbnTxs
                        .slice()
                        .reverse()
                        .map((t) => {
                          const [docName, docUrl] = t.lampiran.includes('|') ? t.lampiran.split('|') : [t.lampiran, ''];
                          return (
                            <tr key={t.id} className="border-b border-slate-100 hover:bg-slate-50/80">
                              <td className="py-2.5 px-3">
                                <div className="font-mono font-bold text-[#0b2447]">{t.bkuNo}</div>
                                <div className="text-[11px] text-slate-500">{t.bkuDate}</div>
                              </td>
                              <td className="py-2.5 px-3 space-y-1">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    t.kodeProgram === 'CQ' ? 'bg-indigo-100 text-indigo-800' : 'bg-[#0b2447] text-white'
                                  }`}
                                >
                                  {t.kodeProgram}
                                </span>
                                <div className="text-[10px] text-slate-500">{t.mekanismeBayar}</div>
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="font-mono font-semibold text-[#0d4a94]">{t.accountCode}</div>
                                <div className="text-slate-700">{t.description}</div>
                                <div className="text-[10px] text-slate-400">
                                  {t.recipient && t.recipient !== '-' ? `Penerima: ${t.recipient} • ` : ''}
                                  Rek: {t.noRekening}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-right tabular-nums">
                                <div className="font-bold text-[#0b2447]">{formatRupiah(t.amount)}</div>
                                {t.pajak > 0 && <div className="text-[10px] text-amber-700">Pajak: {formatRupiah(t.pajak)}</div>}
                              </td>
                              <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">{t.noGu || '-'}</td>
                              <td className="py-2.5 px-3 space-y-1">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${
                                    t.statusVerifikasi === 'Terverifikasi'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : t.statusVerifikasi === 'Menunggu Verifikasi'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {t.statusVerifikasi}
                                </span>
                                {docName && (
                                  <div>
                                    {docUrl ? (
                                      <a
                                        href={docUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="text-[10px] text-[#0d4a94] hover:underline inline-flex items-center gap-1"
                                      >
                                        <Paperclip className="w-3 h-3" />
                                        <span className="truncate max-w-[110px]">{docName}</span>
                                      </a>
                                    ) : (
                                      <span className="text-[10px] text-slate-500">{docName}</span>
                                    )}
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-center whitespace-nowrap space-x-2">
                                <label
                                  className="cursor-pointer text-emerald-700 hover:underline inline-flex items-center"
                                  title="Upload Berkas Bukti"
                                >
                                  <Upload className="w-3.5 h-3.5 mr-0.5" />
                                  <span>{uploading ? '...' : 'Berkas'}</span>
                                  <input
                                    type="file"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) handleQuickUpload(f, t);
                                    }}
                                  />
                                </label>
                                <button
                                  onClick={() => setPrintTx(t)}
                                  className="text-slate-600 hover:text-[#0b2447] hover:underline inline-flex items-center"
                                  title="Cetak Kwitansi"
                                >
                                  <Printer className="w-3.5 h-3.5 mr-0.5" />
                                  Cetak
                                </button>
                                {canVerify && t.statusVerifikasi !== 'Terverifikasi' && (
                                  <button
                                    onClick={() => verifyTx(t.id, 'Terverifikasi')}
                                    className="text-emerald-700 hover:underline font-semibold inline-flex items-center"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5 mr-0.5" />
                                    Verif
                                  </button>
                                )}
                                <button
                                  onClick={() => {
                                    setEditTx(t);
                                    setTxModalOpen(true);
                                  }}
                                  className="text-[#0d4a94] hover:underline"
                                >
                                  Edit
                                </button>
                                <button onClick={() => deleteTx(t.id)} className="text-rose-600 hover:underline">
                                  Hapus
                                </button>
                              </td>
                            </tr>
                          );
                        })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {sub === 'rekap' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Total Akumulasi GU ({gus.length} Siklus)</div>
                  <div className="text-base font-extrabold text-[#0b2447] mt-0.5 tabular-nums">{formatRupiah(totalNilaiGu)}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200">
                  <div className="text-slate-500">Total Program WA (076.01.WA)</div>
                  <div className="text-base font-extrabold text-[#0b2447] mt-0.5 tabular-nums">{formatRupiah(totalWaGu)}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200">
                  <div className="text-slate-500">Total Program CQ (076.01.CQ)</div>
                  <div className="text-base font-extrabold text-indigo-800 mt-0.5 tabular-nums">{formatRupiah(totalCqGu)}</div>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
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
                          <td className="py-2.5 px-3 font-mono font-bold text-[#0b2447]">{g.noGu}</td>
                          <td className="py-2.5 px-3">Siklus ke-{g.siklusKe}</td>
                          <td className="py-2.5 px-3">{g.tanggalBuat}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums">{formatRupiah(g.nilaiWa)}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums">{formatRupiah(g.nilaiCq)}</td>
                          <td className="py-2.5 px-3 text-right font-bold text-[#0b2447] tabular-nums">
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

      <TransactionFormModal
        open={txModalOpen}
        sumberDana="APBN"
        editTx={editTx}
        appData={appData}
        activeYear={activeYear}
        onClose={() => {
          setTxModalOpen(false);
          setEditTx(null);
        }}
        onRefresh={onRefresh}
        showBanner={showBanner}
      />

      <KwitansiPrintModal tx={printTx} appData={appData} onClose={() => setPrintTx(null)} />
    </>
  );
}
