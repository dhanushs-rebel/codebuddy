-- CodeBuddy cron setup
-- RUN THIS AFTER deploying the `daily-reminder-check` Edge Function and running
-- `node scripts/setup-cron-auth.mjs` (which stores a dedicated random cron token
-- in Edge Function secrets and in Supabase Vault under 'codebuddy_cron_token').
--
-- This schedules a check every 15 minutes. The Edge Function enforces the
-- per-user local reminder window and prevents duplicates, so 15-min cadence is safe.
-- No email notifications are used. The cron token is read from Vault at run time;
-- no secret key or token is stored in cron.job.

create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'codebuddy_cron_token') then
    raise exception 'Missing Vault secret codebuddy_cron_token. Run: node scripts/setup-cron-auth.mjs';
  end if;
end $$;

-- Schedule (re-run safe: unschedule existing job with same name first).
do $$
begin
  if exists (select 1 from cron.job where jobname = 'codebuddy-daily-reminder') then
    perform cron.unschedule('codebuddy-daily-reminder');
  end if;

  perform cron.schedule(
    'codebuddy-daily-reminder',
    '*/15 * * * *',
    $cron$
    select net.http_post(
      url := 'https://mdqmoocmopuoinlylarg.supabase.co/functions/v1/daily-reminder-check',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', 'sb_publishable_1OLwKSxi7BWThke5-BYaHA_YG_pWY3L',
        'x-codebuddy-cron-token', (select decrypted_secret from vault.decrypted_secrets where name = 'codebuddy_cron_token' limit 1)
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 10000
    ) as request_id;
    $cron$
  );
end $$;

-- Schedule automatic LeetCode/Codeforces verified-submission sync every 30 minutes.
-- The Edge Function dedupes submissions via coding_activities_auto_external_ref_unique
-- and recomputes streaks for affected users only.
do $$
begin
  if exists (select 1 from cron.job where jobname = 'codebuddy-sync-platforms') then
    perform cron.unschedule('codebuddy-sync-platforms');
  end if;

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
