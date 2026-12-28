import { useCallback, useEffect, useRef, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowRight, Award, BellRing, BookOpen, CheckCircle2, Circle, Flame, Plus, Trophy } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { requireSupabase } from '../lib/supabase';
import { useAutoSync } from '../lib/sync';
import { addDays, formatTime12h, localDate, WEEKDAYS } from '../lib/date';
import { CELEBRATION_MESSAGES, motivationalMessage } from '../lib/streaks';
import { getPlatform } from '../lib/platforms';
import type { ConnectedPlatform, DashboardData, ReminderPreferences, StreakSummary } from '../lib/types';
import { Badge, Button, EmptyState, Sheet, SectionTitle, SketchDivider, Spinner, StickyNote, useToast } from '../components/ui';
import type { PageId } from '../components/Layout';

export function Dashboard({ onNavigate }: { onNavigate: (p: PageId) => void }) {
  const { user, profile } = useAuth();
  const { notifications } = useNotifications();
  const { toast } = useToast();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [logging, setLogging] = useState(false);
  const [newMilestone, setNewMilestone] = useState<number | null>(null);
  const seenMilestones = useRef<number[]>(readSeenMilestones());

  const tz = profile?.timezone ?? 'Asia/Kolkata';
  const today = localDate(new Date(), tz);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true); setError('');
    try {
      const sb = requireSupabase();
      const [summaryRes, activitiesRes, certsRes, platformsRes, prefsRes] = await Promise.all([
        sb.from('streak_summaries').select('*').eq('user_id', user.id).maybeSingle(),
        sb.from('coding_activities').select('solved_on, problems_solved, platform_id, platform_key, source').eq('user_id', user.id).gte('solved_on', addDays(today, -6)).lte('solved_on', today),
        sb.from('certificates').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
        sb.from('connected_platforms').select('*').eq('user_id', user.id).order('created_at', { ascending: true }),
        sb.from('reminder_preferences').select('*').eq('user_id', user.id).maybeSingle(),
      ]);
      for (const r of [summaryRes, activitiesRes, certsRes, platformsRes, prefsRes]) if (r.error) throw r.error;

      const platforms = (platformsRes.data ?? []) as ConnectedPlatform[];
      const calendarByDate = new Map<string, number>();
      const byPlatformToday: Record<string, number> = {};
      let hasOfficialCalendar = false;
      for (const p of platforms) {
        const cal = p.verified_calendar;
        if (!cal || typeof cal !== 'object') continue;
        hasOfficialCalendar = true;
        for (const [day, rawCount] of Object.entries(cal)) {
          const n = Number(rawCount);
          if (!Number.isFinite(n) || n <= 0) continue;
          const count = Math.trunc(n);
          calendarByDate.set(day, (calendarByDate.get(day) ?? 0) + count);
          if (day === today) byPlatformToday[p.id] = (byPlatformToday[p.id] ?? 0) + count;
        }
      }

      const byDate = new Map<string, number>();
      for (const row of (activitiesRes.data ?? [])) {
        const count = Number(row.problems_solved);
        // LeetCode automatic activity rows are active-day markers (1 each); the real
        // per-day submission counts come from verified_calendar, so skip them here.
        if (hasOfficialCalendar && row.source === 'automatic' && row.platform_key === 'leetcode') continue;
        byDate.set(row.solved_on, (byDate.get(row.solved_on) ?? 0) + count);
        if (row.solved_on === today) {
          const key = row.platform_id ?? row.platform_key;
          byPlatformToday[key] = (byPlatformToday[key] ?? 0) + count;
        }
      }

      // Rolling 7-day window: oldest on the left, today at the last (rightmost) place.
      // Day labels are derived from each date, so Sun/Mon shift left as days change.
      const weeklyActivity = Array.from({ length: 7 }, (_, i) => {
        const d = addDays(today, i - 6);
        return {
          date: d,
          label: WEEKDAYS[new Date(`${d}T12:00:00Z`).getUTCDay()].short,
          solved: (calendarByDate.get(d) ?? 0) + (byDate.get(d) ?? 0),
        };
      });

      const summary = (summaryRes.data as StreakSummary | null) ?? null;
      const achieved = summary?.celebrated_milestones ?? [];
      const fresh = achieved.filter((m) => !seenMilestones.current.includes(m));
      if (fresh.length) {
        setNewMilestone(Math.max(...fresh));
        seenMilestones.current = achieved;
        localStorage.setItem('codebuddy-seen-milestones', JSON.stringify(achieved));
      }
      setData({
        summary,
        weeklyActivity,
        todaySolved: (calendarByDate.get(today) ?? 0) + (byDate.get(today) ?? 0),
        todaySubmissions: calendarByDate.get(today) ?? 0,
        todayByPlatform: byPlatformToday,
        totalCertificates: certsRes.count ?? 0,
        connectedPlatforms: platforms,
        recentNotifications: notifications.slice(0, 4),
        reminderPreferences: (prefsRes.data as ReminderPreferences | null) ?? null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your dashboard.');
    } finally {
      setLoading(false);
    }
  }, [user, today, notifications]);

  useEffect(() => { void load(); }, [load]);
  useAutoSync(load, ['leetcode']);

  const quickLogToday = async () => {
    if (!data?.connectedPlatforms.length) {
      toast('Connect at least one coding platform first.', 'info');
      onNavigate('platforms');
      return;
    }
    setLogging(true);
    try {
      const { error } = await requireSupabase().rpc('log_coding_activity', {
        p_platform_id: data.connectedPlatforms[0].id,
        p_solved_on: today,
        p_problems_solved: 1,
        p_title: 'Logged from dashboard',
      });
      if (error) throw error;
      toast('Today’s coding activity recorded. Nice work!', 'success');
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not log activity.', 'error');
    } finally {
      setLogging(false);
    }
  };

  if (loading) return <Spinner label="Opening your coding notebook…" />;
  if (error) return <Sheet><p className="text-pencil-red text-sm">{error}</p><Button className="mt-3" onClick={() => void load()}>Retry</Button></Sheet>;

  const summary = data?.summary;
  const prefs = data?.reminderPreferences;
  const streak = summary?.current_streak ?? 0;
  const firstName = profile?.display_name?.split(' ')[0] || user?.email?.split('@')[0] || 'there';
  const missedYesterday = Boolean(summary?.last_activity_date && summary.last_activity_date < addDays(today, -1) && streak === 0);

  return (
    <div className="space-y-6 animate-floatIn">
      {/* Welcome */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-ink-faint mb-1">{new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())}</p>
          <h1 className="font-hand text-4xl sm:text-5xl leading-none">Hello, <span className="hand-underline">{firstName}</span> ✎</h1>
          <p className="text-sm text-ink-soft dark:text-night-ink/70 mt-2">Here’s how your coding journey is shaping up.</p>
        </div>
        <Button onClick={quickLogToday} disabled={logging}>
          <CheckCircle2 className="w-4 h-4" /> {logging ? 'Saving…' : data?.todaySolved ? 'Log another solve' : "Log today's solve"}
        </Button>
      </div>

      {/* Top stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Sheet pad={false} className="p-4 sm:p-5 notebook-sheet-pad">
          <div className="flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-wider text-ink-faint">Current streak</span><Flame className="w-4 h-4 text-pencil-yellow" /></div>
          <p className="font-hand text-5xl leading-none mt-2">{streak}<span className="text-xl ml-1">days</span></p>
          <p className="text-[11px] text-ink-faint mt-1">{data?.todaySolved ? 'Today completed ✓' : 'One solve keeps it alive'}</p>
        </Sheet>
        <Sheet pad={false} className="p-4 sm:p-5 notebook-sheet-pad">
          <div className="flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-wider text-ink-faint">Longest streak</span><Trophy className="w-4 h-4 text-pencil-purple" /></div>
          <p className="font-hand text-5xl leading-none mt-2">{summary?.longest_streak ?? 0}<span className="text-xl ml-1">days</span></p>
          <p className="text-[11px] text-ink-faint mt-1">Previous best: {summary?.previous_longest_streak ?? 0} days</p>
        </Sheet>
        <Sheet pad={false} className="p-4 sm:p-5 notebook-sheet-pad">
          <div className="flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-wider text-ink-faint">Certificates</span><Award className="w-4 h-4 text-pencil-blue" /></div>
          <p className="font-hand text-5xl leading-none mt-2">{data?.totalCertificates ?? 0}</p>
          <button onClick={() => onNavigate('certificates')} className="text-[11px] text-pencil-blue font-semibold mt-1 hover:underline">Open vault →</button>
        </Sheet>
        <Sheet pad={false} className="p-4 sm:p-5 notebook-sheet-pad">
          <div className="flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-wider text-ink-faint">Today’s status</span>{data?.todaySolved ? <CheckCircle2 className="w-4 h-4 text-pencil-green" /> : <Circle className="w-4 h-4 text-ink-faint" />}</div>
          <p className="font-hand text-3xl leading-tight mt-3">{data?.todaySolved ? 'Solved!' : 'Not yet'}</p>
          <p className="text-[11px] text-ink-faint mt-1">{data?.todaySolved ? (
            <>
              {data.todaySubmissions > 0 && <>{data.todaySubmissions} LeetCode submission{data.todaySubmissions > 1 ? 's' : ''}</>}
              {data.todaySubmissions > 0 && data.todaySolved > data.todaySubmissions && ' + '}
              {data.todaySolved > data.todaySubmissions && <>{data.todaySolved - data.todaySubmissions} logged solve{data.todaySolved - data.todaySubmissions > 1 ? 's' : ''}</>}
            </>
          ) : 'Your notebook is waiting'}</p>
        </Sheet>
      </div>

      {/* Milestone achievement badges + celebration */}
      {(newMilestone || (summary?.celebrated_milestones?.length ?? 0) > 0) && (
        <Sheet className="!pl-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-hand text-2xl leading-none">Notebook achievement badges</h3>
              <p className="text-xs text-ink-faint mt-1">Earned through real coding consistency</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {[7, 30, 100].map((days) => {
                const earned = summary?.celebrated_milestones?.includes(days);
                return (
                  <span key={days} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold ${earned ? 'bg-pencil-yellow/55 dark:bg-pencil-yellow/20 border-pencil-yellow text-[#6b581b] dark:text-[#f2df9a] shadow-sm' : 'border-ink/12 dark:border-night-ink/12 text-ink-faint opacity-60'}`}>
                    <Trophy className="w-3.5 h-3.5" /> {days}-day streak
                  </span>
                );
              })}
            </div>
          </div>
          {newMilestone && (
            <div className="relative mt-4 rounded-xl border border-pencil-yellow/70 bg-pencil-yellow/25 dark:bg-pencil-yellow/10 px-4 py-3 overflow-hidden animate-pop">
              <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                {Array.from({ length: 12 }, (_, i) => (
                  <span key={i} className="confetti-dot absolute rounded-full" style={{ left: `${8 + i * 7.5}%`, top: '65%', width: 7, height: 7, background: ['#3d6ea8', '#6f5a9e', '#e09b2d', '#4a8a6b'][i % 4], animationDelay: `${i * 60}ms` }} />
                ))}
              </div>
              <p className="font-hand text-2xl leading-tight">🎉 {newMilestone}-day milestone unlocked!</p>
              <p className="text-xs text-ink-soft dark:text-night-ink/75 mt-0.5">{CELEBRATION_MESSAGES[newMilestone]}</p>
              <button onClick={() => setNewMilestone(null)} className="text-[11px] font-semibold text-pencil-blue mt-2 hover:underline">Dismiss</button>
            </div>
          )}
        </Sheet>
      )}

      {/* Middle: chart + platforms */}
      <div className="grid lg:grid-cols-[1.35fr_1fr] gap-4 sm:gap-5">
        <Sheet>
          <SectionTitle title="Weekly coding activity" subtitle="Last 7 days including today · your timezone" action={<Badge color="blue">Today on the right</Badge>} />
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.weeklyActivity ?? []} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 4" vertical={false} stroke="rgba(120,118,108,0.22)" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: 'currentColor' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'currentColor' }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(61,110,168,0.07)' }}
                  contentStyle={{ background: 'var(--paper-sheet)', border: '1px solid rgba(120,118,108,0.25)', borderRadius: 10, fontSize: 12 }}
                  labelFormatter={(_label, payload) => {
                    const row = payload?.[0]?.payload as { date?: string; label?: string } | undefined;
                    return row?.date ? `${row.label} · ${row.date}${row.date === today ? ' (today)' : ''}` : String(_label ?? '');
                  }}
                />
                <Bar dataKey="solved" name="Submissions / solves" fill="#3d6ea8" radius={[6, 6, 2, 2]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[11px] text-ink-faint mt-2">Exact daily submission counts from LeetCode’s official calendar plus your logged solves — no estimates.</p>
        </Sheet>

        <Sheet>
          <SectionTitle title="My coding platforms" action={<Button variant="outline" className="text-xs px-3 py-1.5" onClick={() => onNavigate('platforms')}><Plus className="w-3.5 h-3.5" /> Manage</Button>} />
          {!data?.connectedPlatforms.length ? (
            <EmptyState icon={<Code2Icon />} title="No platforms yet" text="Connect the platforms you actually use to start tracking your progress." action={<Button onClick={() => onNavigate('platforms')}>Add platform</Button>} />
          ) : (
            <ul className="space-y-2.5">
              {data.connectedPlatforms.map((p) => {
                const def = getPlatform(p.platform_key);
                const todayCount = data.todayByPlatform[p.id] ?? data.todayByPlatform[p.platform_key] ?? 0;
                return (
                  <li key={p.id} className="flex items-center gap-3 rounded-xl border border-ink/12 dark:border-night-ink/12 p-3">
                    <img src={def?.logo ?? '/logos/other.svg'} alt="" className="w-9 h-9 rounded-lg shrink-0 border border-ink/10 bg-white" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate">{p.custom_name || def?.name || p.platform_key}</p>
                      <p className="text-[11px] text-ink-faint">
                        {p.verified_total_solved != null ? `${p.verified_total_solved} solved total` : p.tracking_mode === 'automatic' ? 'Automatic tracking' : 'Manual tracking'}
                        {' · '}
                        <span className={todayCount > 0 ? 'text-pencil-green font-semibold' : ''}>
                          {todayCount > 0 ? `Today: ${todayCount} solved ✓` : 'Today: not solved'}
                        </span>
                      </p>
                    </div>
                    <Badge color={p.tracking_mode === 'automatic' ? 'green' : 'neutral'}>{p.tracking_mode}</Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </Sheet>
      </div>

      <SketchDivider />

      {/* Bottom */}
      <div className="grid md:grid-cols-3 gap-4 sm:gap-5">
        <Sheet>
          <SectionTitle title="Reminder schedule" />
          {prefs ? (
            <div className="space-y-2 text-sm">
              <p className="flex items-center gap-2"><BellRing className="w-4 h-4 text-pencil-blue" />
                {prefs.enabled ? `${prefs.schedule_mode === 'everyday' ? 'Every day' : prefs.weekdays.map((w) => WEEKDAYS[w]?.short).join(', ')} at ${formatTime12h(prefs.reminder_time)}` : 'Reminders paused'}
              </p>
              <p className="text-xs text-ink-faint">Timezone: {prefs.timezone}</p>
              <p className="text-xs text-ink-faint">In-app: {prefs.in_app_enabled ? 'On' : 'Off'} · Browser push: {prefs.push_enabled ? 'On' : 'Off'}</p>
            </div>
          ) : <p className="text-sm text-ink-faint">Default schedule: Every day at 8:30 PM (Asia/Kolkata).</p>}
          <Button variant="outline" className="mt-4 text-xs" onClick={() => onNavigate('reminders')}>Adjust schedule <ArrowRight className="w-3.5 h-3.5" /></Button>
        </Sheet>

        <Sheet>
          <SectionTitle title="Quick pages" />
          <div className="space-y-2">
            <button onClick={() => onNavigate('basics')} className="w-full flex items-center gap-3 rounded-xl border border-ink/12 dark:border-night-ink/12 p-3 hover:border-pencil-purple/50 transition-colors text-left">
              <BookOpen className="w-5 h-5 text-pencil-purple" />
              <div><p className="text-sm font-semibold">Coding Basics</p><p className="text-[11px] text-ink-faint">5 languages · methods & examples</p></div>
            </button>
            <button onClick={() => onNavigate('certificates')} className="w-full flex items-center gap-3 rounded-xl border border-ink/12 dark:border-night-ink/12 p-3 hover:border-pencil-blue/50 transition-colors text-left">
              <Award className="w-5 h-5 text-pencil-blue" />
              <div><p className="text-sm font-semibold">My Certificates</p><p className="text-[11px] text-ink-faint">{data?.totalCertificates ?? 0} saved in your vault</p></div>
            </button>
          </div>
        </Sheet>

        <div className="space-y-4">
          <StickyNote>{motivationalMessage(streak, missedYesterday)}</StickyNote>
          <Sheet pad={false} className="p-4 notebook-sheet-pad">
            <SectionTitle title="Recent alerts" action={<button onClick={() => onNavigate('reminders')} className="text-xs text-pencil-blue font-semibold">Settings →</button>} />
            {notifications.length === 0 ? (
              <p className="text-xs text-ink-faint py-3">No alerts yet. Your reminders and milestones will show up here.</p>
            ) : (
              <ul className="space-y-2.5">
                {notifications.slice(0, 3).map((n) => (
                  <li key={n.id} className="text-xs border-l-2 border-pencil-yellow pl-2.5">
                    <p className="font-semibold">{n.title}</p>
                    <p className="text-ink-faint line-clamp-2">{n.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </Sheet>
        </div>
      </div>
    </div>
  );
}

function readSeenMilestones(): number[] {
  try {
    const raw = localStorage.getItem('codebuddy-seen-milestones');
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((n): n is number => typeof n === 'number') : [];
  } catch { return []; }
}

function Code2Icon() { return <span className="font-mono text-3xl">&lt;/&gt;</span>; }
