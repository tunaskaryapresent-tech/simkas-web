export interface SessionUser {
  id: number;
  email: string;
  name: string;
  role: string;
}

export interface SatkerInfo {
  name: string;
  code: string;
  address: string;
  city?: string;
  kpaName?: string;
  kpaNip?: string;
  ppkName?: string;
  ppkNip?: string;
  bendaharaName?: string;
  bendaharaNip?: string;
  dasarPemeriksaan?: string;
  notifEmails?: string;
  notifEnabled?: boolean;
}

export interface RegisterKasRecord {
  tanggalPenutupan: string;
  dasarPemeriksaan: string;
  penerimaanBuku: number;
  pengeluaranBukuOverride?: number | null;
  uangDiterima: number;
  uangDigunakan: number;
  kertas100k: number;
  kertas50k: number;
  kertas20k: number;
  kertas10k: number;
  kertas5k: number;
  kertas2k: number;
  kertas1k: number;
  logam1000: number;
  logam500: number;
  logam200: number;
  logam100: number;
  kasBank: number;
  spby1No: string;
  spby1Tgl: string;
  spby1Val: number;
  spby2No: string;
  spby2Tgl: string;
  spby2Val: number;
  umk1No: string;
  umk1Tgl: string;
  umk1Val: number;
  umk2No: string;
  umk2Tgl: string;
  umk2Val: number;
  catatanPemeriksa: string;
}

export interface MasterTahunItem {
  id: number;
  tahun: string;
  status: string;
  keterangan: string;
  batasSekaliGu: number;
}

export interface MasterSumberDanaItem {
  id: number;
  kode: string;
  nama: string;
  tipe: string;
  keterangan: string;
}

export interface MasterKegiatanItem {
  id: number;
  kode: string;
  nama: string;
  program: string;
  tahun: string;
}

export interface MasterRekeningItem {
  id: number;
  noRekening: string;
  namaBank: string;
  namaRekening: string;
  sumberDana: string;
  saldoAwal: number;
  mutasiNet: number;
  saldoAkhir: number;
  status: string;
}

export interface MasterPenyediaItem {
  id: number;
  kode: string;
  nama: string;
  npwp: string;
  alamat: string;
  kontak: string;
}

export interface DipaItem {
  id: number;
  code: string;
  description: string;
  classification: string;
  ceiling: number;
  paguAwal: number;
  revisi: number;
  paguAkhir: number;
  tahun: string;
  sumberDana: string;
  akunJurnal: string;
  kodeProgram: string;
  jenisBelanja: string;
  kodeKegiatan: string;
  realization: number;
  remaining: number;
}

export interface TransactionItem {
  id: number;
  bkuNo: string;
  bkuDate: string;
  accountCode: string;
  description: string;
  recipient: string;
  amount: number;
  proofType: string;
  verification: string;
  timestamp: string;
  jenisTransaksi: string;
  sumberDana: string;
  noRekening: string;
  tahun: string;
  noGu: string;
  lampiran: string;
  statusVerifikasi: string;
  createdBy: string;
  pajak: number;
  kodeProgram: string;
  mekanismeBayar: string;
  jenisPajak: string;
  noSphl: string;
  kodeKegiatan: string;
}

export interface GupItem {
  id: number;
  noGu: string;
  tahun: string;
  tanggalBuat: string;
  sumberDana: string;
  totalNilai: number;
  jumlahTransaksi: number;
  status: string;
  keterangan: string;
  createdBy: string;
  jenisPengajuan: string;
  siklusKe: number;
  kodeProgram: string;
  noRekening: string;
  nilaiTarget: number;
  akunUtama: string;
  nilaiWa: number;
  nilaiCq: number;
}

export interface SphlItem {
  id: number;
  noSphl: string;
  tahun: string;
  tanggalBuat: string;
  noRekening: string;
  namaHibah: string;
  tahapKe: number;
  kodeProgram: string;
  totalNilai: number;
  jumlahTransaksi: number;
  status: string;
  keterangan: string;
  createdBy: string;
  nilaiWa: number;
  nilaiCq: number;
}

export interface BankMutationItem {
  id: number;
  idMutasi: string;
  tanggal: string;
  noRekening: string;
  tipe: string;
  uraian: string;
  nominal: number;
  referensiBank: string;
  statusRekonsiliasi: string;
  tahun: string;
}

export interface UserItem {
  id: number;
  email: string;
  name: string;
  createdAt: string;
  role: string;
  status: string;
}

export interface LoginHistoryItem {
  timestamp: string;
  email: string;
  name: string;
  status: string;
  keterangan: string;
}

export interface AuditLogItem {
  timestamp: string;
  userEmail: string;
  userName: string;
  aktivitas: string;
  modul: string;
  detail: string;
}

export interface KoreksiHistoryItem {
  timestamp: string;
  refId: string;
  modul: string;
  field: string;
  nilaiLama: string;
  nilaiBaru: string;
  alasan: string;
  userEmail: string;
}

export interface AppDataPayload {
  satker: SatkerInfo;
  activeYear: string;
  closedPeriods: string[];
  years: MasterTahunItem[];
  fundingSources: MasterSumberDanaItem[];
  dipa: DipaItem[];
  activities: MasterKegiatanItem[];
  accountsBank: MasterRekeningItem[];
  suppliers: MasterPenyediaItem[];
  transactions: TransactionItem[];
  guList: GupItem[];
  sphlList: SphlItem[];
  bankMutations: BankMutationItem[];
  users: UserItem[];
  loginHistory: LoginHistoryItem[];
  auditLogs: AuditLogItem[];
  correctionHistory: KoreksiHistoryItem[];
  overallMonthlyTarget: number;
  registerKasMap?: Record<string, RegisterKasRecord>;
}

export interface DashboardStatsPayload {
  activeYear: string;
  paguApbn: number;
  paguHibah: number;
  paguWa: number;
  paguCq: number;
  paguApbnWa: number;
  paguApbnCq: number;
  paguHibahWa: number;
  paguHibahCq: number;
  realisasiApbn: number;
  realisasiHibah: number;
  realisasiWa: number;
  realisasiCq: number;
  realApbnWa: number;
  realApbnCq: number;
  realHibahWa: number;
  realHibahCq: number;
  totalDipa: number;
  totalTargetMonthly: number;
  totalRealization: number;
  totalBalance: number;
  totalSaldoRekening: number;
  jumlahRekening: number;
  jumlahGu: number;
  currentMonthTxCount: number;
  currentMonthTxAmount: number;
  criticalCount: number;
}
