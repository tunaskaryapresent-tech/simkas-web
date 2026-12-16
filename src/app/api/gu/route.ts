import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import {
  appendAuditLog,
  formatServerRp,
  getBatasSekaliGuForYear,
  recalculateGuAndSphlTotals,
} from '@/lib/pmk';
import { sendSimkasAlert } from '@/lib/mailer';

export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();
    const session = await getSessionUser();
    const userEmail = session?.email || String(payload.userEmail || 'bendahara');
    const action = String(payload.action || 'create');

    if (action === 'create') {
      const noGu = String(payload.noGu || '').trim();
      const tahun = String(payload.tahun || '2027').trim();
      const tanggalBuat = String(payload.tanggalBuat || new Date().toISOString().split('T')[0]);
      const sumberDana = String(payload.sumberDana || 'APBN').toUpperCase();
      if (sumberDana !== 'APBN') {
        return NextResponse.json({
          ok: false,
          message: 'Aturan 4: Pengajuan UP / Ganti Uang Persediaan (GU) hanya boleh dibuat untuk sumber dana APBN!',
        });
      }
      if (!noGu) return NextResponse.json({ ok: false, message: 'Nomor UP/GU wajib diisi!' });

      const dup = await prisma.gupBatch.findFirst({ where: { noGu: { equals: noGu, mode: 'insensitive' } } });
      if (dup) return NextResponse.json({ ok: false, message: `Nomor pengajuan "${noGu}" sudah ada!` });

      const siklusKe = parseInt(String(payload.siklusKe || '1'), 10) || 1;
      const jenisPengajuan = String(payload.jenisPengajuan || 'GUP').toUpperCase();
      const kodeProgram = String(payload.kodeProgram || 'WA & CQ').toUpperCase();

      await prisma.gupBatch.create({
        data: {
          noGu,
          tahun,
          tanggalBuat,
          sumberDana: 'APBN',
          status: String(payload.status || 'Draft'),
          keterangan: String(payload.keterangan || ''),
          createdBy: userEmail,
          jenisPengajuan,
          siklusKe,
          kodeProgram,
          noRekening: String(payload.noRekening || '').trim(),
          nilaiTarget: parseFloat(String(payload.nilaiTarget || 0)) || 0,
          akunUtama: String(payload.akunUtama || '').trim(),
        },
      });
      await appendAuditLog(userEmail, userEmail, `Buat Pengajuan ${jenisPengajuan}`, 'Ganti Uang Persediaan', `${noGu} (Siklus ${siklusKe}, ${kodeProgram}, TA ${tahun})`);
      return NextResponse.json({ ok: true, message: `Pengajuan ${jenisPengajuan} "${noGu}" (Siklus ke-${siklusKe}) berhasil dibuat!` });
    }

    if (action === 'update') {
      const noGu = String(payload.noGu || '').trim();
      const newStatus = String(payload.status || '').trim();
      const existing = await prisma.gupBatch.findUnique({ where: { noGu } });
      if (!existing) return NextResponse.json({ ok: false, message: 'Nomor GU tidak ditemukan.' });

      await prisma.gupBatch.update({
        where: { noGu },
        data: {
          ...(newStatus ? { status: newStatus } : {}),
          ...(payload.keterangan !== undefined ? { keterangan: String(payload.keterangan || '') } : {}),
        },
      });
      await appendAuditLog(userEmail, userEmail, 'Update Status GU', 'Ganti Uang Persediaan', `${noGu} -> ${newStatus}`);
      return NextResponse.json({ ok: true, message: `Status ${noGu} diperbarui menjadi "${newStatus}".` });
    }

    if (action === 'delete') {
      const noGu = String(payload.noGu || '').trim();
      const linkedCount = await prisma.transaction.count({ where: { noGu } });
      if (linkedCount > 0) {
        return NextResponse.json({
          ok: false,
          message: `Masih ada transaksi yang terhubung ke ${noGu}. Lepaskan rincian transaksi terlebih dahulu sebelum menghapus GU.`,
        });
      }
      const existing = await prisma.gupBatch.findUnique({ where: { noGu } });
      if (!existing) return NextResponse.json({ ok: false, message: 'Nomor GU tidak ditemukan.' });
      if (existing.status === 'SP2D Cair') {
        return NextResponse.json({ ok: false, message: `Pengajuan ${noGu} sudah berstatus SP2D Cair dan tidak boleh dihapus.` });
      }
      await prisma.gupBatch.delete({ where: { noGu } });
      await appendAuditLog(userEmail, userEmail, 'Hapus GU', 'Ganti Uang Persediaan', noGu);
      return NextResponse.json({ ok: true, message: `Pengajuan ${noGu} berhasil dihapus.` });
    }

    if (action === 'assign') {
      const noGu = String(payload.noGu || '').trim();
      const txIds: number[] = Array.isArray(payload.txIds) ? payload.txIds.map((x: unknown) => parseInt(String(x), 10)) : [];
      const newStatus = String(payload.guStatus || '');
      if (!noGu) return NextResponse.json({ ok: false, message: 'Nomor GU harus dipilih!' });

      const guBatch = await prisma.gupBatch.findUnique({ where: { noGu } });
      if (guBatch && (guBatch.status === 'Disahkan SAKTI' || guBatch.status === 'SP2D Cair')) {
        return NextResponse.json({ ok: false, message: `Nomor GU ${noGu} sudah berstatus "${guBatch.status}" dan dikunci!` });
      }

      const batasGu = await getBatasSekaliGuForYear(guBatch?.tahun || '2027');
      if (batasGu > 0 && txIds.length > 0) {
        const currTxs = await prisma.transaction.findMany({ where: { noGu, jenisTransaksi: 'Kas Keluar' }, select: { amount: true } });
        const currTotal = currTxs.reduce((a, b) => a + b.amount, 0);
        if (currTotal >= batasGu) {
          return NextResponse.json({
            ok: false,
            message: `Batas GU Tercapai (${formatServerRp(batasGu)}) pada ${noGu} — Lanjut Pengesahan ke SAKTI.`,
          });
        }
      }

      const txs = await prisma.transaction.findMany({ where: { id: { in: txIds } } });
      for (const tx of txs) {
        if (tx.sumberDana.toUpperCase() !== 'APBN') {
          return NextResponse.json({ ok: false, message: `Aturan 4: Transaksi "${tx.bkuNo}" bersumber dari ${tx.sumberDana}, tidak boleh masuk GU!` });
        }
        if (tx.mekanismeBayar === 'LS' || tx.mekanismeBayar === 'TUP') {
          return NextResponse.json({ ok: false, message: `Aturan PMK 62/2023: Transaksi "${tx.bkuNo}" bermekanisme ${tx.mekanismeBayar}, tidak boleh masuk GU!` });
        }
        if (tx.noGu && tx.noGu !== noGu) {
          return NextResponse.json({ ok: false, message: `Aturan 5: Transaksi "${tx.bkuNo}" sudah terdaftar di ${tx.noGu}.` });
        }
      }

      await prisma.transaction.updateMany({ where: { id: { in: txIds } }, data: { noGu } });
      await recalculateGuAndSphlTotals(noGu, '');
      if (newStatus) {
        await prisma.gupBatch.updateMany({ where: { noGu }, data: { status: newStatus } });
      }
      const updated = await prisma.gupBatch.findUnique({ where: { noGu } });
      await appendAuditLog(userEmail, userEmail, 'Update Rincian GU', 'Ganti Uang Persediaan', `${noGu}: ${txIds.length} transaksi ditambahkan`);
      if (batasGu > 0 && updated && (updated.totalNilai / batasGu) * 100 >= 75) {
        const guPct = (updated.totalNilai / batasGu) * 100;
        try {
          await sendSimkasAlert({
            badge: 'Pengingat Siklus GUP ≥ 75%',
            badgeColor: '#0e7457',
            title: `${noGu} Mencapai ${guPct.toFixed(1)}% dari Batas Sekali GU`,
            subject: `[SIMKAS] Pengingat Pengajuan ${noGu} (${guPct.toFixed(1)}%)`,
            rows: [
              ['Nomor Siklus GU', `${noGu} (TA ${updated.tahun})`],
              ['Akumulasi Nilai GU', `${formatServerRp(updated.totalNilai)} (${updated.jumlahTransaksi} transaksi)`],
              ['Batas Sekali GU', formatServerRp(batasGu)],
              ['Persentase Terisi', `${guPct.toFixed(1)}%`],
            ],
            footerNote: 'Akumulasi GUP sudah mendekati batas maksimal. Segera ekspor bahan GU ke Excel (.xlsx) untuk pengajuan ke SAKTI.',
          });
        } catch {
          // ignore mail error
        }
      }
      return NextResponse.json({
        ok: true,
        message: `Rincian ${noGu} diperbarui (${updated?.jumlahTransaksi || 0} transaksi, Total ${formatServerRp(updated?.totalNilai || 0)}).`,
      });
    }

    if (action === 'removeTx') {
      const txId = parseInt(String(payload.txId), 10);
      const tx = await prisma.transaction.findUnique({ where: { id: txId } });
      if (!tx) return NextResponse.json({ ok: false, message: 'Transaksi tidak ditemukan.' });
      const oldGu = tx.noGu;
      await prisma.transaction.update({ where: { id: txId }, data: { noGu: '' } });
      await recalculateGuAndSphlTotals(oldGu, '');
      await appendAuditLog(userEmail, userEmail, 'Lepas Transaksi dari GU', 'Ganti Uang Persediaan', `${tx.bkuNo} dilepas dari ${oldGu}`);
      return NextResponse.json({ ok: true, message: `Transaksi ${tx.bkuNo} berhasil dilepas dari ${oldGu}.` });
    }

    if (action === 'approveAndNextCycle') {
      const noGu = String(payload.noGu || '').trim();
      const target = await prisma.gupBatch.findUnique({ where: { noGu } });
      if (!target) return NextResponse.json({ ok: false, message: `Pengajuan ${noGu} tidak ditemukan.` });

      await prisma.gupBatch.update({ where: { noGu }, data: { status: 'Disahkan SAKTI' } });

      const allGus = await prisma.gupBatch.findMany();
      const existingNos = new Set(allGus.map((g) => g.noGu.toLowerCase()));
      let maxNum = 0;
      let maxSiklus = 0;
      let yearCount = 0;
      for (const g of allGus) {
        if (g.tahun === target.tahun) {
          yearCount++;
          if (g.siklusKe > maxSiklus) maxSiklus = g.siklusKe;
          const m = g.noGu.match(/^GU-(\d+)$/i);
          if (m) {
            const n = parseInt(m[1], 10);
            if (n > maxNum) maxNum = n;
          }
        }
      }
      const nextSiklus = Math.max(maxSiklus, yearCount) + 1;
      let nextNum = Math.max(maxNum + 1, nextSiklus, 2);
      let nextNoGu = `GU-${nextNum < 10 ? '0' + nextNum : String(nextNum)}`;
      while (existingNos.has(nextNoGu.toLowerCase())) {
        nextNum++;
        nextNoGu = `GU-${nextNum < 10 ? '0' + nextNum : String(nextNum)}`;
      }

      const nilaiTarget = target.nilaiTarget || (await getBatasSekaliGuForYear(target.tahun)) || 0;
      await prisma.gupBatch.create({
        data: {
          noGu: nextNoGu,
          tahun: target.tahun,
          tanggalBuat: new Date().toISOString().split('T')[0],
          sumberDana: 'APBN',
          status: 'Draft',
          keterangan: `GUP Siklus ke-${nextSiklus} (Lanjutan ${noGu})`,
          createdBy: userEmail,
          jenisPengajuan: 'GUP',
          siklusKe: nextSiklus,
          kodeProgram: target.kodeProgram,
          noRekening: target.noRekening,
          nilaiTarget,
          akunUtama: target.akunUtama,
        },
      });
      await appendAuditLog(userEmail, userEmail, 'Pengesahan SAKTI & Buka Siklus Baru', 'Ganti Uang Persediaan', `${noGu} -> Disahkan SAKTI; Buka ${nextNoGu}`);
      return NextResponse.json({
        ok: true,
        message: `${noGu} ditandai Disahkan SAKTI dan siklus baru ${nextNoGu} berhasil dibuka!`,
        data: { approvedNoGu: noGu, nextNoGu, nextSiklus },
      });
    }

    return NextResponse.json({ ok: false, message: 'Aksi GU tidak dikenal.' }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { ok: false, message: 'Gagal memproses GU: ' + (error instanceof Error ? error.message : String(error)) },
      { status: 500 }
    );
  }
}
