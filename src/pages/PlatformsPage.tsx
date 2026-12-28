import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Circle, ExternalLink, Link2, Plus, RefreshCw, Search, Trash2, Wrench } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { requireSupabase } from '../lib/supabase';
import { useAutoSync } from '../lib/sync';
import { PLATFORMS, getPlatform, type PlatformDefinition } from '../lib/platforms';
import { localDate } from '../lib/date';
import type { CodingActivity, ConnectedPlatform } from '../lib/types';
import { Badge, Button, EmptyState, Field, Modal, SectionTitle, Sheet, SketchDivider, Spinner, TextInput, useToast } from '../components/ui';

export function PlatformsPage() {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const tz = profile?.timezone ?? 'Asia/Kolkata';
  const [platforms, setPlatforms] = useState<ConnectedPlatform[]>([]);
  const [activities, setActivities] = useState<CodingActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<PlatformDefinition | null>(null);
  const [customName, setCustomName] = useState('');
  const [profileUrl, setProfileUrl] = useState('');
  const [handle, setHandle] = useState('');
  const [saving, setSaving] = useState(false);
  const [logTarget, setLogTarget] = useState<ConnectedPlatform | null>(null);
  const [logCount, setLogCount] = useState(1);
  const [logDate, setLogDate] = useState(localDate(new Date(), tz));
  const [logTitle, setLogTitle] = useState('');
  const [syncingId, setSyncingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const sb = requireSupabase();
      const [pRes, aRes] = await Promise.all([
        sb.from('connected_platforms').select('*').eq('user_id', user.id).order('created_at', { ascending: true }),
        sb.from('coding_activities').select('*').eq('user_id', user.id).order('solved_on', { ascending: false }),
      ]);
      if (pRes.error) throw pRes.error;
      if (aRes.error) throw aRes.error;
      setPlatforms((pRes.data ?? []) as ConnectedPlatform[]);
      setActivities((aRes.data ?? []) as CodingActivity[]);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not load platforms.', 'error');
    } finally { setLoading(false); }
  }, [user, toast]);

  useEffect(() => { void load(); }, [load]);
  useAutoSync(load, ['leetcode']);

  const openPicker = () => { setSearch(''); setPickerOpen(true); };

  const choosePlatform = (def: PlatformDefinition) => {
    setPickerOpen(false);
    setSelected(def);
    setCustomName(def.key === 'other' ? '' : def.name);
    setProfileUrl(def.url);
    setHandle('');
  };

  const connect = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected || !user) return;
    if (selected.key === 'other' && !/^https?:\/\//i.test(profileUrl.trim())) {
      toast('Enter a full URL starting with https://', 'error');
      return;
    }
    setSaving(true);
    try {
      const cleanUrl = profileUrl.trim() || selected.url;
      let cleanHandle = handle.trim().replace(/^@/, '');
      if (!cleanHandle && cleanUrl) {
        const match =
          cleanUrl.match(/codechef\.com\/users\/([^/?#]+)/i) ??
          cleanUrl.match(/geeksforgeeks\.org\/(?:profile|user)\/([^/?#]+)/i) ??
          cleanUrl.match(/leetcode\.com\/(?:u\/)?([^/?#]+)/i) ??
          cleanUrl.match(/codeforces\.com\/profile\/([^/?#]+)/i);
        if (match?.[1] && !['users', 'profile', 'user', 'u'].includes(match[1].toLowerCase())) {
          cleanHandle = match[1];
        }
      }
      const automatic = selected.automatic && cleanHandle.length > 0;
      const { data: inserted, error } = await requireSupabase().from('connected_platforms').insert({
        user_id: user.id,
        platform_key: selected.key,
        custom_name: selected.key === 'other' ? customName.trim() : selected.name,
        profile_handle: cleanHandle || null,
        profile_url: cleanUrl,
        tracking_mode: automatic ? 'automatic' : 'manual',
      }).select('id').single();
      if (error) {
        if (error.code === '23505') throw new Error('This platform is already connected. Manage it below.');
        throw error;
      }
      toast(`${selected.key === 'other' ? customName.trim() : selected.name} connected`, 'success');
      setSelected(null);
      await load();
      if (automatic && inserted?.id) void triggerSync(inserted.id);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not connect platform.', 'error');
    } finally { setSaving(false); }
  };

  const removePlatform = async (p: ConnectedPlatform) => {
    if (!window.confirm(`Remove ${p.custom_name || getPlatform(p.platform_key)?.name || p.platform_key}? Its activity history stays in your streak record.`)) return;
    const { error } = await requireSupabase().from('connected_platforms').delete().eq('id', p.id).eq('user_id', user?.id ?? '');
    if (error) { toast(error.message, 'error'); return; }
    toast('Platform removed', 'success');
    await load();
  };

  const logActivity = async (e: FormEvent) => {
    e.preventDefault();
    if (!logTarget) return;
    setSaving(true);
    try {
      const { error } = await requireSupabase().rpc('log_coding_activity', {
        p_platform_id: logTarget.id,
        p_solved_on: logDate,
        p_problems_solved: Number(logCount),
        p_title: logTitle.trim() || null,
      });
      if (error) throw error;
      toast('Progress logged — your streak is up to date!', 'success');
      setLogTarget(null); setLogTitle(''); setLogCount(1);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not log progress.', 'error');
    } finally { setSaving(false); }
  };

  const triggerSync = async (platformId?: string) => {
    setSyncingId(platformId ?? 'all');
    try {
      const sb = requireSupabase();
      const { data: { session } } = await sb.auth.getSession();
      const { data, error } = await sb.functions.invoke('sync-platforms', {
        headers: session ? { Authorization: `Bearer ${session.access_token}` } : undefined,
        body: platformId ? { platformId } : {},
      });
      if (error) throw error;
      const results = (data?.results ?? []) as { ok: boolean; message: string }[];
      const succeeded = results.filter((r) => r.ok).length;
      const msg = results.length
        ? results.map((r) => r.message).join(' · ')
        : 'No automatic platforms to sync. Use manual logging for the others.';
      toast(msg, succeeded > 0 ? 'success' : 'info');
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Automatic sync is not available yet.', 'error');
    } finally { setSyncingId(null); }
  };

  const filtered = PLATFORMS.filter((p) => (p.name + ' ' + p.key).toLowerCase().includes(search.toLowerCase()));

  if (loading) return <Spinner label="Loading your platforms…" />;

  return (
    <div className="space-y-6 animate-floatIn">
      <SectionTitle
        title="My Coding Platforms"
        subtitle="Connect only the platforms you actually use. We never ask for your coding platform passwords."
        action={<Button onClick={openPicker}><Plus className="w-4 h-4" /> Add Platform</Button>}
      />

      <Sheet className="!pl-6">
        <p className="text-xs text-ink-soft dark:text-night-ink/70 leading-relaxed">
          <strong>Tracking modes:</strong> <Badge color="green">automatic</Badge> uses official public profiles &amp; APIs (LeetCode, CodeChef, GeeksforGeeks, and Codeforces), refreshed automatically and whenever you open CodeBuddy. <Badge color="neutral">manual</Badge> means you log your solved problems here yourself. Total solved, contests, rank, and score reflect your public profile; today’s status and streaks come only from real logged or verified activity — no estimates.
        </p>
      </Sheet>

      {platforms.length === 0 ? (
        <EmptyState icon={<Link2 className="w-9 h-9" />} title="Your shelf is empty" text="Add your first coding platform to start recording real progress and building your streak." action={<Button onClick={openPicker}><Plus className="w-4 h-4" /> Add Platform</Button>} />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {platforms.map((p) => {
            const def = getPlatform(p.platform_key);
            const logs = activities.filter((a) => a.platform_id === p.id || a.platform_key === p.platform_key);
            const totalSolved = p.verified_total_solved ?? logs.reduce((s, a) => s + a.problems_solved, 0);
            const todayKey = localDate(new Date(), tz);
            const calendarToday = p.verified_calendar?.[todayKey] ?? 0;
            const todaySolved = calendarToday > 0
              ? calendarToday
              : logs.filter((a) => a.solved_on === todayKey).reduce((s, a) => s + a.problems_solved, 0);
            const isOfficialTotal = p.verified_total_solved !== null;
            return (
              <Sheet key={p.id} pad={false} className="p-5 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <img src={def?.logo ?? '/logos/other.svg'} alt="" className="w-11 h-11 rounded-xl shrink-0 border border-ink/10 bg-white" />
                    <div className="min-w-0">
                      <h3 className="font-semibold text-base truncate">{p.custom_name || def?.name}</h3>
                      {p.profile_handle && <p className="text-xs text-ink-faint truncate">@{p.profile_handle}</p>}
                    </div>
                  </div>
                  <button onClick={() => void removePlatform(p)} className="p-1.5 rounded-lg text-ink-faint hover:text-pencil-red hover:bg-pencil-red/10" title="Remove platform" aria-label={`Remove ${p.custom_name || def?.name}`}><Trash2 className="w-4 h-4" /></button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <Badge color={p.tracking_mode === 'automatic' ? 'green' : 'neutral'}>
                    {p.tracking_mode === 'automatic' ? <RefreshCw className="w-3 h-3" /> : <Wrench className="w-3 h-3" />}
                    {p.tracking_mode === 'automatic' ? 'Automatic tracking' : 'Manual tracking'}
                  </Badge>
                  {p.profile_url && <a href={p.profile_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-pencil-blue hover:underline"><ExternalLink className="w-3 h-3" /> Profile</a>}
                </div>

                <p className="text-xs text-ink-faint leading-relaxed">{def?.note}</p>

                {/* Verified statistics only */}
                <div className="rounded-xl border border-ink/10 dark:border-night-ink/10 bg-black/[0.02] dark:bg-white/[0.03] p-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-ink-faint uppercase tracking-wide">{isOfficialTotal ? 'Total solved (verified)' : 'Verified solves logged'}</p>
                    <p className="font-hand text-3xl leading-none mt-0.5">{totalSolved}</p>
                  </div>
                  <Button variant="soft" className="text-xs px-3 py-1.5 shrink-0" onClick={() => { setLogTarget(p); setLogDate(localDate(new Date(), tz)); }}><Plus className="w-3.5 h-3.5" /> Log solve</Button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                  <span className={`inline-flex items-center gap-1 font-semibold ${todaySolved > 0 ? 'text-pencil-green' : 'text-ink-faint'}`}>
                    {todaySolved > 0 ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
                    Today: {todaySolved > 0
                      ? `${todaySolved} ${calendarToday > 0 ? `submission${calendarToday > 1 ? 's' : ''}` : 'solved'}`
                      : 'not solved'}
                  </span>
                  {p.verified_longest_streak != null && (
                    <span className="text-ink-faint">{p.verified_active_days ?? 0} active days · {p.verified_longest_streak}-day best streak</span>
                  )}
                </div>

                {(p.platform_key === 'codechef' && (p.verified_contests_participated != null || p.verified_rank)) && (
                  <div className="grid grid-cols-2 gap-2 text-[11px] rounded-xl border border-ink/10 dark:border-night-ink/10 bg-black/[0.015] dark:bg-white/[0.02] px-3 py-2">
                    <div>
                      <p className="text-ink-faint uppercase tracking-wide text-[10px]">Contests</p>
                      <p className="font-semibold text-sm">{p.verified_contests_participated ?? '—'}</p>
                    </div>
                    <div>
                      <p className="text-ink-faint uppercase tracking-wide text-[10px]">Rank</p>
                      <p className="font-semibold text-xs leading-snug">{p.verified_rank ?? '—'}</p>
                    </div>
                  </div>
                )}

                {(p.platform_key === 'geeksforgeeks' && p.verified_score) && (
                  <div className="rounded-xl border border-ink/10 dark:border-night-ink/10 bg-black/[0.015] dark:bg-white/[0.02] px-3 py-2 flex items-center justify-between text-[11px]">
                    <span className="text-ink-faint uppercase tracking-wide text-[10px]">Coding score</span>
                    <span className="font-semibold text-sm">{p.verified_score}</span>
                  </div>
                )}

                {p.tracking_mode === 'automatic' && (
                  <div className="space-y-1.5">
                    <Button variant="outline" className="w-full text-xs py-2" onClick={() => void triggerSync(p.id)} disabled={syncingId !== null}>
                      <RefreshCw className={`w-3.5 h-3.5 ${syncingId === p.id ? 'animate-spin' : ''}`} />
                      {p.platform_key === 'codechef' || p.platform_key === 'geeksforgeeks' ? 'Sync profile stats' : 'Sync verified submissions'}
                    </Button>
                    {p.last_synced_at && <p className="text-[11px] text-ink-faint flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-pencil-green" /> Last synced {new Date(p.last_synced_at).toLocaleString()}</p>}
                    {p.last_sync_error && <p className="text-[11px] text-pencil-red">{p.last_sync_error}</p>}
                  </div>
                )}
              </Sheet>
            );
          })}
        </div>
      )}

      {/* Platform picker */}
      <Modal open={pickerOpen} onClose={() => setPickerOpen(false)} title="Add a coding platform" wide>
        <div className="relative mb-4">
          <Search className="w-4 h-4 absolute left-3 top-3 text-ink-faint" />
          <TextInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search platforms…" className="!pl-9 !border-b !border-ink/25" autoFocus />
        </div>
        <div className="grid sm:grid-cols-2 gap-2.5 max-h-[55vh] overflow-y-auto pr-1">
          {filtered.map((def) => {
            const connected = platforms.some((p) => p.platform_key === def.key && def.key !== 'other');
            return (
              <button key={def.key} disabled={connected} onClick={() => choosePlatform(def)}
                className="flex items-center gap-3 rounded-xl border border-ink/12 dark:border-night-ink/12 p-3 text-left hover:border-pencil-blue/60 transition-colors disabled:opacity-45 disabled:cursor-not-allowed">
                <img src={def.logo} alt="" className="w-9 h-9 rounded-lg shrink-0 border border-ink/10 bg-white" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{def.name}</p>
                  <p className="text-[11px] text-ink-faint">{connected ? 'Already connected' : def.automatic ? 'Automatic API available' : 'Manual tracking'}</p>
                </div>
              </button>
            );
          })}
        </div>
      </Modal>

      {/* Connect details */}
      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.key === 'other' ? 'Add custom platform' : `Connect ${selected?.name}`}>
        {selected && (
          <form onSubmit={connect} className="space-y-4">
            <p className="text-xs text-ink-soft dark:text-night-ink/70">{selected.note}</p>
            {selected.key === 'other' && (
              <Field label="Platform name"><TextInput value={customName} onChange={(e) => setCustomName(e.target.value)} placeholder="e.g. Kattis" required /></Field>
            )}
            <Field label="Profile URL" hint="Public profile link only — no passwords or private credentials.">
              <TextInput type="url" value={profileUrl} onChange={(e) => setProfileUrl(e.target.value)} placeholder={selected.url || 'https://…'} required={selected.key === 'other'} />
            </Field>
            {selected.handleLabel && (
              <Field label={selected.handleLabel} hint="Public username/handle (optional unless you want automatic sync).">
                <TextInput value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="your-public-handle" />
              </Field>
            )}
            {selected.automatic && <p className="text-xs rounded-xl bg-pencil-green/10 border border-pencil-green/25 px-3 py-2 text-pencil-green">Adding a valid {selected.name} handle enables automatic verified sync from your public profile.</p>}
            <SketchDivider className="my-2" />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setSelected(null)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Connecting…' : 'Connect platform'}</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Manual log */}
      <Modal open={Boolean(logTarget)} onClose={() => setLogTarget(null)} title="Log coding progress">
        {logTarget && (
          <form onSubmit={logActivity} className="space-y-4">
            <p className="text-xs text-ink-faint">Recording a manual, verified update for <strong>{logTarget.custom_name || getPlatform(logTarget.platform_key)?.name}</strong>.</p>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date (local)"><TextInput type="date" value={logDate} onChange={(e) => setLogDate(e.target.value)} required /></Field>
              <Field label="Problems solved"><TextInput type="number" min={1} max={100} value={logCount} onChange={(e) => setLogCount(Number(e.target.value))} required /></Field>
            </div>
            <Field label="Problem title (optional)"><TextInput value={logTitle} onChange={(e) => setLogTitle(e.target.value)} placeholder="e.g. Two Sum" /></Field>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setLogTarget(null)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save progress'}</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
