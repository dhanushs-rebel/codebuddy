import webpush from "npm:web-push@3.6.7";

type WebPushSubscription = {
  endpoint: string;
  p256dh: string;
  auth: string;
};

type WebPushPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
};

let configured = false;

function ensureConfigured() {
  if (configured) return;
  const publicKey = Deno.env.get("VAPID_PUBLIC_KEY");
  const privateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  const subject = Deno.env.get("VAPID_SUBJECT") ?? "admin@codebuddy.app";
  if (!publicKey || !privateKey) {
    throw new Error("Missing VAPID_PUBLIC_KEY or VAPID_PRIVATE_KEY");
  }
  const subjectValue = subject.startsWith("mailto:") ? subject : `mailto:${subject}`;
  webpush.setVapidDetails(subjectValue, publicKey, privateKey);
  configured = true;
}

export function getVapidPublicKey(): string {
  const key = Deno.env.get("VAPID_PUBLIC_KEY");
  if (!key) throw new Error("Missing VAPID_PUBLIC_KEY");
  return key;
}

export async function sendWebPush(
  subscription: WebPushSubscription,
  payload: WebPushPayload,
): Promise<{ ok: boolean; status?: number; expired?: boolean; error?: string }> {
  ensureConfigured();
  try {
    const res = await webpush.sendNotification(
      {
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth },
      },
      JSON.stringify(payload),
      { TTL: 60 * 60 },
    );
    const status = (res as { statusCode?: number })?.statusCode ?? 200;
    return { ok: status >= 200 && status < 300, status };
  } catch (err) {
    const e = err as { statusCode?: number; body?: string; message?: string };
    const status = e?.statusCode;
    const expired = status === 404 || status === 410;
    return {
      ok: false,
      status,
      expired,
      error: e?.body || e?.message || String(err),
    };
  }
}
