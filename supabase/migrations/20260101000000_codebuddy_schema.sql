-- CodeBuddy Supabase schema
-- Extends a standard Supabase project (does NOT replace auth).
-- Safe to run on an existing project; uses IF NOT EXISTS / guarded DO blocks.
--
-- Timezone handling:
-- - coding_activities.solved_on is stored as the user's LOCAL calendar date.
-- - The client should compute solved_on in the user's timezone before insert.
-- - recompute_user_streaks() determines "today/yesterday" using the user's
--   timezone from reminder_preferences (fallback: profiles.timezone, then
--   'Asia/Kolkata') so streaks roll over at local midnight.
-- - notifications.notification_day defaults to UTC date for dedupe; the
--   reminder Edge Function sets notification_day explicitly to the user's
--   local date when inserting reminder notifications.
--
-- No email notifications are used/sent by this schema.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  theme text not null default 'light' check (theme in ('light', 'dark')),
  timezone text not null default 'Asia/Kolkata',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='profiles' and policyname='profiles_select_own') then
    create policy profiles_select_own on public.profiles for select using (auth.uid() = id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='profiles' and policyname='profiles_insert_own') then
    create policy profiles_insert_own on public.profiles for insert with check (auth.uid() = id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='profiles' and policyname='profiles_update_own') then
    create policy profiles_update_own on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='profiles' and policyname='profiles_delete_own') then
    create policy profiles_delete_own on public.profiles for delete using (auth.uid() = id);
  end if;
end $$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'display_name',
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      split_part(new.email, '@', 1)
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'on_auth_user_created') then
    create trigger on_auth_user_created
      after insert on auth.users
      for each row execute function public.handle_new_user();
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Connected platforms
-- ---------------------------------------------------------------------------
create table if not exists public.connected_platforms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform_key text not null,
  custom_name text,
  profile_handle text,
  profile_url text not null,
  tracking_mode text not null default 'manual' check (tracking_mode in ('manual', 'automatic')),
  last_synced_at timestamptz,
  last_sync_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists connected_platforms_user_platform_unique
  on public.connected_platforms (user_id, platform_key)
  where platform_key <> 'other';

create index if not exists connected_platforms_user_id_idx on public.connected_platforms (user_id);

alter table public.connected_platforms enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='connected_platforms' and policyname='connected_platforms_select_own') then
    create policy connected_platforms_select_own on public.connected_platforms for select using (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='connected_platforms' and policyname='connected_platforms_insert_own') then
    create policy connected_platforms_insert_own on public.connected_platforms for insert with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='connected_platforms' and policyname='connected_platforms_update_own') then
    create policy connected_platforms_update_own on public.connected_platforms for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='connected_platforms' and policyname='connected_platforms_delete_own') then
    create policy connected_platforms_delete_own on public.connected_platforms for delete using (auth.uid() = user_id);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Coding activities
-- ---------------------------------------------------------------------------
create table if not exists public.coding_activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform_id uuid references public.connected_platforms(id) on delete set null,
  platform_key text not null,
  solved_on date not null,
  problems_solved int not null default 1 check (problems_solved > 0 and problems_solved <= 100),
  title text,
  source text not null default 'manual' check (source in ('manual', 'automatic')),
  external_ref text,
  created_at timestamptz not null default now()
);

create index if not exists coding_activities_user_solved_on_idx on public.coding_activities (user_id, solved_on);
create unique index if not exists coding_activities_auto_external_ref_unique
  on public.coding_activities (user_id, source, external_ref)
  where source = 'automatic' and external_ref is not null;

alter table public.coding_activities enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='coding_activities' and policyname='coding_activities_select_own') then
    create policy coding_activities_select_own on public.coding_activities for select using (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='coding_activities' and policyname='coding_activities_insert_own') then
    create policy coding_activities_insert_own on public.coding_activities for insert with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='coding_activities' and policyname='coding_activities_update_own') then
    create policy coding_activities_update_own on public.coding_activities for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='coding_activities' and policyname='coding_activities_delete_own') then
    create policy coding_activities_delete_own on public.coding_activities for delete using (auth.uid() = user_id);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Streaks
