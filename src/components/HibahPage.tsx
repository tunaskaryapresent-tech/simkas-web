'use client';

import { useState } from 'react';
import { CheckCircle2, Paperclip, PlusCircle, Printer, Send, Upload } from 'lucide-react';
import { formatRupiah } from '@/lib/format';
import { matchesDateFilter, type DateFilterValue } from '@/lib/date-filter';
import { TransactionDateFilterBar } from './TransactionDateFilterBar';
import { KwitansiPrintModal, TransactionFormModal } from './TransactionModals';
import type { AppDataPayload, SessionUser, TransactionItem } from '@/lib/types';

interface Props {
  appData: AppDataPayload;
  activeYear: string;
  user: SessionUser;
  onRefresh: () => void;
  showBanner: (type: 'success' | 'warning' | 'error', title: string, msg: string) => void;
}

export function HibahPage({ appData, activeYear, user, onRefresh, showBanner }: Props) {
  const [sub, setSub] = useState<'transaksi' | 'sp2hl' | 'saldo'>('transaksi');
  const [statusFilter, setStatusFilter] = useState<'BELUM' | 'SUDAH' | 'ALL'>('BELUM');
  const [rekFilter, setRekFilter] = useState('ALL');
  const [searchTx, setSearchTx] = useState('');
  const [dateFilter, setDateFilter] = useState<DateFilterValue>({ mode: 'all', dateFrom: '', dateTo: '' });
  const [catatanSp2hl, setCatatanSp2hl] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Modal Input / Edit Belanja Hibah & Kwitansi
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editTx, setEditTx] = useState<TransactionItem | null>(null);
  const [printTx, setPrintTx] = useState<TransactionItem | null>(null);

  const canVerify = user.role === 'Administrator' || user.role === 'Verifikator' || user.role === 'Bendahara';

  const hibahTxs = appData.transactions.filter(
    (t) => String(t.tahun) === String(activeYear) && t.sumberDana === 'HIBAH'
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
    if (!matchesDateFilter(t.bkuDate, dateFilter, activeYear)) return false;
    const q = searchTx.trim().toLowerCase();
    if (q && !`${t.bkuNo} ${t.description} ${t.accountCode} ${t.recipient} ${t.noSphl}`.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });
  const visibleTxsTotal = visibleTxs.reduce((acc, t) => acc + t.amount, 0);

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
    if (!confirm('Yakin ingin menghapus transaksi Hibah ini?')) return;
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
          sumberDana: 'HIBAH',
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

  return (
    <>
      <section className={`page-section space-y-4 ${printTx ? 'print:hidden' : ''}`}>
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#0b2447]">Penggunaan Dana Hibah</h2>
            <p className="text-xs text-slate-500">
              Catat belanja hibah, kelola berkas &amp; kwitansi, ajukan SP2HL kapan saja, dan pantau saldo rekening hibah.
            </p>
          </div>
          <button
            onClick={() => {
              setEditTx(null);
              setTxModalOpen(true);
            }}
            className="w-full md:w-auto justify-center bg-[#0e7457] hover:bg-[#0a5c45] text-white text-xs font-semibold px-4 py-2 rounded-lg flex items-center space-x-1.5 transition shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Input Belanja Hibah</span>
          </button>
        </div>

        <div className="flex overflow-x-auto no-scrollbar gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200 shadow-sm text-xs">
          <button
            onClick={() => setSub('transaksi')}
            className={`simkas-subtab-btn shrink-0 px-3 py-2 ${
              sub === 'transaksi' ? 'simkas-subtab-btn-active font-semibold text-white' : 'font-medium text-slate-600 hover:bg-slate-100'
            }`}
          >
            Belanja &amp; Ajukan SP2HL ({hibahTxs.length})
          </button>
          <button
            onClick={() => setSub('sp2hl')}
            className={`simkas-subtab-btn shrink-0 px-3 py-2 ${
              sub === 'sp2hl' ? 'simkas-subtab-btn-active font-semibold text-white' : 'font-medium text-slate-600 hover:bg-slate-100'
            }`}
          >
            Daftar SP2HL / SPHL ({sphls.length})
          </button>
          <button
            onClick={() => setSub('saldo')}
            className={`simkas-subtab-btn shrink-0 px-3 py-2 ${
              sub === 'saldo' ? 'simkas-subtab-btn-active font-semibold text-white' : 'font-medium text-slate-600 hover:bg-slate-100'
            }`}
          >
            Saldo &amp; Rekening Hibah
          </button>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm text-xs space-y-4">
          {sub === 'transaksi' && (
            <>
              {/* 3 Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200">
                  <div className="text-slate-500">Siap Diajukan SP2HL</div>
                  <div className="text-base font-extrabold text-amber-800 mt-0.5 tabular-nums">{formatRupiah(totalPending)}</div>
                  <div className="text-[11px] text-slate-500">{pendingHibah.length} transaksi belum SP2HL</div>
                </div>
                <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                  <div className="text-slate-500">Sudah Masuk SP2HL</div>
                  <div className="text-base font-extrabold text-emerald-700 mt-0.5 tabular-nums">{formatRupiah(totalSubmitted)}</div>
                  <div className="text-[11px] text-slate-500">{submittedHibah.length} transaksi sudah diajukan</div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Total Pengeluaran Hibah TA {activeYear}</div>
                  <div className="text-base font-extrabold text-[#0b2447] mt-0.5 tabular-nums">{formatRupiah(totalHibah)}</div>
                  <div className="text-[11px] text-slate-500">{hibahTxs.length} transaksi tercatat</div>
                </div>
              </div>

              {/* Ajukan SP2HL Banner */}
              <div className="p-4 rounded-xl bg-emerald-50/80 border border-emerald-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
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
                    className="px-3 py-2 bg-white border border-emerald-200 rounded-lg w-full sm:w-56"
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
                    className="px-4 py-2 bg-[#0e7457] hover:bg-[#0a5c45] disabled:opacity-50 text-white font-semibold rounded-lg inline-flex items-center space-x-1.5"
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
                    className={`px-3 py-1.5 rounded-lg font-semibold ${statusFilter === 'BELUM' ? 'bg-[#0b2447] text-white' : 'bg-slate-100 text-slate-600'}`}
                  >
                    Belum SP2HL ({pendingHibah.length})
                  </button>
                  <button
                    onClick={() => setStatusFilter('SUDAH')}
                    className={`px-3 py-1.5 rounded-lg font-semibold ${statusFilter === 'SUDAH' ? 'bg-[#0b2447] text-white' : 'bg-slate-100 text-slate-600'}`}
                  >
                    Sudah SP2HL ({submittedHibah.length})
                  </button>
                  <button
                    onClick={() => setStatusFilter('ALL')}
                    className={`px-3 py-1.5 rounded-lg font-semibold ${statusFilter === 'ALL' ? 'bg-[#0b2447] text-white' : 'bg-slate-100 text-slate-600'}`}
                  >
                    Semua ({hibahTxs.length})
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={searchTx}
                    onChange={(e) => setSearchTx(e.target.value)}
                    placeholder="Cari BKU / akun / uraian..."
                    className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs w-full sm:w-48 focus:outline-none focus:ring-2 focus:ring-[#0d4a94]/25"
                  />
                  <select
                    value={rekFilter}
                    onChange={(e) => setRekFilter(e.target.value)}
                    className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-semibold text-[#0b2447]"
                  >
                    <option value="ALL">Semua Rekening Hibah</option>
                    {rekHibah.map((r) => (
                      <option key={r.id} value={r.noRekening}>
                        {r.noRekening} — {r.namaRekening}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <TransactionDateFilterBar
                value={dateFilter}
                onChange={setDateFilter}
                activeYear={activeYear}
                matchedCount={visibleTxs.length}
                matchedTotal={visibleTxsTotal}
              />

              {/* Mobile Cards */}
              <div className="md:hidden space-y-2.5">
                {visibleTxs.length === 0 ? (
                  <div className="py-6 text-center text-slate-400">
                    Belum ada transaksi Dana Hibah untuk filter ini pada TA {activeYear}.
                  </div>
                ) : (
                  visibleTxs.map((t) => {
                    const [docName, docUrl] = t.lampiran.includes('|') ? t.lampiran.split('|') : [t.lampiran, ''];
                    return (
                      <div key={t.id} className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-mono font-bold text-[#0b2447] truncate">{t.bkuNo}</div>
                            <div className="text-[10px] text-slate-500">
                              {t.bkuDate} • [{t.kodeProgram}] {t.accountCode}
                            </div>
                          </div>
                          <div className="font-bold text-[#0b2447] tabular-nums shrink-0">{formatRupiah(t.amount)}</div>
                        </div>
                        <div className="text-slate-700">{t.description}</div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {t.noSphl ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                              {t.noSphl}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800">
                              Belum SP2HL
                            </span>
                          )}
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
                      <th className="py-2 px-3">No. Bukti &amp; Tgl</th>
                      <th className="py-2 px-3">Program, Akun &amp; Rekening</th>
                      <th className="py-2 px-3">Uraian &amp; Penerima</th>
                      <th className="py-2 px-3 text-right">Nilai</th>
                      <th className="py-2 px-3">Status SP2HL &amp; Berkas</th>
                      <th className="py-2 px-3 text-center">Aksi</th>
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
                          <tr key={t.id} className="border-b border-slate-100 hover:bg-slate-50/80">
                            <td className="py-2.5 px-3">
                              <div className="font-mono font-bold text-[#0b2447]">{t.bkuNo}</div>
                              <div className="text-[11px] text-slate-500">{t.bkuDate}</div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-mono font-semibold text-[#0b2447]">
                                [{t.kodeProgram}] {t.accountCode}
                              </div>
                              <div className="text-[10px] text-slate-500">{t.noRekening}</div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div>{t.description}</div>
                              {t.recipient && t.recipient !== '-' && (
                                <div className="text-[10px] text-slate-400">Penerima: {t.recipient}</div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold tabular-nums">{formatRupiah(t.amount)}</td>
                            <td className="py-2.5 px-3 space-y-1">
                              <div>
                                {t.noSphl ? (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                                    {t.noSphl}
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800">
                                    Belum SP2HL
                                  </span>
                                )}
                              </div>
                              {docName && (
                                <div>
                                  {docUrl ? (
                                    <a
                                      href={docUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-[10px] text-[#0d4a94] hover:underline inline-flex items-center space-x-1"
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
            </>
          )}

          {sub === 'sp2hl' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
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
                        <td className="py-2.5 px-3 font-mono font-bold text-[#0b2447]">{s.noSphl}</td>
                        <td className="py-2.5 px-3">{s.tanggalBuat}</td>
                        <td className="py-2.5 px-3">{s.noRekening}</td>
                        <td className="py-2.5 px-3">{s.jumlahTransaksi} tx</td>
                        <td className="py-2.5 px-3 text-right font-bold tabular-nums">{formatRupiah(s.totalNilai)}</td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800">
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
                <div key={r.id} className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-1.5">
                  <div className="font-mono font-bold text-[#0b2447]">{r.noRekening}</div>
                  <div className="font-semibold text-slate-700">
                    {r.namaBank} — {r.namaRekening}
                  </div>
                  <div className="flex justify-between pt-2 border-t border-emerald-100 tabular-nums">
                    <span className="text-slate-500">Saldo Awal: {formatRupiah(r.saldoAwal)}</span>
                    <span className="font-extrabold text-emerald-700">Saldo Akhir: {formatRupiah(r.saldoAkhir)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <TransactionFormModal
        open={txModalOpen}
        sumberDana="HIBAH"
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
