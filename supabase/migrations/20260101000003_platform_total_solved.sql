-- CodeBuddy: store a platform's verified total solved count (from official public stats)
-- separately from per-day activity rows used for streaks.

alter table public.connected_platforms
  add column if not exists verified_total_solved int check (verified_total_solved is null or verified_total_solved >= 0);
