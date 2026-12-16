import { prisma } from './prisma';

export function inferProgramCode(accountCode: string, classification = ''): 'WA' | 'CQ' {
  const code = String(accountCode || '').toUpperCase();
  const cls = String(classification || '').toLowerCase();
  if (
    code.startsWith('5212') ||
    code.startsWith('5241') ||
    code === '522141' ||
    (code.includes('-HB') && !code.startsWith('5211')) ||
    cls.includes('non operasional') ||
    cls.includes('pemilu') ||
    cls.includes('tahapan')
  ) {
    return 'CQ';
  }
  return 'WA';
}

export function inferJenisBelanja(accountCode: string): string {
  const code = String(accountCode || '').trim();
  if (code.startsWith('51')) return '51 - Belanja Pegawai';
  if (code.startsWith('53')) return '53 - Belanja Modal';
  if (code.startsWith('43')) return '43 - Pendapatan Hibah';
  return '52 - Belanja Barang';
}

export function formatServerRp(num: number): string {
  return 'Rp ' + Math.round(num || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function parseRkbNumber(val: unknown): number {
  if (typeof val === 'number') return val;
  let s = String(val || '').replace(/Rp|rp|\s/g, '').trim();
  if (!s) return 0;
  if (s.includes(',') && s.includes('.')) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (s.includes('.')) {
    const dots = (s.match(/\./g) || []).length;
    if (dots > 1 || s.indexOf('.') < s.length - 3) {
      s = s.replace(/\./g, '');
    }
  } else if (s.includes(',')) {
    s = s.replace(',', '.');
  }
  const num = parseFloat(s.replace(/[^0-9.-]/g, ''));
  return Number.isNaN(num) ? 0 : num;
}

export const DEFAULT_BATAS_SEKALI_GU = 10_000_000; // Standar otomatis Rp 10.000.000 per siklus GU

export function isGuLockedStatus(status: string): boolean {
  const s = String(status || '').trim();
  return s === 'Diajukan' || s === 'Disahkan SAKTI' || s === 'SP2D Cair';
}

export async function getBatasSekaliGuForYear(_tahun: string): Promise<number> {
  return DEFAULT_BATAS_SEKALI_GU;
}

export async function createNextGuCycle(params: {
  tahun: string;
  tanggalBuat?: string;
  kodeProgram?: string;
  noRekening?: string;
  userEmail?: string;
  fromNoGu?: string;
}): Promise<{ noGu: string; siklusKe: number }> {
  const allGus = await prisma.gupBatch.findMany({ orderBy: [{ siklusKe: 'asc' }, { id: 'asc' }] });
  const existingNos = new Set(allGus.map((g) => g.noGu.toLowerCase()));

  let maxNumInYear = 0;
  let maxSiklusInYear = 0;
  let yearCount = 0;
  for (const g of allGus) {
    if (String(g.tahun) === String(params.tahun)) {
      yearCount++;
      if (g.siklusKe > maxSiklusInYear) maxSiklusInYear = g.siklusKe;
      const m = g.noGu.match(/^GU-(\d+)$/i);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNumInYear) maxNumInYear = n;
      }
    }
  }

  const nextSiklus = Math.max(maxSiklusInYear, yearCount) + 1;
  let nextNum = Math.max(maxNumInYear + 1, nextSiklus, 1);
  let nextNoGu = `GU-${String(nextNum).padStart(2, '0')}`;
  while (existingNos.has(nextNoGu.toLowerCase())) {
    nextNum++;
    nextNoGu = `GU-${String(nextNum).padStart(2, '0')}`;
  }

  const tanggalBuat = params.tanggalBuat || new Date().toISOString().split('T')[0];
  await prisma.gupBatch.create({
    data: {
      noGu: nextNoGu,
      tahun: String(params.tahun),
      tanggalBuat,
      sumberDana: 'APBN',
      totalNilai: 0,
      jumlahTransaksi: 0,
      status: 'Draft',
      keterangan: params.fromNoGu
        ? `GUP Siklus ke-${nextSiklus} (Otomatis lanjutan ${params.fromNoGu})`
        : `GUP Siklus ke-${nextSiklus} (Otomatis per Rp 10 Juta)`,
      createdBy: params.userEmail || 'system',
      jenisPengajuan: 'GUP',
      siklusKe: nextSiklus,
      kodeProgram: params.kodeProgram || 'WA & CQ',
      noRekening: params.noRekening || '',
      nilaiTarget: DEFAULT_BATAS_SEKALI_GU,
      akunUtama: '',
    },
  });

  return { noGu: nextNoGu, siklusKe: nextSiklus };
}

