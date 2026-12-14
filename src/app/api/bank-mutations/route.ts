import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { appendAuditLog, formatServerRp } from '@/lib/pmk';

export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();
    const session = await getSessionUser();
    const userEmail = session?.email || String(payload.userEmail || 'admin');
    const action = String(payload.action || 'save');

    if (action === 'save') {
      const tanggal = String(payload.tanggal || new Date().toISOString().split('T')[0]);
      const idMutasi = String(payload.idMutasi || `MUT-${Date.now().toString().slice(-6)}`);
      const noRekening = String(payload.noRekening || '').trim();
      const tipe = String(payload.tipe || 'Kredit');
      const uraian = String(payload.uraian || '').trim();
      const nominal = parseFloat(String(payload.nominal || 0)) || 0;
      const referensiBank = String(payload.referensiBank || '-');
      const statusRekonsiliasi = String(payload.statusRekonsiliasi || 'Belum Direkonsiliasi');
      const tahun = tanggal.substring(0, 4);

      if (!noRekening || !uraian || nominal <= 0) {
        return NextResponse.json({ ok: false, message: 'Rekening, uraian, dan nominal mutasi wajib diisi!' });
      }
      await prisma.bankMutation.create({
        data: { idMutasi, tanggal, noRekening, tipe, uraian, nominal, referensiBank, statusRekonsiliasi, tahun },
      });
      await appendAuditLog(userEmail, userEmail, 'Input Mutasi Bank', 'Manajemen Rekening', `${noRekening} - ${formatServerRp(nominal)}`);
      return NextResponse.json({ ok: true, message: `Mutasi bank ${idMutasi} berhasil dicatat!` });
    }

    if (action === 'importCsv') {
      const noRekening = String(payload.noRekening || '').trim();
      const content = String(payload.fileContent || '');
      if (!noRekening || !content) {
        return NextResponse.json({ ok: false, message: 'Rekening dan file CSV wajib dipilih.' });
      }
      const firstLine = content.split('\n')[0] || '';
      const delimiter = firstLine.includes(';') ? ';' : ',';
      const lines = content.split(/\r?\n/);
      let count = 0;
      for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        const r = lines[i].split(delimiter).map((c) => c.replace(/^"|"$/g, '').trim());
        const tgl = r[0] || new Date().toISOString().split('T')[0];
        const tipe = r[1] || 'Kredit';
        const uraian = r[2] || 'Mutasi Rekening Koran';
        const nominal = parseFloat(String(r[3] || '0').replace(/[^0-9.-]/g, '')) || 0;
        const ref = r[4] || `IMP-${i}`;
        if (nominal > 0) {
          await prisma.bankMutation.create({
            data: {
              idMutasi: `MUT-${(Date.now() + i).toString().slice(-6)}`,
              tanggal: tgl,
              noRekening,
              tipe,
              uraian,
              nominal,
              referensiBank: ref,
              statusRekonsiliasi: 'Belum Direkonsiliasi',
              tahun: tgl.substring(0, 4),
            },
          });
          count++;
        }
      }
      return NextResponse.json({ ok: true, message: `Berhasil mengimpor ${count} baris rekening koran untuk ${noRekening}.` });
    }

    if (action === 'reconcile') {
      const id = parseInt(String(payload.id), 10);
      const status = String(payload.statusRekonsiliasi || 'Cocok');
      if (!id) return NextResponse.json({ ok: false, message: 'ID mutasi tidak ditemukan.' });
      await prisma.bankMutation.update({ where: { id }, data: { statusRekonsiliasi: status } });
      await appendAuditLog(userEmail, userEmail, 'Rekonsiliasi Mutasi Bank', 'Rekonsiliasi', `ID ${id} -> ${status}`);
      return NextResponse.json({ ok: true, message: `Status rekonsiliasi diperbarui menjadi ${status}.` });
    }

    return NextResponse.json({ ok: false, message: 'Aksi mutasi bank tidak dikenal.' }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { ok: false, message: 'Gagal memproses mutasi bank: ' + (error instanceof Error ? error.message : String(error)) },
      { status: 500 }
    );
  }
}
