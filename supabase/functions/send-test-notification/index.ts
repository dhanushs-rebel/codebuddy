import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import { sendWebPush } from "../_shared/webpush.ts";
import { formatError, getServerKeys } from "../_shared/serverAuth.ts";
import { json, preflight } from "../_shared/cors.ts";

Deno.serve(async (req) => {
  const preflightResponse = preflight(req);
  if (preflightResponse) return preflightResponse;
  try {
    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY_PUBLIC") ?? "";
    const { adminKey } = getServerKeys();
    if (!supabaseUrl || !adminKey) {
      return json({ error: "Missing SUPABASE_URL or server admin key" }, 500);
    }

    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (!token) return json({ error: "Missing Authorization bearer token" }, 401);

    // Verify the user's session token via Auth API.
    const authClient = createClient(supabaseUrl, anonKey || adminKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: anonKey ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
    });
    const { data: userData, error: userError } = await authClient.auth.getUser(token);
    if (userError || !userData?.user) {
      return json({ error: "Invalid or expired session" }, 401);
    }
    const user = userData.user;

    const admin = createClient(supabaseUrl, adminKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: pref, error: prefError } = await admin
      .from("reminder_preferences")
      .select("user_id, enabled, in_app_enabled, push_enabled, timezone")
      .eq("user_id", user.id)
      .maybeSingle();
    if (prefError) throw prefError;

    const inAppEnabled = pref?.in_app_enabled ?? true;
    const pushEnabled = pref?.push_enabled ?? false;

    const { data: subs, error: subsError } = await admin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .eq("user_id", user.id);
    if (subsError) throw subsError;
    const subscriptions = subs ?? [];

    if (!inAppEnabled && !pushEnabled) {
      return json({
        ok: false,
        error: "Notifications are disabled. Enable in-app or push notifications in Reminders settings first.",
      }, 400);
    }

    const title = "Test notification from CodeBuddy";
    const body = "Your notebook reminders are working. Keep your streak alive!";
    let inAppCreated = false;
    let pushSent = 0;
    let pushFailed = 0;
    const pushErrors: string[] = [];

    const tz = pref?.timezone || "Asia/Kolkata";
    const localDay = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

    if (pushEnabled) {
      for (const sub of subscriptions) {
        const result = await sendWebPush(
          { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
          { title, body, url: "/#/reminders", tag: `codebuddy-test-${Date.now()}` },
        );
        if (result.ok) {
          pushSent++;
          await admin.from("push_subscriptions").update({ last_used_at: new Date().toISOString(), last_error: null }).eq("id", sub.id);
        } else {
          pushFailed++;
          pushErrors.push(result.error ?? `Push failed (${result.status ?? "unknown"})`);
          if (result.expired) {
            await admin.from("push_subscriptions").delete().eq("id", sub.id);
          } else {
            await admin.from("push_subscriptions").update({ last_error: result.error ?? `Push failed (${result.status ?? "unknown"})` }).eq("id", sub.id);
          }
        }
      }
    }

    if (inAppEnabled) {
      const channel = pushEnabled && subscriptions.length > 0 ? "both" : "in_app";
      const { error: insertError } = await admin.from("notifications").insert({
        user_id: user.id,
        title,
        message: body,
        type: "test",
        channel,
        notification_day: localDay,
      });
      if (insertError) throw insertError;
      inAppCreated = true;
    }

    const permissionHint = pushEnabled && subscriptions.length === 0
      ? "Push is enabled but no browser subscription was found. Allow notifications in your browser and save Reminders settings again."
      : undefined;

    return json({
      ok: true,
      inAppCreated,
      pushEnabled,
      pushAttempted: pushEnabled ? subscriptions.length : 0,
      pushSent,
      pushFailed,
      pushErrors: pushErrors.length ? pushErrors : undefined,
      permissionHint,
    });
  } catch (err) {
    return json({ ok: false, error: formatError(err) }, 500);
  }
});
