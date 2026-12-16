export const DEFAULT_SETTINGS = [
  { key: 'overallMonthlyTarget', value: '150000000' },
  { key: 'activeFiscalYear', value: '2027' },
  { key: 'satkerName', value: process.env.NEXT_PUBLIC_SATKER_NAME || 'KPU Kabupaten Sukabumi' },
  { key: 'satkerCode', value: process.env.NEXT_PUBLIC_SATKER_CODE || '657012' },
  { key: 'satkerAddress', value: 'Jl. Siliwangi No. 92, Cibadak, Kab. Sukabumi' },
  { key: 'closedPeriods', value: '[]' },
];

export const DEFAULT_YEARS = [
  { tahun: '2026', status: 'Nonaktif', keterangan: 'Tahun Anggaran 2026', batasSekaliGu: 6000000 },
  { tahun: '2027', status: 'Aktif', keterangan: 'Tahun Anggaran Berjalan 2027 (RKB)', batasSekaliGu: 0 },
];

export const DEFAULT_FUNDING_SOURCES = [
  {
    kode: 'APBN',
    nama: 'Rupiah Murni (01 - APBN)',
    tipe: 'APBN',
    keterangan: 'PMK DIPA APBN — Mekanisme UP/GUP, TUP, dan LS',
  },
  {
    kode: 'HIBAH',
    nama: 'Hibah Langsung Dalam Negeri (04 - HLN/HDN)',
    tipe: 'HIBAH',
    keterangan: 'PMK 99/PMK.05/2017 & PMK 89/PMK.05/2016 (SP2HL/SP4HL)',
  },
];

