# CodeBuddy Supabase Backend

This folder contains the Supabase backend for **CodeBuddy** (React + TypeScript streak/reminder/certificate app).

It extends a standard Supabase project (it does **not** replace Supabase Auth). No email notifications are used/sent.

## Contents

- `migrations/20260101000000_codebuddy_schema.sql` — schema, RLS, storage bucket/policies, streak recomputation, triggers, realtime publication.
- `setup_cron.sql` — enables `pg_cron` + `pg_net`, stores service role key in Vault, schedules `daily-reminder-check` every 15 minutes.
- `functions/_shared/webpush.ts` — shared Web Push (VAPID) helper for Edge Functions.
- `functions/daily-reminder-check/index.ts` — scheduled reminder checker (service-role only).
- `functions/send-test-notification/index.ts` — authenticated test notification endpoint.
- `functions/sync-platforms/index.ts` — optional automatic platform sync (Codeforces supported; LeetCode only when timestamped accepted submissions are available).

## 1) Prerequisites

- Supabase project (Auth enabled).
- Supabase CLI installed and logged in.
- Node.js (for generating VAPID keys).

## 2) Apply the database migration

From the `codebuddy` project folder (or pass the project ref):

```bash
supabase db push
```

Or run `supabase/migrations/20260101000000_codebuddy_schema.sql` and `supabase/migrations/20260101000001_grants.sql` via the Supabase SQL Editor. The grants migration is required so `authenticated` and `service_role` have table-level privileges (RLS still restricts rows to `auth.uid()`).

What the migration sets up:
- `profiles` (auto-created on `auth.users` insert), `connected_platforms`, `coding_activities`, `daily_streaks`, `streak_summaries`, `reminder_preferences`, `push_subscriptions`, `notifications`, `certificates`.
- Strict RLS: users can only access rows where `auth.uid() = user_id` (profiles uses `id`).
- Private Storage bucket `certificates` with object policies scoped to `auth.uid()` folder prefix.
- `recompute_user_streaks(p_user_id uuid)` (SECURITY DEFINER) + trigger on `coding_activities` changes.
- `log_coding_activity(...)` RPC for safe manual logging.
- Realtime publication for `public.notifications`.

## 3) Generate VAPID keys (Web Push)

From the `codebuddy` folder, with a linked Supabase project:

```bash
node scripts/setup-vapid.mjs
```

This generates a fresh key pair, stores the private key only in Supabase Edge Function secrets (never printed), and writes `VITE_VAPID_PUBLIC_KEY` into `.env`. The public key is safe to expose to the client.

To generate a dedicated random cron token as well (Step 6), run:

```bash
node scripts/setup-cron-auth.mjs
```

It stores `CODEBUDDY_CRON_TOKEN` in Edge Function secrets and `codebuddy_cron_token` in Supabase Vault without printing the token.

## 4) Deploy Edge Functions

```bash
supabase functions deploy daily-reminder-check
supabase functions deploy send-test-notification
supabase functions deploy sync-platforms
```

## 5) Set Edge Function secrets

Set these in Supabase (Dashboard > Project Settings > Edge Functions > Secrets, or CLI):

```bash
supabase secrets set VAPID_PUBLIC_KEY="..." VAPID_PRIVATE_KEY="..." VAPID_SUBJECT="admin@codebuddy.app"
supabase secrets set SUPABASE_URL="https://<PROJECT_REF>.supabase.co" SUPABASE_SERVICE_ROLE_KEY="..."
```

Notes:
- `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are required by the functions (service role is used for cron/sync and controlled admin operations; the key is never exposed to the browser).
- `VAPID_PRIVATE_KEY` must remain server-side only.
- No email provider/secrets are required (no email notifications).

## 6) Schedule the daily reminder check (cron)

After running `node scripts/setup-cron-auth.mjs` and deploying `daily-reminder-check`, apply `supabase/setup_cron.sql` (via `supabase db query --remote --file supabase/setup_cron.sql` or the SQL Editor).

The script schedules two jobs, both reading the dedicated `codebuddy_cron_token` from Vault at run time and sending it on `x-codebuddy-cron-token` together with the public `apikey` required by the Supabase gateway. No service-role key is stored in `cron.job`:
- `codebuddy-daily-reminder` (`*/15 * * * *`) → `daily-reminder-check`
- `codebuddy-sync-platforms` (`*/30 * * * *`) → `sync-platforms` (verified LeetCode/Codeforces submissions + streak recompute)

All Edge Functions include CORS headers and handle `OPTIONS` preflight (`_shared/cors.ts`) so browser `functions.invoke` calls work.

The function itself:
- evaluates each user's local timezone/schedule/reminder window,
- skips if the user already logged coding activity for that local day,
- dedupes via the `notifications` unique reminder-per-day index,
- sends in-app and/or web push notifications (no email).

## 7) Function usage notes

### `daily-reminder-check`
- **Auth:** server-side key (`Authorization: Bearer <secret/service_role key>` or `apikey`) or `x-codebuddy-cron-token` matching `CODEBUDDY_CRON_TOKEN`.
- **Method:** POST.
- **Returns:** JSON summary (`checked`, `skippedSchedule`, `alreadySolved`, `duplicatesSkipped`, `notified`, `pushSent`, `pushFailed`).

### `send-test-notification`
- **Auth:** authenticated user JWT (`Authorization: Bearer <user access token>`).
- **Method:** POST.
- Creates an in-app `test` notification and/or sends web push based on the user's `reminder_preferences`.
- If no browser push subscription exists but push is enabled, returns a `permissionHint`.

### `sync-platforms`
- **Auth:** service role (cron/admin) or authenticated user JWT (sync own platforms).
- **Method:** POST.
- **Supported automatic sync:** Codeforces (`user.status`, accepted submissions, per-day aggregation by user's timezone).
- **LeetCode:** uses `recentAcSubmissionList`; only records timestamped accepted submissions. If usable timestamps are not available, it does **not** fabricate activity and records a clear `last_sync_error`.
- **Other platforms:** marked as manual-only (`Automatic tracking is not available for this platform; use manual logging.`).
- Calls `recompute_user_streaks` for affected users after successful inserts.

## 8) Security / privacy notes

- Users never provide platform passwords; only public profile handles/URLs are stored.
- RLS is enabled on all app tables; policies restrict access to `auth.uid() = user_id`.
- The `certificates` storage bucket is private; object access is limited to the owner's folder (`<auth.uid()>/...`).
- Service role key is used only in server-side contexts (Edge Functions / cron SQL). Do not expose it in client env.
- Reminder dedupe is enforced by a unique partial index on `(user_id, notification_day)` for `type='reminder'`.
