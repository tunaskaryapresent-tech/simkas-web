'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, Lock, Printer, X } from 'lucide-react';
import { formatRupiah } from '@/lib/format';
import { PrintOfficialHeader, PrintSignatureBlock } from './PrintOfficial';
import type { AppDataPayload, TransactionItem } from '@/lib/types';

function calcTax(amount: number, jenisPajak: string): number {
  if (!amount || amount <= 0) return 0;
  if (jenisPajak === 'PPN 11%') return Math.round((amount * 11) / 111);
  if (jenisPajak === 'PPh 21') return Math.round(amount * 0.05);
  if (jenisPajak === 'PPh 22 (1,5%)') return Math.round(amount * 0.015);
  if (jenisPajak === 'PPh 23 (2%)') return Math.round(amount * 0.02);
  if (jenisPajak === 'PPh 4(2)') return Math.round(amount * 0.1);
  return 0;
}

interface FormModalProps {
  open: boolean;
  sumberDana: 'APBN' | 'HIBAH';
  editTx: TransactionItem | null;
  appData: AppDataPayload;
  activeYear: string;
  onClose: () => void;
  onRefresh: () => void;
  showBanner: (type: 'success' | 'warning' | 'error', title: string, msg: string) => void;
}

export function TransactionFormModal({
  open,
  sumberDana,
  editTx,
  appData,
  activeYear,
  onClose,
  onRefresh,
  showBanner,
}: FormModalProps) {
  const [bkuDate, setBkuDate] = useState(`${activeYear}-01-15`);
  const [bkuNo, setBkuNo] = useState('');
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
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  function nextBkuNo(yr: string) {
    const count = appData.transactions.filter((t) => String(t.tahun) === String(yr)).length + 1;
    return `${String(count).padStart(3, '0')}/KPU.KABSMI/${yr}`;
  }

  useEffect(() => {
    if (!open) return;
    if (editTx) {
      setBkuDate(editTx.bkuDate);
      setBkuNo(editTx.bkuNo);
      setNoRekening(editTx.noRekening);
      setKodeProgram(editTx.kodeProgram);
      setAccountCode(editTx.accountCode);
      setKodeKegiatan(editTx.kodeKegiatan);
      setNoGu(editTx.noGu);
      setMekanismeBayar(editTx.mekanismeBayar);
      setProofType(editTx.proofType);
      setDescription(editTx.description);
      setRecipient(editTx.recipient === '-' ? '' : editTx.recipient);
      setAmount(String(editTx.amount));
      setJenisPajak(editTx.jenisPajak);
      setPajak(String(editTx.pajak));
      setLampiran(editTx.lampiran);
      setCorrectionReason('');
    } else {
      const reks = appData.accountsBank.filter((r) => r.sumberDana === sumberDana);
      const dipas = appData.dipa.filter(
        (d) => String(d.tahun) === String(activeYear) && d.sumberDana === sumberDana
      );
      const firstDipa = dipas[0];

      setBkuDate(new Date().toISOString().split('T')[0].replace(/^\d{4}/, activeYear));
      setBkuNo(nextBkuNo(activeYear));
      setNoRekening(reks[0]?.noRekening || '');
      setKodeProgram(firstDipa?.kodeProgram || 'WA');
      setAccountCode(firstDipa?.code || '');
      setKodeKegiatan(firstDipa?.kodeKegiatan || '');
      setNoGu('');
      setMekanismeBayar(sumberDana === 'HIBAH' ? 'Hibah Langsung (SP2HL)' : 'UP/GUP');
      setProofType(sumberDana === 'HIBAH' ? 'Kwitansi, SPBy, dan kwitansi belanja' : 'Kwitansi, SPBy, dan kwitansi belanja');
      setDescription('');
      setRecipient('');
      setAmount('');
      setJenisPajak('Tanpa Pajak');
      setPajak('0');
      setLampiran('');
      setCorrectionReason('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editTx, sumberDana, activeYear]);

  if (!open) return null;

  const effectiveSumber: 'APBN' | 'HIBAH' = editTx
    ? editTx.sumberDana === 'HIBAH'
      ? 'HIBAH'
      : 'APBN'
    : sumberDana;

  const availableReks = appData.accountsBank.filter((r) => r.sumberDana === effectiveSumber);
  const availableDipas = appData.dipa.filter(
    (d) =>
      String(d.tahun) === String(activeYear) &&
      d.sumberDana === effectiveSumber &&
      d.kodeProgram === kodeProgram
  );
  const availableGus = appData.guList.filter(
    (g) =>
      String(g.tahun) === String(activeYear) &&
      g.status !== 'Diajukan' &&
      g.status !== 'Disahkan SAKTI' &&
      g.status !== 'SP2D Cair'
  );
  const AUTO_GU_LIMIT = 10_000_000;
  const selectedBank = availableReks.find((r) => r.noRekening === noRekening) || null;

  // Live monitoring serapan >= 80% / > 100%
  const selectedDipa =
    availableDipas.find((d) => d.code === accountCode && (!kodeKegiatan || d.kodeKegiatan === kodeKegiatan)) ||
    availableDipas.find((d) => d.code === accountCode) ||
    null;

  const inputAmountNum = parseFloat(amount) || 0;
  const isEditingSameAccount =
    editTx &&
    editTx.accountCode === accountCode &&
    editTx.sumberDana === effectiveSumber &&
    editTx.kodeProgram === kodeProgram;

  const projectedRealization = selectedDipa
    ? Math.max(0, selectedDipa.realization - (isEditingSameAccount ? editTx.amount : 0)) + inputAmountNum
    : 0;
  const projectedPct =
    selectedDipa && selectedDipa.paguAkhir > 0 ? (projectedRealization / selectedDipa.paguAkhir) * 100 : 0;
  const projectedRemaining = selectedDipa ? selectedDipa.paguAkhir - projectedRealization : 0;

  // Pratinjau siklus GU otomatis (per Rp 10 juta)
  const autoGuPreview = (() => {
    if (effectiveSumber !== 'APBN' || mekanismeBayar !== 'UP/GUP') return null;
    if (editTx && editTx.noGu) {
      return { label: `${editTx.noGu} (Siklus tercatat)`, willRollOver: false };
    }
    const matchingOpen = availableGus.find(
      (g) => g.totalNilai === 0 || g.totalNilai + inputAmountNum <= AUTO_GU_LIMIT
    );
    if (matchingOpen) {
      return {
        label: `Otomatis masuk ${matchingOpen.noGu} (${formatRupiah(matchingOpen.totalNilai + inputAmountNum)} / Rp 10 jt)`,
        willRollOver: false,
      };
    }
    const yearGusCount = appData.guList.filter((g) => String(g.tahun) === String(activeYear)).length;
    const nextLabel = `GU-${String(yearGusCount + 1).padStart(2, '0')}`;
    return {
      label: `Otomatis buka siklus baru ${nextLabel} (per Rp 10 jt)`,
      willRollOver: true,
    };
  })();

  async function handleFileUpload(file: File) {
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
          txId: editTx?.id || null,
          bkuNo,
          sumberDana: effectiveSumber,
          tahun: activeYear,
        }),
      });
      const json = await res.json();
      if (json.ok) {
        setLampiran(json.data.storedValue);
        showBanner('success', 'Upload Berhasil', json.message);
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
          id: editTx?.id || null,
          bkuNo,
          bkuDate,
          jenisTransaksi: 'Kas Keluar',
          sumberDana: effectiveSumber,
          noRekening,
          kodeProgram,
          accountCode,
          kodeKegiatan,
          noGu: effectiveSumber === 'APBN' && mekanismeBayar === 'UP/GUP' ? (editTx ? noGu : '') : '',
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
        onClose();
        showBanner('success', 'Berhasil', json.message);
        onRefresh();
      } else {
        showBanner('error', 'Validasi Gagal', json.message);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/60 no-print">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-200 flex flex-col max-h-[92vh]">
        <div
          className={`text-white px-5 py-3.5 flex items-center justify-between ${
            effectiveSumber === 'HIBAH' ? 'bg-[#0d5747]' : 'bg-[#0b2447]'
          }`}
        >
          <div>
            <h3 className="font-bold text-sm">
              {editTx
                ? `Koreksi / Edit Belanja ${effectiveSumber}`
                : effectiveSumber === 'HIBAH'
                ? 'Input Belanja Dana Hibah'
                : 'Input Belanja APBN'}
            </h3>
            <p className="text-[11px] text-white/75">
              Tahun Anggaran {activeYear} • Sumber dana terkunci otomatis ke {effectiveSumber}
            </p>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-white/10">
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
                  effectiveSumber === 'HIBAH'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-blue-50 border-blue-200 text-[#0b2447]'
                }`}
              >
                <span>
                  {effectiveSumber === 'HIBAH' ? 'HIBAH — Dana Hibah Langsung' : 'APBN — Rupiah Murni'}
                </span>
                <Lock className="w-3.5 h-3.5 opacity-60 shrink-0" />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Rekening Bank ({effectiveSumber}) *</label>
              <select
                required
                value={noRekening}
                onChange={(e) => setNoRekening(e.target.value)}
                className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-lg"
              >
                {availableReks.length === 0 ? (
                  <option value="">-- Belum ada rekening {effectiveSumber} --</option>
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
                    (d) =>
                      String(d.tahun) === String(activeYear) &&
                      d.sumberDana === effectiveSumber &&
                      d.kodeProgram === p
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
                onChange={(e) => {
                  const code = e.target.value;
                  setAccountCode(code);
                  const matched = availableDipas.find((d) => d.code === code);
                  if (matched?.kodeKegiatan) {
                    setKodeKegiatan(matched.kodeKegiatan);
                  }
                }}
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
                  .filter(
                    (a) =>
                      String(a.tahun) === String(activeYear) &&
                      (!kodeProgram || a.program.toUpperCase().includes(kodeProgram))
                  )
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
                list="simkas-supplier-list-shared"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder="Nama toko / penyedia / penerima..."
                className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-lg"
              />
              <datalist id="simkas-supplier-list-shared">
                {appData.suppliers.map((s) => (
                  <option key={s.id} value={s.nama} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Baris 5: Mekanisme Bayar, Nomor GU (APBN only), Jenis Bukti */}
          <div className={`grid grid-cols-1 ${effectiveSumber === 'APBN' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-3`}>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Mekanisme Bayar</label>
              <select
                value={mekanismeBayar}
                onChange={(e) => setMekanismeBayar(e.target.value)}
                className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-lg"
              >
                {effectiveSumber === 'HIBAH' ? (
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
            {effectiveSumber === 'APBN' && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Siklus GU (Otomatis / Rp 10 Juta)</label>
                <div
                  className={`h-10 px-3 rounded-lg border flex items-center text-[11px] font-semibold truncate ${
                    mekanismeBayar !== 'UP/GUP'
                      ? 'bg-slate-100 border-slate-200 text-slate-500'
                      : autoGuPreview?.willRollOver
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-blue-50 border-blue-200 text-[#0b2447]'
                  }`}
                  title={mekanismeBayar !== 'UP/GUP' ? `Mekanisme ${mekanismeBayar} tidak masuk GU` : autoGuPreview?.label}
                >
                  <span className="truncate">
                    {mekanismeBayar !== 'UP/GUP'
                      ? `Non-GU (${mekanismeBayar})`
                      : autoGuPreview?.label || 'Otomatis masuk siklus aktif'}
                  </span>
                </div>
              </div>
            )}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Jenis Bukti</label>
              <select
                value={proofType}
                onChange={(e) => setProofType(e.target.value)}
                className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-lg"
              >
                <option value="Kwitansi, SPBy, dan kwitansi belanja">Kwitansi, SPBy, dan kwitansi belanja</option>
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

          {/* Live Peringatan Serapan >= 80% / Over Pagu */}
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
                <span className="tabular-nums">Sisa Setelah Transaksi: {formatRupiah(projectedRemaining)}</span>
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
                <span>Sisa Pagu Sekarang: {formatRupiah(selectedDipa.remaining)}</span>
                <span>Realisasi Proyeksi: {formatRupiah(projectedRealization)}</span>
              </div>
              {selectedBank && (
                <div className="pt-1.5 border-t border-black/5 flex flex-wrap justify-between gap-2 text-[10px] text-slate-600 tabular-nums">
                  <span>Saldo Bank ({selectedBank.namaBank}): {formatRupiah(selectedBank.saldoAkhir)}</span>
                  <span className="font-semibold text-[#0b2447]">
                    Saldo Bank Setelah Transaksi:{' '}
                    {formatRupiah(
                      selectedBank.saldoAkhir +
                        (editTx && editTx.noRekening === selectedBank.noRekening ? editTx.amount : 0) -
                        inputAmountNum
                    )}
                  </span>
                </div>
              )}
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

          {editTx && (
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
              onClick={onClose}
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
  );
}

export function KwitansiPrintModal({
  tx,
  appData,
  onClose,
}: {
  tx: TransactionItem | null;
  appData: AppDataPayload;
  onClose: () => void;
}) {
  if (!tx) return null;

  return (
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
            <button onClick={onClose} className="p-1 rounded hover:bg-white/10">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8 text-xs text-slate-800 space-y-4">
          <PrintOfficialHeader
            satker={appData.satker}
            title="KWITANSI / BUKTI PENGELUARAN KAS"
            subtitle={`No. BKU: ${tx.bkuNo} • Tahun Anggaran ${tx.tahun}`}
          />

          <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg text-[11px]">
            <div>
              <span className="text-slate-500">Sumber Dana:</span>{' '}
              <strong className="text-[#0b2447]">{tx.sumberDana}</strong>
            </div>
            <div>
              <span className="text-slate-500">Program / MAK:</span>{' '}
              <strong className="font-mono text-[#0b2447]">
                076.01.{tx.kodeProgram} / {tx.accountCode}
              </strong>
            </div>
            <div>
              <span className="text-slate-500">Mekanisme Bayar:</span>{' '}
              <strong>{tx.mekanismeBayar}</strong>
              {tx.noGu ? ` (${tx.noGu})` : ''}
            </div>
            <div>
              <span className="text-slate-500">Rekening Bank:</span>{' '}
              <strong className="font-mono">{tx.noRekening || '-'}</strong>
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
                <td className="border border-slate-300 px-3 py-2 font-semibold">{tx.recipient || '-'}</td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-3 py-2 bg-slate-50 font-semibold">Untuk Pembayaran</td>
                <td className="border border-slate-300 px-3 py-2">{tx.description}</td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-3 py-2 bg-slate-50 font-semibold">Jenis Bukti</td>
                <td className="border border-slate-300 px-3 py-2">{tx.proofType}</td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-3 py-2 bg-slate-50 font-semibold">Jumlah Bruto</td>
                <td className="border border-slate-300 px-3 py-2 font-bold tabular-nums">{formatRupiah(tx.amount)}</td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-3 py-2 bg-slate-50 font-semibold">
                  Potongan Pajak ({tx.jenisPajak})
                </td>
                <td className="border border-slate-300 px-3 py-2 tabular-nums text-amber-800">
                  {formatRupiah(tx.pajak)}
                </td>
              </tr>
              <tr className="bg-slate-100">
                <td className="border border-slate-300 px-3 py-2.5 font-extrabold text-[#0b2447]">
                  Jumlah Dibayarkan (Bersih)
                </td>
                <td className="border border-slate-300 px-3 py-2.5 font-extrabold text-sm text-[#0b2447] tabular-nums">
                  {formatRupiah(Math.max(0, tx.amount - tx.pajak))}
                </td>
              </tr>
            </tbody>
          </table>

          <PrintSignatureBlock satker={appData.satker} dateStr={tx.bkuDate} showKpa={false} />
        </div>
      </div>
    </div>
  );
}