export const RKB_2027_DIPA = [
  ['511111', 'Belanja Gaji Pokok PNS', '51 - Belanja Pegawai', 601355000, '2027', 'APBN', '511111-Beban Gaji Pokok PNS', 0, 601355000, 'WA', '51 - Belanja Pegawai'],
  ['511119', 'Belanja Pembulatan Gaji PNS', '51 - Belanja Pegawai', 18000, '2027', 'APBN', '511119-Beban Pembulatan Gaji PNS', 0, 18000, 'WA', '51 - Belanja Pegawai'],
  ['511121', 'Belanja Tunj. Suami/Istri PNS', '51 - Belanja Pegawai', 41640000, '2027', 'APBN', '511121-Beban Tunj. Suami/Istri PNS', 0, 41640000, 'WA', '51 - Belanja Pegawai'],
  ['511122', 'Belanja Tunj. Anak PNS', '51 - Belanja Pegawai', 11662000, '2027', 'APBN', '511122-Beban Tunj. Anak PNS', 0, 11662000, 'WA', '51 - Belanja Pegawai'],
  ['511123', 'Belanja Tunj. Struktural PNS', '51 - Belanja Pegawai', 30240000, '2027', 'APBN', '511123-Beban Tunj. Struktural PNS', 0, 30240000, 'WA', '51 - Belanja Pegawai'],
  ['511124', 'Belanja Tunj. Fungsional PNS', '51 - Belanja Pegawai', 30240000, '2027', 'APBN', '511124-Beban Tunj. Fungsional PNS', 0, 30240000, 'WA', '51 - Belanja Pegawai'],
  ['511125', 'Belanja Tunj. PPh PNS', '51 - Belanja Pegawai', 1000, '2027', 'APBN', '511125-Beban Tunj. PPh PNS', 0, 1000, 'WA', '51 - Belanja Pegawai'],
  ['511126', 'Belanja Tunj. Beras PNS', '51 - Belanja Pegawai', 34485000, '2027', 'APBN', '511126-Beban Tunj. Beras PNS', 0, 34485000, 'WA', '51 - Belanja Pegawai'],
  ['511129', 'Belanja Uang Makan PNS', '51 - Belanja Pegawai', 166056000, '2027', 'APBN', '511129-Beban Uang Makan PNS', 0, 166056000, 'WA', '51 - Belanja Pegawai'],
  ['511151', 'Belanja Tunjangan Umum PNS', '51 - Belanja Pegawai', 20720000, '2027', 'APBN', '511151-Beban Tunjangan Umum PNS', 0, 20720000, 'WA', '51 - Belanja Pegawai'],
  ['511332', 'Belanja Uang Kehormatan Pejabat Negara', '51 - Belanja Pegawai', 827610000, '2027', 'APBN', '511332-Beban Uang Kehormatan', 0, 827610000, 'WA', '51 - Belanja Pegawai'],
  ['511611', 'Belanja Gaji Pokok PPPK', '51 - Belanja Pegawai', 311082000, '2027', 'APBN', '511611-Beban Gaji Pokok PPPK', 0, 311082000, 'WA', '51 - Belanja Pegawai'],
  ['511619', 'Belanja Pembulatan Gaji PPPK', '51 - Belanja Pegawai', 12000, '2027', 'APBN', '511619-Beban Pembulatan Gaji PPPK', 0, 12000, 'WA', '51 - Belanja Pegawai'],
  ['511621', 'Belanja Tunjangan Suami/Istri PPPK', '51 - Belanja Pegawai', 39651000, '2027', 'APBN', '511621-Beban Tunj. Suami/Istri PPPK', 0, 39651000, 'WA', '51 - Belanja Pegawai'],
  ['511622', 'Belanja Tunjangan Anak PPPK', '51 - Belanja Pegawai', 10495000, '2027', 'APBN', '511622-Beban Tunj. Anak PPPK', 0, 10495000, 'WA', '51 - Belanja Pegawai'],
  ['511624', 'Belanja Tunjangan Fungsional PPPK', '51 - Belanja Pegawai', 37800000, '2027', 'APBN', '511624-Beban Tunj. Fungsional PPPK', 0, 37800000, 'WA', '51 - Belanja Pegawai'],
  ['511625', 'Belanja Tunjangan Beras PPPK', '51 - Belanja Pegawai', 35485000, '2027', 'APBN', '511625-Beban Tunj. Beras PPPK', 0, 35485000, 'WA', '51 - Belanja Pegawai'],
  ['511628', 'Belanja Uang Makan PPPK', '51 - Belanja Pegawai', 117216000, '2027', 'APBN', '511628-Beban Uang Makan PPPK', 0, 117216000, 'WA', '51 - Belanja Pegawai'],
  ['511633', 'Belanja Tunjangan Umum PPPK', '51 - Belanja Pegawai', 17640000, '2027', 'APBN', '511633-Beban Tunjangan Umum PPPK', 0, 17640000, 'WA', '51 - Belanja Pegawai'],
  ['512411', 'Belanja Pegawai (Tunjangan Khusus/Kegiatan/Kinerja)', '51 - Belanja Pegawai', 845404000, '2027', 'APBN', '512411-Beban Tunjangan Kinerja PNS', 0, 845404000, 'WA', '51 - Belanja Pegawai'],
  ['512414', 'Belanja Pegawai Tunjangan Khusus/Kegiatan/Kinerja PPPK', '51 - Belanja Pegawai', 476644000, '2027', 'APBN', '512414-Beban Tunjangan Kinerja PPPK', 0, 476644000, 'WA', '51 - Belanja Pegawai'],
  ['521111', 'Belanja Keperluan Perkantoran', '5211 - Belanja Barang Operasional', 72000000, '2027', 'APBN', '521111-Beban Operasional Kantor', 0, 72000000, 'WA', '52 - Belanja Barang'],
  ['521114', 'Belanja Pengiriman Surat Dinas Pos Pusat', '5211 - Belanja Barang Operasional', 2400000, '2027', 'APBN', '521114-Beban Pengiriman Surat Dinas', 0, 2400000, 'WA', '52 - Belanja Barang'],
  ['521115', 'Belanja Honor Operasional Satuan Kerja', '5211 - Belanja Barang Operasional', 61080000, '2027', 'APBN', '521115-Beban Honorarium Pengelola', 0, 61080000, 'WA', '52 - Belanja Barang'],
  ['521119', 'Belanja Barang Operasional Lainnya', '5211 - Belanja Barang Operasional', 51902000, '2027', 'APBN', '521119-Beban Operasional Lainnya', 0, 51902000, 'WA', '52 - Belanja Barang'],
  ['521211', 'Belanja Bahan (Dukungan Manajemen 3360.EBA)', '5212 - Belanja Barang Non Operasional', 12000000, '2027', 'APBN', '521211-Beban Bahan Dukungan Manajemen', 0, 12000000, 'WA', '52 - Belanja Barang'],
  ['522111', 'Belanja Langganan Listrik', '5221 - Belanja Jasa Operasional', 76800000, '2027', 'APBN', '522111-Beban Utilitas Listrik', 0, 76800000, 'WA', '52 - Belanja Barang'],
  ['522151', 'Belanja Jasa Profesi (Dukungan Manajemen 3360.EBA)', '5221 - Belanja Jasa Operasional', 21600000, '2027', 'APBN', '522151-Beban Jasa Profesi WA', 0, 21600000, 'WA', '52 - Belanja Barang'],
  ['522191', 'Belanja Jasa Lainnya (Dukungan Manajemen 3360.EBA)', '5221 - Belanja Jasa Operasional', 20468000, '2027', 'APBN', '522191-Beban Jasa Lainnya WA', 0, 20468000, 'WA', '52 - Belanja Barang'],
  ['523111', 'Belanja Pemeliharaan Gedung dan Bangunan', '5231 - Belanja Pemeliharaan', 53990000, '2027', 'APBN', '523111-Beban Pemeliharaan Gedung', 0, 53990000, 'WA', '52 - Belanja Barang'],
  ['523121', 'Belanja Pemeliharaan Peralatan dan Mesin', '5231 - Belanja Pemeliharaan', 260330000, '2027', 'APBN', '523121-Beban Pemeliharaan Peralatan', 0, 260330000, 'WA', '52 - Belanja Barang'],
  ['524111', 'Belanja Perjalanan Dinas Biasa (Dukungan Manajemen 3360.EBA)', '5241 - Belanja Perjalanan Dinas', 6630000, '2027', 'APBN', '524111-Beban Perjalanan Dinas WA', 0, 6630000, 'WA', '52 - Belanja Barang'],
  ['521211', 'Belanja Bahan (Tahapan Pemilu)', '5212 - Belanja Barang Non Operasional', 239887000, '2027', 'APBN', '521211-Beban Bahan Tahapan Pemilu', 0, 239887000, 'CQ', '52 - Belanja Barang'],
  ['521213', 'Belanja Honor Output Kegiatan', '5212 - Belanja Barang Non Operasional', 80250000, '2027', 'APBN', '521213-Beban Honor Output Kegiatan', 0, 80250000, 'CQ', '52 - Belanja Barang'],
  ['521252', 'Belanja Peralatan dan Mesin - Ekstrakomptabel', '5212 - Belanja Barang Non Operasional', 9946000, '2027', 'APBN', '521252-Beban Ekstrakomptabel', 0, 9946000, 'CQ', '52 - Belanja Barang'],
  ['522119', 'Belanja Langganan Daya dan Jasa Lainnya', '5221 - Belanja Jasa Tahapan', 6741000, '2027', 'APBN', '522119-Beban Langganan Daya & Jasa', 0, 6741000, 'CQ', '52 - Belanja Barang'],
  ['522141', 'Belanja Sewa (Kantor, CAT, Tenda & Gudang)', '5221 - Belanja Jasa Tahapan', 725452000, '2027', 'APBN', '522141-Beban Sewa Gedung/Sarana', 0, 725452000, 'CQ', '52 - Belanja Barang'],
  ['522151', 'Belanja Jasa Profesi (Tahapan Pemilu)', '5221 - Belanja Jasa Tahapan', 72900000, '2027', 'APBN', '522151-Beban Jasa Profesi CQ', 0, 72900000, 'CQ', '52 - Belanja Barang'],
  ['522191', 'Belanja Jasa Lainnya (Tahapan Pemilu)', '5221 - Belanja Jasa Tahapan', 15866000, '2027', 'APBN', '522191-Beban Jasa Lainnya CQ', 0, 15866000, 'CQ', '52 - Belanja Barang'],
  ['524111', 'Belanja Perjalanan Dinas Biasa (Tahapan Pemilu)', '5241 - Belanja Perjalanan Dinas', 72880000, '2027', 'APBN', '524111-Beban Perjalanan Dinas CQ', 0, 72880000, 'CQ', '52 - Belanja Barang'],
  ['524113', 'Belanja Perjalanan Dinas Dalam Kota', '5241 - Belanja Perjalanan Dinas', 339840000, '2027', 'APBN', '524113-Beban Perjadin Dalam Kota', 0, 339840000, 'CQ', '52 - Belanja Barang'],
  ['524114', 'Belanja Perjalanan Dinas Paket Meeting Dalam Kota', '5241 - Belanja Perjalanan Dinas', 300600000, '2027', 'APBN', '524114-Beban Paket Meeting Dalam Kota', 0, 300600000, 'CQ', '52 - Belanja Barang'],
] as const;

