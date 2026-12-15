'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  HeartHandshake,
  Lock,
  Paperclip,
  PlusCircle,
  Printer,
  Upload,
  X,
} from 'lucide-react';
import { formatRupiah } from '@/lib/format';
import { PrintOfficialHeader, PrintSignatureBlock } from './PrintOfficial';
import type { AppDataPayload, SessionUser, TransactionItem } from '@/lib/types';

interface Props {
  appData: AppDataPayload;
  activeYear: string;
  user: SessionUser;
  onRefresh: () => void;
  showBanner: (type: 'success' | 'warning' | 'error', title: string, msg: string) => void;
  autoOpenSumber?: 'APBN' | 'HIBAH' | null;
  onConsumeAutoOpen?: () => void;
}

function calcTax(amount: number, jenisPajak: string): number {
  if (!amount || amount <= 0) return 0;
  if (jenisPajak === 'PPN 11%') return Math.round((amount * 11) / 111);
  if (jenisPajak === 'PPh 21') return Math.round(amount * 0.05);
  if (jenisPajak === 'PPh 22 (1,5%)') return Math.round(amount * 0.015);
  if (jenisPajak === 'PPh 23 (2%)') return Math.round(amount * 0.02);
  if (jenisPajak === 'PPh 4(2)') return Math.round(amount * 0.1);
  return 0;
}

