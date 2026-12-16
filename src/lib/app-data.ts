import { prisma } from './prisma';
import { runSeed } from '../../prisma/seed';
import { inferJenisBelanja, inferProgramCode } from './pmk';
import { matchesDateFilter, type DateFilterMode } from './date-filter';
import type { AppDataPayload, DashboardStatsPayload, RegisterKasRecord } from './types';

let initializedOnce = false;

export async function ensureInitialized(): Promise<void> {
  if (initializedOnce) return;
  const dipaCount = await prisma.dipa.count();
  const rekCount = await prisma.masterRekening.count();
  if (dipaCount === 0 || rekCount === 0) {
    await runSeed(prisma);
  }
  initializedOnce = true;
}

export async function getAppData(): Promise<AppDataPayload> {
  await ensureInitialized();

  const [
    settingsRows,
    yearsRaw,
    fundingSourcesRaw,
    activitiesRaw,
    accountsBankRaw,
    suppliersRaw,
    dipaRaw,
    txRaw,
    guRaw,
    sphlRaw,
    mutRaw,
    usersRaw,
    loginRaw,
    auditRaw,
    koreksiRaw,
  ] = await Promise.all([
    prisma.setting.findMany(),
    prisma.masterTahun.findMany({ orderBy: { tahun: 'asc' } }),
    prisma.masterSumberDana.findMany({ orderBy: { id: 'asc' } }),
    prisma.masterKegiatan.findMany({ orderBy: { id: 'asc' } }),
    prisma.masterRekening.findMany({ orderBy: { id: 'asc' } }),
    prisma.masterPenyedia.findMany({ orderBy: { id: 'asc' } }),
    prisma.dipa.findMany({ orderBy: { id: 'asc' } }),
    prisma.transaction.findMany({ orderBy: { id: 'asc' } }),
    prisma.gupBatch.findMany({ orderBy: { id: 'asc' } }),
    prisma.sphlBatch.findMany({ orderBy: { id: 'asc' } }),
    prisma.bankMutation.findMany({ orderBy: { id: 'desc' } }),
    prisma.user.findMany({ orderBy: { id: 'asc' } }),
    prisma.loginHistory.findMany({ orderBy: { id: 'desc' }, take: 100 }),
    prisma.auditLog.findMany({ orderBy: { id: 'desc' }, take: 150 }),
    prisma.koreksiHistory.findMany({ orderBy: { id: 'desc' }, take: 150 }),
  ]);

  let overallMonthlyTarget = 150000000;
  let activeFiscalYear = '2027';
  let satkerName = process.env.NEXT_PUBLIC_SATKER_NAME || 'KPU Kabupaten Sukabumi';
  let satkerCode = process.env.NEXT_PUBLIC_SATKER_CODE || '657012';
  let satkerAddress = 'Jl. Siliwangi No. 92, Cibadak, Kab. Sukabumi';
  let satkerCity = 'Sukabumi';
  let kpaName = 'ARIS SETIAWAN, S.Kom., M.Si';
  let kpaNip = '198308112010121007';
  let ppkName = 'NANANG SETIADI, S.Sos.';
  let ppkNip = '19740210 2002121005';
  let bendaharaName = 'Eri Sopyan';
  let bendaharaNip = '197407052014071003';
  let dasarPemeriksaan = 'Surat Keputusan Nomor 2 Tahun 2025';
  let notifEmails = '';
  let notifEnabled = true;
  let closedPeriods: string[] = [];
  const registerKasMap: Record<string, RegisterKasRecord> = {};

  for (const r of settingsRows) {
    if (r.key === 'overallMonthlyTarget') overallMonthlyTarget = parseFloat(r.value) || 150000000;
    else if (r.key === 'activeFiscalYear') activeFiscalYear = r.value || '2027';
    else if (r.key === 'satkerName') satkerName = r.value || satkerName;
    else if (r.key === 'satkerCode') satkerCode = r.value || satkerCode;
    else if (r.key === 'satkerAddress') satkerAddress = r.value || satkerAddress;
    else if (r.key === 'satkerCity') satkerCity = r.value || satkerCity;
    else if (r.key === 'kpaName' && r.value) kpaName = r.value;
    else if (r.key === 'kpaNip' && r.value) kpaNip = r.value;
    else if (r.key === 'ppkName' && r.value) ppkName = r.value;
    else if (r.key === 'ppkNip' && r.value) ppkNip = r.value;
    else if (r.key === 'bendaharaName' && r.value) bendaharaName = r.value;
    else if (r.key === 'bendaharaNip' && r.value) bendaharaNip = r.value;
    else if (r.key === 'dasarPemeriksaan' && r.value) dasarPemeriksaan = r.value;
    else if (r.key === 'notifEmails') notifEmails = r.value || '';
    else if (r.key === 'notifEnabled') notifEnabled = r.value !== 'false';
    else if (r.key.startsWith('registerKas_')) {
      try {
        registerKasMap[r.key.replace('registerKas_', '')] = JSON.parse(r.value);
      } catch {
        // ignore invalid json
      }
    } else if (r.key === 'closedPeriods') {
      try {
        closedPeriods = JSON.parse(r.value || '[]');
      } catch {
        closedPeriods = [];
      }
    }
  }

  const dipaProgramLookup: Record<string, string> = {};
  for (const d of dipaRaw) {
    const key = `${d.code}__${d.tahun}__${d.sumberDana.toUpperCase()}`;
    if (!dipaProgramLookup[key]) {
      dipaProgramLookup[key] = d.kodeProgram || inferProgramCode(d.code, d.classification);
    }
  }

  const realizationMap: Record<string, number> = {};
  const realizationKegMap: Record<string, number> = {};
  const bankDeltaMap: Record<string, number> = {};

  const transactions = txRaw.map((t) => {
    const sumberDana = (t.sumberDana || 'APBN').toUpperCase();
    const kodeProgram =
      t.kodeProgram === 'WA' || t.kodeProgram === 'CQ'
        ? t.kodeProgram
        : dipaProgramLookup[`${t.accountCode}__${t.tahun}__${sumberDana}`] || inferProgramCode(t.accountCode);

    if (t.accountCode && t.jenisTransaksi === 'Kas Keluar') {
      const keyProg = `${t.accountCode}__${t.tahun}__${sumberDana}__${kodeProgram}`;
      realizationMap[keyProg] = (realizationMap[keyProg] || 0) + t.amount;
      if (t.kodeKegiatan) {
        const keyKeg = `${keyProg}__${t.kodeKegiatan}`;
        realizationKegMap[keyKeg] = (realizationKegMap[keyKeg] || 0) + t.amount;
      }
    }

    if (t.noRekening) {
      bankDeltaMap[t.noRekening] =
        (bankDeltaMap[t.noRekening] || 0) + (t.jenisTransaksi === 'Kas Masuk' ? t.amount : -t.amount);
    }

    return {
      id: t.id,
      bkuNo: t.bkuNo,
      bkuDate: t.bkuDate,
      accountCode: t.accountCode,
      description: t.description,
      recipient: t.recipient,
      amount: t.amount,
      proofType: t.proofType,
      verification: t.verification,
      timestamp: t.createdAt.toISOString(),
      jenisTransaksi: t.jenisTransaksi,
      sumberDana,
      noRekening: t.noRekening,
      tahun: t.tahun,
      noGu: t.noGu,
      lampiran: t.lampiran,
      statusVerifikasi: t.statusVerifikasi,
      createdBy: t.createdBy,
      pajak: t.pajak,
      kodeProgram,
      mekanismeBayar: t.mekanismeBayar,
      jenisPajak: t.jenisPajak,
      noSphl: t.noSphl,
      kodeKegiatan: t.kodeKegiatan,
    };
  });

  const accountsBank = accountsBankRaw.map((b) => {
    const mutasiNet = bankDeltaMap[b.noRekening] || 0;
    return {
      id: b.id,
      noRekening: b.noRekening,
      namaBank: b.namaBank,
      namaRekening: b.namaRekening,
      sumberDana: b.sumberDana.toUpperCase(),
      saldoAwal: b.saldoAwal,
      mutasiNet,
      saldoAkhir: b.saldoAwal + mutasiNet,
      status: b.status,
    };
  });

  const dipaCountByBase: Record<string, number> = {};
  for (const d of dipaRaw) {
    const sumberDana = (d.sumberDana || 'APBN').toUpperCase();
    const kodeProgram = d.kodeProgram === 'WA' || d.kodeProgram === 'CQ' ? d.kodeProgram : inferProgramCode(d.code, d.classification);
    const k = `${d.code}__${d.tahun}__${sumberDana}__${kodeProgram}`;
    dipaCountByBase[k] = (dipaCountByBase[k] || 0) + 1;
  }

  const dipa = dipaRaw.map((d) => {
    const sumberDana = (d.sumberDana || 'APBN').toUpperCase();
    const kodeProgram = d.kodeProgram === 'WA' || d.kodeProgram === 'CQ' ? d.kodeProgram : inferProgramCode(d.code, d.classification);
    const paguAkhir = d.paguAwal + d.revisi;
    const baseKey = `${d.code}__${d.tahun}__${sumberDana}__${kodeProgram}`;
    const realization =
      d.kodeKegiatan && (dipaCountByBase[baseKey] || 0) > 1
        ? realizationKegMap[`${baseKey}__${d.kodeKegiatan}`] || 0
        : realizationMap[baseKey] || 0;
    return {
      id: d.id,
      code: d.code,
      description: d.description,
      classification: d.classification,
      ceiling: paguAkhir,
      paguAwal: d.paguAwal,
      revisi: d.revisi,
      paguAkhir,
      tahun: d.tahun,
      sumberDana,
      akunJurnal: d.akunJurnal || `${d.code} - ${d.description}`,
      kodeProgram,
      jenisBelanja: d.jenisBelanja || inferJenisBelanja(d.code),
      kodeKegiatan: d.kodeKegiatan,
      realization,
      remaining: paguAkhir - realization,
    };
  });

  const guList = guRaw.map((g) => {
    const guTx = transactions.filter((t) => t.noGu === g.noGu && t.jenisTransaksi === 'Kas Keluar');
    const calcTotal = guTx.reduce((acc, t) => acc + t.amount, 0);
    const nilaiWa = guTx.filter((t) => t.kodeProgram === 'WA').reduce((acc, t) => acc + t.amount, 0);
    const nilaiCq = guTx.filter((t) => t.kodeProgram === 'CQ').reduce((acc, t) => acc + t.amount, 0);
    return {
      id: g.id,
      noGu: g.noGu,
      tahun: g.tahun,
      tanggalBuat: g.tanggalBuat,
      sumberDana: g.sumberDana,
      totalNilai: guTx.length > 0 ? calcTotal : g.totalNilai,
      jumlahTransaksi: guTx.length > 0 ? guTx.length : g.jumlahTransaksi,
      status: g.status,
      keterangan: g.keterangan,
      createdBy: g.createdBy,
      jenisPengajuan: g.jenisPengajuan,
      siklusKe: g.siklusKe,
      kodeProgram: g.kodeProgram,
      noRekening: g.noRekening,
      nilaiTarget: g.nilaiTarget,
      akunUtama: g.akunUtama,
      nilaiWa,
      nilaiCq,
    };
  });

  const sphlList = sphlRaw.map((s) => {
    const sphlTx = transactions.filter((t) => t.noSphl === s.noSphl);
    const calcTotal = sphlTx.reduce((acc, t) => acc + t.amount, 0);
    const nilaiWa = sphlTx.filter((t) => t.kodeProgram === 'WA').reduce((acc, t) => acc + t.amount, 0);
    const nilaiCq = sphlTx.filter((t) => t.kodeProgram === 'CQ').reduce((acc, t) => acc + t.amount, 0);
    return {
      id: s.id,
      noSphl: s.noSphl,
      tahun: s.tahun,
      tanggalBuat: s.tanggalBuat,
      noRekening: s.noRekening,
      namaHibah: s.namaHibah,
      tahapKe: s.tahapKe,
      kodeProgram: s.kodeProgram,
      totalNilai: sphlTx.length > 0 ? calcTotal : s.totalNilai,
      jumlahTransaksi: sphlTx.length > 0 ? sphlTx.length : s.jumlahTransaksi,
      status: s.status,
      keterangan: s.keterangan,
      createdBy: s.createdBy,
      nilaiWa,
      nilaiCq,
    };
  });

  return {
    satker: {
      name: satkerName,
      code: satkerCode,
      address: satkerAddress,
      city: satkerCity,
      kpaName,
      kpaNip,
      ppkName,
      ppkNip,
      bendaharaName,
      bendaharaNip,
      dasarPemeriksaan,
      notifEmails,
      notifEnabled,
    },
    activeYear: activeFiscalYear,
    closedPeriods,
    years: yearsRaw,
    fundingSources: fundingSourcesRaw,
    dipa,
    activities: activitiesRaw,
    accountsBank,
    suppliers: suppliersRaw,
    transactions,
    guList,
    sphlList,
    bankMutations: mutRaw.map((m) => ({
      id: m.id,
      idMutasi: m.idMutasi,
      tanggal: m.tanggal,
      noRekening: m.noRekening,
      tipe: m.tipe,
      uraian: m.uraian,
      nominal: m.nominal,
      referensiBank: m.referensiBank,
      statusRekonsiliasi: m.statusRekonsiliasi,
      tahun: m.tahun,
    })),
    users: usersRaw.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      createdAt: u.createdAt.toISOString(),
      role: u.role,
      status: u.status,
    })),
    loginHistory: loginRaw.map((l) => ({
      timestamp: l.timestamp.toISOString(),
      email: l.email,
      name: l.name,
      status: l.status,
      keterangan: l.keterangan,
    })),
    auditLogs: auditRaw.map((a) => ({
      timestamp: a.timestamp.toISOString(),
      userEmail: a.userEmail,
      userName: a.userName,
      aktivitas: a.aktivitas,
      modul: a.modul,
      detail: a.detail,
    })),
    correctionHistory: koreksiRaw.map((k) => ({
      timestamp: k.timestamp.toISOString(),
      refId: k.refId,
      modul: k.modul,
      field: k.field,
      nilaiLama: k.nilaiLama,
      nilaiBaru: k.nilaiBaru,
      alasan: k.alasan,
      userEmail: k.userEmail,
    })),
    overallMonthlyTarget,
    registerKasMap,
  };
}

