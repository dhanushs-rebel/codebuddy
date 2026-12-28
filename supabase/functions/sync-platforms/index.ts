import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import { formatError, getServerKeys, isServerRequest } from "../_shared/serverAuth.ts";
import { json, preflight } from "../_shared/cors.ts";

type ConnectedPlatform = {
  id: string;
  user_id: string;
  platform_key: string;
  profile_handle: string | null;
  tracking_mode: string;
  verified_calendar: Record<string, number> | null;
  verified_total_solved: number | null;
};

type ReminderPref = { user_id: string; timezone: string };

function localDateFromUnixSeconds(seconds: number, timeZone: string): string {
  const d = new Date(seconds * 1000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d); // YYYY-MM-DD
}

function isYmd(s: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s);
}

async function getAuthedUserId(req: Request, supabaseUrl: string, anonKey: string, adminKey: string, acceptedKeys: string[]): Promise<string | null> {
  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token) return null;
  if (isServerRequest(req, acceptedKeys)) return null; // service-role invocation (cron/manual admin)
  const client = createClient(supabaseUrl, anonKey || adminKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: anonKey ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data?.user) throw new Error("Invalid or expired session");
  return data.user.id;
}

async function syncCodeforces(
  admin: ReturnType<typeof createClient>,
  platform: ConnectedPlatform,
  timeZone: string,
) {
  const handle = platform.profile_handle?.trim();
  if (!handle) {
    return { ok: false, message: "Missing Codeforces handle." };
  }

  const url = `https://codeforces.com/api/user.status?handle=${encodeURIComponent(handle)}&from=1&count=100`;
  const res = await fetch(url, { headers: { "Accept": "application/json" } });
  if (!res.ok) {
    return { ok: false, message: `Codeforces API error (${res.status}).` };
  }
  const payload = await res.json();
  if (payload?.status !== "OK" || !Array.isArray(payload?.result)) {
    return { ok: false, message: `Codeforces API returned an unexpected response for handle '${handle}'.` };
  }

  type CfSub = { id: number; creationTimeSeconds: number; verdict?: string };
  const accepted = (payload.result as CfSub[]).filter((s) => s?.verdict === "OK" && Number.isFinite(s.creationTimeSeconds) && Number.isFinite(s.id));
  const byDay = new Map<string, { count: number; ref: string }>();
  for (const sub of accepted) {
    const day = localDateFromUnixSeconds(sub.creationTimeSeconds, timeZone);
    const prev = byDay.get(day);
    // Store a stable representative ref for the day; we'll also insert per-submission rows below.
    if (!prev) byDay.set(day, { count: 1, ref: String(sub.id) });
    else prev.count += 1;
  }

  // Insert per accepted submission (idempotent via external_ref unique index).
  let inserted = 0;
  for (const sub of accepted) {
    const day = localDateFromUnixSeconds(sub.creationTimeSeconds, timeZone);
    const externalRef = `codeforces:${handle}:${sub.id}`;
    const { error } = await admin.from("coding_activities").upsert({
      user_id: platform.user_id,
      platform_id: platform.id,
      platform_key: "codeforces",
      solved_on: day,
      problems_solved: 1,
      title: null,
      source: "automatic",
      external_ref: externalRef,
    }, { onConflict: "user_id,source,external_ref", ignoreDuplicates: true });
    if (error) throw error;
    // upsert with ignoreDuplicates doesn't return count reliably; treat as attempted.
    inserted++;
  }

  return { ok: true, message: `Synced Codeforces (${handle}): ${accepted.length} accepted submissions scanned, ${byDay.size} active day(s).`, attempted: inserted };
}

async function leetcodeGraphql(query: string, variables: Record<string, unknown>) {
  const res = await fetch("https://leetcode.com/graphql", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json",
      "Referer": "https://leetcode.com",
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`LeetCode API error (${res.status}).`);
  return await res.json();
}

