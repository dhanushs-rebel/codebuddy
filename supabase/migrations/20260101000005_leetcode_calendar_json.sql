-- CodeBuddy: store official LeetCode per-day submission counts (YYYY-MM-DD -> count)
-- on the connected platform so the weekly activity chart shows exact submissions
-- instead of one marker per active day.

alter table public.connected_platforms
  add column if not exists verified_calendar jsonb;
