-- CodeBuddy: official verified platform stats (total solved, calendar active days, streaks)
-- These values come directly from LeetCode's public userCalendar and submitStatsGlobal
-- endpoints. Per-day activity rows in coding_activities are derived from the official
-- submissionCalendar so CodeBuddy's streaks match LeetCode's own streak calculation.

alter table public.connected_platforms
  add column if not exists verified_active_days int check (verified_active_days is null or verified_active_days >= 0),
  add column if not exists verified_current_streak int check (verified_current_streak is null or verified_current_streak >= 0),
  add column if not exists verified_longest_streak int check (verified_longest_streak is null or verified_longest_streak >= 0),
  add column if not exists verified_stats_at timestamptz;