-- ---------------------------------------------------------------------------
create table if not exists public.daily_streaks (
  user_id uuid not null references auth.users(id) on delete cascade,
  streak_date date not null,
  problems_solved int not null default 0,
  streak_length int not null default 0,
  primary key (user_id, streak_date)
);

alter table public.daily_streaks enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='daily_streaks' and policyname='daily_streaks_select_own') then
    create policy daily_streaks_select_own on public.daily_streaks for select using (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='daily_streaks' and policyname='daily_streaks_insert_own') then
    create policy daily_streaks_insert_own on public.daily_streaks for insert with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='daily_streaks' and policyname='daily_streaks_update_own') then
    create policy daily_streaks_update_own on public.daily_streaks for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='daily_streaks' and policyname='daily_streaks_delete_own') then
    create policy daily_streaks_delete_own on public.daily_streaks for delete using (auth.uid() = user_id);
  end if;
end $$;

create table if not exists public.streak_summaries (
  user_id uuid primary key references auth.users(id) on delete cascade,
  current_streak int not null default 0,
  longest_streak int not null default 0,
  previous_longest_streak int not null default 0,
  last_activity_date date,
  celebrated_milestones int[] not null default '{}',
  updated_at timestamptz not null default now()
);

alter table public.streak_summaries enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='streak_summaries' and policyname='streak_summaries_select_own') then
    create policy streak_summaries_select_own on public.streak_summaries for select using (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='streak_summaries' and policyname='streak_summaries_insert_own') then
    create policy streak_summaries_insert_own on public.streak_summaries for insert with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='streak_summaries' and policyname='streak_summaries_update_own') then
    create policy streak_summaries_update_own on public.streak_summaries for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='streak_summaries' and policyname='streak_summaries_delete_own') then
    create policy streak_summaries_delete_own on public.streak_summaries for delete using (auth.uid() = user_id);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Reminder preferences
-- ---------------------------------------------------------------------------
create table if not exists public.reminder_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default true,
  schedule_mode text not null default 'everyday' check (schedule_mode in ('everyday', 'weekdays')),
  weekdays int[] not null default '{}',
  reminder_time time not null default '20:30',
  timezone text not null default 'Asia/Kolkata',
  in_app_enabled boolean not null default true,
  push_enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint reminder_preferences_weekdays_valid check (
    coalesce(array_length(weekdays, 1), 0) = 0
    or (
      array_length(weekdays, 1) <= 7
      and weekdays <@ array[0,1,2,3,4,5,6]::int[]
    )
  )
);

alter table public.reminder_preferences enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='reminder_preferences' and policyname='reminder_preferences_select_own') then
    create policy reminder_preferences_select_own on public.reminder_preferences for select using (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='reminder_preferences' and policyname='reminder_preferences_insert_own') then
    create policy reminder_preferences_insert_own on public.reminder_preferences for insert with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='reminder_preferences' and policyname='reminder_preferences_update_own') then
    create policy reminder_preferences_update_own on public.reminder_preferences for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='reminder_preferences' and policyname='reminder_preferences_delete_own') then
    create policy reminder_preferences_delete_own on public.reminder_preferences for delete using (auth.uid() = user_id);
  end if;
end $$;

create or replace function public.handle_new_profile_defaults()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.reminder_preferences (user_id, timezone)
  values (new.id, coalesce(new.timezone, 'Asia/Kolkata'))
  on conflict (user_id) do nothing;

  insert into public.streak_summaries (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'on_profile_created_defaults') then
    create trigger on_profile_created_defaults
      after insert on public.profiles
      for each row execute function public.handle_new_profile_defaults();
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Push subscriptions
-- ---------------------------------------------------------------------------
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  last_error text
);

