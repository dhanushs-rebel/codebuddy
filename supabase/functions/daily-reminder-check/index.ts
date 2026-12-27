import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import { sendWebPush } from "../_shared/webpush.ts";
import { formatError, getServerKeys, isServerRequest } from "../_shared/serverAuth.ts";
import { json, preflight } from "../_shared/cors.ts";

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

const REMINDER_MESSAGES = [
  { title: "Time to solve today's coding problem!", body: "A small daily solve keeps your CodeBuddy streak alive." },
  { title: "Your coding streak is waiting.", body: "Complete one problem today and keep the momentum going." },
  { title: "Your next coding milestone is closer than you think!", body: "Log one coding problem today to stay on track." },
];

function getLocalParts(timeZone: string, now: Date) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  });
  const parts = fmt.formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const year = get("year");
  const month = get("month");
  const day = get("day");
  const hour = get("hour");
  const minute = get("minute");
  const weekdayShort = get("weekday").toLowerCase();
  const weekdayMap: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
  const weekday = weekdayMap[weekdayShort.slice(0, 3)] ?? 0;
  return {
    localDate: `${year}-${month}-${day}`,
    localHHMM: `${hour}:${minute}`,
    weekday,
  };
}

function hhmm(value: string) {
  return value.slice(0, 5);
}

function toMinutes(v: string) {
  const [h, m] = hhmm(v).split(":").map((n) => Number(n));
  return h * 60 + m;
}

function isWithinWindow(localHHMM: string, reminderTime: string) {
  const nowMin = toMinutes(localHHMM);
  const target = toMinutes(reminderTime);
  return nowMin >= target && nowMin <= target + 29;
}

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

        if (!isWithinWindow(localHHMM, pref.reminder_time)) {
          summary.skippedSchedule++;
          continue;
        }

        const { data: solvedRows, error: solvedError } = await admin
          .from("coding_activities")
          .select("problems_solved")
          .eq("user_id", pref.user_id)
          .eq("solved_on", localDate);
        if (solvedError) throw solvedError;
        const solvedCount = (solvedRows ?? []).reduce((sum, r: { problems_solved: number }) => sum + (r.problems_solved || 0), 0);
        if (solvedCount > 0) {
          summary.alreadySolved++;
          continue;
        }

        const { data: existing, error: existingError } = await admin
          .from("notifications")
          .select("id")
          .eq("user_id", pref.user_id)
          .eq("notification_day", localDate)
          .eq("type", "reminder")
          .limit(1)
          .maybeSingle();
        if (existingError) throw existingError;
        if (existing) {
          summary.duplicatesSkipped++;
          continue;
        }

        const msg = REMINDER_MESSAGES[(toMinutes(localHHMM) + weekday) % REMINDER_MESSAGES.length];
        const channel = pref.push_enabled && pref.in_app_enabled ? "both" : pref.push_enabled ? "push" : "in_app";

        if (pref.in_app_enabled || !pref.push_enabled) {
          const { error: insertError } = await admin.from("notifications").insert({
            user_id: pref.user_id,
            title: msg.title,
            message: msg.body,
            type: "reminder",
            channel,
            notification_day: localDate,
          });
          if (insertError) {
            // Unique index race: treat as duplicate.
            if ((insertError as { code?: string }).code === "23505") {
              summary.duplicatesSkipped++;
              continue;
            }
            throw insertError;
          }
        } else {
          // Push-only: still record a notification row for dedupe/history.
          const { error: insertError } = await admin.from("notifications").insert({
            user_id: pref.user_id,
            title: msg.title,
            message: msg.body,
            type: "reminder",
            channel: "push",
            notification_day: localDate,
          });
          if (insertError) {
            if ((insertError as { code?: string }).code === "23505") {
              summary.duplicatesSkipped++;
              continue;
            }
            throw insertError;
          }
        }

        summary.notified++;

        if (pref.push_enabled) {
          const { data: subs, error: subsError } = await admin
            .from("push_subscriptions")
            .select("id, endpoint, p256dh, auth")
            .eq("user_id", pref.user_id);
          if (subsError) throw subsError;

          for (const sub of subs ?? []) {
            const result = await sendWebPush(
              { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
              { title: msg.title, body: msg.body, url: "/#/dashboard", tag: `codebuddy-reminder-${localDate}` },
            );

            if (result.ok) {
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
