import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import { sendWebPush } from "../_shared/webpush.ts";
import { formatError, getServerKeys, isServerRequest } from "../_shared/serverAuth.ts";
import { json, preflight } from "../_shared/cors.ts";
import { getLocalParts, hasSolvedToday, isWithinWindow, toMinutes } from "../_shared/reminderTime.ts";

type ReminderPref = {
  user_id: string;
  enabled: boolean;
  schedule_mode: "everyday" | "weekdays";
  weekdays: number[];
  reminder_time: string; // HH:MM:SS
  timezone: string;
  in_app_enabled: boolean;
  push_enabled: boolean;
};

type NotificationRow = { id: string; push_sent_at: string | null };

const REMINDER_MESSAGES = [
  { title: "Time to solve today's coding problem!", body: "A small daily solve keeps your CodeBuddy streak alive." },
  { title: "Your coding streak is waiting.", body: "Complete one problem today and keep the momentum going." },
  { title: "Your next coding milestone is closer than you think!", body: "Log one coding problem today to stay on track." },
];

const WINDOW_MINUTES = 4; // Fire at the target minute, retry briefly if delivery failed.

Deno.serve(async (req) => {
  const preflightResponse = preflight(req);
  if (preflightResponse) return preflightResponse;
  try {
    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

    const { adminKey, acceptedKeys } = getServerKeys();
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";

    if (!adminKey || !supabaseUrl) {
      return json({ error: "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY" }, 500);
    }
    if (!isServerRequest(req, acceptedKeys)) {
      return json({ error: "Unauthorized: service role key required" }, 401);
    }

    const admin = createClient(supabaseUrl, adminKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: prefs, error: prefsError } = await admin
      .from("reminder_preferences")
      .select("user_id, enabled, schedule_mode, weekdays, reminder_time, timezone, in_app_enabled, push_enabled")
      .eq("enabled", true);

    if (prefsError) throw prefsError;

    const summary = {
      checked: 0,
      skippedSchedule: 0,
      syncedBeforeNotify: 0,
      alreadySolved: 0,
      duplicatesSkipped: 0,
      notified: 0,
      pushSent: 0,
      pushFailed: 0,
      errors: [] as string[],
    };

    const now = new Date();

    for (const pref of (prefs ?? []) as ReminderPref[]) {
      summary.checked++;
      try {
        const tz = pref.timezone || "Asia/Kolkata";
        const { localDate, localHHMM, weekday } = getLocalParts(tz, now);

        if (pref.schedule_mode === "weekdays") {
          const days = Array.isArray(pref.weekdays) ? pref.weekdays : [];
          if (!days.includes(weekday)) {
            summary.skippedSchedule++;
            continue;
          }
        }

        if (!isWithinWindow(localHHMM, pref.reminder_time, WINDOW_MINUTES)) {
          summary.skippedSchedule++;
          continue;
        }

        // The pre-reminder job normally refreshes LeetCode 1–2 minutes before this time.
        // If that job missed (e.g. the user just saved a new time), refresh now before deciding.
        const { data: precheck } = await admin
          .from("reminder_prechecks")
          .select("checked_at")
          .eq("user_id", pref.user_id)
          .eq("local_date", localDate)
          .maybeSingle();
        const precheckAgeMs = precheck?.checked_at ? now.getTime() - new Date(precheck.checked_at).getTime() : Infinity;
        if (precheckAgeMs > 10 * 60 * 1000) {
          const syncRes = await fetch(`${supabaseUrl}/functions/v1/sync-platforms`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              apikey: adminKey,
              Authorization: `Bearer ${adminKey}`,
            },
            body: JSON.stringify({ user_ids: [pref.user_id], platforms: ["leetcode"] }),
          });
          if (!syncRes.ok) {
            summary.errors.push(`${pref.user_id}: pre-notify LeetCode sync failed (${syncRes.status})`);
          } else {
            summary.syncedBeforeNotify++;
          }
        }

        const solved = await hasSolvedToday(admin, pref.user_id, localDate);
        if (solved) {
          summary.alreadySolved++;
          continue;
        }

        const { data: existing, error: existingError } = await admin
          .from("notifications")
          .select("id, push_sent_at")
          .eq("user_id", pref.user_id)
          .eq("notification_day", localDate)
          .eq("type", "reminder")
          .maybeSingle() as { data: NotificationRow | null; error: { message: string } | null };
        if (existingError) throw existingError;

        let notifRow = existing;
        if (!notifRow) {
          const msg = REMINDER_MESSAGES[(toMinutes(localHHMM) + weekday) % REMINDER_MESSAGES.length];
          const channel = pref.push_enabled && pref.in_app_enabled ? "both" : pref.push_enabled ? "push" : "in_app";
          const { data: inserted, error: insertError } = await admin.from("notifications").insert({
            user_id: pref.user_id,
            title: msg.title,
            message: msg.body,
            type: "reminder",
            channel,
            notification_day: localDate,
          }).select("id, push_sent_at").maybeSingle() as { data: NotificationRow | null; error: { message: string; code?: string } | null };
          if (insertError) {
            if (insertError.code === "23505") {
              summary.duplicatesSkipped++;
              continue;
            }
            throw insertError;
          }
          notifRow = inserted;
          summary.notified++;
        } else {
          summary.duplicatesSkipped++;
        }

        if (pref.push_enabled && (!notifRow?.push_sent_at || !existing)) {
          const { data: subs, error: subsError } = await admin
            .from("push_subscriptions")
            .select("id, endpoint, p256dh, auth")
            .eq("user_id", pref.user_id);
          if (subsError) throw subsError;

          const msg = REMINDER_MESSAGES[(toMinutes(localHHMM) + weekday) % REMINDER_MESSAGES.length];
          let delivered = false;
          for (const sub of subs ?? []) {
            const result = await sendWebPush(
              { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
              { title: msg.title, body: msg.body, url: "/#/dashboard", tag: `codebuddy-reminder-${localDate}` },
            );

            if (result.ok) {
              delivered = true;
              summary.pushSent++;
              await admin.from("push_subscriptions").update({ last_used_at: new Date().toISOString(), last_error: null }).eq("id", sub.id);
            } else {
              summary.pushFailed++;
              if (result.expired) {
                await admin.from("push_subscriptions").delete().eq("id", sub.id);
              } else {
                await admin.from("push_subscriptions").update({ last_error: result.error ?? `Push failed (${result.status ?? "unknown"})` }).eq("id", sub.id);
              }
            }
          }
          if (delivered && notifRow?.id) {
            await admin.from("notifications").update({ push_sent_at: new Date().toISOString() }).eq("id", notifRow.id);
          }
        }
      } catch (err) {
        summary.errors.push(`${pref.user_id}: ${formatError(err)}`);
      }
    }

    return json({ ok: true, ...summary });
  } catch (err) {
    return json({ ok: false, error: formatError(err) }, 500);
  }
});
