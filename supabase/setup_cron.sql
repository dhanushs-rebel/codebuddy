-- CodeBuddy cron setup
-- RUN THIS AFTER deploying the Edge Functions and running
-- `node scripts/setup-cron-auth.mjs` (which stores a dedicated random cron token
-- in Edge Function secrets and in Supabase Vault under 'codebuddy_cron_token').
--
-- Schedules:
--   * pre-reminder-sync  : every minute, refreshes LeetCode 1-2 min BEFORE each
--                          user's local reminder time (e.g. 6:59 PM for a 7 PM reminder).
--   * daily-reminder-check: every minute, sends the reminder right at the chosen
--                          local minute (and retries briefly if push failed).
--   * sync-platforms (fast): every 2 minutes, LeetCode-only verified sync so new
--                          submissions and streaks appear quickly.
--   * sync-platforms (full): every 30 minutes, all platforms (CodeChef/GFG/Codeforces).
-- No email notifications are used. The cron token is read from Vault at run time.

create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'codebuddy_cron_token') then
    raise exception 'Missing Vault secret codebuddy_cron_token. Run: node scripts/setup-cron-auth.mjs';
  end if;
end $$;

-- Reusable unschedule helper (re-run safe).
do $$
declare
  job_name text;
begin
  foreach job_name in array array[
    'codebuddy-pre-reminder-sync',
    'codebuddy-daily-reminder',
    'codebuddy-sync-leetcode-fast',
    'codebuddy-sync-platforms'
  ] loop
    if exists (select 1 from cron.job cj where cj.jobname = job_name) then
      perform cron.unschedule(job_name);
    end if;
  end loop;
end $$;

do $$
begin
-- 1) Fresh LeetCode check 1-2 minutes before each user's local reminder time.
perform cron.schedule(
  'codebuddy-pre-reminder-sync',
  '* * * * *',
  $cron$
  select net.http_post(
    url := 'https://mdqmoocmopuoinlylarg.supabase.co/functions/v1/pre-reminder-sync',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', 'sb_publishable_1OLwKSxi7BWThke5-BYaHA_YG_pWY3L',
      'x-codebuddy-cron-token', (select decrypted_secret from vault.decrypted_secrets where name = 'codebuddy_cron_token' limit 1)
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  ) as request_id;
  $cron$
);

-- 2) Send reminder exactly at the user's chosen local minute.
perform cron.schedule(
  'codebuddy-daily-reminder',
  '* * * * *',
  $cron$
  select net.http_post(
    url := 'https://mdqmoocmopuoinlylarg.supabase.co/functions/v1/daily-reminder-check',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', 'sb_publishable_1OLwKSxi7BWThke5-BYaHA_YG_pWY3L',
      'x-codebuddy-cron-token', (select decrypted_secret from vault.decrypted_secrets where name = 'codebuddy_cron_token' limit 1)
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  ) as request_id;
  $cron$
);

-- 3) Fast LeetCode-only sync (skips DB writes if the official calendar didn't change).
perform cron.schedule(
  'codebuddy-sync-leetcode-fast',
  '*/2 * * * *',
  $cron$
  select net.http_post(
    url := 'https://mdqmoocmopuoinlylarg.supabase.co/functions/v1/sync-platforms',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', 'sb_publishable_1OLwKSxi7BWThke5-BYaHA_YG_pWY3L',
      'x-codebuddy-cron-token', (select decrypted_secret from vault.decrypted_secrets where name = 'codebuddy_cron_token' limit 1)
    ),
    body := '{"platforms":["leetcode"]}'::jsonb,
    timeout_milliseconds := 25000
  ) as request_id;
  $cron$
);

-- 4) Full profile sync for CodeChef / GeeksforGeeks / Codeforces (slower APIs).
perform cron.schedule(
  'codebuddy-sync-platforms',
  '*/30 * * * *',
  $cron$
  select net.http_post(
    url := 'https://mdqmoocmopuoinlylarg.supabase.co/functions/v1/sync-platforms',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', 'sb_publishable_1OLwKSxi7BWThke5-BYaHA_YG_pWY3L',
      'x-codebuddy-cron-token', (select decrypted_secret from vault.decrypted_secrets where name = 'codebuddy_cron_token' limit 1)
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  ) as request_id;
  $cron$
);
end $$;

-- Verify:
-- select jobname, schedule, active from cron.job order by jobname;
-- select status_code, content, created from net._http_response order by created desc limit 10;
