import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  clearSessionCookie,
  getSessionUser,
  hashPassword,
  setSessionCookie,
  verifyPassword,
} from '@/lib/auth';
import { appendAuditLog, appendLoginLog } from '@/lib/pmk';
import { ensureInitialized } from '@/lib/app-data';

export async function GET() {
  const user = await getSessionUser();
  return NextResponse.json({ ok: true, user });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body.action || '');

    if (action === 'logout') {
      await clearSessionCookie();
      return NextResponse.json({ ok: true, message: 'Berhasil keluar dari sesi.' });
    }

    await ensureInitialized();

    if (action === 'register') {
      const email = String(body.email || '').trim().toLowerCase();
      const name = String(body.name || '').trim();
      const password = String(body.password || '');

      if (!email || !name || !password) {
        return NextResponse.json({ ok: false, message: 'Semua field pendaftaran wajib diisi!' });
      }
      if (password.length < 6) {
        return NextResponse.json({ ok: false, message: 'Kata sandi minimal 6 karakter.' });
      }

      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        return NextResponse.json({ ok: false, message: `Email ${email} sudah terdaftar dalam sistem!` });
      }

      const passwordHash = await hashPassword(password);
      await prisma.user.create({
        data: { email, passwordHash, name, role: 'Operator', status: 'Aktif' },
      });
      await appendAuditLog(email, name, 'Registrasi Akun Baru', 'Autentikasi', `Email ${email} didaftarkan`);
      return NextResponse.json({
        ok: true,
        message: 'Akun berhasil didaftarkan! Silakan masuk dengan email dan kata sandi Anda.',
      });
    }

    if (action === 'login') {
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');

      if (!email || !password) {
        return NextResponse.json({ ok: false, message: 'Email dan kata sandi wajib diisi!' });
      }

      const user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        await appendLoginLog(email, '-', 'Gagal', 'Email belum terdaftar');
        return NextResponse.json({
          ok: false,
          message: `Email ${email} belum terdaftar. Silakan daftar akun baru atau gunakan admin@kpu.sukabumi.go.id.`,
        });
      }

      if (user.status !== 'Aktif') {
        await appendLoginLog(email, user.name, 'Ditolak', 'Akun nonaktif');
        return NextResponse.json({ ok: false, message: 'Akun Anda sedang dinonaktifkan oleh Administrator.' });
      }

      const valid = await verifyPassword(password, user.passwordHash);
      if (!valid) {
        await appendLoginLog(email, user.name, 'Gagal', 'Kata sandi salah');
        return NextResponse.json({ ok: false, message: 'Kata sandi salah. Silakan periksa kembali.' });
      }

      const sessionUser = { id: user.id, email: user.email, name: user.name, role: user.role };
      await setSessionCookie(sessionUser);
      await appendLoginLog(email, user.name, 'Berhasil', `Login dengan role ${user.role}`);
      await appendAuditLog(email, user.name, 'Login ke Sistem', 'Autentikasi', `Role: ${user.role}`);

      return NextResponse.json({
        ok: true,
        message: `Selamat datang kembali, ${user.name}!`,
        user: sessionUser,
      });
    }

    if (action === 'requestOtp') {
      const email = String(body.email || '').trim().toLowerCase();
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        return NextResponse.json({ ok: false, message: 'Email tidak ditemukan di dalam database pengguna.' });
      }
      const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
      const otpExpiry = new Date(Date.now() + 15 * 60000);
      await prisma.user.update({
        where: { id: user.id },
        data: { otpCode, otpExpiry },
      });
      return NextResponse.json({
        ok: true,
        message: `Kode OTP simulasi Anda adalah: ${otpCode} (Berlaku 15 menit).`,
      });
    }

    if (action === 'resetPassword') {
      const email = String(body.email || '').trim().toLowerCase();
      const otp = String(body.otp || '').trim();
      const newPassword = String(body.newPassword || '');
      if (!email || !otp || !newPassword) {
        return NextResponse.json({ ok: false, message: 'Semua field wajib diisi!' });
      }
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        return NextResponse.json({ ok: false, message: 'Email tidak ditemukan.' });
      }
      if (user.otpCode !== otp) {
        return NextResponse.json({ ok: false, message: 'Kode OTP salah. Periksa kembali kode yang diterima.' });
      }
      if (user.otpExpiry && new Date() > user.otpExpiry) {
        return NextResponse.json({ ok: false, message: 'Kode OTP telah kedaluwarsa. Silakan minta kode OTP baru.' });
      }
      const passwordHash = await hashPassword(newPassword);
      await prisma.user.update({
        where: { id: user.id },
        data: { passwordHash, otpCode: '', otpExpiry: null },
      });
      return NextResponse.json({
        ok: true,
        message: 'Kata sandi berhasil diatur ulang! Silakan masuk dengan kata sandi baru.',
      });
    }

    return NextResponse.json({ ok: false, message: 'Aksi autentikasi tidak dikenal.' }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { ok: false, message: 'Terjadi kesalahan server: ' + (error instanceof Error ? error.message : String(error)) },
      { status: 500 }
    );
  }
}
