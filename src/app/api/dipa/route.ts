import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import {
  appendAuditLog,
  appendCorrectionLog,
  formatServerRp,
  inferJenisBelanja,
  inferProgramCode,
  parseRkbNumber,
} from '@/lib/pmk';

export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();
    const session = await getSessionUser();
    const userEmail = session?.email || String(payload.userEmail || 'admin');

    if (payload.action === 'shiftBudget') {
      const fromId = parseInt(String(payload.fromId || ''), 10);
      const toId = parseInt(String(payload.toId || ''), 10);
      const amount = parseFloat(String(payload.amount || 0)) || 0;
      const reason = String(payload.reason || 'Pergeseran Anggaran / Revisi POK').trim();

      if (!fromId || !toId || fromId === toId) {
        return NextResponse.json({
          ok: false,
          message: 'Akun Asal dan Akun Tujuan wajib dipilih serta harus berbeda!',
        });
      }
      if (amount <= 0) {
        return NextResponse.json({ ok: false, message: 'Nominal pergeseran anggaran harus lebih dari Rp 0.' });
      }

      const [fromDipa, toDipa] = await Promise.all([
        prisma.dipa.findUnique({ where: { id: fromId } }),
        prisma.dipa.findUnique({ where: { id: toId } }),
      ]);

      if (!fromDipa || !toDipa) {
        return NextResponse.json({ ok: false, message: 'Akun asal atau akun tujuan tidak ditemukan.' });
      }
      if (fromDipa.tahun !== toDipa.tahun) {
        return NextResponse.json({
          ok: false,
          message: 'Pergeseran anggaran hanya boleh dilakukan dalam Tahun Anggaran yang sama!',
        });
      }

      // Hitung realisasi akun asal agar pagu akhir tidak turun di bawah realisasi
      const spentAgg = await prisma.transaction.aggregate({
        _sum: { amount: true },
        where: {
          accountCode: fromDipa.code,
          tahun: fromDipa.tahun,
          sumberDana: fromDipa.sumberDana,
          kodeProgram: fromDipa.kodeProgram,
          jenisTransaksi: 'Kas Keluar',
        },
      });
      const alreadySpent = spentAgg._sum.amount || 0;
      const newFromPaguAkhir = fromDipa.paguAkhir - amount;
      if (newFromPaguAkhir < alreadySpent) {
        return NextResponse.json({
          ok: false,
          message: `Pagu akun asal ${fromDipa.code} tidak mencukupi! Sisa tersedia untuk digeser: ${formatServerRp(
            Math.max(0, fromDipa.paguAkhir - alreadySpent)
          )}.`,
        });
      }

      const newFromRevisi = fromDipa.revisi - amount;
      const newToRevisi = toDipa.revisi + amount;
      const newToPaguAkhir = toDipa.paguAkhir + amount;

      await prisma.$transaction([
        prisma.dipa.update({
          where: { id: fromDipa.id },
          data: { revisi: newFromRevisi, paguAkhir: newFromPaguAkhir },
        }),
        prisma.dipa.update({
          where: { id: toDipa.id },
          data: { revisi: newToRevisi, paguAkhir: newToPaguAkhir },
        }),
      ]);

      await Promise.all([
        appendCorrectionLog(
          `${fromDipa.code} (${fromDipa.tahun})`,
          'Geser Anggaran (POK)',
          'Revisi Pagu (-)',
          fromDipa.revisi,
          newFromRevisi,
          `Geser ke ${toDipa.code} (${toDipa.kodeProgram}): ${reason}`,
          userEmail
        ),
        appendCorrectionLog(
          `${toDipa.code} (${toDipa.tahun})`,
          'Geser Anggaran (POK)',
          'Revisi Pagu (+)',
          toDipa.revisi,
          newToRevisi,
          `Terima dari ${fromDipa.code} (${fromDipa.kodeProgram}): ${reason}`,
          userEmail
        ),
        appendAuditLog(
          userEmail,
          userEmail,
          'Geser Anggaran Antar Akun',
          'Manajemen Anggaran',
          `${fromDipa.code} (${fromDipa.kodeProgram}) -> ${toDipa.code} (${toDipa.kodeProgram}) sebesar ${formatServerRp(
            amount
          )} | ${reason}`
        ),
      ]);

      return NextResponse.json({
        ok: true,
        message: `Berhasil menggeser ${formatServerRp(amount)} dari ${fromDipa.code} ke ${toDipa.code} (Netto Rp 0 / Seimbang)!`,
      });
    }

    if (payload.action === 'importRkb') {
      const tahun = String(payload.tahun || '2027').trim();
      const sumberDana = String(payload.sumberDana || 'APBN').toUpperCase();
      const defaultProg = String(payload.defaultProgram || 'AUTO').toUpperCase();
      const rawText = String(payload.rawText || '').trim();

      if (!rawText) {
        return NextResponse.json({ ok: false, message: 'Data tabel RKB masih kosong.' });
      }

      const lines = rawText.split(/\r?\n/);
      const first = lines[0] || '';
      const delim = first.includes('\t') ? '\t' : first.includes(';') ? ';' : ',';
      const gridRows: string[][] = [];
      for (const line of lines) {
        if (!line.trim()) continue;
        if (delim === '\t' || delim === ';') gridRows.push(line.split(delim));
        else gridRows.push(line.split(/\s{2,}|,/));
      }

      await prisma.masterTahun.upsert({
        where: { tahun },
        update: {},
        create: { tahun, status: 'Aktif', keterangan: `Tahun Anggaran RKB ${tahun}`, batasSekaliGu: 0 },
      });

      let currentProg: 'WA' | 'CQ' = defaultProg === 'CQ' ? 'CQ' : 'WA';
      const parsedAccounts: Record<string, { code: string; description: string; pagu: number; prog: 'WA' | 'CQ' }> = {};

      for (const row of gridRows) {
        const joined = row.map((c) => String(c || '').trim()).join(' ');
        if (!joined) continue;
        const upperJoined = joined.toUpperCase();
        if (upperJoined.includes('076.01.CQ') || upperJoined.includes('PENYELENGGARAAN PEMIL')) {
          currentProg = 'CQ';
        } else if (upperJoined.includes('076.01.WA') || upperJoined.includes('DUKUNGAN MANAJEMEN')) {
          currentProg = 'WA';
        }

        let foundCode = '';
        let foundDesc = '';
        let foundPagu = 0;

        for (let c = 0; c < row.length; c++) {
          const cellStr = String(row[c] || '').trim();
          const codeMatch = cellStr.match(/\b(5[123]\d{4}(?:-HB)?)\b/i);
          if (codeMatch && !foundCode) {
            foundCode = codeMatch[1].toUpperCase();
            const rest = cellStr.replace(codeMatch[0], '').replace(/^[-–:\s]+/, '').trim();
            if (rest) foundDesc = rest;
            continue;
          }
          if (foundCode && !foundDesc && cellStr && Number.isNaN(parseRkbNumber(cellStr)) && cellStr.length > 3) {
            foundDesc = cellStr;
          }
          const numVal = parseRkbNumber(cellStr);
          if (foundCode && numVal >= 1000) foundPagu = numVal;
        }

        if (foundCode) {
          const prog: 'WA' | 'CQ' =
            defaultProg === 'WA' || defaultProg === 'CQ'
              ? (defaultProg as 'WA' | 'CQ')
              : currentProg || inferProgramCode(foundCode, foundDesc);
          const key = `${foundCode}__${prog}`;
          if (!parsedAccounts[key]) {
            parsedAccounts[key] = {
              code: foundCode,
              description: foundDesc || `Belanja Akun ${foundCode}`,
              pagu: foundPagu,
              prog,
            };
          } else {
            parsedAccounts[key].pagu += foundPagu;
          }
        }
      }

      const items = Object.values(parsedAccounts);
      if (items.length === 0) {
        return NextResponse.json({
          ok: false,
          message: 'Tidak ditemukan baris berkode akun 6 digit (51xxxx / 52xxxx / 53xxxx) pada data RKB.',
        });
      }

      let inserted = 0;
      let updated = 0;
      for (const item of items) {
        const jenisBelanja = inferJenisBelanja(item.code);
        const akunJurnal = `${item.code}-Beban ${item.description.substring(0, 40)}`;
        const existing = await prisma.dipa.findFirst({
          where: { code: item.code, tahun, sumberDana, kodeProgram: item.prog },
        });
        if (existing) {
          await prisma.dipa.update({
            where: { id: existing.id },
            data: {
              description: item.description,
              classification: jenisBelanja,
              paguAwal: item.pagu,
              revisi: 0,
              paguAkhir: item.pagu,
              akunJurnal,
              jenisBelanja,
            },
          });
          updated++;
        } else {
          await prisma.dipa.create({
            data: {
              code: item.code,
              description: item.description,
              classification: jenisBelanja,
              paguAwal: item.pagu,
              tahun,
              sumberDana,
              akunJurnal,
              revisi: 0,
              paguAkhir: item.pagu,
              kodeProgram: item.prog,
              jenisBelanja,
            },
          });
          inserted++;
        }
      }

      await appendAuditLog(userEmail, userEmail, `Impor RKB ${tahun}`, 'Manajemen Anggaran', `${sumberDana}: +${inserted} akun baru, ${updated} diperbarui`);
      return NextResponse.json({
        ok: true,
        message: `Berhasil mengimpor RKB TA ${tahun} (${sumberDana}): ${inserted} akun baru ditambahkan, ${updated} akun diperbarui!`,
      });
    }

    // Standard saveDipa
    const id = payload.id ? parseInt(String(payload.id), 10) : null;
    const code = String(payload.code || '').trim();
    const description = String(payload.description || '').trim();
    const classification = String(payload.classification || '').trim();
    const paguAwal = parseFloat(String(payload.paguAwal ?? payload.ceiling ?? 0)) || 0;
    const tahun = String(payload.tahun || '2027').trim();
    const sumberDana = String(payload.sumberDana || 'APBN').toUpperCase();
    const akunJurnal = String(payload.akunJurnal || `${code} - ${description}`).trim();
    const revisi = parseFloat(String(payload.revisi || 0)) || 0;
    const paguAkhir = paguAwal + revisi;
    const rawProg = String(payload.kodeProgram || '').trim().toUpperCase();
    const kodeProgram = rawProg === 'WA' || rawProg === 'CQ' ? rawProg : inferProgramCode(code, classification);
    const jenisBelanja = String(payload.jenisBelanja || inferJenisBelanja(code)).trim();

    if (!code || !description || paguAwal < 0) {
      return NextResponse.json({ ok: false, message: 'Kode akun, uraian, dan pagu wajib diisi dengan benar!' });
    }

    let existing = id ? await prisma.dipa.findUnique({ where: { id } }) : null;
    if (!existing) {
      existing = await prisma.dipa.findFirst({
        where: { code, tahun, sumberDana, kodeProgram },
      });
    }

    if (existing) {
      if (existing.revisi !== revisi) {
        await appendCorrectionLog(
          `${code} (${tahun})`,
          'Manajemen Anggaran',
          'Revisi Pagu',
          existing.revisi,
          revisi,
          String(payload.alasanRevisi || 'Revisi Anggaran'),
          userEmail
        );
      }
      await prisma.dipa.update({
        where: { id: existing.id },
        data: {
          code,
          description,
          classification,
          paguAwal,
          tahun,
          sumberDana,
          akunJurnal,
          revisi,
          paguAkhir,
          kodeProgram,
          jenisBelanja,
        },
      });
      await appendAuditLog(userEmail, userEmail, 'Update Pagu Anggaran', 'Manajemen Anggaran', `${code} (${sumberDana}/${kodeProgram} ${tahun})`);
      return NextResponse.json({
        ok: true,
        message: `Anggaran kode akun ${code} [${sumberDana} - ${kodeProgram}] (${tahun}) berhasil diperbarui!`,
      });
    } else {
      await prisma.dipa.create({
        data: {
          code,
          description,
          classification,
          paguAwal,
          tahun,
          sumberDana,
          akunJurnal,
          revisi,
          paguAkhir,
          kodeProgram,
          jenisBelanja,
        },
      });
      await appendAuditLog(userEmail, userEmail, 'Tambah Pagu Anggaran', 'Manajemen Anggaran', `${code} (${sumberDana}/${kodeProgram} ${tahun})`);
      return NextResponse.json({
        ok: true,
        message: `Kode akun anggaran baru [${sumberDana} - ${kodeProgram}] berhasil ditambahkan!`,
      });
    }
  } catch (error) {
    return NextResponse.json(
      { ok: false, message: 'Gagal menyimpan DIPA: ' + (error instanceof Error ? error.message : String(error)) },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = parseInt(searchParams.get('id') || '', 10);
    if (!id) return NextResponse.json({ ok: false, message: 'ID anggaran tidak valid.' });
    await prisma.dipa.delete({ where: { id } });
    return NextResponse.json({ ok: true, message: 'Data anggaran berhasil dihapus.' });
  } catch (error) {
    return NextResponse.json(
      { ok: false, message: 'Gagal menghapus DIPA: ' + (error instanceof Error ? error.message : String(error)) },
      { status: 500 }
    );
  }
}
