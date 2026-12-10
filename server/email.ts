import { EMAIL_FROM, RESEND_API_KEY, emailConfigured } from './config';

export interface EmailResult {
  sent: boolean;
  reason?: 'not_configured' | 'provider_error' | 'network_error';
}

/**
 * Sends transactional email through Resend when configured.
 * Returns a structured result instead of throwing so callers can show setup guidance.
 */
export async function sendEmail(to: string, subject: string, html: string, text?: string): Promise<EmailResult> {
  if (!emailConfigured()) return { sent: false, reason: 'not_configured' };
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to: [to],
        subject,
        html,
        ...(text ? { text } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      const body = await response.text();
      console.error('[email] provider rejected message', response.status, body.slice(0, 300));
      return { sent: false, reason: 'provider_error' };
    }
    return { sent: true };
  } catch (error) {
    console.error('[email] delivery failed', (error as Error).message);
    return { sent: false, reason: 'network_error' };
  }
}

export function verificationEmail(name: string, link: string) {
  return {
    subject: 'MJ CYBER AI — Verify your email / ഇമെയിൽ സ്ഥിരീകരിക്കുക',
    text: `Hi ${name},\n\nVerify your MJ CYBER AI account: ${link}\n\nThis link expires in 24 hours.`,
    html: `<p>Hi ${escapeHtml(name)},</p><p>Confirm your MJ CYBER AI account by opening this link:</p><p><a href="${link}">${link}</a></p><p>This link expires in 24 hours. If you did not sign up, ignore this email.</p><hr/><p>നിങ്ങളുടെ MJ CYBER AI അക്കൗണ്ട് സ്ഥിരീകരിക്കാൻ മുകളിലെ ലിങ്ക് തുറക്കുക. ലിങ്ക് 24 മണിക്കൂറിനുള്ളിൽ കാലഹരണപ്പെടും.</p>`,
  };
}

export function resetEmail(name: string, link: string) {
  return {
    subject: 'MJ CYBER AI — Reset your password / പാസ്‌വേഡ് പുനഃസജ്ജീകരിക്കുക',
    text: `Hi ${name},\n\nReset your password: ${link}\n\nThis link expires in 2 hours.`,
    html: `<p>Hi ${escapeHtml(name)},</p><p>Reset your MJ CYBER AI password:</p><p><a href="${link}">${link}</a></p><p>This link expires in 2 hours. If you did not request this, no action is needed.</p><hr/><p>പാസ്‌വേഡ് പുനഃസജ്ജീകരിക്കാൻ മുകളിലെ ലിങ്ക് ഉപയോഗിക്കുക. ലിങ്ക് 2 മണിക്കൂറിനുള്ളിൽ കാലഹരണപ്പെടും.</p>`,
  };
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });
}
