import nodemailer from 'nodemailer';
import { CGPA_GROUP_META } from '@/lib/team-rules';
import type { Student } from '@/lib/types';

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function createBrevoTransporter(pooled = false) {
  const host = process.env.BREVO_SMTP_HOST || 'smtp-relay.brevo.com';
  const port = Number(process.env.BREVO_SMTP_PORT || 587);
  const user = process.env.BREVO_SMTP_LOGIN;
  const pass = process.env.BREVO_SMTP_KEY;

  if (!user || !pass) {
    throw new Error('Brevo SMTP credentials are missing in environment variables.');
  }

  if (pooled) {
    return nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      pool: true,
      maxConnections: 3,
      auth: { user, pass },
    });
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

export async function sendTeamConsentOtpEmail(params: {
  recipient: Student;
  otp: string;
  leader: Student;
  proposedMembers: Student[];
  transporter?: nodemailer.Transporter;
}): Promise<{ messageId: string; response: string }> {
  const { recipient, otp, leader, proposedMembers } = params;
  const fromEmail = process.env.BREVO_FROM_EMAIL || 'noreply@zephyrptu.site';
  const fromName = process.env.BREVO_FROM_NAME || 'PTU CSE-A Team Portal';

  const transporter = params.transporter ?? createBrevoTransporter(false);

  const memberLinesHtml = proposedMembers
    .map((m) => {
      const isLead = m.regNo === leader.regNo;
      const isYou = m.regNo === recipient.regNo;
      const groupMeta = CGPA_GROUP_META[m.cgpaGroup];
      return `
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #eceef2;font-size:14px;color:#111827;">
            <strong>${escapeHtml(m.name)}</strong>
            ${isLead ? '<span style="display:inline-block;margin-left:6px;padding:2px 8px;border-radius:999px;background:#111827;color:#ffffff;font-size:11px;font-weight:600;">Team Leader</span>' : ''}
            ${isYou ? '<span style="display:inline-block;margin-left:6px;padding:2px 8px;border-radius:999px;background:#e0f2fe;color:#0369a1;font-size:11px;font-weight:600;">You</span>' : ''}
            <div style="font-size:12px;color:#6b7280;margin-top:2px;">${escapeHtml(m.regNo)} · ${escapeHtml(groupMeta.label)} (${escapeHtml(groupMeta.ruleText)})</div>
          </td>
          <td style="padding:10px 12px;border-bottom:1px solid #eceef2;text-align:right;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px;color:#374151;">
            CGPA ${escapeHtml(m.cgpaDisplay)}
          </td>
        </tr>
      `;
    })
    .join('');

  const html = `
    <!doctype html>
    <html>
      <body style="margin:0;padding:24px;background:#f5f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111827;">
        <div style="max-width:540px;margin:0 auto;background:#ffffff;border-radius:20px;padding:28px;border:1px solid rgba(0,0,0,0.08);">
          <div style="font-size:11px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#6b7280;">
            Puducherry Technological University · B.Tech CSE-A
          </div>
          <h1 style="margin:8px 0 12px;font-size:22px;line-height:1.25;color:#111827;">
            Team Formation Verification Code
          </h1>
          <p style="margin:0 0 20px;font-size:15px;line-height:1.55;color:#374151;">
            Hi <strong>${escapeHtml(recipient.name)}</strong> (${escapeHtml(recipient.regNo)}),<br/>
            <strong>${escapeHtml(leader.name)}</strong> (${escapeHtml(leader.regNo)}) has selected you to join a team.
            Enter or share this ${otp.length}-digit verification code <strong>only if you consent</strong> to join this batch:
          </p>

          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:20px;text-align:center;margin:0 0 22px;">
            <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;color:#64748b;margin-bottom:8px;">
              Your Personal Verification OTP
            </div>
            <div style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:34px;font-weight:700;letter-spacing:0.24em;color:#0f172a;">
              ${escapeHtml(otp)}
            </div>
          </div>

          <div style="font-size:13px;font-weight:600;color:#111827;margin-bottom:8px;">
            Proposed Batch (${proposedMembers.length} Members)
          </div>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #eceef2;border-radius:12px;border-collapse:separate;overflow:hidden;margin-bottom:20px;">
            ${memberLinesHtml}
          </table>

          <p style="margin:0;font-size:12px;line-height:1.5;color:#6b7280;">
            Issued via Supabase Auth and delivered via Brevo SMTP (${escapeHtml(fromEmail)}) for PTU B.Tech CSE Section A (Batch 2023-2027). If you do not wish to join this team, do not share this code.
          </p>
        </div>
      </body>
    </html>
  `;

  const text = [
    `PTU B.Tech CSE-A · Team Formation OTP`,
    ``,
    `Hi ${recipient.name} (${recipient.regNo}),`,
    `${leader.name} (${leader.regNo}) invited you to join their team.`,
    ``,
    `Your personal ${otp.length}-digit verification OTP: ${otp}`,
    ``,
    `Proposed Members:`,
    ...proposedMembers.map(
      (m) =>
        `- ${m.name} (${m.regNo}) | CGPA ${m.cgpaDisplay} | ${CGPA_GROUP_META[m.cgpaGroup].label}${
          m.regNo === leader.regNo ? ' [Team Leader]' : ''
        }`
    ),
    ``,
    `Share this code only if you agree to join this team.`,
  ].join('\n');

  const info = await transporter.sendMail({
    from: `"${fromName}" <${fromEmail}>`,
    to: recipient.email,
    subject: `[PTU CSE-A] Team Consent Verification · Leader: ${leader.name}`,
    text,
    html,
  });

  if (info.rejected && info.rejected.length > 0) {
    throw new Error(`Brevo SMTP rejected recipient: ${info.rejected.join(', ')}`);
  }

  return {
    messageId: info.messageId || '',
    response: info.response || '',
  };
}
