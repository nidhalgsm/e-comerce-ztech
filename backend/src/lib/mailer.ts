import { env } from '../config/env.js';

interface Mail {
  to: string | string[];
  subject: string;
  html: string;
}

/** Envoi via l’API Resend. Sans clé (développement), l’e-mail est seulement affiché dans les logs.
 *  Un échec d’envoi ne doit jamais faire échouer une commande. */
export async function sendMail(mail: Mail): Promise<void> {
  const to = (Array.isArray(mail.to) ? mail.to : [mail.to]).filter(Boolean);
  if (!to.length) return;
  if (!env.RESEND_API_KEY) {
    console.info(`[e-mail non envoyé — pas de RESEND_API_KEY] à ${to.join(', ')} : ${mail.subject}`);
    return;
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.MAIL_FROM, to, subject: mail.subject, html: mail.html }),
    });
    if (!res.ok) console.error('Échec envoi e-mail :', res.status, await res.text());
  } catch (err) {
    console.error('Échec envoi e-mail :', err);
  }
}

const esc = (s: unknown) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

export const dt = (n: number | string) =>
  `${Number(n).toLocaleString('fr-TN', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} DT`;

export function layout(title: string, body: string) {
  return `<!doctype html><html lang="fr"><body style="margin:0;background:#f4f4f5;font-family:Arial,sans-serif;color:#2f2f2f">
<div style="max-width:560px;margin:0 auto;padding:24px">
<div style="background:#2f2f2f;color:#fff;padding:18px 22px;border-radius:12px 12px 0 0;font-size:20px;font-weight:bold">Z.TECH</div>
<div style="background:#fff;padding:24px 22px;border-radius:0 0 12px 12px">
<h1 style="font-size:20px;margin:0 0 14px">${esc(title)}</h1>${body}</div></div></body></html>`;
}

export { esc };