async function syncLeetCode(
  admin: ReturnType<typeof createClient>,
  platform: ConnectedPlatform,
  _timeZone: string,
) {
  const username = platform.profile_handle?.trim();
  if (!username) {
    return { ok: false, message: "Missing LeetCode username." };
  }

  // Official public profile stats: total accepted problems + full submission calendar
  // (the same calendar LeetCode uses for its own current/longest streak).
  const statsQuery = `
    query matchedUserStats($username: String!) {
      matchedUser(username: $username) {
        submitStatsGlobal { acSubmissionNum { difficulty count } }
        userCalendar { streak allTimeMaxStreak totalActiveDays submissionCalendar }
      }
    }
  `;

  const recentQuery = `
    query getRecent($username: String!, $limit: Int!) {
      recentAcSubmissionList(username: $username, limit: $limit) {
        id
        title
        timestamp
      }
    }
  `;

  const [statsPayload, recentPayload] = await Promise.all([
    leetcodeGraphql(statsQuery, { username }),
    leetcodeGraphql(recentQuery, { username, limit: 20 }),
  ]);

  const matchedUser = statsPayload?.data?.matchedUser;
  const calendar = matchedUser?.userCalendar;
  let rawCalendar: Record<string, number> = {};
  if (typeof calendar?.submissionCalendar === "string") {
    try {
      const parsed = JSON.parse(calendar.submissionCalendar);
      if (parsed && typeof parsed === "object") rawCalendar = parsed;
    } catch {
      rawCalendar = {};
    }
  }

  // LeetCode calendar keys are UTC day timestamps (seconds at 00:00 UTC),
  // values are the exact number of submissions made on that day.
  const calendarByDay: Record<string, number> = {};
  for (const [key, count] of Object.entries(rawCalendar)) {
    const num = Number(count);
    if (!/^\d+$/.test(key) || !Number.isFinite(num) || num <= 0) continue;
    const day = new Date(Number(key) * 1000).toISOString().slice(0, 10);
    if (isYmd(day)) calendarByDay[day] = Math.trunc(num);
  }
  const activeDays = new Set(Object.keys(calendarByDay));

  const list = recentPayload?.data?.recentAcSubmissionList;
  const usable = Array.isArray(list)
    ? (list as Array<{ id?: string; timestamp?: string; title?: string }>).filter(
        (s) => s && s.id && s.timestamp && /^\d+$/.test(String(s.timestamp)),
      )
    : [];

  const titlesByDay = new Map<string, string[]>();
  for (const s of usable) {
    const day = new Date(Number(s.timestamp) * 1000).toISOString().slice(0, 10);
    if (!isYmd(day)) continue;
    const titles = titlesByDay.get(day) ?? [];
    if (s.title && !titles.includes(s.title)) titles.push(s.title);
    titlesByDay.set(day, titles);
  }

  // Fallback when no calendar is available: only timestamped accepted submissions.
  if (activeDays.size === 0) {
    for (const day of titlesByDay.keys()) activeDays.add(day);
  }
  if (activeDays.size === 0) {
    return { ok: false, message: "LeetCode returned no active days or timestamped accepted submissions for this account; use manual logging." };
  }

  const allStats = (matchedUser?.submitStatsGlobal?.acSubmissionNum ?? []) as Array<{ difficulty?: string; count?: number }>;
  const allCount = allStats.find((x) => x?.difficulty === "All")?.count;
  const verifiedTotalSolved = Number.isInteger(allCount) ? Number(allCount) : null;
  const verifiedActiveDays = Number.isInteger(calendar?.totalActiveDays) ? Number(calendar.totalActiveDays) : activeDays.size;
  const verifiedCurrentStreak = Number.isInteger(calendar?.streak) ? Number(calendar.streak) : null;
  const verifiedLongestStreak = Number.isInteger(calendar?.allTimeMaxStreak) ? Number(calendar.allTimeMaxStreak) : null;

  const freshCalendar = Object.keys(calendarByDay).length > 0 ? calendarByDay : null;
  // Fast path: if the official calendar and total did not change since the last sync,
  // skip the per-day DB rebuild (keeps frequent polling cheap and snappy).
  const unchanged =
    JSON.stringify(platform.verified_calendar ?? null) === JSON.stringify(freshCalendar) &&
    platform.verified_total_solved === verifiedTotalSolved;
  if (unchanged) {
    return {
      ok: true,
      unchanged: true,
      message: `LeetCode (${username}) is up to date: ${verifiedTotalSolved ?? "?"} total solved.`,
      attempted: 0,
    };
  }

  // Rebuild this platform's automatic activity from the official calendar so there is
  // exactly one row per active day (no double counting with recent submissions).
  const { error: deleteError } = await admin.from("coding_activities")
    .delete()
    .eq("user_id", platform.user_id)
    .eq("platform_key", "leetcode")
    .eq("source", "automatic");
  if (deleteError) throw deleteError;

  const days = [...activeDays].sort();
  for (const day of days) {
    const titles = titlesByDay.get(day) ?? [];
    const { error } = await admin.from("coding_activities").upsert({
      user_id: platform.user_id,
      platform_id: platform.id,
      platform_key: "leetcode",
      solved_on: day,
      problems_solved: 1,
      title: titles.slice(0, 3).join(", ") || null,
      source: "automatic",
      external_ref: `leetcode-calendar:${username}:${day}`,
    }, { onConflict: "user_id,source,external_ref", ignoreDuplicates: true });
    if (error) throw error;
  }

  const { error: updateError } = await admin.from("connected_platforms").update({
    verified_total_solved: verifiedTotalSolved,
    verified_active_days: verifiedActiveDays,
    verified_current_streak: verifiedCurrentStreak,
    verified_longest_streak: verifiedLongestStreak,
    verified_calendar: freshCalendar,
    verified_stats_at: new Date().toISOString(),
  }).eq("id", platform.id);
  if (updateError) throw updateError;

  const streakText = verifiedLongestStreak !== null ? `, ${verifiedLongestStreak}-day longest streak` : "";
  return {
    ok: true,
    unchanged: false,
    message: `Synced LeetCode (${username}): ${verifiedTotalSolved ?? "?"} total solved, ${activeDays.size} active days${streakText}.`,
    attempted: days.length,
  };
}

