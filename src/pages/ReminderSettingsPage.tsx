import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Bell, CheckCircle2, Clock, Globe2, Send, ShieldAlert, Smartphone } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { requireSupabase } from '../lib/supabase';
import { TIMEZONES, WEEKDAYS, formatTime12h, localDate } from '../lib/date';
import { disableBrowserPush, enableBrowserPush, getNotificationPermission, isPushSupported, type PermissionStatus } from '../lib/push';
import type { ReminderPreferences } from '../lib/types';
import { Badge, Button, Field, SectionTitle, SelectInput, Sheet, SketchDivider, Spinner, StickyNote, TextInput, useToast } from '../components/ui';

const DEFAULT_PREFS: ReminderPreferences = {
  user_id: '',
  enabled: true,
  schedule_mode: 'everyday',
  weekdays: [1, 2, 3, 4, 5],
  reminder_time: '20:30',
  timezone: 'Asia/Kolkata',
  in_app_enabled: true,
  push_enabled: false,
  updated_at: '',
};

export function ReminderSettingsPage() {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const [prefs, setPrefs] = useState<ReminderPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [permission, setPermission] = useState<PermissionStatus>(getNotificationPermission());
  const [explainPush, setExplainPush] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data, error } = await requireSupabase()
        .from('reminder_preferences').select('*').eq('user_id', user.id).maybeSingle();
      if (error) throw error;
      setPrefs((data as ReminderPreferences | null) ?? { ...DEFAULT_PREFS, user_id: user.id, timezone: profile?.timezone ?? 'Asia/Kolkata' });
      setPermission(getNotificationPermission());
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not load reminder settings.', 'error');
    } finally { setLoading(false); }
  }, [user, profile?.timezone, toast]);

  useEffect(() => { void load(); }, [load]);

  const persist = async (next: ReminderPreferences): Promise<boolean> => {
    if (!user) return false;
    const { error } = await requireSupabase()
      .from('reminder_preferences')
      .upsert({
        user_id: user.id,
        enabled: next.enabled,
        schedule_mode: next.schedule_mode,
        weekdays: next.weekdays,
        reminder_time: next.reminder_time,
        timezone: next.timezone,
        in_app_enabled: next.in_app_enabled,
        push_enabled: next.push_enabled,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id' });
    if (error) throw error;
    setPrefs(next);
    return true;
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!prefs) return;
    if (prefs.schedule_mode === 'weekdays' && prefs.weekdays.length === 0) {
      toast('Select at least one weekday, or choose Everyday.', 'error');
      return;
    }
    setSaving(true);
    try {
      await persist(prefs);
      if (prefs.timezone !== profile?.timezone) {
        await requireSupabase().from('profiles').update({ timezone: prefs.timezone }).eq('id', user?.id ?? '');
      }
      toast('Reminder preferences saved', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save preferences.', 'error');
    } finally { setSaving(false); }
  };

  const toggleInApp = async () => {
    if (!prefs) return;
    try { await persist({ ...prefs, in_app_enabled: !prefs.in_app_enabled }); toast('In-app reminders updated', 'success'); }
    catch (err) { toast(err instanceof Error ? err.message : 'Could not update setting.', 'error'); }
  };

  const requestPush = async () => {
    if (!user || !prefs) return;
    setExplainPush(false);
    setPushBusy(true);
    try {
      const result = await enableBrowserPush(user.id);
      setPermission(result.permission);
      if (result.permission !== 'granted') {
        toast(result.error ?? 'Notification permission was not granted.', 'error');
        return;
      }
      await persist({ ...prefs, push_enabled: true, enabled: true });
      toast('Browser push notifications enabled', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not enable push notifications.', 'error');
    } finally { setPushBusy(false); }
  };

  const disablePush = async () => {
    if (!prefs) return;
    setPushBusy(true);
    try {
      await disableBrowserPush();
      await persist({ ...prefs, push_enabled: false });
      toast('Browser push notifications disabled', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not disable push notifications.', 'error');
    } finally { setPushBusy(false); }
  };

  const handlePushToggle = () => {
    if (!prefs) return;
    if (prefs.push_enabled) { void disablePush(); return; }
    if (!isPushSupported()) { toast('Web Push is not available in this browser or VAPID key is missing.', 'error'); return; }
    if (permission === 'denied') { toast('Notifications are blocked. Allow them in your browser site settings first.', 'error'); return; }
    if (permission === 'granted') { void requestPush(); return; }
    // Explain before requesting permission (only occurs on explicit user action)
    setExplainPush(true);
  };

  const sendTest = async () => {
    if (!user) return;
    setTesting(true); setTestResult(null);
    try {
      const { data: { session } } = await requireSupabase().auth.getSession();
      const { data, error } = await requireSupabase().functions.invoke('send-test-notification', {
        headers: session ? { Authorization: `Bearer ${session.access_token}` } : undefined,
        body: {},
      });
      if (error) throw error;
      const ok = Boolean(data?.ok);
      const parts: string[] = [];
      if (data?.inAppCreated) parts.push('in-app notification created');
      if (data?.pushSent > 0) parts.push(`${data.pushSent} browser push${data.pushSent === 1 ? '' : 'es'} delivered`);
      if (data?.pushFailed > 0) parts.push(`${data.pushFailed} push delivery failed`);
      setTestResult({ ok, message: ok ? `Success: ${parts.join(' · ') || 'test completed'}.` : data?.error || 'Test failed.' });
      toast(ok ? 'Test notification sent' : 'Test notification failed', ok ? 'success' : 'error');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not send test notification.';
      setTestResult({ ok: false, message: msg });
      toast(msg, 'error');
    } finally { setTesting(false); }
  };

  if (loading || !prefs) return <Spinner label="Loading reminder settings…" />;

  const permissionLabel: Record<PermissionStatus, string> = {
    granted: 'Granted',
    denied: 'Blocked by browser',
    default: 'Not requested yet',
    unsupported: 'Unsupported in this browser',
  };

  const today = localDate(new Date(), prefs.timezone);

  return (
    <div className="space-y-6 animate-floatIn">
      <SectionTitle title="Reminder Settings" subtitle="Gentle nudges only when you haven’t solved a problem — driven by real activity and server-side scheduling." />

      <div className="grid lg:grid-cols-[1.25fr_1fr] gap-5">
        <form onSubmit={save} className="space-y-5">
          <Sheet>
            <h3 className="font-hand text-3xl leading-none flex items-center gap-2"><Bell className="w-5 h-5 text-pencil-blue" /> Reminder Schedule</h3>
            <SketchDivider className="my-3" />

            <label className="flex items-center justify-between gap-3 rounded-xl border border-ink/12 dark:border-night-ink/12 p-3.5 cursor-pointer">
              <div>
                <p className="text-sm font-bold">Reminders enabled</p>
                <p className="text-xs text-ink-faint">Master switch for your daily nudges</p>
              </div>
              <input type="checkbox" checked={prefs.enabled} onChange={(e) => setPrefs({ ...prefs, enabled: e.target.checked })} className="w-5 h-5 accent-[#3d6ea8]" />
            </label>

            <div className="mt-5">
              <p className="text-xs font-bold uppercase tracking-wider text-ink-soft dark:text-night-ink/70 mb-2">Repeat</p>
              <div className="grid grid-cols-2 gap-2">
                {(['everyday', 'weekdays'] as const).map((mode) => (
                  <button type="button" key={mode} onClick={() => setPrefs({ ...prefs, schedule_mode: mode })}
                    className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors ${prefs.schedule_mode === mode ? 'bg-pencil-blue/12 border-pencil-blue text-pencil-blue dark:text-[#a8caf5]' : 'border-ink/15 dark:border-night-ink/15'}`}>
                    {mode === 'everyday' ? 'Everyday' : 'Specific weekdays'}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5">
              <p className="text-xs font-bold uppercase tracking-wider text-ink-soft dark:text-night-ink/70 mb-2">Select weekdays <span className="font-normal normal-case tracking-normal text-ink-faint">(multiple allowed)</span></p>
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                {WEEKDAYS.map((w) => {
                  const active = prefs.weekdays.includes(w.index);
                  return (
                    <button type="button" key={w.index} onClick={() => {
                      const next = active ? prefs.weekdays.filter((d) => d !== w.index) : [...prefs.weekdays, w.index].sort();
                      setPrefs({ ...prefs, weekdays: next, schedule_mode: 'weekdays' });
                    }}
                      className={`rounded-xl border py-2.5 text-xs font-bold transition-all ${active ? 'bg-pencil-yellow/60 dark:bg-pencil-yellow/20 border-pencil-yellow text-ink dark:text-night-ink shadow-sm' : 'border-ink/15 dark:border-night-ink/15 text-ink-faint hover:border-pencil-blue/50'}`}
                      aria-pressed={active}>
                      {w.short}
                    </button>
                  );
                })}
              </div>
              {prefs.schedule_mode === 'everyday' && <p className="text-[11px] text-ink-faint mt-2">“Everyday” checks all seven days; weekday buttons let you narrow it down anytime.</p>}
            </div>

            <div className="grid sm:grid-cols-2 gap-4 mt-5">
              <Field label="Reminder time" hint="Default: 8:30 PM">
                <TextInput type="time" value={prefs.reminder_time} onChange={(e) => setPrefs({ ...prefs, reminder_time: e.target.value })} required />
              </Field>
              <Field label="Timezone" hint="Default: Asia/Kolkata">
                <SelectInput value={prefs.timezone} onChange={(e) => setPrefs({ ...prefs, timezone: e.target.value })}>
                  {!TIMEZONES.includes(prefs.timezone) && <option value={prefs.timezone}>{prefs.timezone}</option>}
                  {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
                </SelectInput>
              </Field>
            </div>

            <div className="flex justify-end mt-5">
              <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save schedule'}</Button>
            </div>
          </Sheet>
        </form>

        <div className="space-y-5">
          {/* In-app notifications */}
          <Sheet>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-hand text-3xl leading-none flex items-center gap-2"><Bell className="w-5 h-5 text-pencil-purple" /> In-App Notifications</h3>
                <p className="text-xs text-ink-faint mt-2">Saved in your private notebook and available after logout/login.</p>
              </div>
              <button onClick={() => void toggleInApp()} className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${prefs.in_app_enabled ? 'bg-pencil-blue' : 'bg-ink/20'}`} role="switch" aria-checked={prefs.in_app_enabled} aria-label="Toggle in-app notifications">
                <span className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-all ${prefs.in_app_enabled ? 'left-6' : 'left-1'}`} />
              </button>
            </div>
            <div className="mt-3"><Badge color={prefs.in_app_enabled ? 'green' : 'neutral'}>{prefs.in_app_enabled ? 'ON' : 'OFF'}</Badge></div>
          </Sheet>

          {/* Browser push */}
          <Sheet>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-hand text-3xl leading-none flex items-center gap-2"><Smartphone className="w-5 h-5 text-pencil-green" /> Browser Push</h3>
                <p className="text-xs text-ink-faint mt-2">Works even when CodeBuddy is closed, on supported browsers.</p>
              </div>
              <button onClick={handlePushToggle} disabled={pushBusy} className={`relative w-12 h-7 rounded-full transition-colors shrink-0 disabled:opacity-50 ${prefs.push_enabled ? 'bg-pencil-green' : 'bg-ink/20'}`} role="switch" aria-checked={prefs.push_enabled} aria-label="Toggle browser push notifications">
                <span className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-all ${prefs.push_enabled ? 'left-6' : 'left-1'}`} />
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Badge color={prefs.push_enabled ? 'green' : 'neutral'}>{prefs.push_enabled ? 'ON' : 'OFF'}</Badge>
              <Badge color={permission === 'granted' ? 'blue' : permission === 'denied' ? 'red' : 'yellow'}>Permission: {permissionLabel[permission]}</Badge>
            </div>

            {explainPush && (
              <div className="mt-4 rounded-xl border border-pencil-blue/35 bg-pencil-blue/5 dark:bg-pencil-blue/10 p-4 space-y-3">
                <p className="text-sm font-semibold">Allow browser notifications for CodeBuddy?</p>
                <p className="text-xs text-ink-soft dark:text-night-ink/75 leading-relaxed">We’ll only notify you at your chosen time if you haven’t solved a coding problem that day, plus milestone celebrations and your own test notification. No spam, no email notifications.</p>
                <div className="flex gap-2">
                  <Button className="text-xs py-2" onClick={() => void requestPush()} disabled={pushBusy}>{pushBusy ? 'Enabling…' : 'Enable notifications'}</Button>
                  <Button variant="ghost" className="text-xs py-2" onClick={() => setExplainPush(false)}>Not now</Button>
                </div>
              </div>
            )}

            {permission === 'denied' && (
              <p className="mt-3 text-xs text-pencil-red flex items-start gap-1.5"><ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" /> Browser notifications are blocked. Open your browser’s site settings for this page and allow Notifications, then try again.</p>
            )}
            {(!isPushSupported() || permission === 'unsupported') && (
              <p className="mt-3 text-xs text-ink-faint">Web Push is unavailable here (browser limitation or VAPID public key not configured). In-app notifications keep working.</p>
            )}
            {permission === 'granted' && !prefs.push_enabled && !explainPush && (
              <Button variant="outline" className="mt-3 text-xs" onClick={handlePushToggle} disabled={pushBusy}>Turn browser push on</Button>
            )}
          </Sheet>

          {/* Test */}
          <Sheet>
            <h3 className="font-hand text-3xl leading-none flex items-center gap-2"><Send className="w-5 h-5 text-pencil-yellow" /> Test Notification</h3>
            <p className="text-xs text-ink-faint mt-2">Sends a real test through your enabled channels to verify delivery.</p>
            <Button className="mt-4 w-full" onClick={() => void sendTest()} disabled={testing}>
              <Send className="w-4 h-4" /> {testing ? 'Sending…' : 'Send Test Notification'}
            </Button>
            {testResult && (
              <p className={`mt-3 text-xs rounded-xl px-3 py-2 border flex items-start gap-2 ${testResult.ok ? 'bg-pencil-green/10 border-pencil-green/30 text-pencil-green' : 'bg-pencil-red/10 border-pencil-red/30 text-pencil-red'}`}>
                {testResult.ok && <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />}{testResult.message}
              </p>
            )}
          </Sheet>

          <StickyNote className="text-lg">
            Today in <span className="font-body text-sm font-semibold">{prefs.timezone}</span> is {today}.<br />
            Scheduled check: <span className="font-body text-sm font-semibold">{formatTime12h(prefs.reminder_time)}</span>.
          </StickyNote>
        </div>
      </div>

      <Sheet>
        <p className="text-xs text-ink-soft dark:text-night-ink/70 flex items-start gap-2 leading-relaxed">
          <Clock className="w-4 h-4 text-pencil-blue shrink-0 mt-0.5" />
          Reminders are evaluated by a server-side scheduled job (every 15 minutes). At your local time, it checks real coding activity on your connected platforms; if you solved at least one problem, no reminder is sent. Duplicate daily reminders are prevented in the database.
        </p>
        <p className="text-xs text-ink-faint flex items-center gap-2 mt-2"><Globe2 className="w-4 h-4 shrink-0" /> Your local date: {today} · Browser permission: {permissionLabel[permission]} · Email notifications are never used.</p>
      </Sheet>
    </div>
  );
}
