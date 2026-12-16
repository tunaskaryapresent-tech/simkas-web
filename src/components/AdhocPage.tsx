'use client';

import { useState } from 'react';
import {
  Banknote,
  Building2,
  CheckSquare,
  ClipboardCheck,
  FileSpreadsheet,
  Lock,
  Printer,
  RotateCcw,
  ShieldAlert,
  Upload,
  Users,
} from 'lucide-react';

type AdhocSub = 'master' | 'payroll' | 'lpj' | 'verifikasi' | 'ssbp';

export function AdhocPage({ activeYear }: { activeYear: string }) {
  const [sub, setSub] = useState<AdhocSub>('master');

  const tabs: { key: AdhocSub; label: string }[] = [
    { key: 'master', label: 'Master Badan Adhoc' },
    { key: 'payroll', label: 'Payroll Honor (521213)' },
    { key: 'lpj', label: 'Penyaluran & LPJ PPK/PPS' },
    { key: 'verifikasi', label: 'Checklist Verifikasi LPJ' },
    { key: 'ssbp', label: 'Sisa Dana (SSBP) & Perjadin' },
  ];

  return (
    <section className="page-section space-y-4">
      {/* Header Bar */}
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base sm:text-lg font-extrabold text-[#0b2447]">
              Pengelolaan Keuangan Badan Adhoc
            </h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-bold uppercase tracking-wider">
              <Lock className="w-3 h-3" />
              <span>Terkunci • Mode Pratinjau</span>
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Struktur modul PPK, PPS, Sekretariat, Pantarlih &amp; KPPS (47 Kecamatan) — TA {activeYear}.
          </p>
        </div>

        {/* Locked Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled
            title="Modul masih terkunci"
            className="px-3 py-2 rounded-lg bg-slate-100 border border-slate-200 text-slate-400 text-xs font-semibold inline-flex items-center gap-1.5 cursor-not-allowed"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Impor Excel Adhoc</span>
          </button>
          <button
            type="button"
            disabled
            title="Modul masih terkunci"
            className="px-3 py-2 rounded-lg bg-slate-100 border border-slate-200 text-slate-400 text-xs font-semibold inline-flex items-center gap-1.5 cursor-not-allowed"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Generate Payroll</span>
          </button>
          <button
            type="button"
            disabled
            title="Modul masih terkunci"
            className="px-3 py-2 rounded-lg bg-slate-100 border border-slate-200 text-slate-400 text-xs font-semibold inline-flex items-center gap-1.5 cursor-not-allowed"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Ekspor (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* Lock Notice Banner */}
      <div className="bg-amber-50 border border-amber-200 border-l-4 border-l-[#e5a11c] rounded-xl px-4 py-3 flex items-start gap-3 text-xs text-amber-950">
        <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <div className="font-bold">Modul Badan Adhoc Dalam Status Terkunci (Pratinjau Kesiapan Tahapan)</div>
          <p className="text-[11px] text-amber-900/90 leading-relaxed">
            Anda dapat meninjau seluruh struktur menu, tabel, dan alur fitur di bawah ini. Seluruh tombol input, unggah, dan pemrosesan transaksi dikunci sementara hingga tahapan Badan Adhoc KPU Kabupaten Sukabumi resmi diaktifkan.
          </p>
        </div>
      </div>

      {/* 4 Executive Summary Preview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
            <span>Cakupan Wilayah</span>
            <Building2 className="w-4 h-4 text-[#0d4a94]" />
          </div>
          <div className="text-lg font-extrabold text-[#0b2447] mt-1 tabular-nums">47 Kecamatan</div>
          <div className="text-[10px] text-slate-500 mt-0.5">PPK, PPS, Sekretariat &amp; KPPS</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
            <span>Akun Honorarium</span>
            <Banknote className="w-4 h-4 text-[#0e7457]" />
          </div>
          <div className="text-lg font-extrabold text-[#0b2447] mt-1 font-mono">521213</div>
          <div className="text-[10px] text-slate-500 mt-0.5">PPh 21 Otomatis (Non-PNS &amp; Gol II–IV)</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
            <span>Monitoring LPJ</span>
            <ClipboardCheck className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-lg font-extrabold text-slate-400 mt-1 tabular-nums">0 / 47 PPK</div>
          <div className="text-[10px] text-amber-700 font-medium mt-0.5">Terkunci — Menunggu Tahapan</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
            <span>Sisa Dana (SSBP)</span>
            <RotateCcw className="w-4 h-4 text-slate-500" />
          </div>
          <div className="text-lg font-extrabold text-slate-400 mt-1 tabular-nums">Rp 0</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Validasi NTPN / Kas Negara &amp; Daerah</div>
        </div>
      </div>

      {/* Sub-tab Navigation (Interactive for Preview Inspection) */}
      <div className="flex overflow-x-auto no-scrollbar gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200 shadow-sm text-xs">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setSub(t.key)}
            className={`simkas-subtab-btn shrink-0 px-3 py-2 ${
              sub === t.key
                ? 'simkas-subtab-btn-active font-semibold text-white'
                : 'font-medium text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Preview Content Card */}
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm text-xs space-y-4">
        {/* TAB 1: MASTER BADAN ADHOC */}
        {sub === 'master' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-sm text-[#0b2447] flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#0d4a94]" />
                  <span>Database Personel Badan Adhoc (PPK, PPS, Sekretariat, Pantarlih, KPPS)</span>
                </h3>
                <p className="text-[11px] text-slate-500">
                  Struktur induk penerima honorarium lengkap dengan status golongan pajak dan nomor rekening transfer bank.
                </p>
              </div>
              <button
                type="button"
                disabled
                className="px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-slate-400 font-semibold inline-flex items-center gap-1.5 cursor-not-allowed shrink-0"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Tambah / Impor Personel</span>
              </button>
            </div>

            {/* Locked Filter Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 p-3 bg-slate-50 border border-slate-200 rounded-lg opacity-70">
              <select disabled className="px-2.5 py-2 bg-white border border-slate-300 rounded-lg cursor-not-allowed">
                <option>Semua Tingkatan (PPK / PPS / KPPS)</option>
              </select>
              <select disabled className="px-2.5 py-2 bg-white border border-slate-300 rounded-lg cursor-not-allowed">
                <option>Semua 47 Kecamatan</option>
              </select>
              <select disabled className="px-2.5 py-2 bg-white border border-slate-300 rounded-lg cursor-not-allowed">
                <option>Semua Status Pajak (Non-PNS / Gol II–IV)</option>
              </select>
              <input
                disabled
                placeholder="Cari nama / NIK / rekening..."
                className="px-2.5 py-2 bg-white border border-slate-300 rounded-lg cursor-not-allowed"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
                    <th className="py-2.5 px-3">Nama &amp; NIK</th>
                    <th className="py-2.5 px-3">Tingkatan &amp; Wilayah</th>
                    <th className="py-2.5 px-3">Jabatan &amp; No. SK</th>
                    <th className="py-2.5 px-3">Status Pajak</th>
                    <th className="py-2.5 px-3">Rekening Bank</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="text-slate-500">
                  {[
                    ['[Contoh] Ketua PPK Cibadak', '3202xxxxxxxx0001', 'PPK • Kec. Cibadak', 'Ketua PPK • SK No. .../2027', 'Non-PNS (0% / TER)', 'BRI • 0123-01-xxxxxx', 'Pratinjau'],
                    ['[Contoh] Sekretaris PPK Cibadak', '3202xxxxxxxx0002', 'Sekretariat PPK • Kec. Cibadak', 'Sekretaris PPK • SK No. .../2027', 'PNS Gol. III (PPh 21 5%)', 'BJB • 0088-02-xxxxxx', 'Pratinjau'],
                    ['[Contoh] Ketua PPS Karangtengah', '3202xxxxxxxx0003', 'PPS • Desa Karangtengah', 'Ketua PPS • SK No. .../2027', 'Non-PNS (0% / TER)', 'BRI • 0123-01-xxxxxx', 'Pratinjau'],
                  ].map(([nama, nik, wil, jab, pjk, rek, st], idx) => (
                    <tr key={idx} className="border-b border-slate-100 bg-slate-50/30">
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-600">{nama}</div>
                        <div className="text-[10px] font-mono text-slate-400">{nik}</div>
                      </td>
                      <td className="py-2.5 px-3">{wil}</td>
                      <td className="py-2.5 px-3">{jab}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">{pjk}</span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px]">{rek}</td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-semibold">
                          <Lock className="w-2.5 h-2.5" />
                          {st}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: PAYROLL HONOR (521213) */}
        {sub === 'payroll' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-sm text-[#0b2447]">
                  Pembayaran Gaji / Honorarium Badan Adhoc (Akun 521213)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Hitung otomatis bruto, potongan PPh Pasal 21 berdasarkan golongan, cetak Daftar Nominatif, dan ekspor file transfer payroll bank.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button disabled className="px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-slate-400 font-semibold inline-flex items-center gap-1.5 cursor-not-allowed">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Buat Daftar Nominatif</span>
                </button>
                <button disabled className="px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-slate-400 font-semibold inline-flex items-center gap-1.5 cursor-not-allowed">
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak Tanda Terima</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
                    <th className="py-2.5 px-3">Unit / Kecamatan</th>
                    <th className="py-2.5 px-3">Jabatan</th>
                    <th className="py-2.5 px-3">Status Pajak</th>
                    <th className="py-2.5 px-3 text-right">Honor Bruto</th>
                    <th className="py-2.5 px-3 text-right">PPh 21</th>
                    <th className="py-2.5 px-3 text-right">Diterima Bersih</th>
                    <th className="py-2.5 px-3 text-center">Status Bayar</th>
                  </tr>
                </thead>
                <tbody className="text-slate-500 tabular-nums">
                  {[
                    ['[Contoh] PPK Cibadak', 'Ketua PPK', 'Non-PNS (0%)', 'Rp 2.500.000', 'Rp 0', 'Rp 2.500.000'],
                    ['[Contoh] PPK Cibadak', 'Anggota PPK', 'Non-PNS (0%)', 'Rp 2.200.000', 'Rp 0', 'Rp 2.200.000'],
                    ['[Contoh] Sekretariat PPK Cibadak', 'Sekretaris PPK', 'PNS Gol. III (5%)', 'Rp 1.850.000', 'Rp 92.500', 'Rp 1.757.500'],
                    ['[Contoh] PPS Karangtengah', 'Ketua PPS', 'Non-PNS (0%)', 'Rp 1.500.000', 'Rp 0', 'Rp 1.500.000'],
                  ].map(([unit, jab, st, bruto, pph, bersih], idx) => (
                    <tr key={idx} className="border-b border-slate-100 bg-slate-50/30">
                      <td className="py-2.5 px-3 font-semibold text-slate-600">{unit}</td>
                      <td className="py-2.5 px-3">{jab}</td>
                      <td className="py-2.5 px-3">{st}</td>
                      <td className="py-2.5 px-3 text-right">{bruto}</td>
                      <td className="py-2.5 px-3 text-right text-amber-700">{pph}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-[#0b2447]">{bersih}</td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px] font-semibold">
                          <Lock className="w-2.5 h-2.5" />
                          Terkunci
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: MONITORING & LPJ PPK/PPS */}
        {sub === 'lpj' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-sm text-[#0b2447]">
                  Penyaluran Dana Operasional &amp; Monitoring LPJ PPK / PPS (47 Kecamatan)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Pemantauan dana disalurkan, realisasi LPJ bulanan, sisa kas wajib setor, serta penguncian otomatis pencairan bulan berikutnya sebelum LPJ sebelumnya sah.
                </p>
              </div>
              <button disabled className="px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-slate-400 font-semibold inline-flex items-center gap-1.5 cursor-not-allowed shrink-0">
                <Upload className="w-3.5 h-3.5" />
                <span>Unggah LPJ (PDF)</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px]">
              <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50">
                <div className="text-slate-500">Belum Setor LPJ</div>
                <div className="font-bold text-slate-700 mt-0.5">0 Unit</div>
              </div>
              <div className="p-2.5 rounded-lg border border-amber-200 bg-amber-50/60">
                <div className="text-amber-800">Menunggu Verifikasi</div>
                <div className="font-bold text-amber-900 mt-0.5">0 Unit</div>
              </div>
              <div className="p-2.5 rounded-lg border border-rose-200 bg-rose-50/60">
                <div className="text-rose-800">Perlu Revisi</div>
                <div className="font-bold text-rose-900 mt-0.5">0 Unit</div>
              </div>
              <div className="p-2.5 rounded-lg border border-emerald-200 bg-emerald-50/60">
                <div className="text-emerald-800">LPJ Lengkap / Sah</div>
                <div className="font-bold text-emerald-900 mt-0.5">0 Unit</div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 border-y border-slate-200 text-[#0b2447]">
                    <th className="py-2.5 px-3">Kecamatan / Unit Adhoc</th>
                    <th className="py-2.5 px-3">Periode</th>
                    <th className="py-2.5 px-3 text-right">Dana Disalurkan</th>
                    <th className="py-2.5 px-3 text-right">Realisasi LPJ</th>
                    <th className="py-2.5 px-3 text-right">Sisa Dana</th>
                    <th className="py-2.5 px-3">Status LPJ</th>
                    <th className="py-2.5 px-3 text-center">Pencairan Berikutnya</th>
                  </tr>
                </thead>
                <tbody className="text-slate-500 tabular-nums">
                  {[
                    ['[Contoh] PPK Cibadak', `Bulan 1 • TA ${activeYear}`, 'Rp 15.000.000', 'Rp 14.750.000', 'Rp 250.000', 'Contoh Struktur'],
                    ['[Contoh] PPK Pelabuhanratu', `Bulan 1 • TA ${activeYear}`, 'Rp 15.000.000', 'Rp 15.000.000', 'Rp 0', 'Contoh Struktur'],
                    ['[Contoh] PPK Cicurug', `Bulan 1 • TA ${activeYear}`, 'Rp 15.000.000', 'Rp 0', 'Rp 15.000.000', 'Contoh Struktur'],
                  ].map(([kec, per, salur, real, sisa, st], idx) => (
                    <tr key={idx} className="border-b border-slate-100 bg-slate-50/30">
                      <td className="py-2.5 px-3 font-semibold text-slate-600">{kec}</td>
                      <td className="py-2.5 px-3">{per}</td>
                      <td className="py-2.5 px-3 text-right">{salur}</td>
                      <td className="py-2.5 px-3 text-right">{real}</td>
                      <td className="py-2.5 px-3 text-right font-semibold">{sisa}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">{st}</span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="inline-flex items-center gap-1 text-[10px] text-slate-400 font-semibold">
                          <Lock className="w-3 h-3" /> Terkunci
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: CHECKLIST VERIFIKASI LPJ */}
        {sub === 'verifikasi' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-sm text-[#0b2447] flex items-center gap-1.5">
                  <CheckSquare className="w-4 h-4 text-[#0d4a94]" />
                  <span>Daftar Cek Kelengkapan &amp; Tanda Terima Verifikasi LPJ Badan Adhoc</span>
                </h3>
                <p className="text-[11px] text-slate-500">
                  Digunakan verifikator saat menerima LPJ bulanan PPK/PPS untuk mencetak Berita Acara / Tanda Terima resmi.
                </p>
              </div>
              <button disabled className="px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-slate-400 font-semibold inline-flex items-center gap-1.5 cursor-not-allowed shrink-0">
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak Tanda Terima LPJ</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 opacity-80">
              {[
                ['1. SPTJB Bermaterai & Bertanda Tangan', 'Surat Pernyataan Tanggung Jawab Belanja ditandatangani Sekretaris PPK/PPS.'],
                ['2. Buku Kas Umum (BKU) PPK / PPS', 'Rincian penerimaan, pengeluaran bulanan, dan saldo kas akhir bulan cocok.'],
                ['3. Kwitansi, Nota & SPBy Belanja', 'Bukti transaksi asli lengkap dengan stempel penyedia dan uraian belanja.'],
                ['4. Dokumentasi Kegiatan & Daftar Hadir', 'Foto kegiatan, undangan, notulensi, dan daftar hadir rapat/bimtek.'],
                ['5. Bukti Setor Pajak & Pengembalian Sisa Dana', 'Bukti setor PPN/PPh serta bukti transfer sisa kas ke rekening bendahara.'],
              ].map(([title, desc]) => (
                <label
                  key={title}
                  className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 flex items-start gap-3 cursor-not-allowed"
                >
                  <input type="checkbox" disabled className="mt-0.5 rounded border-slate-300" />
                  <div>
                    <div className="font-bold text-[#0b2447]">{title}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{desc}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: SISA DANA (SSBP) & PERJADIN */}
        {sub === 'ssbp' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-sm text-[#0b2447]">Pengembalian Sisa Dana &amp; Setor SSBP / NTPN</h3>
                <Lock className="w-4 h-4 text-amber-600 shrink-0" />
              </div>
              <p className="text-[11px] text-slate-500">
                Pencatatan pengembalian sisa operasional PPK/PPS ke rekening bendahara beserta nomor Billing &amp; NTPN penyetoran ke Kas Negara / Kas Daerah.
              </p>
              <div className="overflow-x-auto bg-white rounded-lg border border-slate-200">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[#0b2447]">
                      <th className="py-2 px-2.5">Unit / Kec.</th>
                      <th className="py-2 px-2.5 text-right">Sisa Dana</th>
                      <th className="py-2 px-2.5">No. NTPN / SSBP</th>
                    </tr>
                  </thead>
                  <tbody className="text-slate-400">
                    <tr>
                      <td colSpan={3} className="py-6 text-center">
                        Siap mencatat pengembalian sisa dana saat modul Adhoc dibuka.
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-sm text-[#0b2447]">Nominatif Perjalanan Dinas (524111 / 524113)</h3>
                <Lock className="w-4 h-4 text-amber-600 shrink-0" />
              </div>
              <p className="text-[11px] text-slate-500">
                Kalkulator SBM otomatis untuk Surat Tugas (ST), SPD, uang harian, transport, dan cetak Rincian Biaya Perjalanan Dinas / Daftar Pengeluaran Riil.
              </p>
              <div className="overflow-x-auto bg-white rounded-lg border border-slate-200">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[#0b2447]">
                      <th className="py-2 px-2.5">No. ST / SPD</th>
                      <th className="py-2 px-2.5">Tujuan &amp; Hari</th>
                      <th className="py-2 px-2.5 text-right">Total SBM</th>
                    </tr>
                  </thead>
                  <tbody className="text-slate-400">
                    <tr>
                      <td colSpan={3} className="py-6 text-center">
                        Siap menghitung &amp; mencetak SPD saat modul Adhoc dibuka.
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
