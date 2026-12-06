/**
 * Transactional email. Without a provider key the app does not pretend to
 * deliver mail: links are logged to the server console and the caller reports
 * `delivered: false` so the UI can say delivery is not configured.
 */

export type MailResult = { delivered: boolean; reason?: string };

export async function sendMail(input: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<MailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.MAIL_FROM?.trim() || "NEXORA <no-reply@nexora.app>";
  if (!apiKey) {
    console.info(`[nexora:mail:dev] to=${input.to} subject="${input.subject}"\n${input.text}`);
    return { delivered: false, reason: "Email delivery is not configured (RESEND_API_KEY missing)." };
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        text: input.text,
        html: input.html ?? `<pre style="font-family:monospace">${escapeHtml(input.text)}</pre>`,
      }),
      cache: "no-store",
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error(`[nexora:mail] provider error ${response.status}: ${detail.slice(0, 300)}`);
      return { delivered: false, reason: `Email provider rejected the request (${response.status}).` };
    }
    return { delivered: true };
  } catch (error) {
    console.error(`[nexora:mail] unreachable: ${(error as Error).message}`);
    return { delivered: false, reason: "Email provider unreachable." };
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function absoluteUrl(path: string): string {
  const base = (process.env.APP_URL || "http://127.0.0.1:3100").replace(/\/+$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}
