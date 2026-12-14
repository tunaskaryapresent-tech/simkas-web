import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import {
  DEFAULT_ACTIVITIES_2027,
  DEFAULT_BANK_ACCOUNTS,
  DEFAULT_FUNDING_SOURCES,
  DEFAULT_SETTINGS,
  DEFAULT_SUPPLIERS,
  DEFAULT_YEARS,
  RKB_2027_DIPA,
} from '../src/lib/seed-data';

const prisma = new PrismaClient();

export async function runSeed(client: PrismaClient = prisma) {
  const defaultPass = process.env.DEFAULT_ADMIN_PASSWORD || 'admin123';
  const passwordHash = await bcrypt.hash(defaultPass, 10);

  // 1. Default Users
  const userCount = await client.user.count();
  if (userCount === 0) {
    await client.user.createMany({
      data: [
        {
          email: 'admin@kpu.sukabumi.go.id',
          passwordHash,
          name: 'Administrator KPU',
          role: 'Administrator',
          status: 'Aktif',
        },
        {
          email: 'bendahara@kpu.sukabumi.go.id',
          passwordHash,
          name: 'Bendahara Pengeluaran',
          role: 'Bendahara',
          status: 'Aktif',
        },
      ],
      skipDuplicates: true,
    });
  }

  // 2. Settings
  for (const s of DEFAULT_SETTINGS) {
    await client.setting.upsert({
      where: { key: s.key },
      update: {},
      create: s,
    });
  }

  // 3. MasterTahun
  for (const y of DEFAULT_YEARS) {
    await client.masterTahun.upsert({
      where: { tahun: y.tahun },
      update: {},
      create: y,
    });
  }

  // 4. MasterSumberDana
  for (const sd of DEFAULT_FUNDING_SOURCES) {
    await client.masterSumberDana.upsert({
      where: { kode: sd.kode },
      update: {},
      create: sd,
    });
  }

  // 5. DIPA RKB 2027
  const existingDipa2027 = await client.dipa.count({
    where: { tahun: '2027', sumberDana: 'APBN' },
  });
  if (existingDipa2027 === 0) {
    await client.dipa.createMany({
      data: RKB_2027_DIPA.map((r) => ({
        code: r[0],
        description: r[1],
        classification: r[2],
        paguAwal: r[3],
        tahun: r[4],
        sumberDana: r[5],
        akunJurnal: r[6],
        revisi: r[7],
        paguAkhir: r[8],
        kodeProgram: r[9],
        jenisBelanja: r[10],
        kodeKegiatan: '',
      })),
    });
  }

  // 6. MasterKegiatan 2027
  const existingKeg2027 = await client.masterKegiatan.count({
    where: { tahun: '2027' },
  });
  if (existingKeg2027 === 0) {
    await client.masterKegiatan.createMany({
      data: DEFAULT_ACTIVITIES_2027,
    });
  }

  // 7. MasterRekening
  for (const r of DEFAULT_BANK_ACCOUNTS) {
    await client.masterRekening.upsert({
      where: { noRekening: r.noRekening },
      update: {},
      create: r,
    });
  }

  // 8. MasterPenyedia
  const supCount = await client.masterPenyedia.count();
  if (supCount === 0) {
    await client.masterPenyedia.createMany({
      data: DEFAULT_SUPPLIERS,
    });
  }
}

if (require.main === module) {
  runSeed()
    .then(() => {
      console.log('Database SIMKAS TA 2027 berhasil di-seed.');
      return prisma.$disconnect();
    })
    .catch((err) => {
      console.error('Gagal seed database:', err);
      return prisma.$disconnect().finally(() => process.exit(1));
    });
}