async function syncCodechef(
  admin: ReturnType<typeof createClient>,
  platform: ConnectedPlatform,
) {
  const handle = platform.profile_handle?.trim();
  if (!handle) return { ok: false, message: "Missing CodeChef username." };

  let problemsSolved: number | null = null;
  let contestsParticipated: number | null = null;
  let globalRank: string | null = null;
  let starRank: string | null = null;
  let rating: number | null = null;
  let maxRating: number | null = null;
  let source = "codechef-profile";

  // 1) Official public profile page (server-rendered stats).
  try {
    const res = await fetch(`https://www.codechef.com/users/${encodeURIComponent(handle)}`, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });
    if (res.ok) {
      const html = await res.text();
      if (!html.includes("Just a moment")) {
        const solved = html.match(/Total Problems Solved:\s*([\d,]+)/i);
        const contests = html.match(/No\. of Contests Participated:\s*(?:<b>)?\s*([\d,]+)/i);
        const rank = html.match(/Global Rank:<\/small>.*?<strong[^>]*>([\d,]+|Inactive)<\/strong>/i);
        const stars = html.match(/(?:^|[>\s])([1-7]\s*★)/);
        problemsSolved = solved ? Number(solved[1].replace(/,/g, "")) : null;
        contestsParticipated = contests ? Number(contests[1].replace(/,/g, "")) : null;
        globalRank = rank ? rank[1] : null;
        starRank = stars ? stars[1].replace(/\s+/g, "") : null;
      }
    }
  } catch {
    // Fall back to the public profile mirror below.
  }

  // 2) Public profile JSON mirror when CodeChef's Cloudflare challenge blocks direct HTML.
  if (problemsSolved === null || contestsParticipated === null || starRank === null) {
    source = "codechef-public-mirror";
    try {
      const res = await fetch(`https://codechef-stats.tashif.codes/${encodeURIComponent(handle)}`, {
        headers: { "Accept": "application/json" },
      });
      if (res.ok) {
        const d = (await res.json())?.data;
        if (d) {
          if (problemsSolved === null && Number.isFinite(Number(d.totalSolved))) problemsSolved = Number(d.totalSolved);
          if (contestsParticipated === null && Number.isFinite(Number(d.totalContests))) contestsParticipated = Number(d.totalContests);
          if (starRank === null && typeof d.rank === "string") starRank = d.rank.replace(/\s+/g, "");
          if (Number.isFinite(Number(d.currentRating))) rating = Number(d.currentRating);
          if (Number.isFinite(Number(d.maxRating))) maxRating = Number(d.maxRating);
        }
      }
    } catch {
      // Ignore; report whichever fields were parsed above.
    }
  }

  if (problemsSolved === null && contestsParticipated === null && !globalRank && !starRank) {
    return { ok: false, message: `Could not read CodeChef profile '${handle}' (handle may be wrong or profile temporarily unavailable).` };
  }

  const rankText = [
    globalRank && globalRank !== "Inactive" ? `Global #${globalRank.replace(/,/g, "")}` : globalRank === "Inactive" ? "Inactive" : null,
    starRank,
    rating !== null ? `${rating} rating` : null,
  ].filter(Boolean).join(" · ") || null;

  const { error: updateError } = await admin.from("connected_platforms").update({
    verified_total_solved: problemsSolved,
    verified_contests_participated: contestsParticipated,
    verified_rank: rankText,
    verified_extra: { globalRank, starRank, rating, maxRating, source },
    verified_stats_at: new Date().toISOString(),
  }).eq("id", platform.id);
  if (updateError) throw updateError;

  return {
    ok: true,
    message: `Synced CodeChef (${handle}): ${problemsSolved ?? "?"} problems solved, ${contestsParticipated ?? "?"} contests${rankText ? `, ${rankText}` : ""}.`,
  };
}