export const DEFAULT_ACTIVITIES_2027 = [
  { kode: '3355.EBA', nama: 'Pengelolaan Keuangan (Gaji & Tunjangan)', program: 'WA - Program Dukungan Manajemen (076.01.WA)', tahun: '2027' },
  { kode: '3360.EBA', nama: 'Pelayanan Operasional Kantor dan Dukungan Sarana Prasarana', program: 'WA - Program Dukungan Manajemen (076.01.WA)', tahun: '2027' },
  { kode: '6709.PAG', nama: 'Peraturan Menteri dan Kepala Lembaga', program: 'CQ - Program Penyelenggaraan Pemilu (076.01.CQ)', tahun: '2027' },
  { kode: '6709.QDB', nama: 'Fasilitasi dan Pembinaan Lembaga', program: 'CQ - Program Penyelenggaraan Pemilu (076.01.CQ)', tahun: '2027' },
  { kode: '6709.QGE', nama: 'Tata Kelola Kelembagaan Publik Bidang Politik dan Hukum', program: 'CQ - Program Penyelenggaraan Pemilu (076.01.CQ)', tahun: '2027' },
  { kode: '6709.RAN', nama: 'Sarana Bidang Teknologi Informasi dan Komunikasi', program: 'CQ - Program Penyelenggaraan Pemilu (076.01.CQ)', tahun: '2027' },
  { kode: '6709.UAD', nama: 'Perencanaan dan Penganggaran', program: 'CQ - Program Penyelenggaraan Pemilu (076.01.CQ)', tahun: '2027' },
  { kode: '6710.QAB', nama: 'Pendaftaran dan Verifikasi Peserta Pemilu', program: 'CQ - Program Penyelenggaraan Pemilu (076.01.CQ)', tahun: '2027' },
  { kode: '6867.QGE', nama: 'Pembentukan Badan Adhoc', program: 'CQ - Program Penyelenggaraan Pemilu (076.01.CQ)', tahun: '2027' },
  { kode: '6887.QAA', nama: 'Pemutakhiran Data Pemilih dan Penyusunan Daftar Pemilih', program: 'CQ - Program Penyelenggaraan Pemilu (076.01.CQ)', tahun: '2027' },
  { kode: '6890.QAA', nama: 'Pencalonan Presiden, Wapres, DPR, DPD, dan DPRD', program: 'CQ - Program Penyelenggaraan Pemilu (076.01.CQ)', tahun: '2027' },
];

