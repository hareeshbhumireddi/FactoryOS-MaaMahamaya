export interface EmailDispatchOptions {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailDispatchResult {
  sent: boolean;
  configured: boolean;
  provider: string;
  error?: string;
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  attempts = 2,
): Promise<Response> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, init);
      if (res.ok || res.status < 500) {
        return res;
      }
      lastError = new Error(`HTTP ${res.status}`);
    } catch (err) {
      lastError = err;
    }
    if (i + 1 < attempts) {
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Email dispatch failed');
}

/**
 * Sends transactional FactoryOS emails when configured via environment variables.
 * Never claims an email was delivered when credentials are not provisioned.
 */
export async function sendTransactionalEmail(
  opts: EmailDispatchOptions,
): Promise<EmailDispatchResult> {
  const from = process.env.EMAIL_FROM || process.env.SMTP_FROM || 'noreply@mangaltmt.in';
  const resendKey = process.env.RESEND_API_KEY;
  const webhookUrl = process.env.EMAIL_WEBHOOK_URL;

  if (resendKey) {
    try {
      const res = await fetchWithRetry('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [opts.to],
          subject: opts.subject,
          html: opts.html,
          text: opts.text,
        }),
      });
      if (!res.ok) {
        const msg = `Resend HTTP ${res.status}`;
        console.error('[Email] Delivery failed:', msg);
        return { sent: false, configured: true, provider: 'resend', error: msg };
      }
      return { sent: true, configured: true, provider: 'resend' };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error';
      console.error('[Email] Delivery error:', msg);
      return { sent: false, configured: true, provider: 'resend', error: msg };
    }
  }

  if (webhookUrl) {
    try {
      const res = await fetchWithRetry(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, ...opts }),
      });
      if (!res.ok) {
        const msg = `Webhook HTTP ${res.status}`;
        console.error('[Email] Webhook delivery failed:', msg);
        return { sent: false, configured: true, provider: 'webhook', error: msg };
      }
      return { sent: true, configured: true, provider: 'webhook' };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error';
      console.error('[Email] Webhook error:', msg);
      return { sent: false, configured: true, provider: 'webhook', error: msg };
    }
  }

  return {
    sent: false,
    configured: false,
    provider: 'none',
    error: 'Email delivery is not configured (set RESEND_API_KEY or EMAIL_WEBHOOK_URL).',
  };
}
