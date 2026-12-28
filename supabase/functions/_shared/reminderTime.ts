import type { createClient } from "npm:@supabase/supabase-js@2.49.1";

type SupabaseAdmin = ReturnType<typeof createClient>;

export function getLocalParts(timeZone: string, now: Date) {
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
  const weekdayMap: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
  const weekday = weekdayMap[get("weekday").toLowerCase().slice(0, 3)] ?? 0;
  return {
    localDate: `${get("year")}-${get("month")}-${get("day")}`,
    localHHMM: `${get("hour")}:${get("minute")}`,
    weekday,
  };
}

export function hhmm(value: string) {
  return value.slice(0, 5);
}

export function toMinutes(value: string) {
  const [h, m] = hhmm(value).split(":").map((n) => Number(n));
  return h * 60 + m;
}

/** True when the local clock is in [target, target + length - 1] minutes. */
export function isWithinWindow(localHHMM: string, reminderTime: string, length = 1) {
  const nowMin = toMinutes(localHHMM);
  const target = toMinutes(reminderTime);
  return nowMin >= target && nowMin < target + length;
}

/**
 * Decides whether the user has already solved today, preferring verified automatic
 * platform activity (LeetCode calendar first). Manual logs are only used when the
 * user has no automatic platform connected, so reminders reflect real submissions.
 */
export async function hasSolvedToday(admin: SupabaseAdmin, userId: string, localDate: string): Promise<boolean> {
  const { data: platforms, error: platformsError } = await admin
    .from("connected_platforms")
    .select("platform_key, tracking_mode, verified_calendar")
    .eq("user_id", userId);
  if (platformsError) throw platformsError;

  const rows = (platforms ?? []) as Array<{
    platform_key: string;
    tracking_mode: string;
    verified_calendar: Record<string, number> | null;
  }>;
  const automatic = rows.filter((p) => p.tracking_mode === "automatic");

  for (const p of automatic) {
    const count = Number(p.verified_calendar?.[localDate] ?? 0);
    if (count > 0) return true;
  }

  const autoQuery = admin
    .from("coding_activities")
    .select("problems_solved")
    .eq("user_id", userId)
    .eq("solved_on", localDate);

  const { data: activities, error: activitiesError } = automatic.length > 0
    ? await autoQuery.eq("source", "automatic")
    : await autoQuery;
  if (activitiesError) throw activitiesError;

  return (activities ?? []).reduce(
    (sum, r: { problems_solved?: number }) => sum + (Number(r.problems_solved) || 0),
    0,
  ) > 0;
}
