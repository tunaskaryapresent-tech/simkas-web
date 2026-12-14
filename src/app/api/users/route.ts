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