export async function resolveAutoGuForTransaction(params: {
  tahun: string;
  bkuDate: string;
  amount: number;
  kodeProgram: string;
  noRekening: string;
  userEmail: string;
  excludeTxId?: number | null;
}): Promise<{ noGu: string; siklusKe: number; createdNew: boolean; rolledOverFrom?: string }> {
  const batasGu = DEFAULT_BATAS_SEKALI_GU;
  const yearGus = await prisma.gupBatch.findMany({
    where: { tahun: String(params.tahun) },
    orderBy: [{ siklusKe: 'asc' }, { id: 'asc' }],
  });

  // Cari siklus yang masih terbuka (bukan Diajukan / Disahkan SAKTI / SP2D Cair)
  const openGus = yearGus.filter((g) => !isGuLockedStatus(g.status));
  let rolledOverFrom: string | undefined;

  for (const gu of openGus) {
    const agg = await prisma.transaction.aggregate({
      where: {
        noGu: gu.noGu,
        jenisTransaksi: 'Kas Keluar',
        ...(params.excludeTxId ? { id: { not: params.excludeTxId } } : {}),
      },
      _sum: { amount: true },
    });
    const currentTotal = agg._sum.amount || 0;

    // Jika siklus masih kosong, atau penambahan transaksi masih <= Rp 10.000.000, masukkan ke siklus ini
    if (currentTotal === 0 || currentTotal + params.amount <= batasGu) {
      return { noGu: gu.noGu, siklusKe: gu.siklusKe, createdNew: false };
    }

    // Siklus ini sudah penuh / akan melebihi Rp 10.000.000 -> tandai Siap Diajukan & lanjut cek / buka siklus berikutnya
    rolledOverFrom = gu.noGu;
    if (gu.status === 'Draft') {
      await prisma.gupBatch.update({
        where: { id: gu.id },
        data: { status: 'Siap Diajukan' },
      });
    }
  }

  // Semua siklus terbuka sudah penuh atau belum ada siklus aktif -> otomatis buat siklus berikutnya
  const created = await createNextGuCycle({
    tahun: params.tahun,
    tanggalBuat: params.bkuDate,
    kodeProgram: params.kodeProgram || 'WA & CQ',
    noRekening: params.noRekening,
    userEmail: params.userEmail,
    fromNoGu: rolledOverFrom || yearGus[yearGus.length - 1]?.noGu,
  });

  return {
    noGu: created.noGu,
    siklusKe: created.siklusKe,
    createdNew: true,
    rolledOverFrom,
  };
}

export async function appendAuditLog(
  userEmail: string,
  userName: string,
  aktivitas: string,
  modul: string,
  detail: string
): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userEmail: String(userEmail || ''),
        userName: String(userName || ''),
        aktivitas: String(aktivitas || ''),
        modul: String(modul || ''),
        detail: String(detail || ''),
      },
    });
  } catch {
    // Non-blocking audit log
  }
}

export async function appendLoginLog(
  email: string,
  name: string,
  status: string,
  keterangan: string
): Promise<void> {
  try {
    await prisma.loginHistory.create({
      data: {
        email: String(email || ''),
        name: String(name || ''),
        status: String(status || ''),
        keterangan: String(keterangan || ''),
      },
    });
  } catch {
    // Non-blocking login log
  }
}

export async function appendCorrectionLog(
  refId: string,
  modul: string,
  field: string,
  nilaiLama: unknown,
  nilaiBaru: unknown,
  alasan: string,
  userEmail: string
): Promise<void> {
  try {
    await prisma.koreksiHistory.create({
      data: {
        refId: String(refId || ''),
        modul: String(modul || ''),
        field: String(field || ''),
        nilaiLama: String(nilaiLama ?? ''),
        nilaiBaru: String(nilaiBaru ?? ''),
        alasan: String(alasan || ''),
        userEmail: String(userEmail || ''),
      },
    });
  } catch {
    // Non-blocking correction log
  }
}

export async function ensureGuBatchExists(
  noGu: string,
  tahun: string,
  tanggalBuat: string,
  kodeProgram: string,
  noRekening: string,
  userEmail: string
): Promise<void> {
  if (!noGu) return;
  const existing = await prisma.gupBatch.findFirst({
    where: { noGu: { equals: noGu, mode: 'insensitive' } },
  });
  if (existing) return;

  const m = noGu.match(/(\d+)/);
  const siklusKe = m ? parseInt(m[1], 10) || 1 : 1;
  const batasTarget = (await getBatasSekaliGuForYear(tahun)) || 0;

  await prisma.gupBatch.create({
    data: {
      noGu,
      tahun,
      tanggalBuat: tanggalBuat || new Date().toISOString().split('T')[0],
      sumberDana: 'APBN',
      totalNilai: 0,
      jumlahTransaksi: 0,
      status: 'Draft',
      keterangan: `Siklus GUP ke-${siklusKe} (Otomatis dari Transaksi)`,
      createdBy: userEmail || 'system',
      jenisPengajuan: 'GUP',
      siklusKe,
      kodeProgram: kodeProgram || 'WA & CQ',
      noRekening: noRekening || '',
      nilaiTarget: batasTarget,
      akunUtama: '',
    },
  });
}

export async function recalculateGuAndSphlTotals(noGu: string, noSphl: string): Promise<void> {
  if (noGu) {
    const txs = await prisma.transaction.findMany({
      where: { noGu, jenisTransaksi: 'Kas Keluar' },
      select: { amount: true },
    });
    const totalNilai = txs.reduce((acc, t) => acc + (t.amount || 0), 0);
    await prisma.gupBatch.updateMany({
      where: { noGu },
      data: { totalNilai, jumlahTransaksi: txs.length },
    });
  }
  if (noSphl) {
    const txs = await prisma.transaction.findMany({
      where: { noSphl },
      select: { amount: true },
    });
    const totalNilai = txs.reduce((acc, t) => acc + (t.amount || 0), 0);
    await prisma.sphlBatch.updateMany({
      where: { noSphl },
      data: { totalNilai, jumlahTransaksi: txs.length },
    });
  }
}
