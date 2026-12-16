import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import {
  appendAuditLog,
  appendCorrectionLog,
  ensureGuBatchExists,
  formatServerRp,
  getBatasSekaliGuForYear,
  inferProgramCode,
  isGuLockedStatus,
  recalculateGuAndSphlTotals,
  resolveAutoGuForTransaction,
} from '@/lib/pmk';
import { sendSimkasAlert } from '@/lib/mailer';

async function triggerTransactionNotifications(params: {
  tahun: string;
  sumberDana: string;
  kodeProgram: string;
  accountCode: string;
  bkuNo: string;
  bkuDate: string;
  description: string;
  recipient: string;
  amount: number;
  noGu: string;
  submitForVerification: boolean;
  userEmail: string;
}) {
  try {
    const tasks: Promise<unknown>[] = [];

    // 1. Cek serapan akun >= 80% / >= 95% / > 100%
    const [dipaRows, txSum] = await Promise.all([
      prisma.dipa.findMany({
        where: { code: params.accountCode, tahun: params.tahun, sumberDana: params.sumberDana, kodeProgram: params.kodeProgram },
      }),
      prisma.transaction.aggregate({
        where: { accountCode: params.accountCode, tahun: params.tahun, sumberDana: params.sumberDana, kodeProgram: params.kodeProgram, jenisTransaksi: 'Kas Keluar' },
        _sum: { amount: true },
      }),
    ]);

    const totalPagu = dipaRows.reduce((s, d) => s + d.paguAkhir, 0);
    const totalReal = txSum._sum.amount || 0;
    if (totalPagu > 0) {
      const pct = (totalReal / totalPagu) * 100;
      if (pct >= 80) {
        const sisa = totalPagu - totalReal;
        const level = pct > 100 ? 'MELEBIHI PAGU' : pct >= 95 ? 'KRITIS ≥ 95%' : 'PERINGATAN ≥ 80%';
        const badgeColor = pct > 100 || pct >= 95 ? '#b91c1c' : '#b45309';
        tasks.push(
          sendSimkasAlert({
            badge: `Serapan Anggaran ${level}`,
            badgeColor,
            title: `Akun ${params.accountCode} Mencapai ${pct.toFixed(1)}% dari Pagu`,
            subject: `[SIMKAS] Peringatan Serapan ${pct.toFixed(1)}% — Akun ${params.accountCode} (${params.sumberDana})`,
            rows: [
              ['Kode Akun & Program', `${params.accountCode} — ${dipaRows[0]?.description || ''} (${params.kodeProgram})`],
              ['Sumber Dana / TA', `${params.sumberDana} • Tahun Anggaran ${params.tahun}`],
              ['Pagu Akhir', formatServerRp(totalPagu)],
              ['Realisasi Terkini', `${formatServerRp(totalReal)} (${pct.toFixed(1)}%)`],
              ['Sisa Pagu', formatServerRp(sisa)],
              ['Transaksi Terakhir', `${params.bkuNo} — ${params.description} (${formatServerRp(params.amount)})`],
            ],
            footerNote:
              'Mohon lakukan pengendalian belanja atau pertimbangkan revisi/pergeseran POK seimbang melalui menu Manajemen Anggaran.',
          })
        );
      }
    }

    // 2. Pengajuan Verifikasi Transaksi Baru
    if (params.submitForVerification) {
      tasks.push(
        sendSimkasAlert({
          badge: 'Menunggu Verifikasi',
          badgeColor: '#0d4a94',
          title: `Pengajuan Verifikasi Belanja ${params.sumberDana} (${params.bkuNo})`,
          subject: `[SIMKAS] Menunggu Verifikasi: ${params.bkuNo} (${formatServerRp(params.amount)})`,
          rows: [
            ['No. BKU & Tanggal', `${params.bkuNo} • ${params.bkuDate}`],
            ['Sumber Dana / Program', `${params.sumberDana} • ${params.kodeProgram}`],
            ['Kode Akun', params.accountCode],
            ['Uraian Belanja', params.description],
            ['Penerima', params.recipient],
            ['Nilai Belanja', formatServerRp(params.amount)],
            ['Diajukan Oleh', params.userEmail],
          ],
          footerNote: 'Silakan buka aplikasi SIMKAS untuk meninjau kelengkapan bukti dan melakukan verifikasi.',
        })
      );
    }

    // 3. Pengingat Siklus GU >= 75% dari Batas Sekali GU
    if (params.noGu && params.sumberDana === 'APBN') {
      const batasGu = await getBatasSekaliGuForYear(params.tahun);
      if (batasGu > 0) {
        const guSum = await prisma.transaction.aggregate({
          where: { tahun: params.tahun, noGu: params.noGu, jenisTransaksi: 'Kas Keluar' },
          _sum: { amount: true },
          _count: true,
        });
        const guTotal = guSum._sum.amount || 0;
        const guPct = (guTotal / batasGu) * 100;
        if (guPct >= 75) {
          tasks.push(
            sendSimkasAlert({
              badge: 'Pengingat Siklus GUP ≥ 75%',
              badgeColor: '#0e7457',
              title: `${params.noGu} Mencapai ${guPct.toFixed(1)}% dari Batas Sekali GU`,
              subject: `[SIMKAS] Pengingat Pengajuan ${params.noGu} (${guPct.toFixed(1)}%)`,
              rows: [
                ['Nomor Siklus GU', `${params.noGu} (TA ${params.tahun})`],
                ['Akumulasi Nilai GU', `${formatServerRp(guTotal)} (${guSum._count} transaksi)`],
                ['Batas Sekali GU', formatServerRp(batasGu)],
                ['Persentase Terisi', `${guPct.toFixed(1)}%`],
              ],
              footerNote:
                'Akumulasi GUP sudah mendekati batas maksimal. Segera ekspor bahan GU ke Excel (.xlsx) untuk pengajuan ke SAKTI.',
            })
          );
        }
      }
    }

    if (tasks.length > 0) {
      await Promise.allSettled(tasks);
    }
  } catch {
    // Jangan ganggu alur penyimpanan transaksi bila email gagal
  }
}

