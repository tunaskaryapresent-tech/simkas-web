'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, HeartHandshake, Paperclip, PlusCircle, Upload, X } from 'lucide-react';
import { formatRupiah } from '@/lib/format';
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
  const [jenisFilter, setJenisFilter] = useState<'ALL' | 'Kas Keluar' | 'Kas Masuk'>('ALL');
  const [sumberFilter, setSumberFilter] = useState<'ALL' | 'APBN' | 'HIBAH'>('ALL');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);

  // Tx Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [bkuDate, setBkuDate] = useState(`${activeYear}-01-15`);
  const [bkuNo, setBkuNo] = useState('');
  const [jenisTransaksi, setJenisTransaksi] = useState('Kas Keluar');
  const [sumberDana, setSumberDana] = useState('APBN');
  const [noRekening, setNoRekening] = useState('');
  const [kodeProgram, setKodeProgram] = useState('WA');
  const [accountCode, setAccountCode] = useState('');
  const [kodeKegiatan, setKodeKegiatan] = useState('');
  const [noGu, setNoGu] = useState('');
  const [mekanismeBayar, setMekanismeBayar] = useState('UP/GUP');
  const [proofType, setProofType] = useState('Kwitansi & Nota');
  const [description, setDescription] = useState('');
  const [recipient, setRecipient] = useState('-');
  const [amount, setAmount] = useState('');
  const [jenisPajak, setJenisPajak] = useState('Tanpa Pajak');
  const [pajak, setPajak] = useState('0');
  const [lampiran, setLampiran] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');
  const [uploading, setUploading] = useState(false);

  const yearTxs = appData.transactions.filter((t) => String(t.tahun) === String(activeYear));
  const filteredTxs = yearTxs.filter((t) => {
    if (jenisFilter !== 'ALL' && t.jenisTransaksi !== jenisFilter) return false;
    if (sumberFilter !== 'ALL' && t.sumberDana !== sumberFilter) return false;
    const q = search.toLowerCase();
    if (q && !`${t.bkuNo} ${t.description} ${t.accountCode} ${t.recipient}`.toLowerCase().includes(q)) return false;
    return true;
  });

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
    setJenisTransaksi('Kas Keluar');
    setSumberDana(defaultSumber);
    setNoRekening(reks[0]?.noRekening || '');
    setKodeProgram(firstDipa?.kodeProgram || 'WA');
    setAccountCode(firstDipa?.code || '');
    setKodeKegiatan('');
    setNoGu('');
    setMekanismeBayar(defaultSumber === 'HIBAH' ? 'Hibah Langsung (SP2HL)' : 'UP/GUP');
    setProofType('Kwitansi & Nota');
    setDescription('');
    setRecipient('-');
    setAmount('');
    setJenisPajak('Tanpa Pajak');
    setPajak('0');
    setLampiran('');
    setCorrectionReason('');
    setModalOpen(true);
  }

  function openEditModal(t: TransactionItem) {
    setEditId(t.id);
    setBkuDate(t.bkuDate);
    setBkuNo(t.bkuNo);
    setJenisTransaksi(t.jenisTransaksi);
    setSumberDana(t.sumberDana);
    setNoRekening(t.noRekening);
    setKodeProgram(t.kodeProgram);
    setAccountCode(t.accountCode);
    setKodeKegiatan(t.kodeKegiatan);
    setNoGu(t.noGu);
    setMekanismeBayar(t.mekanismeBayar);
    setProofType(t.proofType);
    setDescription(t.description);
    setRecipient(t.recipient);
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
          jenisTransaksi,
          sumberDana,
          noRekening,
          kodeProgram,
          accountCode,
          kodeKegiatan,
          noGu: sumberDana === 'APBN' ? noGu : '',
          mekanismeBayar,
          proofType,
          description,
          recipient,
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
    <section className="page-section space-y-5">
      <div className="bg-white/95 p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/70 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#0f294a]">Transaksi Kas</h2>
          <p className="text-xs text-slate-500">Pencatatan kas masuk, kas keluar, bukti transaksi, dan alur verifikasi PMK.</p>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <button
            onClick={() => openNewModal('APBN')}
            className="bg-gradient-to-r from-[#0f294a] to-[#1d4ed8] text-white text-[11px] sm:text-xs font-semibold px-3 sm:px-4 py-2.5 sm:py-2 rounded-full shadow-md flex items-center justify-center space-x-1.5"
          >
            <PlusCircle className="w-4 h-4 shrink-0" />
            <span className="truncate">Transaksi APBN</span>
          </button>
          <button
            onClick={() => openNewModal('HIBAH')}
            className="bg-gradient-to-r from-teal-600 to-emerald-600 text-white text-[11px] sm:text-xs font-semibold px-3 sm:px-4 py-2.5 sm:py-2 rounded-full shadow-md flex items-center justify-center space-x-1.5"
          >
            <HeartHandshake className="w-4 h-4 shrink-0" />
            <span className="truncate">Transaksi Hibah</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 bg-white/95 p-2.5 sm:p-2 rounded-2xl border border-slate-200/70 shadow-sm text-xs">
        <div className="flex overflow-x-auto no-scrollbar gap-1.5">
          <button
            onClick={() => setSub('daftar')}
            className={`simkas-subtab-btn shrink-0 px-3 py-2 ${sub === 'daftar' ? 'simkas-subtab-btn-active font-semibold text-white' : 'font-medium text-slate-600 hover:bg-sky-50'}`}
          >
            Daftar Transaksi
          </button>
          <button
            onClick={() => setSub('lampiran')}
            className={`simkas-subtab-btn shrink-0 px-3 py-2 ${sub === 'lampiran' ? 'simkas-subtab-btn-active font-semibold text-white' : 'font-medium text-slate-600 hover:bg-sky-50'}`}
          >
            Upload Berkas Transaksi
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari BKU / uraian / akun..."
            className="px-3 py-2 sm:py-1.5 bg-sky-50/60 border border-sky-200 rounded-full text-xs flex-1 sm:flex-none sm:w-48"
          />
          <select value={sumberFilter} onChange={(e) => setSumberFilter(e.target.value as 'ALL' | 'APBN' | 'HIBAH')} className="px-2.5 py-2 sm:py-1.5 bg-sky-50 border border-sky-200 rounded-lg font-semibold">
            <option value="ALL">Semua Sumber</option>
            <option value="APBN">APBN</option>
            <option value="HIBAH">HIBAH</option>
          </select>
        </div>
      </div>

      <div className="bg-white/95 p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/70 shadow-sm text-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex overflow-x-auto no-scrollbar gap-1.5">
            <button
              onClick={() => setJenisFilter('ALL')}
              className={`shrink-0 px-3 py-1.5 rounded-xl font-semibold ${jenisFilter === 'ALL' ? 'bg-[#0f294a] text-white' : 'bg-sky-50 text-slate-600'}`}
            >
              Semua ({yearTxs.length})
            </button>
            <button
              onClick={() => setJenisFilter('Kas Keluar')}
              className={`shrink-0 px-3 py-1.5 rounded-xl font-semibold ${jenisFilter === 'Kas Keluar' ? 'bg-[#0f294a] text-white' : 'bg-sky-50 text-slate-600'}`}
            >
              Kas Keluar
            </button>
            <button
              onClick={() => setJenisFilter('Kas Masuk')}
              className={`shrink-0 px-3 py-1.5 rounded-xl font-semibold ${jenisFilter === 'Kas Masuk' ? 'bg-[#0f294a] text-white' : 'bg-sky-50 text-slate-600'}`}
            >
              Kas Masuk (RKB)
            </button>
          </div>
          <div className="text-[11px] text-slate-500">Dana masuk berasal dari RKB di Manajemen Anggaran.</div>
        </div>

        {/* Mobile Card List (md:hidden) */}
        <div className="md:hidden space-y-2.5">
          {filteredTxs.length === 0 ? (
            <div className="py-8 text-center text-slate-400">
              Belum ada transaksi untuk filter ini pada TA {activeYear}.
            </div>
          ) : (
            filteredTxs
              .slice()
              .reverse()
              .map((t) => {
                const [docName, docUrl] = t.lampiran.includes('|') ? t.lampiran.split('|') : [t.lampiran, ''];
                return (
                  <div key={t.id} className="p-3.5 rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white to-sky-50/30 space-y-2 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-mono font-bold text-[#0f294a] truncate">{t.bkuNo}</div>
                        <div className="text-[10px] text-slate-500">{t.bkuDate} • Akun {t.accountCode}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-extrabold text-[#0f294a]">{formatRupiah(t.amount)}</div>
                        {t.pajak > 0 && <div className="text-[10px] text-amber-700">Pajak: {formatRupiah(t.pajak)}</div>}
                      </div>
                    </div>
                    <div className="text-slate-700 leading-snug">{t.description}</div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${t.sumberDana === 'HIBAH' ? 'bg-emerald-100 text-emerald-800' : 'bg-sky-100 text-[#0f294a]'}`}>
                        {t.sumberDana}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${t.kodeProgram === 'CQ' ? 'bg-indigo-100 text-indigo-800' : 'bg-[#0f294a] text-white'}`}>
                        {t.kodeProgram}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${t.statusVerifikasi === 'Terverifikasi' ? 'bg-emerald-100 text-emerald-800' : t.statusVerifikasi === 'Menunggu Verifikasi' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>
                        {t.statusVerifikasi}
                      </span>
                      {(t.noGu || t.noSphl) && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-indigo-50 text-indigo-700">
                          {t.noGu || t.noSphl}
                        </span>
                      )}
                    </div>
                    {docName && (
                      <div className="text-[10px]">
                        {docUrl ? (
                          <a href={docUrl} target="_blank" rel="noreferrer" className="text-sky-600 underline inline-flex items-center gap-1">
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
                        <label className="cursor-pointer px-3 py-1.5 bg-emerald-600 text-white rounded-lg inline-flex items-center gap-1">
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
                          {canVerify && t.statusVerifikasi !== 'Terverifikasi' && (
                            <button onClick={() => verifyTx(t.id, 'Terverifikasi')} className="text-emerald-600">Verifikasi</button>
                          )}
                          <button onClick={() => openEditModal(t)} className="text-sky-600">Edit</button>
                          <button onClick={() => deleteTx(t.id)} className="text-red-600">Hapus</button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
          )}
        </div>

        {/* Desktop Table (hidden md:block) */}
        <div className="hidden md:block overflow-x-auto mobile-scroll-table">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-sky-50 text-[#0f294a]">
              <th className="py-2.5 px-3">No. BKU &amp; Tgl</th>
              <th className="py-2.5 px-3">Sumber / Prog</th>
              <th className="py-2.5 px-3">Akun &amp; Uraian</th>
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
                  Belum ada transaksi untuk filter ini pada TA {activeYear}.
                </td>
              </tr>
            ) : (
              filteredTxs.slice().reverse().map((t) => {
                const [docName, docUrl] = t.lampiran.includes('|') ? t.lampiran.split('|') : [t.lampiran, ''];
                return (
                  <tr key={t.id} className="border-b border-slate-100 hover:bg-sky-50/40">
                    <td className="py-2.5 px-3">
                      <div className="font-mono font-bold text-[#0f294a]">{t.bkuNo}</div>
                      <div className="text-[11px] text-slate-500">{t.bkuDate}</div>
                    </td>
                    <td className="py-2.5 px-3 space-y-1">
                      <div className="flex items-center space-x-1">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${t.sumberDana === 'HIBAH' ? 'bg-emerald-100 text-emerald-800' : 'bg-sky-100 text-[#0f294a]'}`}>
                          {t.sumberDana}
                        </span>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${t.kodeProgram === 'CQ' ? 'bg-indigo-100 text-indigo-800' : 'bg-[#0f294a] text-white'}`}>
                          {t.kodeProgram}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500">{t.jenisTransaksi} • {t.mekanismeBayar}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-mono font-semibold text-sky-700">{t.accountCode}</div>
                      <div className="text-slate-700">{t.description}</div>
                      <div className="text-[10px] text-slate-400">Rek: {t.noRekening}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="font-bold text-[#0f294a]">{formatRupiah(t.amount)}</div>
                      {t.pajak > 0 && <div className="text-[10px] text-amber-700">Pajak: {formatRupiah(t.pajak)}</div>}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                      {t.noGu || t.noSphl || '-'}
                    </td>
                    <td className="py-2.5 px-3 space-y-1">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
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
                            <a href={docUrl} target="_blank" rel="noreferrer" className="text-[10px] text-sky-600 hover:underline inline-flex items-center space-x-1">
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
                        <label className="cursor-pointer px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-semibold inline-flex items-center space-x-1">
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
                          {canVerify && t.statusVerifikasi !== 'Terverifikasi' && (
                            <button
                              onClick={() => verifyTx(t.id, 'Terverifikasi')}
                              className="text-emerald-600 hover:underline font-semibold inline-flex items-center"
                              title="Verifikasi"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 mr-0.5" />
                              Verif
                            </button>
                          )}
                          <button onClick={() => openEditModal(t)} className="text-sky-600 hover:underline">Edit</button>
                          <button onClick={() => deleteTx(t.id)} className="text-red-600 hover:underline">Hapus</button>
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

      {/* Modal Input / Edit Transaksi */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/55 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-200 flex flex-col max-h-[92vh]">
            <div className="bg-gradient-to-r from-[#0f294a] to-[#1e40af] text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-bold text-sm">
                {editId ? 'Koreksi / Edit Transaksi Keuangan' : `Input Transaksi Baru (${sumberDana})`}
              </h3>
              <button onClick={() => setModalOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitTx(false);
              }}
              className="p-5 sm:p-6 space-y-4 overflow-y-auto text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tanggal Transaksi *</label>
                  <input type="date" required value={bkuDate} onChange={(e) => setBkuDate(e.target.value)} className="w-full h-10 px-3 bg-sky-50/50 border rounded-xl" />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-semibold text-slate-700">Nomor Bukti / BKU *</label>
                    <button type="button" onClick={() => setBkuNo(nextBkuNo(bkuDate.substring(0, 4) || activeYear))} className="text-[11px] font-semibold text-sky-700 hover:underline">
                      Reset Otomatis
                    </button>
                  </div>
                  <input required value={bkuNo} onChange={(e) => setBkuNo(e.target.value)} className="w-full h-10 px-3 bg-sky-50/50 border rounded-xl font-mono font-bold text-[#0f294a]" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Jenis Transaksi</label>
                  <select value={jenisTransaksi} onChange={(e) => setJenisTransaksi(e.target.value)} className="w-full h-10 px-3 bg-sky-50/50 border rounded-xl font-semibold">
                    <option value="Kas Keluar">Kas Keluar</option>
                    <option value="Kas Masuk">Kas Masuk</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Sumber Dana *</label>
                  <select
                    value={sumberDana}
                    onChange={(e) => {
                      const next = e.target.value;
                      setSumberDana(next);
                      const r = appData.accountsBank.find((x) => x.sumberDana === next);
                      setNoRekening(r?.noRekening || '');
                      setMekanismeBayar(next === 'HIBAH' ? 'Hibah Langsung (SP2HL)' : 'UP/GUP');
                    }}
                    className="w-full h-10 px-3 bg-sky-50/50 border rounded-xl font-semibold"
                  >
                    <option value="APBN">APBN</option>
                    <option value="HIBAH">HIBAH</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Rekening Bank *</label>
                  <select required value={noRekening} onChange={(e) => setNoRekening(e.target.value)} className="w-full h-10 px-3 bg-sky-50/50 border rounded-xl">
                    {availableReks.map((r) => (
                      <option key={r.id} value={r.noRekening}>
                        {r.noRekening} — {r.namaRekening}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Program PMK (WA / CQ) *</label>
                  <select
                    value={kodeProgram}
                    onChange={(e) => {
                      const p = e.target.value;
                      setKodeProgram(p);
                      const first = appData.dipa.find((d) => String(d.tahun) === String(activeYear) && d.sumberDana === sumberDana && d.kodeProgram === p);
                      setAccountCode(first?.code || '');
                    }}
                    className="w-full h-10 px-3 bg-sky-50/50 border rounded-xl font-semibold"
                  >
                    <option value="WA">WA — Dukungan Manajemen</option>
                    <option value="CQ">CQ — Penyelenggaraan Pemilu</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kode Akun Anggaran (BAS) *</label>
                  <select required value={accountCode} onChange={(e) => setAccountCode(e.target.value)} className="w-full h-10 px-3 bg-sky-50/50 border rounded-xl">
                    <option value="">-- Pilih Kode Akun --</option>
                    {availableDipas.map((d) => (
                      <option key={d.id} value={d.code}>
                        {d.code} — {d.description} (Sisa: {formatRupiah(d.remaining)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mekanisme Bayar</label>
                  <select value={mekanismeBayar} onChange={(e) => setMekanismeBayar(e.target.value)} className="w-full h-10 px-3 bg-sky-50/50 border rounded-xl">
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
                    <select value={noGu} onChange={(e) => setNoGu(e.target.value)} disabled={mekanismeBayar !== 'UP/GUP'} className="w-full h-10 px-3 bg-sky-50/50 border rounded-xl disabled:bg-slate-100">
                      <option value="">-- Belum Masuk GU --</option>
                      {availableGus.map((g) => (
                        <option key={g.id} value={g.noGu}>{g.noGu} ({g.status})</option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Jenis Bukti</label>
                  <select value={proofType} onChange={(e) => setProofType(e.target.value)} className="w-full h-10 px-3 bg-sky-50/50 border rounded-xl">
                    <option value="Kwitansi & Nota">Kwitansi &amp; Nota</option>
                    <option value="Nota / Bon">Nota / Bon</option>
                    <option value="Faktur Pajak">Faktur Pajak</option>
                    <option value="Surat Perjalanan Dinas (SPD)">Surat Perjalanan Dinas (SPD)</option>
                    <option value="Daftar Honorarium">Daftar Honorarium</option>
                    <option value="SP2HL / MPHL-BJS">SP2HL / MPHL-BJS</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Rincian Kegiatan / Bagian RKB <span className="text-[11px] font-normal text-slate-400">(Sesuai Program &amp; Akun)</span>
                </label>
                <select value={kodeKegiatan} onChange={(e) => setKodeKegiatan(e.target.value)} className="w-full h-10 px-3 bg-sky-50/50 border rounded-xl font-medium text-[#0f294a]">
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
                <label className="block font-semibold text-slate-700 mb-1">Uraian Transaksi *</label>
                <textarea required rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Belanja keperluan alat tulis kantor..." className="w-full p-3 bg-sky-50/50 border rounded-xl" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nilai Transaksi (Rp) *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={amount}
                    onChange={(e) => {
                      setAmount(e.target.value);
                      setPajak(String(calcTax(parseFloat(e.target.value) || 0, jenisPajak)));
                    }}
                    className="w-full h-10 px-3 bg-sky-50/50 border rounded-xl font-bold text-[#0f294a]"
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
                    className="w-full h-10 px-3 bg-sky-50/50 border rounded-xl"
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
                  <input type="number" min="0" value={pajak} onChange={(e) => setPajak(e.target.value)} className="w-full h-10 px-3 bg-sky-50/50 border rounded-xl font-semibold text-amber-700" />
                </div>
              </div>

              <div className="p-3 bg-slate-50 border rounded-2xl space-y-2">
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
                {lampiran && <div className="text-[11px] text-emerald-700 font-semibold">Terlampir: {lampiran.split('|')[0]}</div>}
              </div>

              {editId && (
                <div>
                  <label className="block font-semibold text-amber-700 mb-1">Alasan Koreksi (Aturan 8)</label>
                  <input value={correctionReason} onChange={(e) => setCorrectionReason(e.target.value)} placeholder="Jelaskan alasan koreksi..." className="w-full h-10 px-3 bg-amber-50 border border-amber-300 rounded-xl" />
                </div>
              )}

              <div className="pt-3 border-t flex justify-end gap-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 bg-slate-100 rounded-xl font-medium">Batal</button>
                <button disabled={saving || uploading} type="submit" className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded-xl">
                  {saving ? 'Menyimpan...' : 'Simpan Draft'}
                </button>
                <button disabled={saving || uploading} type="button" onClick={() => submitTx(true)} className="px-4 py-2 bg-[#0f294a] hover:bg-sky-900 text-white font-semibold rounded-xl">
                  Simpan &amp; Ajukan Verifikasi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
