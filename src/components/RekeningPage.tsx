'use client';

import { useState } from 'react';
import { CheckCircle2, Lock, Pencil, Plus, Unlock, Upload, X } from 'lucide-react';
import { formatRupiah } from '@/lib/format';
import { matchesDateFilter, type DateFilterValue } from '@/lib/date-filter';
import { TransactionDateFilterBar } from './TransactionDateFilterBar';
import type { AppDataPayload, SessionUser } from '@/lib/types';

type AccountBankItem = AppDataPayload['accountsBank'][number];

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
  const [mutDateFilter, setMutDateFilter] = useState<DateFilterValue>({ mode: 'all', dateFrom: '', dateTo: '' });
  const [saving, setSaving] = useState(false);

  // Modal Edit Saldo Kas Bank
  const [editRek, setEditRek] = useState<AccountBankItem | null>(null);
  const [editMode, setEditMode] = useState<'saldoAkhir' | 'saldoAwal'>('saldoAkhir');
  const [editAmount, setEditAmount] = useState('');
  const [editNamaBank, setEditNamaBank] = useState('');
  const [editNamaRek, setEditNamaRek] = useState('');
  const [editReason, setEditReason] = useState('');

  const muts = appData.bankMutations.filter(
    (m) => String(m.tahun) === String(activeYear) && matchesDateFilter(m.tanggal, mutDateFilter, activeYear)
  );
  const totalSaldoKasBank = appData.accountsBank.reduce((acc, r) => acc + r.saldoAkhir, 0);
  const totalSaldoApbn = appData.accountsBank
    .filter((r) => r.sumberDana === 'APBN')
    .reduce((acc, r) => acc + r.saldoAkhir, 0);
  const totalSaldoHibah = appData.accountsBank
    .filter((r) => r.sumberDana === 'HIBAH')
    .reduce((acc, r) => acc + r.saldoAkhir, 0);

  function openEditBalance(r: AccountBankItem) {
    setEditRek(r);
    setEditMode('saldoAkhir');
    setEditAmount(String(r.saldoAkhir));
    setEditNamaBank(r.namaBank);
    setEditNamaRek(r.namaRekening);
    setEditReason('');
  }

  async function submitEditBalance(e: React.FormEvent) {
    e.preventDefault();
    if (!editRek) return;
    setSaving(true);
    try {
      const res = await fetch('/api/master', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'updateBankBalance',
          id: editRek.id,
          mode: editMode,
          amount: parseFloat(editAmount) || 0,
          namaBank: editNamaBank,
          namaRekening: editNamaRek,
          reason: editReason || 'Penyesuaian Saldo Kas Bank',
        }),
      });
      const json = await res.json();
      if (json.ok) {
        setEditRek(null);
        showBanner('success', 'Saldo Kas Bank Diperbarui', json.message);
        onRefresh();
      } else {
        showBanner('error', 'Gagal Memperbarui Saldo', json.message);
      }
    } finally {
      setSaving(false);
    }
  }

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
    <section className="page-section space-y-4">
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#0b2447]">Manajemen Rekening Bank</h2>
          <p className="text-xs text-slate-500">Pemantauan saldo seluruh rekening APBN &amp; Hibah serta pencatatan mutasi / impor rekening koran.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {user.role === 'Administrator' && (
            <>
              <input type="month" value={periodToToggle} onChange={(e) => setPeriodToToggle(e.target.value)} className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg" />
              <button onClick={togglePeriod} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-[#0b2447] font-semibold rounded-lg inline-flex items-center space-x-1 transition">
                {appData.closedPeriods.includes(periodToToggle) ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                <span>{appData.closedPeriods.includes(periodToToggle) ? 'Buka Periode' : 'Tutup Periode'}</span>
              </button>
            </>
          )}
          <button
            onClick={() => setSub('mutasi')}
            className="bg-[#0b2447] hover:bg-[#123568] text-white text-xs font-semibold px-4 py-2 rounded-lg flex items-center space-x-1.5 transition"
          >
            <Plus className="w-4 h-4" />
            <span>Mutasi &amp; Rekening Koran</span>
          </button>
        </div>
      </div>

      <div className="flex overflow-x-auto no-scrollbar gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200 shadow-sm text-xs">
        <button onClick={() => setSub('daftar')} className={`simkas-subtab-btn shrink-0 px-3 py-2 ${sub === 'daftar' ? 'simkas-subtab-btn-active font-semibold text-white' : 'font-medium text-slate-600 hover:bg-slate-100'}`}>
          Daftar &amp; Saldo Rekening
        </button>
        <button onClick={() => setSub('mutasi')} className={`simkas-subtab-btn shrink-0 px-3 py-2 ${sub === 'mutasi' ? 'simkas-subtab-btn-active font-semibold text-white' : 'font-medium text-slate-600 hover:bg-slate-100'}`}>
          Mutasi Bank &amp; Impor Koran
        </button>
      </div>

      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm text-xs">
        {sub === 'daftar' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Total Saldo Kas Bank</div>
                <div className="text-base font-extrabold text-[#0b2447] mt-0.5 tabular-nums">{formatRupiah(totalSaldoKasBank)}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200">
                <div className="text-slate-500">Total Kas Bank APBN</div>
                <div className="text-base font-extrabold text-[#0d4a94] mt-0.5 tabular-nums">{formatRupiah(totalSaldoApbn)}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                <div className="text-slate-500">Total Kas Bank Hibah</div>
                <div className="text-base font-extrabold text-emerald-700 mt-0.5 tabular-nums">{formatRupiah(totalSaldoHibah)}</div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
                    <th className="py-2.5 px-3">No. Rekening</th>
                    <th className="py-2.5 px-3">Bank</th>
                    <th className="py-2.5 px-3">Nama Rekening</th>
                    <th className="py-2.5 px-3">Sumber Dana</th>
                    <th className="py-2.5 px-3 text-right">Saldo Awal</th>
                    <th className="py-2.5 px-3 text-right">Mutasi Netto</th>
                    <th className="py-2.5 px-3 text-right">Saldo Akhir</th>
                    <th className="py-2.5 px-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {appData.accountsBank.map((r) => (
                    <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 font-mono font-bold text-[#0b2447] whitespace-nowrap">{r.noRekening}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">{r.namaBank}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-700">{r.namaRekening}</td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${r.sumberDana === 'HIBAH' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-[#0b2447]'}`}>
                          {r.sumberDana}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">{formatRupiah(r.saldoAwal)}</td>
                      <td className="py-2.5 px-3 text-right font-semibold text-[#0d4a94] tabular-nums whitespace-nowrap">{formatRupiah(r.mutasiNet)}</td>
                      <td className="py-2.5 px-3 text-right font-extrabold text-emerald-700 tabular-nums whitespace-nowrap">{formatRupiah(r.saldoAkhir)}</td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditBalance(r)}
                          className="px-2.5 py-1 rounded-lg bg-[#0b2447]/5 hover:bg-[#0b2447] text-[#0b2447] hover:text-white border border-[#0b2447]/20 font-semibold text-[11px] inline-flex items-center gap-1 transition"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Edit Saldo</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await callMutasi({ action: 'save', tanggal, noRekening, tipe, uraian, nominal: parseFloat(nominal) || 0, referensiBank });
                if (res?.ok) { setUraian(''); setNominal(''); setReferensiBank(''); }
              }}
              className="grid grid-cols-1 sm:grid-cols-6 gap-2 p-4 bg-slate-50 border border-slate-200 rounded-xl items-end"
            >
              <input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} className="px-2.5 py-2 bg-white border border-slate-300 rounded-lg" />
              <select value={noRekening} onChange={(e) => setNoRekening(e.target.value)} className="px-2.5 py-2 bg-white border border-slate-300 rounded-lg">
                {appData.accountsBank.map((r) => (
                  <option key={r.id} value={r.noRekening}>{r.noRekening}</option>
                ))}
              </select>
              <select value={tipe} onChange={(e) => setTipe(e.target.value)} className="px-2.5 py-2 bg-white border border-slate-300 rounded-lg">
                <option value="Kredit">Kredit (Masuk)</option>
                <option value="Debit">Debit (Keluar)</option>
              </select>
              <input required value={uraian} onChange={(e) => setUraian(e.target.value)} placeholder="Uraian mutasi" className="px-2.5 py-2 bg-white border border-slate-300 rounded-lg" />
              <input required type="number" min="1" value={nominal} onChange={(e) => setNominal(e.target.value)} placeholder="Nominal Rp" className="px-2.5 py-2 bg-white border border-slate-300 rounded-lg font-bold tabular-nums" />
              <button disabled={saving} type="submit" className="bg-[#0b2447] hover:bg-[#123568] text-white font-semibold rounded-lg py-2 px-3 transition">Catat Mutasi</button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl">
              <div className="text-slate-700 font-semibold">Impor Rekening Koran CSV (Tanggal, Tipe, Uraian, Nominal, Ref) untuk rekening terpilih:</div>
              <label className="cursor-pointer px-3.5 py-1.5 bg-[#0e7457] hover:bg-[#0a5c45] text-white font-semibold rounded-lg inline-flex items-center space-x-1.5 transition">
                <Upload className="w-3.5 h-3.5" />
                <span>Pilih &amp; Impor CSV</span>
                <input
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const fileContent = await f.text();
                    await callMutasi({ action: 'importCsv', noRekening, fileContent });
                  }}
                />
              </label>
            </div>

            <TransactionDateFilterBar
              value={mutDateFilter}
              onChange={setMutDateFilter}
              activeYear={activeYear}
              matchedCount={muts.length}
              matchedTotal={muts.reduce((acc, m) => acc + m.nominal, 0)}
              compact
            />

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
                    <th className="py-2 px-3">ID &amp; Tgl</th><th className="py-2 px-3">Rekening</th><th className="py-2 px-3">Tipe</th><th className="py-2 px-3">Uraian</th><th className="py-2 px-3 text-right">Nominal</th><th className="py-2 px-3">Status</th><th className="py-2 px-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {muts.length === 0 ? (
                    <tr><td colSpan={7} className="py-6 text-center text-slate-400">Belum ada mutasi bank tercatat.</td></tr>
                  ) : (
                    muts.map((m) => (
                      <tr key={m.id} className="border-b border-slate-100 hover:bg-slate-50/80">
                        <td className="py-2.5 px-3 font-mono">{m.idMutasi}<div className="text-[10px] text-slate-400">{m.tanggal}</div></td>
                        <td className="py-2.5 px-3 font-mono">{m.noRekening}</td>
                        <td className="py-2.5 px-3">{m.tipe}</td>
                        <td className="py-2.5 px-3">{m.uraian}</td>
                        <td className="py-2.5 px-3 text-right font-bold tabular-nums">{formatRupiah(m.nominal)}</td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${m.statusRekonsiliasi === 'Cocok' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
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

      {/* MODAL EDIT SALDO KAS BANK */}
      {editRek && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 no-print">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="bg-[#0b2447] text-white px-5 py-3.5 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Edit Jumlah Saldo Kas Bank</h3>
                <p className="text-[11px] text-white/75 font-mono">
                  {editRek.noRekening} • {editRek.sumberDana}
                </p>
              </div>
              <button type="button" onClick={() => setEditRek(null)} className="p-1 rounded hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={submitEditBalance} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200 tabular-nums">
                <div>
                  <div className="text-[10px] text-slate-500">Saldo Awal</div>
                  <div className="font-bold text-slate-700">{formatRupiah(editRek.saldoAwal)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Mutasi BKU</div>
                  <div className="font-bold text-[#0d4a94]">{formatRupiah(editRek.mutasiNet)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Saldo Akhir</div>
                  <div className="font-extrabold text-emerald-700">{formatRupiah(editRek.saldoAkhir)}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 p-1 rounded-lg bg-slate-100 border border-slate-200 font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setEditMode('saldoAkhir');
                    setEditAmount(String(editRek.saldoAkhir));
                  }}
                  className={`py-1.5 rounded-md transition ${
                    editMode === 'saldoAkhir' ? 'bg-white text-[#0b2447] shadow-sm' : 'text-slate-500'
                  }`}
                >
                  Atur Saldo Akhir
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditMode('saldoAwal');
                    setEditAmount(String(editRek.saldoAwal));
                  }}
                  className={`py-1.5 rounded-md transition ${
                    editMode === 'saldoAwal' ? 'bg-white text-[#0b2447] shadow-sm' : 'text-slate-500'
                  }`}
                >
                  Atur Saldo Awal
                </button>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {editMode === 'saldoAkhir' ? 'Jumlah Saldo Kas Bank Saat Ini (Rp) *' : 'Jumlah Saldo Awal Rekening (Rp) *'}
                </label>
                <input
                  type="number"
                  required
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-lg font-extrabold text-sm text-[#0b2447] tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0d4a94]/25"
                />
                <p className="text-[10px] text-slate-500 mt-1 tabular-nums">
                  {editMode === 'saldoAkhir'
                    ? `Saldo Akhir langsung menjadi ${formatRupiah(parseFloat(editAmount) || 0)} (Saldo Awal otomatis disesuaikan menjadi ${formatRupiah(
                        (parseFloat(editAmount) || 0) - editRek.mutasiNet
                      )}).`
                    : `Saldo Akhir akan menjadi ${formatRupiah((parseFloat(editAmount) || 0) + editRek.mutasiNet)} setelah mutasi BKU.`}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nama Bank</label>
                  <input
                    value={editNamaBank}
                    onChange={(e) => setEditNamaBank(e.target.value)}
                    className="w-full h-9 px-3 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nama Rekening</label>
                  <input
                    value={editNamaRek}
                    onChange={(e) => setEditNamaRek(e.target.value)}
                    className="w-full h-9 px-3 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Catatan / Alasan Penyesuaian</label>
                <input
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  placeholder="Contoh: Penyesuaian saldo riil rekening koran BRI..."
                  className="w-full h-9 px-3 bg-slate-50 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditRek(null)}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#0b2447] hover:bg-[#123568] disabled:opacity-50 text-white font-semibold transition"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Saldo Kas Bank'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
