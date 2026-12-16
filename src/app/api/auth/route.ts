import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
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

function generateOtp6(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

async function trySendOtpEmail(
  toEmail: string,
  toName: string,
  otpCode: string,
  purpose: 'register' | 'reset'
): Promise<{ configured: boolean; sent: boolean; error?: string }> {
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.replace(/\s+/g, '').trim();
  const resendApiKey = process.env.RESEND_API_KEY?.trim();

  const subject =
    purpose === 'register'
      ? `Kode OTP Pendaftaran SIMKAS: ${otpCode}`
      : `Kode OTP Atur Ulang Sandi SIMKAS: ${otpCode}`;

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:10px;color:#0f172a">
      <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;color:#0b2447;text-transform:uppercase">SIMKAS — KPU Kabupaten Sukabumi (Satker 657012)</div>
      <h2 style="margin:12px 0 8px;font-size:18px;color:#0b2447">${
        purpose === 'register' ? 'Verifikasi Pendaftaran Akun' : 'Atur Ulang Kata Sandi'
      }</h2>
      <p style="font-size:13px;color:#475569;line-height:1.6">Halo <strong>${toName || toEmail}</strong>, gunakan kode OTP berikut untuk melanjutkan verifikasi pada aplikasi SIMKAS:</p>
      <div style="margin:18px 0;padding:14px;background:#f8fafc;border:1px dashed #94a3b8;border-radius:8px;text-align:center;font-size:28px;font-weight:800;letter-spacing:0.28em;color:#0b2447;font-family:monospace">${otpCode}</div>
      <p style="font-size:12px;color:#64748b">Kode ini berlaku selama <strong>10 menit</strong>. Jangan bagikan kode OTP kepada siapapun.</p>
    </div>
  `;

  // 1. Prioritas utama: SMTP (Gmail App Password atau SMTP Instansi)
  if (smtpUser && smtpPass) {
    try {
      const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
      const port = Number(process.env.SMTP_PORT || '465');
      const secure = port === 465;
      const fromEmail = process.env.OTP_FROM_EMAIL?.trim() || `SIMKAS KPU Sukabumi <${smtpUser}>`;

      const transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user: smtpUser, pass: smtpPass },
      });

      await transporter.sendMail({
        from: fromEmail,
        to: toEmail,
        subject,
        html,
      });

      return { configured: true, sent: true };
    } catch (err) {
      return {
        configured: true,
        sent: false,
        error: err instanceof Error ? err.message : 'Gagal mengirim email via SMTP.',
      };
    }
  }

  // 2. Alternatif: Resend API
  if (resendApiKey) {
    try {
      const fromEmail = process.env.OTP_FROM_EMAIL?.trim() || 'SIMKAS KPU Sukabumi <onboarding@resend.dev>';
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [toEmail],
          subject,
          html,
        }),
      });
      if (res.ok) return { configured: true, sent: true };
      const errText = await res.text();
      return { configured: true, sent: false, error: errText };
    } catch (err) {
      return {
        configured: true,
        sent: false,
        error: err instanceof Error ? err.message : 'Gagal mengirim email via Resend.',
      };
    }
  }

  // 3. Belum dikonfigurasi -> mode simulasi internal
  return { configured: false, sent: false };
}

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

    // STEP 1 PENDAFTARAN: Validasi + Simpan status "Menunggu OTP" + Generate OTP 6 digit
    if (action === 'registerRequestOtp' || action === 'register') {
      const email = String(body.email || '').trim().toLowerCase();
      const name = String(body.name || '').trim();
      const password = String(body.password || '');

      if (!email || !name || !password) {
        return NextResponse.json({ ok: false, message: 'Semua field pendaftaran wajib diisi!' });
      }
      if (!email.includes('@') || !email.includes('.')) {
        return NextResponse.json({ ok: false, message: 'Format alamat email tidak valid.' });
      }
      if (password.length < 6) {
        return NextResponse.json({ ok: false, message: 'Kata sandi minimal 6 karakter.' });
      }

      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing && existing.status !== 'Menunggu OTP') {
        return NextResponse.json({ ok: false, message: `Email ${email} sudah terdaftar dalam sistem!` });
      }

      const passwordHash = await hashPassword(password);
      const otpCode = generateOtp6();
      const otpExpiry = new Date(Date.now() + 10 * 60000);

      if (existing && existing.status === 'Menunggu OTP') {
        await prisma.user.update({
          where: { id: existing.id },
          data: { name, passwordHash, otpCode, otpExpiry },
        });
      } else {
        await prisma.user.create({
          data: {
            email,
            passwordHash,
            name,
            otpCode,
            otpExpiry,
            role: 'Operator',
            status: 'Menunggu OTP',
          },
        });
      }

      const mail = await trySendOtpEmail(email, name, otpCode, 'register');
      if (mail.configured && !mail.sent) {
        return NextResponse.json({
          ok: false,
          message: `Gagal mengirim email OTP ke ${email}. Periksa konfigurasi SMTP/Resend di Vercel (${mail.error || 'Error'}).`,
        });
      }
      await appendAuditLog(email, name, 'Permintaan OTP Registrasi', 'Autentikasi', `OTP dikirim untuk pendaftaran ${email}`);

      return NextResponse.json({
        ok: true,
        requiresOtp: true,
        emailSent: mail.sent,
        otpPreview: mail.sent ? undefined : otpCode,
        message: mail.sent
          ? `Kode OTP 6 digit telah dikirim ke kotak masuk email ${email} (cek juga folder Spam). Berlaku 10 menit.`
          : `Mode simulasi (SMTP belum disetel): Kode OTP Anda ${otpCode} (Berlaku 10 menit).`,
      });
    }

    // KIRIM ULANG OTP PENDAFTARAN
    if (action === 'resendRegisterOtp') {
      const email = String(body.email || '').trim().toLowerCase();
      if (!email) {
        return NextResponse.json({ ok: false, message: 'Email pendaftaran tidak ditemukan.' });
      }
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        return NextResponse.json({ ok: false, message: 'Data pendaftaran tidak ditemukan. Silakan isi form daftar kembali.' });
      }
      if (user.status !== 'Menunggu OTP') {
        return NextResponse.json({ ok: false, message: 'Akun ini sudah aktif. Silakan langsung masuk.' });
      }

      const otpCode = generateOtp6();
      const otpExpiry = new Date(Date.now() + 10 * 60000);
      await prisma.user.update({
        where: { id: user.id },
        data: { otpCode, otpExpiry },
      });

      const mail = await trySendOtpEmail(email, user.name, otpCode, 'register');
      if (mail.configured && !mail.sent) {
        return NextResponse.json({
          ok: false,
          message: `Gagal mengirim ulang email OTP ke ${email} (${mail.error || 'Error'}).`,
        });
      }
      return NextResponse.json({
        ok: true,
        emailSent: mail.sent,
        otpPreview: mail.sent ? undefined : otpCode,
        message: mail.sent
          ? `Kode OTP baru telah dikirim ulang ke ${email} (Berlaku 10 menit).`
          : `Mode simulasi (SMTP belum disetel): Kode OTP baru Anda ${otpCode} (Berlaku 10 menit).`,
      });
    }

    // STEP 2 PENDAFTARAN: Verifikasi OTP & Aktifkan Akun
    if (action === 'verifyRegisterOtp') {
      const email = String(body.email || '').trim().toLowerCase();
      const otp = String(body.otp || '').trim();

      if (!email || !otp) {
        return NextResponse.json({ ok: false, message: 'Email dan kode OTP 6 digit wajib diisi!' });
      }

      const user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        return NextResponse.json({ ok: false, message: 'Data pendaftaran tidak ditemukan.' });
      }
      if (user.status === 'Aktif') {
        return NextResponse.json({ ok: true, message: 'Akun sudah aktif. Silakan langsung masuk.' });
      }
      if (user.status !== 'Menunggu OTP') {
        return NextResponse.json({ ok: false, message: 'Status akun tidak valid untuk verifikasi OTP.' });
      }
      if (user.otpCode !== otp) {
        return NextResponse.json({ ok: false, message: 'Kode OTP salah. Periksa kembali 6 digit kode OTP Anda.' });
      }
      if (user.otpExpiry && new Date() > user.otpExpiry) {
        return NextResponse.json({ ok: false, message: 'Kode OTP telah kedaluwarsa. Klik Kirim Ulang OTP.' });
      }

      await prisma.user.update({
        where: { id: user.id },
        data: { status: 'Aktif', otpCode: '', otpExpiry: null },
      });

      await appendAuditLog(
        email,
        user.name,
        'Registrasi Akun Terverifikasi OTP',
        'Autentikasi',
        `Email ${email} berhasil diverifikasi OTP dan aktif`
      );

      return NextResponse.json({
        ok: true,
        message: 'Verifikasi OTP berhasil! Akun Anda kini aktif, silakan masuk ke SIMKAS.',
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
          message: `Email ${email} belum terdaftar. Silakan daftar akun baru atau hubungi Administrator.`,
        });
      }

      if (user.status === 'Menunggu OTP') {
        await appendLoginLog(email, user.name, 'Ditolak', 'Belum verifikasi OTP pendaftaran');
        return NextResponse.json({
          ok: false,
          needsOtp: true,
          message: 'Akun Anda belum diverifikasi OTP. Silakan masukkan kode OTP pendaftaran terlebih dahulu.',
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
      const otpCode = generateOtp6();
      const otpExpiry = new Date(Date.now() + 10 * 60000);
      await prisma.user.update({
        where: { id: user.id },
        data: { otpCode, otpExpiry },
      });

      const mail = await trySendOtpEmail(email, user.name, otpCode, 'reset');
      if (mail.configured && !mail.sent) {
        return NextResponse.json({
          ok: false,
          message: `Gagal mengirim email OTP ke ${email} (${mail.error || 'Error'}).`,
        });
      }
      return NextResponse.json({
        ok: true,
        emailSent: mail.sent,
        otpPreview: mail.sent ? undefined : otpCode,
        message: mail.sent
          ? `Kode OTP atur ulang sandi telah dikirim ke ${email} (Berlaku 10 menit).`
          : `Mode simulasi (SMTP belum disetel): Kode OTP Anda ${otpCode} (Berlaku 10 menit).`,
      });
    }

    if (action === 'resetPassword') {
      const email = String(body.email || '').trim().toLowerCase();
      const otp = String(body.otp || '').trim();
      const newPassword = String(body.newPassword || '');
      if (!email || !otp || !newPassword) {
        return NextResponse.json({ ok: false, message: 'Semua field wajib diisi!' });
      }
      if (newPassword.length < 6) {
        return NextResponse.json({ ok: false, message: 'Kata sandi baru minimal 6 karakter.' });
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
        data: { passwordHash, otpCode: '', otpExpiry: null, status: user.status === 'Menunggu OTP' ? 'Aktif' : user.status },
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
