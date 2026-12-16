import nodemailer from 'nodemailer';
import { prisma } from './prisma';

export interface EmailSendResult {
  configured: boolean;
  sent: boolean;
  error?: string;
}

export async function sendSimkasEmail(params: {
  to: string | string[];
  subject: string;
  html: string;
}): Promise<EmailSendResult> {
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.replace(/\s+/g, '').trim();
  const resendApiKey = process.env.RESEND_API_KEY?.trim();

  const recipients = (Array.isArray(params.to) ? params.to : [params.to])
    .map((e) => String(e || '').trim())
    .filter((e) => e.includes('@'));

  if (recipients.length === 0) {
    return { configured: Boolean((smtpUser && smtpPass) || resendApiKey), sent: false, error: 'Tidak ada alamat email tujuan.' };
  }

  // 1. Prioritas utama: SMTP (Gmail App Password / SMTP Instansi)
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
        to: recipients.join(', '),
        subject: params.subject,
        html: params.html,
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
          to: recipients,
          subject: params.subject,
          html: params.html,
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

  return { configured: false, sent: false };
}

export async function getNotificationConfig(): Promise<{ enabled: boolean; recipients: string[] }> {
  const settings = await prisma.setting.findMany({
    where: { key: { in: ['notifEnabled', 'notifEmails'] } },
  });
  const map = Object.fromEntries(settings.map((s) => [s.key, s.value]));
  const enabled = map.notifEnabled !== 'false';
  const rawList = String(map.notifEmails || '')
    .split(/[,;\n]+/)
    .map((e) => e.trim())
    .filter((e) => e.includes('@'));

  if (rawList.length > 0) {
    return { enabled, recipients: Array.from(new Set(rawList)) };
  }

  // Fallback: kirim ke SMTP_USER jika tersedia (hindari email dummy default @kpu.sukabumi.go.id)
  const smtpUser = process.env.SMTP_USER?.trim();
  if (smtpUser && smtpUser.includes('@')) {
    return { enabled, recipients: [smtpUser] };
  }

  return { enabled: false, recipients: [] };
}

export async function sendSimkasAlert(params: {
  badge: string;
  badgeColor?: string;
  title: string;
  subject: string;
  rows: [string, string][];
  footerNote?: string;
  overrideRecipients?: string[];
}): Promise<EmailSendResult> {
  const cfg = await getNotificationConfig();
  const recipients = params.overrideRecipients?.length ? params.overrideRecipients : cfg.recipients;
  if (!params.overrideRecipients?.length && (!cfg.enabled || recipients.length === 0)) {
    return { configured: false, sent: false };
  }

  const badgeColor = params.badgeColor || '#0b2447';
  const rowsHtml = params.rows
    .map(
      ([label, val]) => `
        <tr>
          <td style="padding:7px 10px;border-bottom:1px solid #e2e8f0;color:#475569;font-size:12px;width:40%">${label}</td>
          <td style="padding:7px 10px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:12px;font-weight:600">${val}</td>
        </tr>
      `
    )
    .join('');

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:540px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:10px;color:#0f172a;background:#ffffff">
      <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;color:#0b2447;text-transform:uppercase;border-bottom:2px solid #e5a11c;padding-bottom:10px;margin-bottom:14px">
        SIMKAS — KPU Kabupaten Sukabumi (Satker 657012)
      </div>
      <div style="display:inline-block;padding:3px 10px;border-radius:4px;background:${badgeColor};color:#ffffff;font-size:10px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase">
        ${params.badge}
      </div>
      <h2 style="margin:10px 0 12px;font-size:17px;color:#0b2447">${params.title}</h2>
      <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;border-radius:6px;overflow:hidden">
        <tbody>${rowsHtml}</tbody>
      </table>
      ${
        params.footerNote
          ? `<p style="margin-top:14px;font-size:12px;color:#475569;line-height:1.5">${params.footerNote}</p>`
          : ''
      }
      <div style="margin-top:16px;padding-top:12px;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b">
        Notifikasi otomatis dari SIMKAS KPU Kabupaten Sukabumi • <a href="https://simkas-web-alpha.vercel.app/" style="color:#0d4a94">Buka Aplikasi SIMKAS</a>
      </div>
    </div>
  `;

  return sendSimkasEmail({ to: recipients, subject: params.subject, html });
}
