import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { appendAuditLog, formatServerRp, recalculateGuAndSphlTotals } from '@/lib/pmk';

export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();
    const session = await getSessionUser();
    const userEmail = session?.email || String(payload.userEmail || 'bendahara');
    const action = String(payload.action || 'create');

    if (action === 'create') {
      const noSphl = String(payload.noSphl || '').trim();
      const tahun = String(payload.tahun || '2027').trim();
      const tanggalBuat = String(payload.tanggalBuat || new Date().toISOString().split('T')[0]);
      const noRekening = String(payload.noRekening || '').trim();
      let namaHibah = String(payload.namaHibah || '').trim();
      const tahapKe = parseInt(String(payload.tahapKe || '1'), 10) || 1;
      const kodeProgram = String(payload.kodeProgram || 'WA & CQ').toUpperCase();

      if (!noSphl || !noRekening) {
        return NextResponse.json({ ok: false, message: 'Nomor SPHL dan Rekening Hibah wajib diisi!' });
      }
      const rek = await prisma.masterRekening.findUnique({ where: { noRekening } });
      if (!rek || rek.sumberDana.toUpperCase() !== 'HIBAH') {
        return NextResponse.json({ ok: false, message: `Aturan PMK 99/2017: Nomor rekening ${noRekening} bukan rekening bertipe HIBAH!` });
      }
      if (!namaHibah) namaHibah = rek.namaRekening;

      const dup = await prisma.sphlBatch.findFirst({ where: { noSphl: { equals: noSphl, mode: 'insensitive' } } });
      if (dup) return NextResponse.json({ ok: false, message: `Nomor SPHL "${noSphl}" sudah terdaftar!` });

      await prisma.sphlBatch.create({
        data: {
          noSphl,
          tahun,
          tanggalBuat,
          noRekening,
          namaHibah,
          tahapKe,
          kodeProgram,
          status: String(payload.status || 'Draft'),
          keterangan: String(payload.keterangan || ''),
          createdBy: userEmail,
        },
      });
      await appendAuditLog(userEmail, userEmail, 'Buat SPHL Baru', 'Penggunaan Dana Hibah', `${noSphl} (Tahap ${tahapKe}, Rek ${noRekening})`);
      return NextResponse.json({ ok: true, message: `Pengajuan ${noSphl} (SPHL Tahap ke-${tahapKe}) berhasil dibuat!` });
    }

    if (action === 'update') {
      const noSphl = String(payload.noSphl || '').trim();
      const newStatus = String(payload.status || '').trim();
      const existing = await prisma.sphlBatch.findUnique({ where: { noSphl } });
      if (!existing) return NextResponse.json({ ok: false, message: 'Nomor SPHL tidak ditemukan.' });
      await prisma.sphlBatch.update({ where: { noSphl }, data: { status: newStatus } });
      await appendAuditLog(userEmail, userEmail, 'Update Status SPHL', 'Penggunaan Dana Hibah', `${noSphl} -> ${newStatus}`);
      return NextResponse.json({ ok: true, message: `Status ${noSphl} diperbarui menjadi "${newStatus}".` });
    }

    if (action === 'delete') {
      const noSphl = String(payload.noSphl || '').trim();
      const linked = await prisma.transaction.count({ where: { noSphl } });
      if (linked > 0) {
        return NextResponse.json({ ok: false, message: `Masih ada transaksi hibah yang terhubung ke ${noSphl}. Lepaskan rincian transaksi terlebih dahulu.` });
      }
      const existing = await prisma.sphlBatch.findUnique({ where: { noSphl } });
      if (!existing) return NextResponse.json({ ok: false, message: 'Nomor SPHL tidak ditemukan.' });
      if (existing.status === 'Disahkan (SPHL Terbit)') {
        return NextResponse.json({ ok: false, message: 'SPHL yang sudah disahkan tidak dapat dihapus.' });
      }
      await prisma.sphlBatch.delete({ where: { noSphl } });
      await appendAuditLog(userEmail, userEmail, 'Hapus SPHL', 'Penggunaan Dana Hibah', noSphl);
      return NextResponse.json({ ok: true, message: `Pengajuan ${noSphl} berhasil dihapus.` });
    }

    if (action === 'submitBatch') {
      const tahun = String(payload.tahun || '2027').trim();
      const filterRek = String(payload.noRekening || '').trim();
      const tanggalBuat = String(payload.tanggalBuat || new Date().toISOString().split('T')[0]).trim();
      const keterangan = String(payload.keterangan || '').trim();
      const txIds: number[] = Array.isArray(payload.txIds) ? payload.txIds.map((x: unknown) => parseInt(String(x), 10)) : [];

      const candidates = await prisma.transaction.findMany({
        where: {
          tahun,
          sumberDana: 'HIBAH',
          jenisTransaksi: 'Kas Keluar',
          noSphl: '',
          ...(filterRek ? { noRekening: filterRek } : {}),
          ...(txIds.length > 0 ? { id: { in: txIds } } : {}),
        },
      });

      if (candidates.length === 0) {
        return NextResponse.json({ ok: false, message: 'Tidak ada transaksi pengeluaran Hibah yang belum diajukan SP2HL.' });
      }

      const allSphls = await prisma.sphlBatch.findMany();
      const existingNos = new Set(allSphls.map((s) => s.noSphl.toLowerCase()));
      let maxTahap = 0;
      let yearCount = 0;
      for (const s of allSphls) {
        if (s.tahun === tahun) {
          yearCount++;
          if (s.tahapKe > maxTahap) maxTahap = s.tahapKe;
        }
      }
      const tahapKe = Math.max(maxTahap, yearCount) + 1;
      let numPart = tahapKe;
      let noSphl = `SP2HL-${numPart < 10 ? '0' + numPart : String(numPart)}/${tahun}`;
      while (existingNos.has(noSphl.toLowerCase())) {
        numPart++;
        noSphl = `SP2HL-${numPart < 10 ? '0' + numPart : String(numPart)}/${tahun}`;
      }

      const totalNilai = candidates.reduce((a, b) => a + b.amount, 0);
      const hasWa = candidates.some((c) => c.kodeProgram !== 'CQ');
      const hasCq = candidates.some((c) => c.kodeProgram === 'CQ');
      const rekSet = Array.from(new Set(candidates.map((c) => c.noRekening).filter(Boolean)));
      const usedRek = rekSet.length === 1 ? rekSet[0] : filterRek || 'Multi-Rekening Hibah';

      let namaHibah = `Dana Hibah TA ${tahun}`;
      if (rekSet.length === 1) {
        const rekMaster = await prisma.masterRekening.findUnique({ where: { noRekening: rekSet[0] } });
        if (rekMaster) namaHibah = rekMaster.namaRekening;
      }

      await prisma.transaction.updateMany({
        where: { id: { in: candidates.map((c) => c.id) } },
        data: { noSphl },
      });

      await prisma.sphlBatch.create({
        data: {
          noSphl,
          tahun,
          tanggalBuat,
          noRekening: usedRek,
          namaHibah,
          tahapKe,
          kodeProgram: hasWa && hasCq ? 'WA & CQ' : hasCq ? 'CQ' : 'WA',
          totalNilai,
          jumlahTransaksi: candidates.length,
          status: 'Diajukan SP2HL',
          keterangan: keterangan || `Pengajuan SP2HL ke-${tahapKe} (${candidates.length} transaksi)`,
          createdBy: userEmail,
        },
      });

      await appendAuditLog(userEmail, userEmail, 'Ajukan SP2HL', 'Penggunaan Dana Hibah', `${noSphl} (${candidates.length} transaksi, ${formatServerRp(totalNilai)})`);
      return NextResponse.json({
        ok: true,
        message: `Berhasil mengajukan ${noSphl} (SP2HL ke-${tahapKe}) untuk ${candidates.length} transaksi senilai ${formatServerRp(totalNilai)}!`,
      });
    }

    if (action === 'removeTx') {
      const txId = parseInt(String(payload.txId), 10);
      const tx = await prisma.transaction.findUnique({ where: { id: txId } });
      if (!tx) return NextResponse.json({ ok: false, message: 'Transaksi tidak ditemukan.' });
      const oldSphl = tx.noSphl;
      await prisma.transaction.update({ where: { id: txId }, data: { noSphl: '' } });
      await recalculateGuAndSphlTotals('', oldSphl);
      await appendAuditLog(userEmail, userEmail, 'Lepas Transaksi dari SPHL', 'Penggunaan Dana Hibah', `${tx.bkuNo} dilepas dari ${oldSphl}`);
      return NextResponse.json({ ok: true, message: `Transaksi ${tx.bkuNo} berhasil dilepas dari ${oldSphl}.` });
    }

    return NextResponse.json({ ok: false, message: 'Aksi SPHL tidak dikenal.' }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { ok: false, message: 'Gagal memproses SPHL: ' + (error instanceof Error ? error.message : String(error)) },
      { status: 500 }
    );
  }
}