export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();
    const session = await getSessionUser();

    const id = payload.id ? parseInt(String(payload.id), 10) : null;
    const bkuNo = String(payload.bkuNo || '').trim();
    const bkuDate = String(payload.bkuDate || '').trim();
    const accountCode = String(payload.accountCode || '').trim();
    const description = String(payload.description || '').trim();
    const recipient = String(payload.recipient || '-').trim() || '-';
    const amount = parseFloat(String(payload.amount)) || 0;
    const proofType = String(payload.proofType || 'Kwitansi & Nota');
    const jenisTransaksi = String(payload.jenisTransaksi || 'Kas Keluar').trim() || 'Kas Keluar';
    const sumberDana = String(payload.sumberDana || 'APBN').toUpperCase();
    const noRekening = String(payload.noRekening || '').trim();
    let noGu = String(payload.noGu || '').trim();
    const noSphl = String(payload.noSphl || '').trim();
    const lampiran = String(payload.lampiran || '').trim();
    const pajak = parseFloat(String(payload.pajak)) || 0;
    const mekanismeBayar = String(
      payload.mekanismeBayar || (sumberDana === 'HIBAH' ? 'Hibah Langsung (SP2HL)' : 'UP/GUP')
    ).trim();
    const jenisPajak = String(payload.jenisPajak || (pajak > 0 ? 'PPh 21' : 'Tanpa Pajak')).trim();
    const kodeKegiatan = String(payload.kodeKegiatan || '').trim();
    let kodeProgram = String(payload.kodeProgram || '').trim().toUpperCase();
    const userEmail = session?.email || String(payload.userEmail || 'system@kpu.go.id');
    const userRole = session?.role || String(payload.userRole || 'Operator');
    const submitForVerification = Boolean(payload.submitForVerification);
    const correctionReason = String(payload.correctionReason || 'Pembaruan data transaksi');
    const tahun = bkuDate ? bkuDate.substring(0, 4) : '2027';

    if (!bkuNo || !bkuDate || !accountCode || !description || amount <= 0 || !noRekening) {
      return NextResponse.json({
        ok: false,
        message: 'Aturan Database: Nomor bukti, tanggal, sumber dana, rekening, kode akun, uraian, dan nominal wajib diisi!',
      });
    }

    // Aturan 10: Cek periode tertutup
    const periodKey = bkuDate.substring(0, 7);
    const closedSetting = await prisma.setting.findUnique({ where: { key: 'closedPeriods' } });
    let closedPeriods: string[] = [];
    try {
      closedPeriods = JSON.parse(closedSetting?.value || '[]');
    } catch {
      closedPeriods = [];
    }
    if (closedPeriods.includes(periodKey) && userRole !== 'Administrator') {
      return NextResponse.json({
        ok: false,
        message: `Aturan 10: Periode ${periodKey} sudah ditutup dan hanya dapat dibuka kembali oleh Administrator!`,
      });
    }

    // Aturan 4 & PMK: GU hanya APBN, SPHL hanya HIBAH
    if (noGu && sumberDana !== 'APBN') {
      return NextResponse.json({
        ok: false,
        message: 'Aturan 4: Transaksi Ganti Uang (GU) hanya boleh menggunakan sumber dana APBN!',
      });
    }
    if (noSphl && sumberDana !== 'HIBAH') {
      return NextResponse.json({
        ok: false,
        message: 'Aturan PMK 99/2017: Pengajuan SPHL hanya berlaku untuk transaksi sumber dana HIBAH!',
      });
    }
    if (noGu && (mekanismeBayar === 'LS' || mekanismeBayar === 'TUP')) {
      noGu = '';
    }

    let autoGuInfo: { noGu: string; siklusKe: number; createdNew: boolean; rolledOverFrom?: string } | null = null;

    // Otomatis kelola siklus GU per Rp 10.000.000 untuk seluruh belanja APBN bermekanisme UP/GUP
    if (sumberDana === 'APBN' && mekanismeBayar === 'UP/GUP' && jenisTransaksi === 'Kas Keluar') {
      let needAutoResolve = !noGu;
      if (noGu) {
        const guBatch = await prisma.gupBatch.findUnique({ where: { noGu } });
        if (guBatch && isGuLockedStatus(guBatch.status)) {
          needAutoResolve = true;
        } else if (guBatch) {
          const batasGu = await getBatasSekaliGuForYear(tahun);
          const agg = await prisma.transaction.aggregate({
            where: {
              noGu,
              jenisTransaksi: 'Kas Keluar',
              ...(id ? { id: { not: id } } : {}),
            },
            _sum: { amount: true },
          });
          const currTotal = agg._sum.amount || 0;
          if (currTotal > 0 && currTotal + amount > batasGu) {
            needAutoResolve = true;
          }
        }
      }

      if (needAutoResolve) {
        autoGuInfo = await resolveAutoGuForTransaction({
          tahun,
          bkuDate,
          amount,
          kodeProgram: kodeProgram || 'WA & CQ',
          noRekening,
          userEmail,
          excludeTxId: id,
        });
        noGu = autoGuInfo.noGu;
      }
    }

    if (sumberDana === 'HIBAH' && (mekanismeBayar === 'UP/GUP' || mekanismeBayar === 'TUP')) {
      return NextResponse.json({
        ok: false,
        message: 'Aturan PMK 99/PMK.05/2017: Dana Hibah menggunakan mekanisme Hibah Langsung (SP2HL), bukan UP/GUP/TUP APBN!',
      });
    }

    // Aturan 3 & 6: Rekening terdaftar & cocok sumber dana
    const matchedRek = await prisma.masterRekening.findUnique({ where: { noRekening } });
    if (!matchedRek) {
      return NextResponse.json({
        ok: false,
        message: `Aturan 6: Nomor rekening ${noRekening} tidak terdaftar pada Master Rekening!`,
      });
    }
    if (matchedRek.sumberDana.toUpperCase() !== sumberDana) {
      return NextResponse.json({
        ok: false,
        message: `Aturan 3 & 6: Rekening ${noRekening} bertipe ${matchedRek.sumberDana}, tidak boleh dicampur dengan sumber dana ${sumberDana}!`,
      });
    }

    // Validasi Kode Akun & Program pada DIPA
    const isReceiptAccount =
      accountCode.startsWith('81') ||
      accountCode.startsWith('43') ||
      accountCode.startsWith('42') ||
      accountCode === 'KAS-MASUK';

    if (jenisTransaksi === 'Kas Keluar' || !isReceiptAccount) {
      const dipaMatches = await prisma.dipa.findMany({
        where: { code: accountCode, tahun },
      });
      const availableProgs: string[] = [];
      const otherSources: string[] = [];
      for (const r of dipaMatches) {
        const dSumber = r.sumberDana.toUpperCase();
        const p = r.kodeProgram === 'WA' || r.kodeProgram === 'CQ' ? r.kodeProgram : inferProgramCode(accountCode, r.classification);
        if (dSumber === sumberDana) {
          if (!availableProgs.includes(p)) availableProgs.push(p);
        } else if (!otherSources.includes(dSumber)) {
          otherSources.push(dSumber);
        }
      }
      if (availableProgs.length === 0) {
        if (otherSources.length > 0) {
          return NextResponse.json({
            ok: false,
            message: `Peringatan Salah Akun: Kode akun ${accountCode} pada TA ${tahun} hanya terdaftar di DIPA ${otherSources.join('/')}, tidak ada di DIPA ${sumberDana}!`,
          });
        }
        return NextResponse.json({
          ok: false,
          message: `Peringatan Salah Akun: Kode akun ${accountCode} belum terdaftar pada RKB / DIPA ${sumberDana} TA ${tahun}!`,
        });
      }
      if (!kodeProgram) {
        kodeProgram = availableProgs[0];
      } else if (!availableProgs.includes(kodeProgram)) {
        return NextResponse.json({
          ok: false,
          message: `Peringatan Salah Akun (PMK BAS): Akun ${accountCode} (${sumberDana}) hanya terdaftar pada Program ${availableProgs.join('/')}, tidak dapat dibukukan ke Program ${kodeProgram}!`,
        });
      }
    } else if (!kodeProgram) {
      kodeProgram = 'WA';
    }

    // Aturan 1: Cek Duplikasi
    const dupBku = await prisma.transaction.findFirst({
      where: {
        bkuNo: { equals: bkuNo, mode: 'insensitive' },
        ...(id ? { id: { not: id } } : {}),
      },
    });
    if (dupBku) {
      return NextResponse.json({
        ok: false,
        message: `Aturan 1 (Duplikasi): Nomor bukti/BKU "${bkuNo}" sudah tercatat sebelumnya!`,
      });
    }

    const dupExact = await prisma.transaction.findFirst({
      where: {
        bkuDate,
        amount,
        description: { equals: description, mode: 'insensitive' },
        ...(id ? { id: { not: id } } : {}),
      },
    });
    if (dupExact) {
      return NextResponse.json({
        ok: false,
        message: 'Aturan 1 (Duplikasi): Transaksi dengan tanggal, nilai, dan uraian persis sama sudah ada!',
      });
    }

    const statusVerifikasi = submitForVerification
      ? 'Menunggu Verifikasi'
      : String(payload.statusVerifikasi || 'Draft');
    const verification = statusVerifikasi === 'Terverifikasi' ? 'Sesuai' : String(payload.verification || 'Sesuai');

    if (id) {
      const oldTx = await prisma.transaction.findUnique({ where: { id } });
      if (!oldTx) {
        return NextResponse.json({ ok: false, message: 'Transaksi tidak ditemukan.' });
      }
      if (oldTx.statusVerifikasi === 'Terverifikasi' && userRole !== 'Administrator' && userRole !== 'Verifikator') {
        return NextResponse.json({
          ok: false,
          message: 'Aturan 7 & 8: Transaksi yang sudah Terverifikasi hanya dapat dikoreksi oleh Administrator atau Verifikator!',
        });
      }

      if (oldTx.amount !== amount) {
        await appendCorrectionLog(bkuNo, 'Transaksi Kas', 'Nilai (Rp)', oldTx.amount, amount, correctionReason, userEmail);
      }
      if (oldTx.accountCode !== accountCode) {
        await appendCorrectionLog(bkuNo, 'Transaksi Kas', 'Kode Akun', oldTx.accountCode, accountCode, correctionReason, userEmail);
      }
      if (oldTx.description !== description) {
        await appendCorrectionLog(bkuNo, 'Transaksi Kas', 'Uraian', oldTx.description, description, correctionReason, userEmail);
      }

      await prisma.transaction.update({
        where: { id },
        data: {
          bkuNo,
          bkuDate,
          accountCode,
          description,
          recipient,
          amount,
          proofType,
          verification,
          jenisTransaksi,
          sumberDana,
          noRekening,
          tahun,
          noGu,
          lampiran,
          statusVerifikasi,
          pajak,
          kodeProgram,
          mekanismeBayar,
          jenisPajak,
          noSphl,
          kodeKegiatan,
        },
      });

      if (noGu && sumberDana === 'APBN') {
        await ensureGuBatchExists(noGu, tahun, bkuDate, kodeProgram, noRekening, userEmail);
      }
      if (oldTx.noGu && oldTx.noGu !== noGu) {
        await recalculateGuAndSphlTotals(oldTx.noGu, '');
      }
      await recalculateGuAndSphlTotals(noGu, noSphl || oldTx.noSphl);
      const [dipaAfter, realAfter] = await Promise.all([
        prisma.dipa.findMany({ where: { code: accountCode, tahun, sumberDana, kodeProgram } }),
        prisma.transaction.aggregate({
          where: { accountCode, tahun, sumberDana, kodeProgram, jenisTransaksi: 'Kas Keluar' },
          _sum: { amount: true },
        }),
      ]);
      const sisaPaguAfter = dipaAfter.reduce((s, d) => s + d.paguAkhir, 0) - (realAfter._sum.amount || 0);
      await appendAuditLog(userEmail, userEmail, 'Koreksi Transaksi', 'Transaksi Kas', `${bkuNo} [${sumberDana}-${kodeProgram}] (${formatServerRp(amount)})`);
      await triggerTransactionNotifications({
        tahun,
        sumberDana,
        kodeProgram,
        accountCode,
        bkuNo,
        bkuDate,
        description,
        recipient,
        amount,
        noGu,
        submitForVerification,
        userEmail,
      });
      return NextResponse.json({
        ok: true,
        message: `Transaksi berhasil diperbarui${noGu ? ` (${noGu})` : ''}! Sisa pagu akun ${accountCode}: ${formatServerRp(sisaPaguAfter)}.`,
      });
    } else {
      await prisma.transaction.create({
        data: {
          bkuNo,
          bkuDate,
          accountCode,
          description,
          recipient,
          amount,
          proofType,
          verification,
          jenisTransaksi,
          sumberDana,
          noRekening,
          tahun,
          noGu,
          lampiran,
          statusVerifikasi,
          createdBy: userEmail,
          pajak,
          kodeProgram,
          mekanismeBayar,
          jenisPajak,
          noSphl,
          kodeKegiatan,
        },
      });

      if (noGu && sumberDana === 'APBN') {
        await ensureGuBatchExists(noGu, tahun, bkuDate, kodeProgram, noRekening, userEmail);
      }
      await recalculateGuAndSphlTotals(noGu, noSphl);
      const [dipaAfter, realAfter] = await Promise.all([
        prisma.dipa.findMany({ where: { code: accountCode, tahun, sumberDana, kodeProgram } }),
        prisma.transaction.aggregate({
          where: { accountCode, tahun, sumberDana, kodeProgram, jenisTransaksi: 'Kas Keluar' },
          _sum: { amount: true },
        }),
      ]);
      const sisaPaguAfter = dipaAfter.reduce((s, d) => s + d.paguAkhir, 0) - (realAfter._sum.amount || 0);
      await appendAuditLog(userEmail, userEmail, 'Simpan Transaksi Baru', 'Transaksi Kas', `${bkuNo} - ${sumberDana}/${kodeProgram} - ${formatServerRp(amount)}${noGu ? ` (${noGu})` : ''}`);
      await triggerTransactionNotifications({
        tahun,
        sumberDana,
        kodeProgram,
        accountCode,
        bkuNo,
        bkuDate,
        description,
        recipient,
        amount,
        noGu,
        submitForVerification,
        userEmail,
      });
      const guNote = noGu
        ? autoGuInfo?.createdNew
          ? ` Otomatis membuka siklus baru ${noGu} (per Rp 10 juta).`
          : ` Otomatis masuk ke ${noGu}.`
        : '';
      return NextResponse.json({
        ok: true,
        message: `${
          submitForVerification ? 'Transaksi disimpan & diajukan verifikasi.' : 'Transaksi berhasil disimpan.'
        }${guNote} Sisa pagu akun ${accountCode}: ${formatServerRp(sisaPaguAfter)}.`,
      });
    }
  } catch (error) {
    return NextResponse.json(
      { ok: false, message: error instanceof Error ? error.message : 'Gagal menyimpan transaksi.' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const payload = await req.json();
    const session = await getSessionUser();
    const id = parseInt(String(payload.id), 10);
    const newStatus = String(payload.statusVerifikasi || 'Terverifikasi');
    const userRole = session?.role || String(payload.userRole || 'Operator');
    const userEmail = session?.email || String(payload.userEmail || 'system');

    if (userRole !== 'Administrator' && userRole !== 'Verifikator' && userRole !== 'Bendahara') {
      return NextResponse.json({ ok: false, message: 'Anda tidak memiliki hak akses untuk memverifikasi transaksi.' });
    }

    const tx = await prisma.transaction.findUnique({ where: { id } });
    if (!tx) return NextResponse.json({ ok: false, message: 'Transaksi tidak ditemukan.' });

    await prisma.transaction.update({
      where: { id },
      data: {
        statusVerifikasi: newStatus,
        verification: newStatus === 'Terverifikasi' ? 'Sesuai' : 'Perlu Revisi',
      },
    });
    await appendAuditLog(userEmail, userEmail, 'Verifikasi Transaksi', 'Transaksi Kas', `${tx.bkuNo} -> ${newStatus}`);
    return NextResponse.json({ ok: true, message: `Status transaksi ${tx.bkuNo} diubah menjadi ${newStatus}.` });
  } catch (error) {
    return NextResponse.json(
      { ok: false, message: 'Gagal memverifikasi transaksi: ' + (error instanceof Error ? error.message : String(error)) },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getSessionUser();
    const { searchParams } = new URL(req.url);
    const resetAll = searchParams.get('resetAll') === 'true';

    if (resetAll) {
      await prisma.transaction.deleteMany({});
      return NextResponse.json({ ok: true, message: 'Semua data transaksi berhasil direset!' });
    }

    const id = parseInt(searchParams.get('id') || '', 10);
    if (!id) return NextResponse.json({ ok: false, message: 'ID transaksi tidak valid.' });

    const tx = await prisma.transaction.findUnique({ where: { id } });
    if (!tx) return NextResponse.json({ ok: false, message: 'Transaksi tidak ditemukan.' });

    if (tx.statusVerifikasi === 'Terverifikasi') {
      return NextResponse.json({
        ok: false,
        message: `Aturan 7: Transaksi "${tx.bkuNo}" sudah Terverifikasi dan tidak boleh dihapus! Gunakan fitur Koreksi jika ada perubahan.`,
      });
    }

    await prisma.transaction.delete({ where: { id } });
    await recalculateGuAndSphlTotals(tx.noGu, tx.noSphl);
    const userEmail = session?.email || 'system';
    await appendAuditLog(userEmail, userEmail, 'Hapus Transaksi', 'Transaksi Kas', `Menghapus ${tx.bkuNo}`);
    return NextResponse.json({ ok: true, message: 'Transaksi berhasil dihapus.' });
  } catch (error) {
    return NextResponse.json(
      { ok: false, message: 'Gagal menghapus transaksi: ' + (error instanceof Error ? error.message : String(error)) },
      { status: 500 }
    );
  }
}