create index if not exists push_subscriptions_user_id_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='push_subscriptions' and policyname='push_subscriptions_select_own') then
    create policy push_subscriptions_select_own on public.push_subscriptions for select using (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='push_subscriptions' and policyname='push_subscriptions_insert_own') then
    create policy push_subscriptions_insert_own on public.push_subscriptions for insert with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='push_subscriptions' and policyname='push_subscriptions_update_own') then
    create policy push_subscriptions_update_own on public.push_subscriptions for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='push_subscriptions' and policyname='push_subscriptions_delete_own') then
    create policy push_subscriptions_delete_own on public.push_subscriptions for delete using (auth.uid() = user_id);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  message text not null,
  type text not null default 'info' check (type in ('reminder', 'milestone', 'test', 'info')),
  channel text not null default 'in_app' check (channel in ('in_app', 'push', 'both')),
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  notification_day date not null default ((now() at time zone 'UTC')::date)
);

create index if not exists notifications_user_created_idx on public.notifications (user_id, created_at desc);
create unique index if not exists notifications_daily_reminder_unique
  on public.notifications (user_id, notification_day)
  where type = 'reminder';

alter table public.notifications enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='notifications' and policyname='notifications_select_own') then
    create policy notifications_select_own on public.notifications for select using (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='notifications' and policyname='notifications_insert_own') then
    create policy notifications_insert_own on public.notifications for insert with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='notifications' and policyname='notifications_update_own') then
    create policy notifications_update_own on public.notifications for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='notifications' and policyname='notifications_delete_own') then
    create policy notifications_delete_own on public.notifications for delete using (auth.uid() = user_id);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Certificates
-- ---------------------------------------------------------------------------
create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  issuing_organization text not null,
  issue_date date,
  description text,
  file_path text not null,
  file_name text not null,
  file_type text not null,
  file_size bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists certificates_user_created_idx on public.certificates (user_id, created_at desc);

alter table public.certificates enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='certificates' and policyname='certificates_select_own') then
    create policy certificates_select_own on public.certificates for select using (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='certificates' and policyname='certificates_insert_own') then
    create policy certificates_insert_own on public.certificates for insert with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='certificates' and policyname='certificates_update_own') then
    create policy certificates_update_own on public.certificates for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='certificates' and policyname='certificates_delete_own') then
    create policy certificates_delete_own on public.certificates for delete using (auth.uid() = user_id);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Storage: private certificates bucket (path convention: <auth.uid()>/<filename>)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('certificates', 'certificates', false)
on conflict (id) do nothing;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='certificates_objects_select_own') then
    create policy certificates_objects_select_own
      on storage.objects for select
      using (
        bucket_id = 'certificates'
        and (storage.foldername(name))[1] = auth.uid()::text
      );
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='certificates_objects_insert_own') then
    create policy certificates_objects_insert_own
      on storage.objects for insert
      with check (
        bucket_id = 'certificates'
        and (storage.foldername(name))[1] = auth.uid()::text
      );
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='certificates_objects_update_own') then
    create policy certificates_objects_update_own
      on storage.objects for update
      using (
        bucket_id = 'certificates'
        and (storage.foldername(name))[1] = auth.uid()::text
      )
      with check (
        bucket_id = 'certificates'
        and (storage.foldername(name))[1] = auth.uid()::text
      );
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='certificates_objects_delete_own') then
    create policy certificates_objects_delete_own
      on storage.objects for delete
      using (
        bucket_id = 'certificates'
        and (storage.foldername(name))[1] = auth.uid()::text
      );
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Storage: public avatar bucket (path convention: <auth.uid()>/avatar-<ts>.<ext>)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='avatars_objects_select_public') then
    create policy avatars_objects_select_public on storage.objects for select using (bucket_id = 'avatars');
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='avatars_objects_insert_own') then
    create policy avatars_objects_insert_own on storage.objects for insert
      with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='avatars_objects_update_own') then
    create policy avatars_objects_update_own on storage.objects for update
      using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
      with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='avatars_objects_delete_own') then
    create policy avatars_objects_delete_own on storage.objects for delete
      using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Streak recomputation