export function TransaksiPage({
  appData,
  activeYear,
  user,
  onRefresh,
  showBanner,
  autoOpenSumber,
  onConsumeAutoOpen,
}: Props) {
  const [sub, setSub] = useState<'daftar' | 'lampiran'>('daftar');
  const [sumberFilter, setSumberFilter] = useState<'ALL' | 'APBN' | 'HIBAH'>('ALL');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);

  // Kwitansi Print Preview
  const [printTx, setPrintTx] = useState<TransactionItem | null>(null);

  // Tx Modal (pengeluaran saja; Sumber Dana terkunci otomatis sesuai tombol APBN / Hibah)
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [bkuDate, setBkuDate] = useState(`${activeYear}-01-15`);
  const [bkuNo, setBkuNo] = useState('');
  const [sumberDana, setSumberDana] = useState<'APBN' | 'HIBAH'>('APBN');
  const [noRekening, setNoRekening] = useState('');
  const [kodeProgram, setKodeProgram] = useState('WA');
  const [accountCode, setAccountCode] = useState('');
  const [kodeKegiatan, setKodeKegiatan] = useState('');
  const [noGu, setNoGu] = useState('');
  const [mekanismeBayar, setMekanismeBayar] = useState('UP/GUP');
  const [proofType, setProofType] = useState('Kwitansi & Nota');
  const [description, setDescription] = useState('');
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  const [jenisPajak, setJenisPajak] = useState('Tanpa Pajak');
  const [pajak, setPajak] = useState('0');
  const [lampiran, setLampiran] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');
  const [uploading, setUploading] = useState(false);

  const yearTxs = appData.transactions.filter((t) => String(t.tahun) === String(activeYear));
  const filteredTxs = yearTxs.filter((t) => {
    if (sumberFilter !== 'ALL' && t.sumberDana !== sumberFilter) return false;
    const q = search.toLowerCase();
    if (q && !`${t.bkuNo} ${t.description} ${t.accountCode} ${t.recipient}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const totalNilaiFiltered = filteredTxs.reduce((acc, t) => acc + t.amount, 0);

  function nextBkuNo(yr: string) {
    const count = appData.transactions.filter((t) => String(t.tahun) === String(yr)).length + 1;
    return `${String(count).padStart(3, '0')}/KPU.KABSMI/${yr}`;
  }

  useEffect(() => {
    if (autoOpenSumber) {
      openNewModal(autoOpenSumber);
      onConsumeAutoOpen?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenSumber]);

  function openNewModal(defaultSumber: 'APBN' | 'HIBAH') {
    const reks = appData.accountsBank.filter((r) => r.sumberDana === defaultSumber);
    const dipas = appData.dipa.filter((d) => String(d.tahun) === String(activeYear) && d.sumberDana === defaultSumber);
    const firstDipa = dipas[0];

    setEditId(null);
    setBkuDate(new Date().toISOString().split('T')[0].replace(/^\d{4}/, activeYear));
    setBkuNo(nextBkuNo(activeYear));
    setSumberDana(defaultSumber);
    setNoRekening(reks[0]?.noRekening || '');
    setKodeProgram(firstDipa?.kodeProgram || 'WA');
    setAccountCode(firstDipa?.code || '');
    setKodeKegiatan(firstDipa?.kodeKegiatan || '');
    setNoGu('');
    setMekanismeBayar(defaultSumber === 'HIBAH' ? 'Hibah Langsung (SP2HL)' : 'UP/GUP');
    setProofType(defaultSumber === 'HIBAH' ? 'SP2HL / MPHL-BJS' : 'Kwitansi & Nota');
    setDescription('');
    setRecipient('');
    setAmount('');
    setJenisPajak('Tanpa Pajak');
    setPajak('0');
    setLampiran('');
    setCorrectionReason('');
    setModalOpen(true);
  }

  function openEditModal(t: TransactionItem) {
    const lockedSumber: 'APBN' | 'HIBAH' = t.sumberDana === 'HIBAH' ? 'HIBAH' : 'APBN';
    setEditId(t.id);
    setBkuDate(t.bkuDate);
    setBkuNo(t.bkuNo);
    setSumberDana(lockedSumber);
    setNoRekening(t.noRekening);
    setKodeProgram(t.kodeProgram);
    setAccountCode(t.accountCode);
    setKodeKegiatan(t.kodeKegiatan);
    setNoGu(t.noGu);
    setMekanismeBayar(t.mekanismeBayar);
    setProofType(t.proofType);
    setDescription(t.description);
    setRecipient(t.recipient === '-' ? '' : t.recipient);
    setAmount(String(t.amount));
    setJenisPajak(t.jenisPajak);
    setPajak(String(t.pajak));
    setLampiran(t.lampiran);
    setCorrectionReason('');
    setModalOpen(true);
  }

  const availableReks = appData.accountsBank.filter((r) => r.sumberDana === sumberDana);
  const availableDipas = appData.dipa.filter(
    (d) => String(d.tahun) === String(activeYear) && d.sumberDana === sumberDana && d.kodeProgram === kodeProgram
  );
  const availableGus = appData.guList.filter(
    (g) => String(g.tahun) === String(activeYear) && g.status !== 'Disahkan SAKTI' && g.status !== 'SP2D Cair'
  );

  // Real-time monitoring serapan >= 80% pada akun terpilih
  const selectedDipa =
    availableDipas.find((d) => d.code === accountCode && (!kodeKegiatan || d.kodeKegiatan === kodeKegiatan)) ||
    availableDipas.find((d) => d.code === accountCode) ||
    null;

  const originalEditTx = editId ? appData.transactions.find((t) => t.id === editId) || null : null;
  const inputAmountNum = parseFloat(amount) || 0;
  const isEditingSameAccount =
    originalEditTx &&
    originalEditTx.accountCode === accountCode &&
    originalEditTx.sumberDana === sumberDana &&
    originalEditTx.kodeProgram === kodeProgram;

  const projectedRealization = selectedDipa
    ? Math.max(0, selectedDipa.realization - (isEditingSameAccount ? originalEditTx.amount : 0)) + inputAmountNum
    : 0;
  const projectedPct = selectedDipa && selectedDipa.paguAkhir > 0 ? (projectedRealization / selectedDipa.paguAkhir) * 100 : 0;
  const projectedRemaining = selectedDipa ? selectedDipa.paguAkhir - projectedRealization : 0;

  async function handleFileUpload(file: File, targetTxId?: number, targetBku?: string, targetSumber?: string) {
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
          txId: targetTxId || editId,
          bkuNo: targetBku || bkuNo,
          sumberDana: targetSumber || sumberDana,
          tahun: activeYear,
        }),
      });
      const json = await res.json();
      if (json.ok) {
        if (!targetTxId) setLampiran(json.data.storedValue);
        showBanner('success', 'Upload Berhasil', json.message);
        if (targetTxId) onRefresh();
      } else {
        showBanner('error', 'Upload Gagal', json.message);
      }
    } finally {
      setUploading(false);
    }
  }

  async function submitTx(submitForVerification: boolean) {
    setSaving(true);
    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editId,
          bkuNo,
          bkuDate,
          jenisTransaksi: 'Kas Keluar',
          sumberDana,
          noRekening,
          kodeProgram,
          accountCode,
          kodeKegiatan,
          noGu: sumberDana === 'APBN' && mekanismeBayar === 'UP/GUP' ? noGu : '',
          mekanismeBayar,
          proofType,
          description,
          recipient: recipient.trim() || '-',
          amount: parseFloat(amount) || 0,
          jenisPajak,
          pajak: parseFloat(pajak) || 0,
          lampiran,
          submitForVerification,
          correctionReason,
        }),
      });
      const json = await res.json();
      if (json.ok) {
        setModalOpen(false);
        showBanner('success', 'Berhasil', json.message);
        onRefresh();
      } else {
        showBanner('error', 'Validasi Gagal', json.message);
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
    if (!confirm('Yakin ingin menghapus transaksi ini?')) return;
    const res = await fetch(`/api/transactions?id=${id}`, { method: 'DELETE' });
    const json = await res.json();
    if (json.ok) {
      showBanner('success', 'Terhapus', json.message);
      onRefresh();
    } else {
      showBanner('error', 'Ditolak', json.message);
    }
  }

  const canVerify = user.role === 'Administrator' || user.role === 'Verifikator' || user.role === 'Bendahara';

  return (
    <>
      <section className={`page-section space-y-4 ${printTx ? 'print:hidden' : ''}`}>
        {/* Header Bar */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#0b2447]">Transaksi Pengeluaran Kas</h2>
            <p className="text-xs text-slate-500">
              Pencatatan belanja APBN &amp; Dana Hibah, kelengkapan bukti, cetak kwitansi resmi, dan verifikasi PMK.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <button
              onClick={() => openNewModal('APBN')}
              className="bg-[#0b2447] hover:bg-[#123568] text-white text-[11px] sm:text-xs font-semibold px-3 sm:px-4 py-2 rounded-lg flex items-center justify-center space-x-1.5 transition"
            >
              <PlusCircle className="w-4 h-4 shrink-0" />
              <span className="truncate">Input Belanja APBN</span>
            </button>
            <button
              onClick={() => openNewModal('HIBAH')}
              className="bg-[#0e7457] hover:bg-[#0a5c45] text-white text-[11px] sm:text-xs font-semibold px-3 sm:px-4 py-2 rounded-lg flex items-center justify-center space-x-1.5 transition"
            >
              <HeartHandshake className="w-4 h-4 shrink-0" />
              <span className="truncate">Input Belanja Hibah</span>
            </button>
          </div>
        </div>

        {/* Unified Toolbar: Sub-tabs + Filter Sumber Dana + Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white p-2 rounded-xl border border-slate-200 shadow-sm text-xs">
          <div className="flex overflow-x-auto no-scrollbar gap-1.5">
            <button
              onClick={() => setSub('daftar')}
              className={`simkas-subtab-btn shrink-0 px-3 py-2 ${
                sub === 'daftar' ? 'simkas-subtab-btn-active font-semibold text-white' : 'font-medium text-slate-600 hover:bg-slate-100'
              }`}
            >
              Daftar Belanja ({filteredTxs.length})
            </button>
            <button
              onClick={() => setSub('lampiran')}
              className={`simkas-subtab-btn shrink-0 px-3 py-2 ${
                sub === 'lampiran' ? 'simkas-subtab-btn-active font-semibold text-white' : 'font-medium text-slate-600 hover:bg-slate-100'
              }`}
            >
              Upload Berkas Bukti
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari BKU / uraian / akun / penerima..."
              className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs flex-1 sm:flex-none sm:w-56 focus:outline-none focus:ring-2 focus:ring-[#0d4a94]/25"
            />
            <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-[11px] font-semibold">
              {(['ALL', 'APBN', 'HIBAH'] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setSumberFilter(s)}
                  className={`px-2.5 py-1 rounded-md transition ${
                    sumberFilter === s ? 'bg-[#0b2447] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {s === 'ALL' ? 'Semua' : s}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Table / Mobile Card Container */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm text-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 text-[11px] text-slate-500">
            <span>
              Menampilkan <strong className="text-[#0b2447]">{filteredTxs.length}</strong> transaksi pengeluaran TA {activeYear}
            </span>
            <span>
              Total Nilai: <strong className="text-[#0b2447] tabular-nums">{formatRupiah(totalNilaiFiltered)}</strong>
            </span>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden space-y-2.5">
            {filteredTxs.length === 0 ? (
              <div className="py-8 text-center text-slate-400">
                Belum ada transaksi pengeluaran untuk filter ini pada TA {activeYear}.
              </div>
            ) : (
              filteredTxs
                .slice()
                .reverse()
                .map((t) => {
                  const [docName, docUrl] = t.lampiran.includes('|') ? t.lampiran.split('|') : [t.lampiran, ''];
                  return (
                    <div key={t.id} className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-mono font-bold text-[#0b2447] truncate">{t.bkuNo}</div>
                          <div className="text-[10px] text-slate-500">
                            {t.bkuDate} • Akun {t.accountCode}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-bold text-[#0b2447] tabular-nums">{formatRupiah(t.amount)}</div>
                          {t.pajak > 0 && <div className="text-[10px] text-amber-700">Pajak: {formatRupiah(t.pajak)}</div>}
                        </div>
                      </div>
                      <div className="text-slate-700 leading-snug">{t.description}</div>
                      {t.recipient && t.recipient !== '-' && (
                        <div className="text-[10px] text-slate-500">Penerima: {t.recipient}</div>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            t.sumberDana === 'HIBAH' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-[#0b2447]'
                          }`}
                        >
                          {t.sumberDana}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            t.kodeProgram === 'CQ' ? 'bg-indigo-100 text-indigo-800' : 'bg-[#0b2447] text-white'
                          }`}
                        >
                          {t.kodeProgram}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                            t.statusVerifikasi === 'Terverifikasi'
                              ? 'bg-emerald-100 text-emerald-800'
                              : t.statusVerifikasi === 'Menunggu Verifikasi'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {t.statusVerifikasi}
                        </span>
                        {(t.noGu || t.noSphl) && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-100 text-slate-700">
                            {t.noGu || t.noSphl}
                          </span>
                        )}
                      </div>
                      {docName && (
                        <div className="text-[10px]">
                          {docUrl ? (
                            <a href={docUrl} target="_blank" rel="noreferrer" className="text-[#0d4a94] underline inline-flex items-center gap-1">
                              <Paperclip className="w-3 h-3" />
                              <span>{docName}</span>
                            </a>
                          ) : (
                            <span className="text-slate-500">{docName}</span>
                          )}
                        </div>
                      )}
                      <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 text-[11px] font-semibold">
                        {sub === 'lampiran' ? (
                          <label className="cursor-pointer px-3 py-1.5 bg-[#0e7457] text-white rounded-lg inline-flex items-center gap-1">
                            <Upload className="w-3 h-3" />
                            <span>{uploading ? '...' : 'Upload Berkas'}</span>
                            <input
                              type="file"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) handleFileUpload(f, t.id, t.bkuNo, t.sumberDana);
                              }}
                            />
                          </label>
                        ) : (
                          <>
                            <button onClick={() => setPrintTx(t)} className="text-slate-700 inline-flex items-center gap-1">
                              <Printer className="w-3.5 h-3.5" />
                              Kwitansi
                            </button>
                            {canVerify && t.statusVerifikasi !== 'Terverifikasi' && (
                              <button onClick={() => verifyTx(t.id, 'Terverifikasi')} className="text-emerald-700">
                                Verifikasi
                              </button>
                            )}
                            <button onClick={() => openEditModal(t)} className="text-[#0d4a94]">
                              Edit
                            </button>
                            <button onClick={() => deleteTx(t.id)} className="text-rose-600">
                              Hapus
                            </button>
                          </>
                        )}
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
                  <th className="py-2.5 px-3">Sumber / Mekanisme</th>
                  <th className="py-2.5 px-3">Akun, Uraian &amp; Penerima</th>
                  <th className="py-2.5 px-3 text-right">Nilai &amp; Pajak</th>
                  <th className="py-2.5 px-3">GU / SPHL</th>
                  <th className="py-2.5 px-3">Status / Berkas</th>
                  <th className="py-2.5 px-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredTxs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      Belum ada transaksi pengeluaran untuk filter ini pada TA {activeYear}.
                    </td>
                  </tr>
                ) : (
                  filteredTxs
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
                            <div className="flex items-center space-x-1">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  t.sumberDana === 'HIBAH' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-[#0b2447]'
                                }`}
                              >
                                {t.sumberDana}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  t.kodeProgram === 'CQ' ? 'bg-indigo-100 text-indigo-800' : 'bg-[#0b2447] text-white'
                                }`}
                              >
                                {t.kodeProgram}
                              </span>
                            </div>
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
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                            {t.noGu || t.noSphl || '-'}
                          </td>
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
                                    className="text-[10px] text-[#0d4a94] hover:underline inline-flex items-center space-x-1"
                                  >
                                    <Paperclip className="w-3 h-3" />
                                    <span className="truncate max-w-[120px]">{docName}</span>
                                  </a>
                                ) : (
                                  <span className="text-[10px] text-slate-500">{docName}</span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center whitespace-nowrap space-x-2">
                            {sub === 'lampiran' ? (
                              <label className="cursor-pointer px-2.5 py-1 bg-[#0e7457] hover:bg-[#0a5c45] text-white rounded-lg text-[11px] font-semibold inline-flex items-center space-x-1">
                                <Upload className="w-3 h-3" />
                                <span>{uploading ? '...' : 'Upload'}</span>
                                <input
                                  type="file"
                                  className="hidden"
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (f) handleFileUpload(f, t.id, t.bkuNo, t.sumberDana);
                                  }}
                                />
                              </label>
                            ) : (
                              <>
                                <button
                                  onClick={() => setPrintTx(t)}
                                  className="text-slate-600 hover:text-[#0b2447] hover:underline inline-flex items-center"
                                  title="Cetak Kwitansi Resmi"
                                >
                                  <Printer className="w-3.5 h-3.5 mr-0.5" />
                                  Cetak
                                </button>
                                {canVerify && t.statusVerifikasi !== 'Terverifikasi' && (
                                  <button
                                    onClick={() => verifyTx(t.id, 'Terverifikasi')}
                                    className="text-emerald-700 hover:underline font-semibold inline-flex items-center"
                                    title="Verifikasi"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5 mr-0.5" />
                                    Verif
                                  </button>
                                )}
                                <button onClick={() => openEditModal(t)} className="text-[#0d4a94] hover:underline">
                                  Edit
                                </button>
                                <button onClick={() => deleteTx(t.id)} className="text-rose-600 hover:underline">
                                  Hapus
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal Input / Edit Belanja (Pengeluaran Only & Auto-Locked Sumber Dana) */}
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/60">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-200 flex flex-col max-h-[92vh]">
              <div
                className={`text-white px-5 py-3.5 flex items-center justify-between ${
                  sumberDana === 'HIBAH' ? 'bg-[#0d5747]' : 'bg-[#0b2447]'
                }`}
              >
                <div>
                  <h3 className="font-bold text-sm">
                    {editId
                      ? `Koreksi / Edit Belanja ${sumberDana}`
                      : sumberDana === 'HIBAH'
                      ? 'Input Transaksi Belanja Dana Hibah'
                      : 'Input Transaksi Belanja APBN'}
                  </h3>
                  <p className="text-[11px] text-white/75">
                    Tahun Anggaran {activeYear} • Sumber dana terkunci otomatis ke {sumberDana}
                  </p>
                </div>
                <button onClick={() => setModalOpen(false)} className="p-1 rounded hover:bg-white/10">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitTx(false);
                }}
                className="p-5 space-y-4 overflow-y-auto text-xs"
              >
                {/* Baris 1: Tanggal & Nomor BKU */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Tanggal Transaksi *</label>
                    <input
                      type="date"
                      required
                      value={bkuDate}
                      onChange={(e) => setBkuDate(e.target.value)}
                      className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0d4a94]/30"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block font-semibold text-slate-700">Nomor Bukti / BKU *</label>
                      <button
                        type="button"
                        onClick={() => setBkuNo(nextBkuNo(bkuDate.substring(0, 4) || activeYear))}
                        className="text-[11px] font-semibold text-[#0d4a94] hover:underline"
                      >
                        Reset Otomatis
                      </button>
                    </div>
                    <input
                      required
                      value={bkuNo}
                      onChange={(e) => setBkuNo(e.target.value)}
                      className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-lg font-mono font-bold text-[#0b2447]"
                    />
                  </div>
                </div>

                {/* Baris 2: Sumber Dana Terkunci Otomatis & Rekening Bank */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Sumber Dana (Otomatis)</label>
                    <div
                      className={`h-10 px-3 rounded-lg border flex items-center justify-between font-bold ${
                        sumberDana === 'HIBAH'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-blue-50 border-blue-200 text-[#0b2447]'
                      }`}
                    >
                      <span>{sumberDana === 'HIBAH' ? 'HIBAH — Dana Hibah Langsung' : 'APBN — Rupiah Murni'}</span>
                      <Lock className="w-3.5 h-3.5 opacity-60 shrink-0" />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Rekening Bank ({sumberDana}) *</label>
                    <select
                      required
                      value={noRekening}
                      onChange={(e) => setNoRekening(e.target.value)}
                      className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-lg"
                    >
                      {availableReks.length === 0 ? (
                        <option value="">-- Belum ada rekening {sumberDana} --</option>
                      ) : (
                        availableReks.map((r) => (
                          <option key={r.id} value={r.noRekening}>
                            {r.noRekening} — {r.namaRekening}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>

                {/* Baris 3: Program PMK & Kode Akun BAS */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Program PMK (WA / CQ) *</label>
                    <select
                      value={kodeProgram}
                      onChange={(e) => {
                        const p = e.target.value;
                        setKodeProgram(p);
                        const first = appData.dipa.find(
                          (d) => String(d.tahun) === String(activeYear) && d.sumberDana === sumberDana && d.kodeProgram === p
                        );
                        setAccountCode(first?.code || '');
                        setKodeKegiatan(first?.kodeKegiatan || '');
                      }}
                      className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-lg font-semibold"
                    >
                      <option value="WA">WA — Dukungan Manajemen</option>
                      <option value="CQ">CQ — Penyelenggaraan Pemilu</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Kode Akun Anggaran (BAS) *</label>
                    <select
                      required
                      value={accountCode}
                      onChange={(e) => setAccountCode(e.target.value)}
                      className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-lg"
                    >
                      <option value="">-- Pilih Kode Akun --</option>
                      {availableDipas.map((d) => {
                        const pct = d.paguAkhir > 0 ? (d.realization / d.paguAkhir) * 100 : 0;
                        return (
                          <option key={d.id} value={d.code}>
                            {d.code} — {d.description} (Serapan {pct.toFixed(0)}% • Sisa: {formatRupiah(d.remaining)})
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                {/* Baris 4: Rincian Kegiatan & Penerima */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Rincian Kegiatan / RKB</label>
                    <select
                      value={kodeKegiatan}
                      onChange={(e) => setKodeKegiatan(e.target.value)}
                      className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-lg text-[#0b2447]"
                    >
                      <option value="">-- Umum / Sesuai Kode Akun --</option>
                      {appData.activities
                        .filter((a) => String(a.tahun) === String(activeYear) && (!kodeProgram || a.program.toUpperCase().includes(kodeProgram)))
                        .map((a) => (
                          <option key={a.id} value={a.kode}>
                            {a.kode} — {a.nama}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Penerima / Penyedia</label>
                    <input
                      list="simkas-supplier-list"
                      value={recipient}
                      onChange={(e) => setRecipient(e.target.value)}
                      placeholder="Nama toko / penyedia / penerima..."
                      className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-lg"
                    />
                    <datalist id="simkas-supplier-list">
                      {appData.suppliers.map((s) => (
                        <option key={s.id} value={s.nama} />
                      ))}
                    </datalist>
                  </div>
                </div>

                {/* Baris 5: Mekanisme Bayar, Nomor GU (APBN only), Jenis Bukti */}
                <div className={`grid grid-cols-1 ${sumberDana === 'APBN' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-3`}>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Mekanisme Bayar</label>
                    <select
                      value={mekanismeBayar}
                      onChange={(e) => setMekanismeBayar(e.target.value)}
                      className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-lg"
                    >
                      {sumberDana === 'HIBAH' ? (
                        <option value="Hibah Langsung (SP2HL)">Hibah Langsung (SP2HL)</option>
                      ) : (
                        <>
                          <option value="UP/GUP">UP/GUP</option>
                          <option value="LS">LS (Langsung)</option>
                          <option value="TUP">TUP</option>
                        </>
                      )}
                    </select>
                  </div>
                  {sumberDana === 'APBN' && (
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Nomor GU / Siklus</label>
                      <select
                        value={noGu}
                        onChange={(e) => setNoGu(e.target.value)}
                        disabled={mekanismeBayar !== 'UP/GUP'}
                        className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-lg disabled:bg-slate-100"
                      >
                        <option value="">-- Belum Masuk GU --</option>
                        {availableGus.map((g) => (
                          <option key={g.id} value={g.noGu}>
                            {g.noGu} ({g.status})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Jenis Bukti</label>
                    <select
                      value={proofType}
                      onChange={(e) => setProofType(e.target.value)}
                      className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-lg"
                    >
                      <option value="Kwitansi & Nota">Kwitansi &amp; Nota</option>
                      <option value="Nota / Bon">Nota / Bon</option>
                      <option value="Faktur Pajak">Faktur Pajak</option>
                      <option value="Surat Perjalanan Dinas (SPD)">Surat Perjalanan Dinas (SPD)</option>
                      <option value="Daftar Honorarium">Daftar Honorarium</option>
                      <option value="SP2HL / MPHL-BJS">SP2HL / MPHL-BJS</option>
                    </select>
                  </div>
                </div>

                {/* Baris 6: Uraian */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Uraian Belanja *</label>
                  <textarea
                    required
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Belanja keperluan alat tulis kantor / perjalanan dinas / kegiatan..."
                    className="w-full p-3 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>

                {/* Baris 7: Nilai & Pajak */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Nilai Belanja (Rp) *</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={amount}
                      onChange={(e) => {
                        setAmount(e.target.value);
                        setPajak(String(calcTax(parseFloat(e.target.value) || 0, jenisPajak)));
                      }}
                      className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-lg font-bold text-[#0b2447] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Jenis Pajak (PMK 59/2022)</label>
                    <select
                      value={jenisPajak}
                      onChange={(e) => {
                        setJenisPajak(e.target.value);
                        setPajak(String(calcTax(parseFloat(amount) || 0, e.target.value)));
                      }}
                      className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-lg"
                    >
                      <option value="Tanpa Pajak">Tanpa Pajak (0%)</option>
                      <option value="PPN 11%">PPN 11%</option>
                      <option value="PPh 21">PPh Pasal 21 (5%)</option>
                      <option value="PPh 22 (1,5%)">PPh Pasal 22 (1,5%)</option>
                      <option value="PPh 23 (2%)">PPh Pasal 23 (2%)</option>
                      <option value="PPh 4(2)">PPh Pasal 4(2) (10%)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Potongan Pajak (Rp)</label>
                    <input
                      type="number"
                      min="0"
                      value={pajak}
                      onChange={(e) => setPajak(e.target.value)}
                      className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-lg font-semibold text-amber-700 tabular-nums"
                    />
                  </div>
                </div>

                {/* Live Peringatan Realisasi >= 80% / Over Pagu */}
                {selectedDipa && (
                  <div
                    className={`p-3 rounded-lg border text-[11px] space-y-1.5 ${
                      projectedPct > 100
                        ? 'bg-rose-50 border-rose-300 text-rose-900'
                        : projectedPct >= 80
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-bold">
                      <span className="inline-flex items-center gap-1.5">
                        {projectedPct >= 80 && <AlertTriangle className="w-4 h-4 shrink-0" />}
                        {projectedPct > 100
                          ? `Peringatan: Melebihi Pagu (${projectedPct.toFixed(1)}%)`
                          : projectedPct >= 80
                          ? `Peringatan Serapan Tinggi: ${projectedPct.toFixed(1)}% (≥ 80%)`
                          : `Monitoring Pagu Akun ${selectedDipa.code} (${projectedPct.toFixed(1)}%)`}
                      </span>
                      <span className="tabular-nums">
                        Sisa Setelah Transaksi: {formatRupiah(projectedRemaining)}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-white/80 rounded-full overflow-hidden border border-black/5">
                      <div
                        className={`h-1.5 rounded-full transition-all ${
                          projectedPct > 100 ? 'bg-rose-600' : projectedPct >= 80 ? 'bg-amber-500' : 'bg-[#0d4a94]'
                        }`}
                        style={{ width: `${Math.min(100, projectedPct)}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap justify-between gap-2 text-[10px] opacity-85 tabular-nums">
                      <span>Pagu Akhir: {formatRupiah(selectedDipa.paguAkhir)}</span>
                      <span>Realisasi Proyeksi: {formatRupiah(projectedRealization)}</span>
                    </div>
                  </div>
                )}

                {/* Upload Berkas */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                  <label className="block font-semibold text-slate-700">Upload Berkas Bukti (Maks 5 MB)</label>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFileUpload(f);
                    }}
                    className="text-[11px]"
                  />
                  {lampiran && (
                    <div className="text-[11px] text-emerald-700 font-semibold">Terlampir: {lampiran.split('|')[0]}</div>
                  )}
                </div>

                {editId && (
                  <div>
                    <label className="block font-semibold text-amber-800 mb-1">Alasan Koreksi (Aturan 8)</label>
                    <input
                      value={correctionReason}
                      onChange={(e) => setCorrectionReason(e.target.value)}
                      placeholder="Jelaskan alasan koreksi..."
                      className="w-full h-10 px-3 bg-amber-50 border border-amber-300 rounded-lg"
                    />
                  </div>
                )}

                <div className="pt-3 border-t flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium"
                  >
                    Batal
                  </button>
                  <button
                    disabled={saving || uploading}
                    type="submit"
                    className="px-4 py-2 bg-[#0d4a94] hover:bg-[#093975] text-white font-semibold rounded-lg"
                  >
                    {saving ? 'Menyimpan...' : 'Simpan Draft'}
                  </button>
                  <button
                    disabled={saving || uploading}
                    type="button"
                    onClick={() => submitTx(true)}
                    className="px-4 py-2 bg-[#0b2447] hover:bg-[#123568] text-white font-semibold rounded-lg"
                  >
                    Simpan &amp; Ajukan Verifikasi
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </section>

      {/* Modal Pratinjau & Cetak Kwitansi Resmi Siap Tanda Tangan */}
      {printTx && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-2 sm:p-6 overflow-y-auto print:static print:bg-white print:p-0 print:block">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-3xl overflow-hidden print:shadow-none print:border-0 print:rounded-none print:max-w-none">
            <div className="no-print bg-[#0b2447] text-white px-5 py-3 flex items-center justify-between">
              <div className="font-bold text-xs sm:text-sm">Pratinjau Cetak Kwitansi / Bukti Pengeluaran</div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-3 py-1.5 bg-[#f0b429] hover:bg-[#d99d17] text-[#092244] font-bold text-xs rounded-lg inline-flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak / PDF</span>
                </button>
                <button onClick={() => setPrintTx(null)} className="p-1 rounded hover:bg-white/10">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 sm:p-8 text-xs text-slate-800 space-y-4">
              <PrintOfficialHeader
                satker={appData.satker}
                title="KWITANSI / BUKTI PENGELUARAN KAS"
                subtitle={`No. BKU: ${printTx.bkuNo} • Tahun Anggaran ${printTx.tahun}`}
              />

              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg text-[11px]">
                <div>
                  <span className="text-slate-500">Sumber Dana:</span>{' '}
                  <strong className="text-[#0b2447]">{printTx.sumberDana}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Program / MAK:</span>{' '}
                  <strong className="font-mono text-[#0b2447]">
                    076.01.{printTx.kodeProgram} / {printTx.accountCode}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Mekanisme Bayar:</span>{' '}
                  <strong>{printTx.mekanismeBayar}</strong>
                  {printTx.noGu ? ` (${printTx.noGu})` : ''}
                </div>
                <div>
                  <span className="text-slate-500">Rekening Bank:</span>{' '}
                  <strong className="font-mono">{printTx.noRekening || '-'}</strong>
                </div>
              </div>

              <table className="w-full border-collapse border border-slate-300 text-xs">
                <tbody>
                  <tr>
                    <td className="border border-slate-300 px-3 py-2 bg-slate-50 font-semibold w-44">Sudah Terima Dari</td>
                    <td className="border border-slate-300 px-3 py-2">
                      Kuasa Pengguna Anggaran / Bendahara Pengeluaran {appData.satker.name}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 px-3 py-2 bg-slate-50 font-semibold">Dibayarkan Kepada</td>
                    <td className="border border-slate-300 px-3 py-2 font-semibold">{printTx.recipient || '-'}</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 px-3 py-2 bg-slate-50 font-semibold">Untuk Pembayaran</td>
                    <td className="border border-slate-300 px-3 py-2">{printTx.description}</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 px-3 py-2 bg-slate-50 font-semibold">Jenis Bukti</td>
                    <td className="border border-slate-300 px-3 py-2">{printTx.proofType}</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 px-3 py-2 bg-slate-50 font-semibold">Jumlah Bruto</td>
                    <td className="border border-slate-300 px-3 py-2 font-bold tabular-nums">{formatRupiah(printTx.amount)}</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 px-3 py-2 bg-slate-50 font-semibold">
                      Potongan Pajak ({printTx.jenisPajak})
                    </td>
                    <td className="border border-slate-300 px-3 py-2 tabular-nums text-amber-800">
                      {formatRupiah(printTx.pajak)}
                    </td>
                  </tr>
                  <tr className="bg-slate-100">
                    <td className="border border-slate-300 px-3 py-2.5 font-extrabold text-[#0b2447]">Jumlah Dibayarkan (Bersih)</td>
                    <td className="border border-slate-300 px-3 py-2.5 font-extrabold text-sm text-[#0b2447] tabular-nums">
                      {formatRupiah(Math.max(0, printTx.amount - printTx.pajak))}
                    </td>
                  </tr>
                </tbody>
              </table>

              <PrintSignatureBlock satker={appData.satker} dateStr={printTx.bkuDate} showKpa={false} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
