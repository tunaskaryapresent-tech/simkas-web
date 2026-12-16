import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { appendAuditLog, appendCorrectionLog, formatServerRp, inferJenisBelanja, inferProgramCode } from '@/lib/pmk';
import { sendSimkasAlert } from '@/lib/mailer';

export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();
    const session = await getSessionUser();
    const userEmail = session?.email || String(payload.userEmail || 'admin');
    const userRole = session?.role || String(payload.userRole || 'Administrator');
    const action = String(payload.action || '');

    if (action === 'saveSatker') {
      const updates: Record<string, string> = {
        satkerName: String(payload.satkerName || ''),
        satkerCode: String(payload.satkerCode || ''),
        satkerAddress: String(payload.satkerAddress || ''),
        satkerCity: String(payload.satkerCity || 'Sukabumi'),
        kpaName: String(payload.kpaName || ''),
        kpaNip: String(payload.kpaNip || ''),
        ppkName: String(payload.ppkName || ''),
        ppkNip: String(payload.ppkNip || ''),
        bendaharaName: String(payload.bendaharaName || ''),
        bendaharaNip: String(payload.bendaharaNip || ''),
        dasarPemeriksaan: String(payload.dasarPemeriksaan || 'Surat Keputusan Nomor 2 Tahun 2025'),
        notifEmails: String(payload.notifEmails || '').trim(),
        notifEnabled: payload.notifEnabled === false || payload.notifEnabled === 'false' ? 'false' : 'true',
        activeFiscalYear: String(payload.activeFiscalYear || '2027'),
      };
      for (const [key, value] of Object.entries(updates)) {
        await prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
      }
      await appendAuditLog(userEmail, userEmail, 'Update Identitas Satker', 'Master Data', `${updates.satkerName} (TA ${updates.activeFiscalYear})`);
      return NextResponse.json({ ok: true, message: 'Identitas satker, pejabat & pengaturan notifikasi berhasil disimpan!' });
    }

    if (action === 'saveRegisterKas') {
      const regKey = String(payload.regKey || '').trim();
      const record = payload.record;
      if (!regKey || !record) {
        return NextResponse.json({ ok: false, message: 'Kunci dan data Register Kas wajib diisi.' });
      }
      await prisma.setting.upsert({
        where: { key: `registerKas_${regKey}` },
        update: { value: JSON.stringify(record) },
        create: { key: `registerKas_${regKey}`, value: JSON.stringify(record) },
      });
      await appendAuditLog(userEmail, userEmail, 'Simpan Register Pemeriksaan Kas', 'Laporan Keuangan', regKey);
      return NextResponse.json({ ok: true, message: `Data Pemeriksaan Kas (${regKey}) berhasil disimpan ke database!` });
    }

    if (action === 'testNotification') {
      const customEmails = String(payload.notifEmails || '')
        .split(/[,;\n]+/)
        .map((e) => e.trim())
        .filter((e) => e.includes('@'));
      const resMail = await sendSimkasAlert({
        badge: 'Tes Notifikasi SIMKAS',
        badgeColor: '#0e7457',
        title: 'Koneksi Email Notifikasi Otomatis Aktif',
        subject: '[SIMKAS] Tes Notifikasi Email Otomatis — KPU Kabupaten Sukabumi',
        rows: [
          ['Satuan Kerja', 'KPU Kabupaten Sukabumi (657012)'],
          ['Diuji Oleh', userEmail],
          ['Pemicu Aktif', 'Serapan Akun ≥ 80%, Ajuan Verifikasi, Siklus GU ≥ 75%'],
          ['Waktu Uji', new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })],
        ],
        footerNote:
          'Notifikasi otomatis SIMKAS telah terhubung ke Gmail SMTP dan siap mengirim peringatan anggaran serta verifikasi secara real-time.',
        overrideRecipients: customEmails.length > 0 ? customEmails : undefined,
      });
      if (resMail.sent) {
        return NextResponse.json({ ok: true, message: 'Email tes notifikasi berhasil dikirim! Periksa kotak masuk Anda.' });
      }
      return NextResponse.json({
        ok: false,
        message: resMail.error
          ? `Gagal mengirim email tes: ${resMail.error}`
          : 'Email tujuan belum diisi atau SMTP belum dikonfigurasi di Vercel.',
      });
    }

    if (action === 'updateBankBalance') {
      const id = parseInt(String(payload.id || 0), 10);
      if (!id) return NextResponse.json({ ok: false, message: 'ID rekening tidak valid.' });
      const existing = await prisma.masterRekening.findUnique({ where: { id } });
      if (!existing) return NextResponse.json({ ok: false, message: 'Rekening bank tidak ditemukan.' });

      const mode = String(payload.mode || 'saldoAkhir'); // 'saldoAkhir' | 'saldoAwal'
      const rawAmount = parseFloat(String(payload.amount ?? 0));
      if (Number.isNaN(rawAmount)) {
        return NextResponse.json({ ok: false, message: 'Nominal saldo kas bank harus berupa angka valid.' });
      }
      const reason = String(payload.reason || 'Penyesuaian Saldo Kas Bank').trim() || 'Penyesuaian Saldo Kas Bank';

      const bankTxs = await prisma.transaction.findMany({
        where: { noRekening: existing.noRekening },
        select: { jenisTransaksi: true, amount: true },
      });
      const mutasiNet = bankTxs.reduce(
        (acc, t) => acc + (t.jenisTransaksi === 'Kas Masuk' ? t.amount : -t.amount),
        0
      );

      const oldSaldoAkhir = existing.saldoAwal + mutasiNet;
      const newSaldoAwal = mode === 'saldoAkhir' ? rawAmount - mutasiNet : rawAmount;
      const newSaldoAkhir = newSaldoAwal + mutasiNet;

      const namaBank = payload.namaBank !== undefined ? String(payload.namaBank).trim() || existing.namaBank : existing.namaBank;
      const namaRekening =
        payload.namaRekening !== undefined ? String(payload.namaRekening).trim() || existing.namaRekening : existing.namaRekening;
      const status = payload.status !== undefined ? String(payload.status).trim() || existing.status : existing.status;

      await prisma.masterRekening.update({
        where: { id },
        data: {
          saldoAwal: newSaldoAwal,
          namaBank,
          namaRekening,
          status,
        },
      });

      await appendCorrectionLog(
        existing.noRekening,
        'Manajemen Rekening',
        mode === 'saldoAkhir' ? 'Saldo Akhir Kas Bank (Rp)' : 'Saldo Awal Kas Bank (Rp)',
        mode === 'saldoAkhir' ? oldSaldoAkhir : existing.saldoAwal,
        mode === 'saldoAkhir' ? newSaldoAkhir : newSaldoAwal,
        reason,
        userEmail
      );
      await appendAuditLog(
        userEmail,
        userEmail,
        'Edit Saldo Kas Bank',
        'Manajemen Rekening',
        `${existing.noRekening} (${namaBank}): Saldo Akhir ${formatServerRp(oldSaldoAkhir)} -> ${formatServerRp(newSaldoAkhir)} (${reason})`
      );

      return NextResponse.json({
        ok: true,
        message: `Saldo kas bank ${existing.noRekening} (${namaBank}) berhasil diperbarui menjadi ${formatServerRp(newSaldoAkhir)}!`,
      });
    }

    if (action === 'saveTarget') {
      const newTarget = parseFloat(String(payload.overallMonthlyTarget || 0)) || 0;
      await prisma.setting.upsert({
        where: { key: 'overallMonthlyTarget' },
        update: { value: String(newTarget) },
        create: { key: 'overallMonthlyTarget', value: String(newTarget) },
      });
      return NextResponse.json({ ok: true, message: 'Target realisasi bulanan keseluruhan berhasil diperbarui!' });
    }

    if (action === 'toggleClosedPeriod') {
      if (userRole !== 'Administrator') {
        return NextResponse.json({ ok: false, message: 'Aturan 10: Hanya Administrator yang berwenang menutup atau membuka kembali periode akuntansi!' });
      }
      const periodKey = String(payload.periodKey || '').trim();
      if (!periodKey) return NextResponse.json({ ok: false, message: 'Periode tidak valid.' });
      const rec = await prisma.setting.findUnique({ where: { key: 'closedPeriods' } });
      let closedPeriods: string[] = [];
      try {
        closedPeriods = JSON.parse(rec?.value || '[]');
      } catch {
        closedPeriods = [];
      }
      const idx = closedPeriods.indexOf(periodKey);
      let label = '';
      if (idx === -1) {
        closedPeriods.push(periodKey);
        label = `Menutup periode ${periodKey}`;
      } else {
        closedPeriods.splice(idx, 1);
        label = `Membuka kembali periode ${periodKey}`;
      }
      await prisma.setting.upsert({
        where: { key: 'closedPeriods' },
        update: { value: JSON.stringify(closedPeriods) },
        create: { key: 'closedPeriods', value: JSON.stringify(closedPeriods) },
      });
      await appendAuditLog(userEmail, userEmail, label, 'Rekonsiliasi', periodKey);
      return NextResponse.json({ ok: true, message: `Berhasil: ${label}` });
    }

    if (action === 'saveItem') {
      const type = String(payload.type || '');
      const id = payload.id ? parseInt(String(payload.id), 10) : null;

      if (type === 'tahun') {
        const tahun = String(payload.tahun || '').trim();
        if (!tahun) return NextResponse.json({ ok: false, message: 'Tahun anggaran wajib diisi!' });
        const batasSekaliGu = Math.max(0, parseFloat(String(payload.batasSekaliGu ?? 0)) || 0);
        const data = { tahun, status: String(payload.status || 'Aktif'), keterangan: String(payload.keterangan || ''), batasSekaliGu };
        if (id) {
          await prisma.masterTahun.update({ where: { id }, data });
        } else {
          await prisma.masterTahun.upsert({ where: { tahun }, update: data, create: data });
        }
      } else if (type === 'sumber') {
        const kode = String(payload.kode || '').trim().toUpperCase();
        const data = { kode, nama: String(payload.nama || ''), tipe: String(payload.tipe || 'APBN').toUpperCase(), keterangan: String(payload.keterangan || '') };
        if (id) await prisma.masterSumberDana.update({ where: { id }, data });
        else await prisma.masterSumberDana.upsert({ where: { kode }, update: data, create: data });
      } else if (type === 'kegiatan') {
        const data = {
          kode: String(payload.kode || '').trim(),
          nama: String(payload.nama || '').trim(),
          program: String(payload.program || '').trim(),
          tahun: String(payload.tahun || '2027').trim(),
        };
        if (id) await prisma.masterKegiatan.update({ where: { id }, data });
        else await prisma.masterKegiatan.create({ data });
      } else if (type === 'rekening') {
        const noRekening = String(payload.noRekening || '').trim();
        const data = {
          noRekening,
          namaBank: String(payload.namaBank || '').trim(),
          namaRekening: String(payload.namaRekening || '').trim(),
          sumberDana: String(payload.sumberDana || 'APBN').toUpperCase(),
          saldoAwal: parseFloat(String(payload.saldoAwal || 0)) || 0,
          status: String(payload.status || 'Aktif'),
        };
        if (id) await prisma.masterRekening.update({ where: { id }, data });
        else await prisma.masterRekening.upsert({ where: { noRekening }, update: data, create: data });
      } else if (type === 'penyedia') {
        const data = {
          kode: String(payload.kode || '').trim(),
          nama: String(payload.nama || '').trim(),
          npwp: String(payload.npwp || '').trim(),
          alamat: String(payload.alamat || '').trim(),
          kontak: String(payload.kontak || '').trim(),
        };
        if (id) await prisma.masterPenyedia.update({ where: { id }, data });
        else await prisma.masterPenyedia.create({ data });
      } else {
        return NextResponse.json({ ok: false, message: 'Tipe master data tidak dikenal.' });
      }

      await appendAuditLog(userEmail, userEmail, `Simpan Master ${type}`, 'Master Data', String(payload.tahun || payload.kode || payload.noRekening || ''));
      return NextResponse.json({ ok: true, message: `Data master ${type} berhasil disimpan!` });
    }

    if (action === 'deleteItem') {
      const type = String(payload.type || '');
      const id = parseInt(String(payload.id), 10);
      if (!id) return NextResponse.json({ ok: false, message: 'ID tidak valid.' });
      if (type === 'tahun') await prisma.masterTahun.delete({ where: { id } });
      else if (type === 'sumber') await prisma.masterSumberDana.delete({ where: { id } });
      else if (type === 'kegiatan') await prisma.masterKegiatan.delete({ where: { id } });
      else if (type === 'rekening') await prisma.masterRekening.delete({ where: { id } });
      else if (type === 'penyedia') await prisma.masterPenyedia.delete({ where: { id } });
      return NextResponse.json({ ok: true, message: 'Data master berhasil dihapus.' });
    }

    if (action === 'importCsv') {
      const target = String(payload.target || 'dipa');
      const content = String(payload.fileContent || '');
      if (!content) return NextResponse.json({ ok: false, message: 'Isi file CSV kosong.' });

      const firstLine = content.split('\n')[0] || '';
      const delimiter = firstLine.includes(';') ? ';' : ',';
      const rows = content
        .split(/\r?\n/)
        .map((l) => l.split(delimiter).map((c) => c.replace(/^"|"$/g, '').trim()));
      if (rows.length < 2) return NextResponse.json({ ok: false, message: 'CSV minimal berisi header dan 1 baris data.' });

      let inserted = 0;
      for (let i = 1; i < rows.length; i++) {
        const r = rows[i];
        if (!r[0] && !r[1]) continue;
        if (target === 'dipa') {
          const pagu = parseFloat(String(r[3] || '0').replace(/[^0-9.-]/g, '')) || 0;
          const tahun = String(r[4] || '2027');
          const sumberDana = String(r[5] || 'APBN').toUpperCase();
          const akunJurnal = String(r[6] || `${r[0]} - ${r[1] || ''}`);
          const rawProg = String(r[7] || '').trim().toUpperCase();
          const kodeProgram = rawProg === 'WA' || rawProg === 'CQ' ? rawProg : inferProgramCode(r[0], r[2]);
          const jenisBelanja = String(r[8] || inferJenisBelanja(r[0]));
          await prisma.dipa.create({
            data: { code: r[0], description: r[1] || '', classification: r[2] || '', paguAwal: pagu, tahun, sumberDana, akunJurnal, revisi: 0, paguAkhir: pagu, kodeProgram, jenisBelanja },
          });
          inserted++;
        } else if (target === 'rekening') {
          const saldo = parseFloat(String(r[4] || '0').replace(/[^0-9.-]/g, '')) || 0;
          await prisma.masterRekening.upsert({
            where: { noRekening: r[0] },
            update: { namaBank: r[1] || '', namaRekening: r[2] || '', sumberDana: String(r[3] || 'APBN').toUpperCase(), saldoAwal: saldo, status: r[5] || 'Aktif' },
            create: { noRekening: r[0], namaBank: r[1] || '', namaRekening: r[2] || '', sumberDana: String(r[3] || 'APBN').toUpperCase(), saldoAwal: saldo, status: r[5] || 'Aktif' },
          });
          inserted++;
        } else if (target === 'penyedia') {
          await prisma.masterPenyedia.create({
            data: { kode: r[0] || `SUP-${i}`, nama: r[1] || '', npwp: r[2] || '', alamat: r[3] || '', kontak: r[4] || '' },
          });
          inserted++;
        } else if (target === 'kegiatan') {
          await prisma.masterKegiatan.create({
            data: { kode: r[0], nama: r[1] || '', program: r[2] || '', tahun: r[3] || '2027' },
          });
          inserted++;
        }
      }
      await appendAuditLog(userEmail, userEmail, 'Impor Master CSV', 'Master Data', `${target}: ${inserted} baris`);
      return NextResponse.json({ ok: true, message: `Berhasil mengimpor ${inserted} baris data ke Master ${target.toUpperCase()}!` });
    }

    return NextResponse.json({ ok: false, message: 'Aksi master data tidak dikenal.' }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { ok: false, message: 'Gagal memproses master data: ' + (error instanceof Error ? error.message : String(error)) },
      { status: 500 }
    );
  }
}
