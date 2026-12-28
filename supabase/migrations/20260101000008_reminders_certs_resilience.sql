-- Resilience upgrades:
-- 1) Pre-reminder LeetCode check tracking (checked ~1 minute before the user's local time).
-- 2) Push delivery retry state on notifications.
-- 3) Alternative database-backed certificate storage fallback when Storage is unavailable.

alter table public.reminder_preferences
  add column if not exists last_precheck_day date,
  add column if not exists last_precheck_at timestamptz;

alter table public.notifications
  add column if not exists push_sent_at timestamptz;

create table if not exists public.reminder_prechecks (
  user_id uuid not null references auth.users(id) on delete cascade,
  local_date date not null,
  checked_at timestamptz not null default now(),
  solved_today boolean not null default false,
  primary key (user_id, local_date)
);

grant all on public.reminder_prechecks to service_role;

alter table public.reminder_prechecks enable row level security;

alter table public.certificates
  add column if not exists storage_mode text not null default 'storage'
  check (storage_mode in ('storage', 'database'));

-- Fallback binary storage for certificates (base64-encoded compressed image/PDF).
-- Only the owning user can read/write rows, matching the private certificates bucket.
create table if not exists public.certificate_files (
  file_path text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  content_base64 text not null,
  file_type text not null,
  file_size bigint not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists certificate_files_user_idx on public.certificate_files (user_id);

grant all on public.certificate_files to service_role;
grant select, insert, update, delete on public.certificate_files to authenticated;

alter table public.certificate_files enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='certificate_files' and policyname='certificate_files_select_own') then
    create policy certificate_files_select_own on public.certificate_files
      for select using (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='certificate_files' and policyname='certificate_files_insert_own') then
    create policy certificate_files_insert_own on public.certificate_files
      for insert with check (auth.uid() = user_id and (storage.foldername(file_path))[1] = (auth.uid())::text);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='certificate_files' and policyname='certificate_files_update_own') then
    create policy certificate_files_update_own on public.certificate_files
      for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='certificate_files' and policyname='certificate_files_delete_own') then
    create policy certificate_files_delete_own on public.certificate_files
      for delete using (auth.uid() = user_id);
  end if;
end $$;

-- Explicit limits on the private certificates bucket so real phone photos are accepted
-- (up to 10 MB) while keeping clear MIME rules.
update storage.buckets
  set file_size_limit = 10485760,
      allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp']::text[]
  where id = 'certificates';