async function syncGfg(
  admin: ReturnType<typeof createClient>,
  platform: ConnectedPlatform,
) {
  const handle = platform.profile_handle?.trim();
  if (!handle) return { ok: false, message: "Missing GeeksforGeeks username." };

  const res = await fetch(
    `https://authapi.geeksforgeeks.org/api-get/user-profile-info/?handle=${encodeURIComponent(handle)}&article_count=false&redirect=true`,
    { headers: { "Accept": "application/json", "User-Agent": "Mozilla/5.0" } },
  );
  if (!res.ok) return { ok: false, message: `GeeksforGeeks profile API error (${res.status}).` };

  const payload = await res.json();
  const d = payload?.data;
  if (!d || (d.total_problems_solved === undefined && d.score === undefined)) {
    return { ok: false, message: payload?.message || `GeeksforGeeks profile '${handle}' not found.` };
  }

  const problemsSolved = Number.isFinite(Number(d.total_problems_solved)) ? Number(d.total_problems_solved) : null;
  const score = Number.isFinite(Number(d.score)) ? Number(d.score) : null;
  const monthlyScore = Number.isFinite(Number(d.monthly_score)) ? Number(d.monthly_score) : null;

  const { error: updateError } = await admin.from("connected_platforms").update({
    verified_total_solved: problemsSolved,
    verified_score: score !== null ? String(score) : null,
    verified_extra: { score, monthlyScore, instituteRank: d.institute_rank ?? null },
    verified_stats_at: new Date().toISOString(),
  }).eq("id", platform.id);
  if (updateError) throw updateError;

  return {
    ok: true,
    message: `Synced GeeksforGeeks (${handle}): ${problemsSolved ?? "?"} problems solved, score ${score ?? "?"}.`,
  };
}