export const DEFAULT_BANK_ACCOUNTS = [
  { noRekening: '0123-01-000456-30-1', namaBank: 'Bank BRI', namaRekening: 'BPG KPU Kab. Sukabumi (APBN)', sumberDana: 'APBN', saldoAwal: 125000000, status: 'Aktif' },
  { noRekening: '0123-01-000789-30-2', namaBank: 'Bank BRI', namaRekening: 'RPL Operasional APBN', sumberDana: 'APBN', saldoAwal: 45000000, status: 'Aktif' },
  { noRekening: '0088-02-001122-30-5', namaBank: 'Bank BJB', namaRekening: 'Rekening Dana Hibah Pilkada I', sumberDana: 'HIBAH', saldoAwal: 75000000, status: 'Aktif' },
  { noRekening: '0088-02-003344-30-9', namaBank: 'Bank Mandiri', namaRekening: 'Rekening Hibah Operasional II', sumberDana: 'HIBAH', saldoAwal: 25000000, status: 'Aktif' },
];

export const DEFAULT_SUPPLIERS = [
  { kode: 'SUP-001', nama: 'Toko Berkah Sukabumi', npwp: '01.234.567.8-405.000', alamat: 'Jl. Ahmad Yani No. 45, Sukabumi', kontak: '0812-3456-7890' },
  { kode: 'SUP-002', nama: 'CV Sukabumi Mandiri', npwp: '02.987.654.3-405.000', alamat: 'Jl. Pelabuhan II, Sukabumi', kontak: '0813-9876-5432' },
];