export function computeDashboardStats(
  appData: AppDataPayload,
  period: string,
  yearFilter?: string,
  dateFrom?: string,
  dateTo?: string
): DashboardStatsPayload {
  const activeYear = String(yearFilter || appData.activeYear || '2027');
  const dipa = appData.dipa.filter((d) => String(d.tahun) === activeYear);
  const transactions = appData.transactions.filter((t) => String(t.tahun) === activeYear);
  const accountsBank = appData.accountsBank;
  const guList = appData.guList.filter((g) => String(g.tahun) === activeYear);

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentQuarter = Math.floor(currentMonth / 3);

  const filteredTx = transactions.filter((tx) => {
    if (!tx.bkuDate) return false;
    if (period === 'ytd' || period === 'this_month' || period === 'last_month' || period === 'range') {
      return matchesDateFilter(
        tx.bkuDate,
        { mode: period as DateFilterMode, dateFrom: dateFrom || '', dateTo: dateTo || '' },
        activeYear,
        now
      );
    }
    const parts = tx.bkuDate.split('-');
    const txYear = parseInt(parts[0], 10);
    const txMonth = parseInt(parts[1], 10) - 1;
    if (Number.isNaN(txYear) || Number.isNaN(txMonth)) return false;

    if (period === 'quarter') return Math.floor(txMonth / 3) === currentQuarter;
    if (period === 'month') return txMonth === currentMonth;
    if (period === 'week') {
      const txDate = new Date(tx.bkuDate);
      const diffDays = Math.abs((now.getTime() - txDate.getTime()) / (24 * 60 * 60 * 1000));
      return diffDays <= 7;
    }
    return true;
  });

  let paguApbn = 0, paguHibah = 0, paguWa = 0, paguCq = 0;
  let paguApbnWa = 0, paguApbnCq = 0, paguHibahWa = 0, paguHibahCq = 0;

  for (const d of dipa) {
    if (d.sumberDana === 'HIBAH') {
      paguHibah += d.paguAkhir;
      if (d.kodeProgram === 'CQ') paguHibahCq += d.paguAkhir;
      else paguHibahWa += d.paguAkhir;
    } else {
      paguApbn += d.paguAkhir;
      if (d.kodeProgram === 'CQ') paguApbnCq += d.paguAkhir;
      else paguApbnWa += d.paguAkhir;
    }
    if (d.kodeProgram === 'CQ') paguCq += d.paguAkhir;
    else paguWa += d.paguAkhir;
  }

  let realisasiApbn = 0, realisasiHibah = 0, realisasiWa = 0, realisasiCq = 0;
  let realApbnWa = 0, realApbnCq = 0, realHibahWa = 0, realHibahCq = 0;
  let totalRealization = 0;
  const accountRealMap: Record<string, number> = {};

  for (const tx of filteredTx) {
    if (tx.jenisTransaksi === 'Kas Keluar') {
      totalRealization += tx.amount;
      if (tx.sumberDana === 'HIBAH') {
        realisasiHibah += tx.amount;
        if (tx.kodeProgram === 'CQ') realHibahCq += tx.amount;
        else realHibahWa += tx.amount;
      } else {
        realisasiApbn += tx.amount;
        if (tx.kodeProgram === 'CQ') realApbnCq += tx.amount;
        else realApbnWa += tx.amount;
      }
      if (tx.kodeProgram === 'CQ') realisasiCq += tx.amount;
      else realisasiWa += tx.amount;
      const accKey = `${tx.accountCode}__${tx.sumberDana}__${tx.kodeProgram}`;
      accountRealMap[accKey] = (accountRealMap[accKey] || 0) + tx.amount;
    }
  }

  let currentMonthTxCount = 0;
  let currentMonthTxAmount = 0;
  for (const tx of transactions) {
    const parts = tx.bkuDate.split('-');
    const txMonth = parseInt(parts[1], 10) - 1;
    if (txMonth === currentMonth) {
      currentMonthTxCount++;
      currentMonthTxAmount += tx.amount;
    }
  }

  const totalSaldoRekening = accountsBank.reduce((acc, b) => acc + b.saldoAkhir, 0);
  const totalDipa = paguApbn + paguHibah;
  const totalBalance = totalDipa - totalRealization;

  let criticalCount = 0;
  for (const d of dipa) {
    const real = accountRealMap[`${d.code}__${d.sumberDana}__${d.kodeProgram}`] || 0;
    const pct = d.paguAkhir > 0 ? (real / d.paguAkhir) * 100 : 0;
    if (pct >= 75) criticalCount++;
  }

  return {
    activeYear,
    paguApbn,
    paguHibah,
    paguWa,
    paguCq,
    paguApbnWa,
    paguApbnCq,
    paguHibahWa,
    paguHibahCq,
    realisasiApbn,
    realisasiHibah,
    realisasiWa,
    realisasiCq,
    realApbnWa,
    realApbnCq,
    realHibahWa,
    realHibahCq,
    totalDipa,
    totalTargetMonthly: appData.overallMonthlyTarget || 0,
    totalRealization,
    totalBalance,
    totalSaldoRekening,
    jumlahRekening: accountsBank.length,
    jumlahGu: guList.length,
    currentMonthTxCount,
    currentMonthTxAmount,
    criticalCount,
  };
}
