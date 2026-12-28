import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import { formatError, getServerKeys, isServerRequest } from "../_shared/serverAuth.ts";
import { json, preflight } from "../_shared/cors.ts";
import { getLocalParts, hasSolvedToday, toMinutes } from "../_shared/reminderTime.ts";

type ReminderPref = {
  user_id: string;
  enabled: boolean;
  schedule_mode: "everyday" | "weekdays";
  weekdays: number[];
  reminder_time: string;
  timezone: string;
};

/** Runs ~1–2 minutes before each user's local reminder time to refresh LeetCode. */
function isPreReminderWindow(localHHMM: string, reminderTime: string) {
  const diff = toMinutes(reminderTime) - toMinutes(localHHMM);
  return diff >= 1 && diff <= 2;
}

Deno.serve(async (req) => {
  const preflightResponse = preflight(req);
  if (preflightResponse) return preflightResponse;
  try {
    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

    const { adminKey, acceptedKeys } = getServerKeys();
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    if (!adminKey || !supabaseUrl) {
      return json({ error: "Missing SUPABASE_URL or service key" }, 500);
    }
    if (!isServerRequest(req, acceptedKeys)) {
      return json({ error: "Unauthorized: service role key required" }, 401);
    }

    const admin = createClient(supabaseUrl, adminKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: prefs, error: prefsError } = await admin
      .from("reminder_preferences")
      .select("user_id, enabled, schedule_mode, weekdays, reminder_time, timezone")
      .eq("enabled", true);
    if (prefsError) throw prefsError;

    const now = new Date();
    const summary = { checked: 0, prechecked: 0, synced: 0, solvedToday: 0, errors: [] as string[] };

    for (const pref of (prefs ?? []) as ReminderPref[]) {
      summary.checked++;
      try {
        const tz = pref.timezone || "Asia/Kolkata";
        const { localDate, localHHMM, weekday } = getLocalParts(tz, now);
        if (pref.schedule_mode === "weekdays" && !(Array.isArray(pref.weekdays) && pref.weekdays.includes(weekday))) continue;
        if (!isPreReminderWindow(localHHMM, pref.reminder_time)) continue;

        const { data: existing, error: existingError } = await admin
          .from("reminder_prechecks")
          .select("user_id")
          .eq("user_id", pref.user_id)
          .eq("local_date", localDate)
          .maybeSingle();
        if (existingError) throw existingError;
        if (existing) continue;

        // Refresh this user's official LeetCode data just before their reminder time.
        const syncRes = await fetch(`${supabaseUrl}/functions/v1/sync-platforms`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: adminKey,
            Authorization: `Bearer ${adminKey}`,
          },
          body: JSON.stringify({ user_ids: [pref.user_id], platforms: ["leetcode"] }),
        });
        if (!syncRes.ok) throw new Error(`LeetCode pre-check failed (${syncRes.status})`);
        summary.synced++;

        const solved = await hasSolvedToday(admin, pref.user_id, localDate);
        if (solved) summary.solvedToday++;

        const { error: upsertError } = await admin.from("reminder_prechecks").upsert({
          user_id: pref.user_id,
          local_date: localDate,
          checked_at: new Date().toISOString(),
          solved_today: solved,
        }, { onConflict: "user_id,local_date" });
        if (upsertError) throw upsertError;

        await admin.from("reminder_preferences").update({
          last_precheck_day: localDate,
          last_precheck_at: new Date().toISOString(),
        }).eq("user_id", pref.user_id);

        summary.prechecked++;
      } catch (err) {
        summary.errors.push(`${pref.user_id}: ${formatError(err)}`);
      }
    }

    return json({ ok: true, ...summary });
  } catch (err) {
    return json({ ok: false, error: formatError(err) }, 500);
  }
});
