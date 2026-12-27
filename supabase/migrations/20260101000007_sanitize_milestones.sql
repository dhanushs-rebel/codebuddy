CREATE OR REPLACE FUNCTION public.recompute_user_streaks(p_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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

  -- Sanitize: never keep milestones above the actual longest streak.
  select coalesce(array_agg(m order by m), '{}') into v_existing_milestones
  from unnest(v_existing_milestones) as m
  where m <= coalesce(v_longest_streak, 0);
  update public.streak_summaries
    set celebrated_milestones = v_existing_milestones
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
            when 7 then 'Amazing ? 7 days of consistency! Keep the momentum going.'
            when 30 then 'Incredible ? 30 days strong. Your discipline is paying off!'
            when 100 then 'Legendary ? 100 days! That is a milestone worth celebrating.'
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
$function$;
