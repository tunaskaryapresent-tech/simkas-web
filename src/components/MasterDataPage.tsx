'use client';

import { useState } from 'react';
import { Bell, FileSpreadsheet, Send, X } from 'lucide-react';
import { formatRupiah } from '@/lib/format';
import type { AppDataPayload } from '@/lib/types';

interface Props {
  appData: AppDataPayload;
  activeYear: string;
  onRefresh: () => void;
  showBanner: (type: 'success' | 'warning' | 'error', title: string, msg: string) => void;
}

export function MasterDataPage({ appData, activeYear, onRefresh, showBanner }: Props) {
  const [sub, setSub] = useState<'satker' | 'tahun' | 'sumber' | 'kegiatan' | 'rekening' | 'penyedia' | 'pmk'>('satker');
  const [saving, setSaving] = useState(false);

  // Satker & Pejabat form
  const [satkerName, setSatkerName] = useState(appData.satker.name);
  const [satkerCode, setSatkerCode] = useState(appData.satker.code);
  const [satkerAddress, setSatkerAddress] = useState(appData.satker.address);
  const [satkerCity, setSatkerCity] = useState(appData.satker.city || 'Sukabumi');
  const [kpaName, setKpaName] = useState(appData.satker.kpaName || 'ARIS SETIAWAN, S.Kom., M.Si');
  const [kpaNip, setKpaNip] = useState(appData.satker.kpaNip || '198308112010121007');
  const [ppkName, setPpkName] = useState(appData.satker.ppkName || 'NANANG SETIADI, S.Sos.');
  const [ppkNip, setPpkNip] = useState(appData.satker.ppkNip || '19740210 2002121005');
  const [bendaharaName, setBendaharaName] = useState(appData.satker.bendaharaName || 'Eri Sopyan');
  const [bendaharaNip, setBendaharaNip] = useState(appData.satker.bendaharaNip || '197407052014071003');
  const [dasarPemeriksaan, setDasarPemeriksaan] = useState(
    appData.satker.dasarPemeriksaan || 'Surat Keputusan Nomor 2 Tahun 2025'
  );
  const [notifEmails, setNotifEmails] = useState(appData.satker.notifEmails || '');
  const [notifEnabled, setNotifEnabled] = useState(appData.satker.notifEnabled !== false);
  const [testingNotif, setTestingNotif] = useState(false);
  const [satkerYear, setSatkerYear] = useState(activeYear);

  // Tahun form
  const [editTahunId, setEditTahunId] = useState<number | null>(null);
  const [tahunVal, setTahunVal] = useState('');
  const [tahunStatus, setTahunStatus] = useState('Aktif');
  const [tahunBatas, setTahunBatas] = useState('0');
  const [tahunKet, setTahunKet] = useState('');

  // Sumber Dana form
  const [sdKode, setSdKode] = useState('');
  const [sdNama, setSdNama] = useState('');
  const [sdTipe, setSdTipe] = useState('APBN');
  const [sdKet, setSdKet] = useState('');

  // Kegiatan form
  const [kegKode, setKegKode] = useState('');
  const [kegNama, setKegNama] = useState('');
  const [kegProg, setKegProg] = useState('WA - Program Dukungan Manajemen (076.01.WA)');
  const [kegTahun, setKegTahun] = useState(activeYear);

  // Rekening form
  const [rekNo, setRekNo] = useState('');
  const [rekBank, setRekBank] = useState('');
  const [rekNama, setRekNama] = useState('');
  const [rekSumber, setRekSumber] = useState('APBN');
  const [rekSaldo, setRekSaldo] = useState('0');

  // Penyedia form
  const [supKode, setSupKode] = useState('');
  const [supNama, setSupNama] = useState('');
  const [supNpwp, setSupNpwp] = useState('');
  const [supAlamat, setSupAlamat] = useState('');
  const [supKontak, setSupKontak] = useState('');

  // CSV modal
  const [showCsv, setShowCsv] = useState(false);
  const [csvTarget, setCsvTarget] = useState('dipa');
  const [csvFile, setCsvFile] = useState<File | null>(null);

  async function postMaster(body: Record<string, unknown>) {
    setSaving(true);
    try {
      const res = await fetch('/api/master', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (json.ok) {
        showBanner('success', 'Berhasil', json.message);
        onRefresh();
      } else {
        showBanner('error', 'Gagal', json.message || 'Gagal menyimpan');
      }
      return json;
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveSatker(e: React.FormEvent) {
    e.preventDefault();
    await postMaster({
      action: 'saveSatker',
      satkerName,
      satkerCode,
      satkerAddress,
      satkerCity,
      kpaName,
      kpaNip,
      ppkName,
      ppkNip,
      bendaharaName,
      bendaharaNip,
      dasarPemeriksaan,
      notifEmails,
      notifEnabled,
      activeFiscalYear: satkerYear,
    });
  }

  async function handleTestNotif() {
    setTestingNotif(true);
    try {
      const res = await fetch('/api/master', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'testNotification', notifEmails }),
      });
      const json = await res.json();
      if (json.ok) {
        showBanner('success', 'Email Tes Terkirim', json.message);
      } else {
        showBanner('error', 'Gagal Kirim Tes', json.message);
      }
    } finally {
      setTestingNotif(false);
    }
  }

  async function handleSaveTahun(e: React.FormEvent) {
    e.preventDefault();
    const res = await postMaster({
      action: 'saveItem',
      type: 'tahun',
      id: editTahunId,
      tahun: tahunVal,
      status: tahunStatus,
      batasSekaliGu: parseFloat(tahunBatas) || 0,
      keterangan: tahunKet,
    });
    if (res?.ok) {
      setEditTahunId(null);
      setTahunVal('');
      setTahunBatas('0');
      setTahunKet('');
    }
  }

  async function handleDelete(type: string, id: number) {
    if (!confirm('Yakin menghapus data master ini?')) return;
    await postMaster({ action: 'deleteItem', type, id });
  }

  async function handleImportCsv() {
    if (!csvFile) {
      showBanner('warning', 'Pilih File', 'Silakan pilih file CSV terlebih dahulu.');
      return;
    }
    const text = await csvFile.text();
    const res = await postMaster({ action: 'importCsv', target: csvTarget, fileContent: text });
    if (res?.ok) {
      setShowCsv(false);
      setCsvFile(null);
    }
  }

  const tabs = [
    ['satker', 'Identitas Satker'],
    ['tahun', 'Tahun Anggaran'],
    ['sumber', 'Sumber Dana'],
    ['kegiatan', 'Kegiatan & Program'],
    ['rekening', 'Rekening Bank'],
    ['penyedia', 'Data Penyedia'],
    ['pmk', 'Referensi PMK (WA/CQ)'],
  ] as const;

  return (
    <section className="page-section space-y-4">
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#0b2447]">Master Data Aplikasi</h2>
          <p className="text-xs text-slate-500">
            Kelola identitas satker, tahun anggaran, sumber dana, kegiatan, rekening bank, penyedia, dan impor CSV.
          </p>
        </div>
        <button
          onClick={() => setShowCsv(true)}
          className="bg-[#0e7457] hover:bg-[#0a5c45] text-white text-xs font-semibold px-4 py-2 rounded-lg flex items-center space-x-1.5 transition"
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>Impor Master CSV/Excel</span>
        </button>
      </div>

      <div className="flex overflow-x-auto no-scrollbar gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200 shadow-sm text-xs">
        {tabs.map(([k, label]) => (
          <button
            key={k}
            onClick={() => setSub(k)}
            className={`simkas-subtab-btn shrink-0 px-3 py-2 ${
              sub === k
                ? 'simkas-subtab-btn-active font-semibold text-white'
                : 'font-medium text-slate-600 hover:bg-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm text-xs">
        {sub === 'satker' && (
          <form onSubmit={handleSaveSatker} className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl">
            <h3 className="md:col-span-2 font-bold text-sm text-[#0b2447]">
              Identitas Satuan Kerja, Tahun Anggaran &amp; Pejabat Penandatangan
            </h3>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Nama Satker</label>
              <input value={satkerName} onChange={(e) => setSatkerName(e.target.value)} required className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Kode Satker</label>
              <input value={satkerCode} onChange={(e) => setSatkerCode(e.target.value)} required className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono" />
            </div>
            <div className="md:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Alamat Satker (Kop Surat)</label>
              <input value={satkerAddress} onChange={(e) => setSatkerAddress(e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Kota / Tempat Tanda Tangan</label>
              <input value={satkerCity} onChange={(e) => setSatkerCity(e.target.value)} placeholder="Cibadak, Sukabumi" className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tahun Anggaran Aktif Default</label>
              <input value={satkerYear} onChange={(e) => setSatkerYear(e.target.value)} required className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
            </div>

            <div className="md:col-span-2 pt-3 border-t border-slate-200">
              <div className="font-bold text-xs text-[#0b2447] uppercase tracking-wide mb-2">
                Pejabat Penandatangan Dokumen Resmi (Cetak BKU, LRA, GUP &amp; Kwitansi)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nama KPA / Sekretaris</label>
                  <input value={kpaName} onChange={(e) => setKpaName(e.target.value)} placeholder="Nama Lengkap & Gelar" className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">NIP KPA</label>
                  <input value={kpaNip} onChange={(e) => setKpaNip(e.target.value)} placeholder="19xxxxxxxxxxxxxx" className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nama PPK (Pejabat Pembuat Komitmen)</label>
                  <input value={ppkName} onChange={(e) => setPpkName(e.target.value)} placeholder="Nama Lengkap & Gelar" className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">NIP PPK</label>
                  <input value={ppkNip} onChange={(e) => setPpkNip(e.target.value)} placeholder="19xxxxxxxxxxxxxx" className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nama Bendahara Pengeluaran</label>
                  <input value={bendaharaName} onChange={(e) => setBendaharaName(e.target.value)} placeholder="Nama Lengkap & Gelar" className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">NIP Bendahara Pengeluaran</label>
                  <input value={bendaharaNip} onChange={(e) => setBendaharaNip(e.target.value)} placeholder="19xxxxxxxxxxxxxx" className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono" />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Dasar Pemeriksaan Kas (Register Kas)</label>
                  <input value={dasarPemeriksaan} onChange={(e) => setDasarPemeriksaan(e.target.value)} placeholder="Surat Keputusan Nomor 2 Tahun 2025" className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
                </div>
              </div>
            </div>

            <div className="md:col-span-2 pt-3 border-t border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-xs text-[#0b2447] uppercase tracking-wide inline-flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-[#0d4a94]" />
                  <span>Notifikasi Email Otomatis (Gmail SMTP)</span>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifEnabled}
                    onChange={(e) => setNotifEnabled(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Aktifkan Notifikasi Otomatis</span>
                </label>
              </div>
              <p className="text-[11px] text-slate-500">
                Kirim peringatan otomatis ke email di bawah saat serapan akun mencapai <strong>≥ 80%</strong>, ada ajuan <strong>Menunggu Verifikasi</strong>, atau siklus GU mencapai <strong>≥ 75%</strong> dari batas sekali GU.
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  value={notifEmails}
                  onChange={(e) => setNotifEmails(e.target.value)}
                  placeholder="Pisahkan dengan koma, misal: bendahara@gmail.com, ppk@gmail.com (kosong = kirim ke SMTP_USER)"
                  className="flex-1 px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                />
                <button
                  type="button"
                  disabled={testingNotif}
                  onClick={handleTestNotif}
                  className="px-3.5 py-2 bg-[#0e7457] hover:bg-[#0a5c45] disabled:opacity-60 text-white font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 shrink-0 transition"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{testingNotif ? 'Mengirim...' : 'Kirim Email Tes'}</span>
                </button>
              </div>
            </div>

            <div className="md:col-span-2 flex justify-end pt-2">
              <button disabled={saving} type="submit" className="px-5 py-2 bg-[#0b2447] hover:bg-[#123568] text-white font-semibold rounded-lg">
                {saving ? 'Menyimpan...' : 'Simpan Identitas & Pejabat'}
              </button>
            </div>
          </form>
        )}

        {sub === 'tahun' && (
          <div className="space-y-4">
            <form onSubmit={handleSaveTahun} className="p-4 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tahun *</label>
                <input value={tahunVal} onChange={(e) => setTahunVal(e.target.value)} required placeholder="2027" className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-bold" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Status</label>
                <select value={tahunStatus} onChange={(e) => setTahunStatus(e.target.value)} className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg">
                  <option value="Aktif">Aktif</option>
                  <option value="Nonaktif">Nonaktif</option>
                  <option value="Ditutup">Ditutup</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Batas Sekali GU (Rp)</label>
                <input type="number" min="0" value={tahunBatas} onChange={(e) => setTahunBatas(e.target.value)} className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-bold text-[#0b2447] tabular-nums" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Keterangan</label>
                <input value={tahunKet} onChange={(e) => setTahunKet(e.target.value)} placeholder="Keterangan TA" className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg" />
              </div>
              <button disabled={saving} type="submit" className="w-full bg-[#0b2447] hover:bg-[#123568] text-white font-semibold rounded-lg px-3 py-2 transition">
                {editTahunId ? 'Update Tahun' : 'Simpan Tahun'}
              </button>
            </form>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
                    <th className="py-2 px-3">Tahun</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3">Batas Sekali GU</th>
                    <th className="py-2 px-3">Keterangan</th>
                    <th className="py-2 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {appData.years.map((y) => (
                    <tr key={y.id} className="border-b border-slate-100 hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 font-bold text-[#0b2447] tabular-nums">{y.tahun}</td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${y.status === 'Aktif' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                          {y.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-bold text-[#0b2447] tabular-nums">
                        {y.batasSekaliGu > 0 ? formatRupiah(y.batasSekaliGu) : 'Rp 0 (Belum Ditetapkan)'}
                      </td>
                      <td className="py-2.5 px-3">{y.keterangan}</td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-3">
                        <button
                          onClick={() => {
                            setEditTahunId(y.id);
                            setTahunVal(y.tahun);
                            setTahunStatus(y.status);
                            setTahunBatas(String(y.batasSekaliGu));
                            setTahunKet(y.keterangan);
                          }}
                          className="text-[#0d4a94] hover:underline font-semibold"
                        >
                          Edit
                        </button>
                        <button onClick={() => handleDelete('tahun', y.id)} className="text-rose-600 hover:underline">
                          Hapus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {sub === 'sumber' && (
          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await postMaster({ action: 'saveItem', type: 'sumber', kode: sdKode, nama: sdNama, tipe: sdTipe, keterangan: sdKet });
                if (res?.ok) { setSdKode(''); setSdNama(''); setSdKet(''); }
              }}
              className="grid grid-cols-1 sm:grid-cols-5 gap-2"
            >
              <input value={sdKode} onChange={(e) => setSdKode(e.target.value)} required placeholder="Kode (APBN/HIBAH)" className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
              <input value={sdNama} onChange={(e) => setSdNama(e.target.value)} required placeholder="Nama Sumber Dana" className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
              <select value={sdTipe} onChange={(e) => setSdTipe(e.target.value)} className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg">
                <option value="APBN">APBN</option>
                <option value="HIBAH">HIBAH</option>
              </select>
              <input value={sdKet} onChange={(e) => setSdKet(e.target.value)} placeholder="Keterangan" className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
              <button type="submit" className="bg-[#0b2447] hover:bg-[#123568] text-white font-semibold rounded-lg px-3 py-2 transition">Tambah</button>
            </form>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
                    <th className="py-2 px-3">Kode</th><th className="py-2 px-3">Nama</th><th className="py-2 px-3">Tipe</th><th className="py-2 px-3">Keterangan</th><th className="py-2 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {appData.fundingSources.map((s) => (
                    <tr key={s.id} className="border-b border-slate-100 hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 font-mono font-bold text-[#0b2447]">{s.kode}</td>
                      <td className="py-2.5 px-3">{s.nama}</td>
                      <td className="py-2.5 px-3">{s.tipe}</td>
                      <td className="py-2.5 px-3">{s.keterangan}</td>
                      <td className="py-2.5 px-3 text-right">
                        <button onClick={() => handleDelete('sumber', s.id)} className="text-rose-600 hover:underline">Hapus</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {sub === 'kegiatan' && (
          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await postMaster({ action: 'saveItem', type: 'kegiatan', kode: kegKode, nama: kegNama, program: kegProg, tahun: kegTahun });
                if (res?.ok) { setKegKode(''); setKegNama(''); }
              }}
              className="grid grid-cols-1 sm:grid-cols-5 gap-2"
            >
              <input value={kegKode} onChange={(e) => setKegKode(e.target.value)} required placeholder="Kode (3360.EBA)" className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
              <input value={kegNama} onChange={(e) => setKegNama(e.target.value)} required placeholder="Nama Kegiatan" className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
              <select value={kegProg} onChange={(e) => setKegProg(e.target.value)} className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg">
                <option value="WA - Program Dukungan Manajemen (076.01.WA)">WA - Dukungan Manajemen</option>
                <option value="CQ - Program Penyelenggaraan Pemilu (076.01.CQ)">CQ - Penyelenggaraan Pemilu</option>
              </select>
              <input value={kegTahun} onChange={(e) => setKegTahun(e.target.value)} className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
              <button type="submit" className="bg-[#0b2447] hover:bg-[#123568] text-white font-semibold rounded-lg px-3 py-2 transition">Tambah</button>
            </form>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
                    <th className="py-2 px-3">Kode</th><th className="py-2 px-3">Nama Kegiatan</th><th className="py-2 px-3">Program</th><th className="py-2 px-3">Tahun</th><th className="py-2 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {appData.activities.map((k) => (
                    <tr key={k.id} className="border-b border-slate-100 hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 font-mono font-bold text-[#0b2447]">{k.kode}</td>
                      <td className="py-2.5 px-3">{k.nama}</td>
                      <td className="py-2.5 px-3">{k.program}</td>
                      <td className="py-2.5 px-3 tabular-nums">{k.tahun}</td>
                      <td className="py-2.5 px-3 text-right">
                        <button onClick={() => handleDelete('kegiatan', k.id)} className="text-rose-600 hover:underline">Hapus</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {sub === 'rekening' && (
          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await postMaster({
                  action: 'saveItem', type: 'rekening', noRekening: rekNo, namaBank: rekBank, namaRekening: rekNama, sumberDana: rekSumber, saldoAwal: rekSaldo, status: 'Aktif',
                });
                if (res?.ok) { setRekNo(''); setRekBank(''); setRekNama(''); setRekSaldo('0'); }
              }}
              className="grid grid-cols-1 sm:grid-cols-6 gap-2"
            >
              <input value={rekNo} onChange={(e) => setRekNo(e.target.value)} required placeholder="No. Rekening" className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
              <input value={rekBank} onChange={(e) => setRekBank(e.target.value)} required placeholder="Nama Bank" className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
              <input value={rekNama} onChange={(e) => setRekNama(e.target.value)} required placeholder="Nama Rekening" className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
              <select value={rekSumber} onChange={(e) => setRekSumber(e.target.value)} className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg">
                <option value="APBN">APBN</option>
                <option value="HIBAH">HIBAH</option>
              </select>
              <input type="number" value={rekSaldo} onChange={(e) => setRekSaldo(e.target.value)} placeholder="Saldo Awal" className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg tabular-nums" />
              <button type="submit" className="bg-[#0b2447] hover:bg-[#123568] text-white font-semibold rounded-lg px-3 py-2 transition">Tambah</button>
            </form>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
                    <th className="py-2 px-3">No. Rekening</th><th className="py-2 px-3">Bank</th><th className="py-2 px-3">Nama Rekening</th><th className="py-2 px-3">Sumber</th><th className="py-2 px-3 text-right">Saldo Awal</th><th className="py-2 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {appData.accountsBank.map((r) => (
                    <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 font-mono font-bold text-[#0b2447]">{r.noRekening}</td>
                      <td className="py-2.5 px-3">{r.namaBank}</td>
                      <td className="py-2.5 px-3">{r.namaRekening}</td>
                      <td className="py-2.5 px-3 font-semibold">{r.sumberDana}</td>
                      <td className="py-2.5 px-3 text-right font-bold tabular-nums">{formatRupiah(r.saldoAwal)}</td>
                      <td className="py-2.5 px-3 text-right">
                        <button onClick={() => handleDelete('rekening', r.id)} className="text-rose-600 hover:underline">Hapus</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {sub === 'penyedia' && (
          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await postMaster({
                  action: 'saveItem', type: 'penyedia', kode: supKode, nama: supNama, npwp: supNpwp, alamat: supAlamat, kontak: supKontak,
                });
                if (res?.ok) { setSupKode(''); setSupNama(''); setSupNpwp(''); setSupAlamat(''); setSupKontak(''); }
              }}
              className="grid grid-cols-1 sm:grid-cols-6 gap-2"
            >
              <input value={supKode} onChange={(e) => setSupKode(e.target.value)} required placeholder="Kode" className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
              <input value={supNama} onChange={(e) => setSupNama(e.target.value)} required placeholder="Nama Penyedia" className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
              <input value={supNpwp} onChange={(e) => setSupNpwp(e.target.value)} placeholder="NPWP" className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
              <input value={supAlamat} onChange={(e) => setSupAlamat(e.target.value)} placeholder="Alamat" className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
              <input value={supKontak} onChange={(e) => setSupKontak(e.target.value)} placeholder="Kontak" className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg" />
              <button type="submit" className="bg-[#0b2447] hover:bg-[#123568] text-white font-semibold rounded-lg px-3 py-2 transition">Tambah</button>
            </form>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
                    <th className="py-2 px-3">Kode</th><th className="py-2 px-3">Nama Penyedia</th><th className="py-2 px-3">NPWP</th><th className="py-2 px-3">Alamat</th><th className="py-2 px-3">Kontak</th><th className="py-2 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {appData.suppliers.map((p) => (
                    <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 font-mono font-bold text-[#0b2447]">{p.kode}</td>
                      <td className="py-2.5 px-3">{p.nama}</td>
                      <td className="py-2.5 px-3 font-mono">{p.npwp}</td>
                      <td className="py-2.5 px-3">{p.alamat}</td>
                      <td className="py-2.5 px-3">{p.kontak}</td>
                      <td className="py-2.5 px-3 text-right">
                        <button onClick={() => handleDelete('penyedia', p.id)} className="text-rose-600 hover:underline">Hapus</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {sub === 'pmk' && (
          <div className="space-y-4">
            <h3 className="font-bold text-sm text-[#0b2447]">
              Referensi Bagan Akun Standar &amp; Peraturan Menteri Keuangan (PMK)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                <div className="font-bold text-[#0b2447]">1. Pemisahan Program Anggaran (WA &amp; CQ)</div>
                <p>
                  <strong>076.01.WA (Dukungan Manajemen):</strong> Menampung belanja pegawai (51xxxx), operasional
                  perkantoran (521111, 521115), langganan daya/jasa (522111), pemeliharaan (523121), serta modal
                  perkantoran (53xxxx) baik dari APBN maupun Hibah.
                </p>
                <p>
                  <strong>076.01.CQ (Penyelenggaraan Pemilu):</strong> Menampung belanja tahapan pemilu/pilkada seperti
                  bahan tahapan (521211), honor output/badan adhoc (521213), sewa sarana tahapan (522141), dan
                  perjalanan dinas tahapan (524111/524113/524114).
                </p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                <div className="font-bold text-[#0b2447]">2. Mekanisme Pembayaran, Hibah &amp; Pajak (PMK)</div>
                <p>
                  <strong>APBN (PMK 62/2023):</strong> UP/GUP (Ganti Uang Persediaan), TUP, dan LS (Langsung). Transaksi
                  LS/TUP tidak boleh masuk ke dalam pengajuan GUP.
                </p>
                <p>
                  <strong>Dana Hibah (PMK 99/PMK.05/2017 &amp; PMK 89/PMK.05/2016):</strong> Dikelola terpisah melalui
                  rekening hibah dengan pengesahan SP2HL/MPHL-BJS dan SP4HL.
                </p>
                <p>
                  <strong>Perpajakan Bendahara (PMK 59/PMK.03/2022):</strong> Pemungutan PPN 11%, PPh 21, PPh 22 (1,5%),
                  PPh 23 (2%), dan PPh 4(2) dicatat pada Buku Pembantu Pajak.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal Impor CSV */}
      {showCsv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="bg-[#0b2447] text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="font-bold text-sm">Impor Master Data via CSV / Excel</h3>
              <button onClick={() => setShowCsv(false)} className="p-1 rounded hover:bg-white/10"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Master Data</label>
                <select value={csvTarget} onChange={(e) => setCsvTarget(e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-semibold">
                  <option value="dipa">Kode Akun &amp; Pagu DIPA</option>
                  <option value="rekening">Rekening Bank</option>
                  <option value="kegiatan">Master Kegiatan</option>
                  <option value="penyedia">Data Penyedia</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Pilih File CSV (.csv)</label>
                <input type="file" accept=".csv" onChange={(e) => setCsvFile(e.target.files?.[0] || null)} className="w-full text-xs" />
              </div>
              <div className="flex justify-end space-x-2 pt-3 border-t">
                <button onClick={() => setShowCsv(false)} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium">Batal</button>
                <button disabled={saving} onClick={handleImportCsv} className="px-4 py-2 bg-[#0e7457] hover:bg-[#0a5c45] text-white font-semibold rounded-lg">
                  {saving ? 'Mengimpor...' : 'Mulai Impor'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