-- ---------------------------------------------------------------------------
create or replace function public.recompute_user_streaks(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tz text := 'Asia/Kolkata';
  v_today date;
  v_yesterday date;
  v_last_activity date;
  v_current_streak int := 0;
  v_longest_streak int := 0;
  v_previous_longest_streak int := 0;
  v_last_streak_len int := 0;
  v_milestone int;
  v_milestones int[] := array[7, 30, 100];
  v_existing_milestones int[] := '{}';
begin
  if p_user_id is null then
    return;
  end if;

  select coalesce(rp.timezone, p.timezone, 'Asia/Kolkata')
    into v_tz
  from public.profiles p
  left join public.reminder_preferences rp on rp.user_id = p.id
  where p.id = p_user_id;

  if v_tz is null or btrim(v_tz) = '' then
    v_tz := 'Asia/Kolkata';
  end if;

  v_today := (now() at time zone v_tz)::date;
  v_yesterday := (v_today - interval '1 day')::date;

  -- Replace daily streak rows for this user (idempotent rebuild).
  delete from public.daily_streaks where user_id = p_user_id;

  with day_totals as (
    select solved_on as streak_date, sum(problems_solved)::int as problems_solved
    from public.coding_activities
    where user_id = p_user_id
    group by solved_on
  ),
  ordered as (
    select
      streak_date,
      problems_solved,
      case
        when lag(streak_date) over (order by streak_date) = (streak_date - interval '1 day')::date then 0
        else 1
      end as is_break
    from day_totals
  ),
  grp as (
    select
      streak_date,
      problems_solved,
      sum(is_break) over (order by streak_date rows unbounded preceding) as grp_id
    from ordered
  ),
  numbered as (
    select
      streak_date,
      problems_solved,
      grp_id,
      row_number() over (partition by grp_id order by streak_date)::int as streak_length
    from grp
  )
  insert into public.daily_streaks (user_id, streak_date, problems_solved, streak_length)
  select p_user_id, streak_date, problems_solved, streak_length
  from numbered
  order by streak_date;

  select max(streak_date), coalesce(max(streak_length), 0)
    into v_last_activity, v_longest_streak
  from public.daily_streaks
  where user_id = p_user_id;

  if v_last_activity is null then
    v_current_streak := 0;
    v_longest_streak := 0;
    v_previous_longest_streak := 0;
  else
    if v_last_activity = v_today or v_last_activity = v_yesterday then
      select streak_length into v_current_streak
      from public.daily_streaks
      where user_id = p_user_id and streak_date = v_last_activity;
    else
      v_current_streak := 0;
    end if;

    -- Previous longest = max length of any streak segment that ended before the
    -- segment containing the last activity date (i.e. not the current/last segment).
    select coalesce(max(seg.len), 0) into v_previous_longest_streak
    from (
      with day_totals as (
        select solved_on as streak_date
        from public.coding_activities
        where user_id = p_user_id
        group by solved_on
      ),
      ordered as (
        select
          streak_date,
          case
            when lag(streak_date) over (order by streak_date) = (streak_date - interval '1 day')::date then 0
            else 1
          end as is_break
        from day_totals
      ),
      grp as (
        select streak_date, sum(is_break) over (order by streak_date rows unbounded preceding) as grp_id
        from ordered
      ),
      seg as (
        select grp_id, max(streak_date) as end_date, count(*)::int as len
        from grp
        group by grp_id
      )
      select len
      from seg
      where end_date < v_last_activity
    ) seg;

    -- If current run is still the record-holder in progress, keep previous as
    -- the best completed/other streak before this segment.
    if v_previous_longest_streak is null then
      v_previous_longest_streak := 0;
    end if;
  end if;

  insert into public.streak_summaries (user_id, current_streak, longest_streak, previous_longest_streak, last_activity_date, updated_at)
  values (p_user_id, coalesce(v_current_streak, 0), coalesce(v_longest_streak, 0), coalesce(v_previous_longest_streak, 0), v_last_activity, now())
  on conflict (user_id) do update
    set current_streak = excluded.current_streak,
        longest_streak = excluded.longest_streak,
        previous_longest_streak = excluded.previous_longest_streak,
        last_activity_date = excluded.last_activity_date,
        updated_at = now();

  -- Milestone celebrations (7/30/100). Append once; insert a positive in-app notification.
  select coalesce(celebrated_milestones, '{}') into v_existing_milestones
  from public.streak_summaries
  where user_id = p_user_id;

  foreach v_milestone in array v_milestones loop
    if coalesce(v_longest_streak, 0) >= v_milestone and not (v_existing_milestones @> array[v_milestone]) then
      update public.streak_summaries
        set celebrated_milestones = array_append(coalesce(celebrated_milestones, '{}'), v_milestone),
            updated_at = now()
      where user_id = p_user_id;
      v_existing_milestones := array_append(v_existing_milestones, v_milestone);

      if not exists (
        select 1 from public.notifications n
        where n.user_id = p_user_id
          and n.type = 'milestone'
          and n.title = ('Milestone reached: ' || v_milestone || '-day streak!')
      ) then
        insert into public.notifications (user_id, title, message, type, channel, notification_day)
        values (
          p_user_id,
          'Milestone reached: ' || v_milestone || '-day streak!',
          case v_milestone
            when 7 then 'Amazing — 7 days of consistency! Keep the momentum going.'
            when 30 then 'Incredible — 30 days strong. Your discipline is paying off!'
            when 100 then 'Legendary — 100 days! That is a milestone worth celebrating.'
            else 'Great work on your coding streak milestone!'
          end,
          'milestone',
          'in_app',
          v_today
        );
      end if;
    end if;
  end loop;
end;
$$;

grant execute on function public.recompute_user_streaks(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Manual logging RPC (verifies ownership, inserts activity, recomputes streaks)
-- ---------------------------------------------------------------------------
create or replace function public.log_coding_activity(
  p_platform_id uuid,
  p_solved_on date,
  p_problems_solved int default 1,
  p_title text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_platform_key text;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select platform_key into v_platform_key
  from public.connected_platforms
  where id = p_platform_id and user_id = v_uid;

  if v_platform_key is null then
    raise exception 'Connected platform not found for this user';
  end if;

  insert into public.coding_activities (
    user_id, platform_id, platform_key, solved_on, problems_solved, title, source
  ) values (
    v_uid, p_platform_id, v_platform_key, p_solved_on, coalesce(p_problems_solved, 1), p_title, 'manual'
  )
  returning id into v_id;

  perform public.recompute_user_streaks(v_uid);
  return v_id;
end;
$$;

grant execute on function public.log_coding_activity(uuid, date, int, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Trigger: recompute streaks when activities change.
-- NOTE: recompute_user_streaks() only writes daily_streaks and streak_summaries,
-- so this trigger does not recurse.
-- ---------------------------------------------------------------------------
create or replace function public.handle_coding_activity_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.recompute_user_streaks(coalesce(new.user_id, old.user_id));
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'on_coding_activity_change') then
    create trigger on_coding_activity_change
      after insert or update or delete on public.coding_activities
      for each row execute function public.handle_coding_activity_change();
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Realtime publication for notifications
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
    ) then
      alter publication supabase_realtime add table public.notifications;
    end if;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- updated_at helper (optional, used by tables that have updated_at)
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'set_profiles_updated_at') then
    create trigger set_profiles_updated_at before update on public.profiles
      for each row execute function public.set_updated_at();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'set_connected_platforms_updated_at') then
    create trigger set_connected_platforms_updated_at before update on public.connected_platforms
      for each row execute function public.set_updated_at();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'set_reminder_preferences_updated_at') then
    create trigger set_reminder_preferences_updated_at before update on public.reminder_preferences
      for each row execute function public.set_updated_at();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'set_certificates_updated_at') then
    create trigger set_certificates_updated_at before update on public.certificates
      for each row execute function public.set_updated_at();
  end if;
end $$;

-- Backfill defaults for existing profiles (safe no-op if rows exist)
insert into public.reminder_preferences (user_id, timezone)
select p.id, coalesce(p.timezone, 'Asia/Kolkata')
from public.profiles p
on conflict (user_id) do nothing;

insert into public.streak_summaries (user_id)
select p.id from public.profiles p
on conflict (user_id) do nothing;
