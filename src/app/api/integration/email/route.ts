import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import nodemailer from 'nodemailer';

export const dynamic = 'force-dynamic';

function isAuthorized(req: NextRequest): boolean {
  const expected = (
    process.env.PERDANA_INTEGRATION_KEY ||
    process.env.SIMKAS_INTEGRATION_KEY ||
    ''
  ).trim();
  if (!expected) return false;

  const provided = (req.headers.get('x-integration-key') || '').trim();
  if (!provided) return false;

  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Relay SMTP internal yang aman khusus aplikasi PERDANA KPU Sukabumi.
 * Menggunakan konfigurasi SMTP_USER & SMTP_PASS yang sudah aktif di SIMKAS,
 * tanpa menyentuh database/anggaran SIMKAS sama sekali.
 */
export async function POST(req: NextRequest) {
  try {
    if (!isAuthorized(req)) {
      return NextResponse.json({ ok: false, message: 'Unauthorized integration key' }, { status: 401 });
    }

    const smtpUser = process.env.SMTP_USER?.trim();
    const smtpPass = process.env.SMTP_PASS?.replace(/\s+/g, '').trim();
    if (!smtpUser || !smtpPass) {
      return NextResponse.json(
        { ok: false, configured: false, message: 'SMTP belum dikonfigurasi pada SIMKAS.' },
        { status: 503 }
      );
    }

    const body = await req.json();
    const rawTo = Array.isArray(body.to) ? body.to : [body.to];
    const recipients = rawTo
      .map((e: unknown) => String(e || '').trim())
      .filter((e: string) => e.includes('@'));
    const subject = String(body.subject || '').trim();
    const html = String(body.html || '').trim();
    const fromName = String(body.fromName || 'PERDANA KPU Sukabumi').trim();

    if (recipients.length === 0 || !subject || !html) {
      return NextResponse.json(
        { ok: false, configured: true, message: 'Parameter email (to, subject, html) tidak lengkap.' },
        { status: 400 }
      );
    }

    const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
    const port = Number(process.env.SMTP_PORT || '465');
    const secure = port === 465;

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user: smtpUser, pass: smtpPass },
    });

    await transporter.sendMail({
      from: `${fromName} <${smtpUser}>`,
      to: recipients.join(', '),
      subject,
      html,
    });

    return NextResponse.json({ ok: true, configured: true, sent: true });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        configured: true,
        sent: false,
        message: error instanceof Error ? error.message : 'Gagal mengirim email via SMTP relay.',
      },
      { status: 500 }
    );
  }
}
