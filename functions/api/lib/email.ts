import type { Env } from "../../env";

export interface EmailResult {
  sent: boolean;
  code?: string;
  message?: string;
}

export function emailConfigured(env: Env): boolean {
  return Boolean(env.RESEND_API_KEY && env.EMAIL_FROM);
}

export async function sendEmail(
  env: Env,
  to: string,
  subject: string,
  text: string
): Promise<EmailResult> {
  if (!emailConfigured(env)) {
    return {
      sent: false,
      code: "email-not-configured",
      message:
        "Email delivery is not configured. Set the RESEND_API_KEY and EMAIL_FROM secrets in Cloudflare to enable transactional email. No message was sent and none is simulated."
    };
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${env.RESEND_API_KEY}`
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [to],
      subject,
      text
    })
  });

  if (!response.ok) {
    return {
      sent: false,
      code: "email-provider-error",
      message: `The email provider rejected the message (status ${response.status}). Delivery was not confirmed.`
    };
  }
  return { sent: true };
}
