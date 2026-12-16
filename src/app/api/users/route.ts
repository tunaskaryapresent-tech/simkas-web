import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser, hashPassword } from '@/lib/auth';
import { appendAuditLog } from '@/lib/pmk';

export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();
    const session = await getSessionUser();
    const adminEmail = session?.email || String(payload.adminEmail || 'admin');

    const id = payload.id ? parseInt(String(payload.id), 10) : null;
    const email = String(payload.email || '').trim().toLowerCase();
    const name = String(payload.name || '').trim();
    const role = String(payload.role || 'Operator');
    const status = String(payload.status || 'Aktif');
    const password = String(payload.password || '');

    if (!email || !name) {
      return NextResponse.json({ ok: false, message: 'Email dan nama pengguna wajib diisi.' });
    }

    if (id) {
      const data: Record<string, unknown> = { name, role, status };
      if (password) {
        data.passwordHash = await hashPassword(password);
      }
      await prisma.user.update({ where: { id }, data });
      await appendAuditLog(adminEmail, adminEmail, 'Update Pengguna', 'Manajemen Pengguna', `${email} (${role}, ${status})`);
      return NextResponse.json({ ok: true, message: `Data pengguna ${name} berhasil diperbarui!` });
    } else {
      if (!password) {
        return NextResponse.json({ ok: false, message: 'Kata sandi wajib diisi untuk pengguna baru.' });
      }
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        return NextResponse.json({ ok: false, message: `Email ${email} sudah terdaftar!` });
      }
      const passwordHash = await hashPassword(password);
      await prisma.user.create({
        data: { email, passwordHash, name, role, status },
      });
      await appendAuditLog(adminEmail, adminEmail, 'Tambah Pengguna', 'Manajemen Pengguna', `${email} (${role})`);
      return NextResponse.json({ ok: true, message: 'Pengguna baru berhasil ditambahkan!' });
    }
  } catch (error) {
    return NextResponse.json(
      { ok: false, message: 'Gagal menyimpan pengguna: ' + (error instanceof Error ? error.message : String(error)) },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== 'Administrator') {
      return NextResponse.json(
        { ok: false, message: 'Ditolak: Hanya Administrator yang berhak menghapus akun pengguna.' },
        { status: 403 }
      );
    }

    const idParam = req.nextUrl.searchParams.get('id');
    const id = idParam ? parseInt(idParam, 10) : NaN;
    if (!id || Number.isNaN(id)) {
      return NextResponse.json({ ok: false, message: 'ID pengguna tidak valid.' }, { status: 400 });
    }

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) {
      return NextResponse.json({ ok: false, message: 'Akun pengguna tidak ditemukan.' }, { status: 404 });
    }

    if (target.id === session.id || target.email.toLowerCase() === session.email.toLowerCase()) {
      return NextResponse.json({
        ok: false,
        message: 'Tidak dapat menghapus akun Administrator yang sedang Anda gunakan login.',
      });
    }

    if (target.role === 'Administrator' && target.status === 'Aktif') {
      const activeAdminCount = await prisma.user.count({
        where: { role: 'Administrator', status: 'Aktif' },
      });
      if (activeAdminCount <= 1) {
        return NextResponse.json({
          ok: false,
          message: 'Tidak dapat menghapus satu-satunya Administrator aktif di sistem.',
        });
      }
    }

    await prisma.user.delete({ where: { id } });
    await appendAuditLog(
      session.email,
      session.name,
      'Hapus Akun Pengguna',
      'Manajemen Pengguna',
      `${target.email} (${target.name} • ${target.role})`
    );

    return NextResponse.json({
      ok: true,
      message: `Akun ${target.name} (${target.email}) berhasil dihapus permanen.`,
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, message: 'Gagal menghapus pengguna: ' + (error instanceof Error ? error.message : String(error)) },
      { status: 500 }
    );
  }
}