Deno.serve(async (req) => {
  const preflightResponse = preflight(req);
  if (preflightResponse) return preflightResponse;
  try {
    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const { adminKey, acceptedKeys } = getServerKeys();
    if (!supabaseUrl || !adminKey) {
      return json({ error: "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY" }, 500);
    }

    let authedUserId: string | null = null;
    if (!isServerRequest(req, acceptedKeys)) {
      authedUserId = await getAuthedUserId(req, supabaseUrl, anonKey, adminKey, acceptedKeys);
      if (!authedUserId) return json({ error: "Unauthorized. Provide a user session or service role key." }, 401);
    }

    const admin = createClient(supabaseUrl, adminKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    let body: Record<string, unknown> = {};
    try {
      const parsed = await req.json();
      if (parsed && typeof parsed === "object") body = parsed as Record<string, unknown>;
    } catch {
      body = {};
    }
    const platformKeys = Array.isArray(body.platforms)
      ? body.platforms.filter((k): k is string => typeof k === "string")
      : undefined;
    const platformId = typeof body.platformId === "string" ? body.platformId : undefined;
    const requestedUserIds = Array.isArray(body.user_ids)
      ? body.user_ids.filter((id): id is string => typeof id === "string")
      : typeof body.user_id === "string" ? [body.user_id] : undefined;

    let platformsQuery = admin
      .from("connected_platforms")
      .select("id, user_id, platform_key, profile_handle, tracking_mode, verified_calendar, verified_total_solved")
      .eq("tracking_mode", "automatic");
    // A logged-in user can only ever sync their own platforms.
    if (authedUserId) platformsQuery = platformsQuery.eq("user_id", authedUserId);
    else if (requestedUserIds && requestedUserIds.length > 0) platformsQuery = platformsQuery.in("user_id", requestedUserIds);
    if (platformKeys && platformKeys.length > 0) platformsQuery = platformsQuery.in("platform_key", platformKeys);
    if (platformId) platformsQuery = platformsQuery.eq("id", platformId);

    const { data: platforms, error: platformsError } = await platformsQuery;
    if (platformsError) throw platformsError;

    const userIds = [...new Set(((platforms ?? []) as ConnectedPlatform[]).map((p) => p.user_id))];
    const tzByUser = new Map<string, string>();
    if (userIds.length > 0) {
      const { data: prefs } = await admin.from("reminder_preferences").select("user_id, timezone").in("user_id", userIds);
      for (const p of (prefs ?? []) as ReminderPref[]) tzByUser.set(p.user_id, p.timezone || "Asia/Kolkata");
    }

    const results: Array<Record<string, unknown>> = [];
    const affectedUsers = new Set<string>();

    for (const platform of (platforms ?? []) as ConnectedPlatform[]) {
      const tz = tzByUser.get(platform.user_id) || "Asia/Kolkata";
      const handle = platform.profile_handle?.trim() ?? "";
      try {
        let outcome: { ok: boolean; message: string; attempted?: number; unchanged?: boolean };
        if (!handle) {
          outcome = { ok: false, message: "Missing profile handle; cannot auto-sync." };
        } else if (platform.platform_key === "codeforces") {
          outcome = await syncCodeforces(admin, platform, tz);
        } else if (platform.platform_key === "leetcode") {
          outcome = await syncLeetCode(admin, platform, tz);
        } else if (platform.platform_key === "codechef") {
          outcome = await syncCodechef(admin, platform);
        } else if (platform.platform_key === "geeksforgeeks") {
          outcome = await syncGfg(admin, platform);
        } else {
          outcome = { ok: false, message: "Automatic tracking is not available for this platform; use manual logging." };
        }

        await admin.from("connected_platforms").update({
          last_synced_at: new Date().toISOString(),
          last_sync_error: outcome.ok ? null : outcome.message,
        }).eq("id", platform.id);

        if (outcome.ok && !outcome.unchanged) affectedUsers.add(platform.user_id);
        results.push({ platform_id: platform.id, platform_key: platform.platform_key, user_id: platform.user_id, ...outcome });
      } catch (err) {
        const message = formatError(err);
        await admin.from("connected_platforms").update({
          last_synced_at: new Date().toISOString(),
          last_sync_error: message,
        }).eq("id", platform.id);
        results.push({ platform_id: platform.id, platform_key: platform.platform_key, user_id: platform.user_id, ok: false, message });
      }
    }

    // Recompute streaks for affected users.
    for (const userId of affectedUsers) {
      const { error } = await admin.rpc("recompute_user_streaks", { p_user_id: userId });
      if (error) {
        results.push({ user_id: userId, ok: false, message: `Streak recompute failed: ${error.message}` });
      }
    }

    return json({ ok: true, checked: (platforms ?? []).length, affectedUsers: affectedUsers.size, results });
  } catch (err) {
    return json({ ok: false, error: formatError(err) }, 500);
  }
});
