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

export async function getBatasSekaliGuForYear(tahun: string): Promise<number> {
  const tahunStr = String(tahun || '').trim();
  const rec = await prisma.masterTahun.findUnique({ where: { tahun: tahunStr } });
  if (rec) return rec.batasSekaliGu || 0;
  return tahunStr === '2026' ? 6000000 : 0;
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
