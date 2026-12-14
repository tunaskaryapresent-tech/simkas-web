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
  recalculateGuAndSphlTotals,
} from '@/lib/pmk';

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
    const noGu = String(payload.noGu || '').trim();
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
      return NextResponse.json({
        ok: false,
        message: `Aturan PMK 62/2023: Transaksi mekanisme ${mekanismeBayar} tidak boleh digabungkan ke dalam siklus GUP!`,
      });
    }

    if (noGu && jenisTransaksi === 'Kas Keluar') {
      const guBatch = await prisma.gupBatch.findUnique({ where: { noGu } });
      if (guBatch && (guBatch.status === 'Disahkan SAKTI' || guBatch.status === 'SP2D Cair')) {
        return NextResponse.json({
          ok: false,
          message: `Nomor GU ${noGu} sudah berstatus "${guBatch.status}" dan dikunci. Silakan gunakan siklus GU berikutnya!`,
        });
      }
      const batasGu = await getBatasSekaliGuForYear(tahun);
      if (batasGu > 0) {
        const guTxs = await prisma.transaction.findMany({
          where: { tahun, noGu, jenisTransaksi: 'Kas Keluar' },
          select: { id: true, amount: true },
        });
        let currentGuTotal = 0;
        let isAlreadyInThisGu = false;
        for (const t of guTxs) {
          if (id && t.id === id) {
            isAlreadyInThisGu = true;
            continue;
          }
          currentGuTotal += t.amount;
        }
        if (!isAlreadyInThisGu && currentGuTotal >= batasGu) {
          return NextResponse.json({
            ok: false,
            message: `Batas GU Tercapai (${formatServerRp(batasGu)}) pada ${noGu} — Lanjut Pengesahan ke SAKTI. Silakan tandai Disahkan SAKTI & buka siklus GU berikutnya!`,
          });
        }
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
      await recalculateGuAndSphlTotals(noGu || oldTx.noGu, noSphl || oldTx.noSphl);
      await appendAuditLog(userEmail, userEmail, 'Koreksi Transaksi', 'Transaksi Kas', `${bkuNo} [${sumberDana}-${kodeProgram}] (${formatServerRp(amount)})`);
      return NextResponse.json({ ok: true, message: 'Transaksi berhasil diperbarui dan riwayat koreksi tercatat!' });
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
      await appendAuditLog(userEmail, userEmail, 'Simpan Transaksi Baru', 'Transaksi Kas', `${bkuNo} - ${sumberDana}/${kodeProgram} - ${formatServerRp(amount)}`);
      return NextResponse.json({
        ok: true,
        message: submitForVerification ? 'Transaksi disimpan dan diajukan untuk verifikasi!' : 'Transaksi kas berhasil disimpan!',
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
