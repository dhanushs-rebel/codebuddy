-- CodeBuddy: official public profile stats for CodeChef and GeeksforGeeks
-- Displayed only on the My Coding Platforms page (not used for streaks or charts).

alter table public.connected_platforms
  add column if not exists verified_contests_participated int check (verified_contests_participated is null or verified_contests_participated >= 0),
  add column if not exists verified_rank text,
  add column if not exists verified_score text,
  add column if not exists verified_extra jsonb;
