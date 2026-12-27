-- CodeBuddy table privileges
-- RLS restricts every row to auth.uid(); PostgREST/Edge Functions still need
-- table-level SELECT/INSERT/UPDATE/DELETE grants for authenticated and service_role.

grant usage on schema public to authenticated, service_role;

grant select, insert, update, delete on
  public.profiles,
  public.connected_platforms,
  public.coding_activities,
  public.daily_streaks,
  public.streak_summaries,
  public.reminder_preferences,
  public.push_subscriptions,
  public.notifications,
  public.certificates
to authenticated, service_role;

-- Anon may attempt SELECT, but RLS policies require auth.uid() so no rows are exposed.
grant select on
  public.profiles,
  public.connected_platforms,
  public.coding_activities,
  public.daily_streaks,
  public.streak_summaries,
  public.reminder_preferences,
  public.push_subscriptions,
  public.notifications,
  public.certificates
to anon;

grant execute on function
  public.recompute_user_streaks(uuid),
  public.log_coding_activity(uuid, date, int, text),
  public.handle_new_user()
to authenticated, service_role;
