import { useState, type FormEvent } from 'react';
import { Camera, KeyRound, LogOut, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { TIMEZONES } from '../lib/date';
import { Button, Field, SectionTitle, SelectInput, Sheet, SketchDivider, TextInput, useToast } from '../components/ui';

export function AccountSettingsPage() {
  const { user, profile, updateProfile, updatePassword, uploadAvatar, signOut } = useAuth();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const [displayName, setDisplayName] = useState(profile?.display_name ?? '');
  const [timezone, setTimezone] = useState(profile?.timezone ?? 'Asia/Kolkata');
  const [savingProfile, setSavingProfile] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [uploading, setUploading] = useState(false);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateProfile({ display_name: displayName.trim() || null, timezone, theme });
      toast('Profile saved', 'success');
    } catch (err) { toast(err instanceof Error ? err.message : 'Could not save profile.', 'error'); }
    finally { setSavingProfile(false); }
  };

  const savePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) { toast('Passwords do not match.', 'error'); return; }
    if (newPassword.length < 6) { toast('Password must be at least 6 characters.', 'error'); return; }
    setSavingPassword(true);
    try {
      await updatePassword(newPassword);
      setNewPassword(''); setConfirmPassword('');
      toast('Password updated', 'success');
    } catch (err) { toast(err instanceof Error ? err.message : 'Could not update password.', 'error'); }
    finally { setSavingPassword(false); }
  };

  const onAvatar = async (file?: File) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 3 * 1024 * 1024) {
      toast('Use a JPG, PNG or WebP image under 3 MB.', 'error'); return;
    }
    setUploading(true);
    try { await uploadAvatar(file); toast('Profile picture updated', 'success'); }
    catch (err) { toast(err instanceof Error ? err.message : 'Could not upload picture. Make sure the avatars storage bucket exists.', 'error'); }
    finally { setUploading(false); }
  };

  return (
    <div className="space-y-6 animate-floatIn">
      <SectionTitle title="Profile & Account" subtitle="Your notebook details, appearance and account security." />

      <div className="grid lg:grid-cols-[1.2fr_1fr] gap-5">
        <form onSubmit={saveProfile} className="space-y-5">
          <Sheet>
            <h3 className="font-hand text-3xl leading-none flex items-center gap-2"><UserRound className="w-5 h-5 text-pencil-blue" /> Profile Information</h3>
            <SketchDivider className="my-3" />

            <div className="flex items-center gap-4 mb-5">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="Profile" className="w-16 h-16 rounded-full object-cover border-2 border-pencil-blue/40" />
              ) : (
                <div className="w-16 h-16 rounded-full bg-pencil-purple/15 text-pencil-purple border-2 border-pencil-purple/30 flex items-center justify-center font-bold text-xl uppercase">
                  {(profile?.display_name || user?.email || '?').slice(0, 1)}
                </div>
              )}
              <div>
                <label className="inline-flex items-center gap-2 text-xs font-bold px-3 py-2 rounded-xl border border-ink/20 dark:border-night-ink/20 cursor-pointer hover:border-pencil-blue">
                  <Camera className="w-4 h-4" /> {uploading ? 'Uploading…' : 'Change picture'}
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void onAvatar(e.target.files?.[0])} />
                </label>
                <p className="text-[11px] text-ink-faint mt-1">Optional · JPG, PNG or WebP under 3 MB</p>
              </div>
            </div>

            <div className="space-y-4">
              <Field label="Display name"><TextInput value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="How should we greet you?" /></Field>
              <Field label="Email address" hint="Verified email used for sign-in and account recovery only.">
                <TextInput value={user?.email ?? ''} disabled />
              </Field>
              <Field label="Timezone"><SelectInput value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                {!TIMEZONES.includes(timezone) && <option value={timezone}>{timezone}</option>}
                {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
              </SelectInput></Field>
              <Field label="Notebook theme">
                <div className="flex gap-2">
                  {(['light', 'dark'] as const).map((t) => (
                    <button type="button" key={t} onClick={() => setTheme(t)}
                      className={`flex-1 rounded-xl border px-3 py-2 text-sm font-semibold capitalize ${theme === t ? 'bg-pencil-yellow/55 dark:bg-pencil-yellow/20 border-pencil-yellow' : 'border-ink/15 dark:border-night-ink/15'}`}>
                      {t} mode
                    </button>
                  ))}
                </div>
              </Field>
            </div>
            <div className="flex justify-end mt-5">
              <Button type="submit" disabled={savingProfile}>{savingProfile ? 'Saving…' : 'Save profile'}</Button>
            </div>
          </Sheet>
        </form>

        <div className="space-y-5">
          <form onSubmit={savePassword}>
            <Sheet>
              <h3 className="font-hand text-3xl leading-none flex items-center gap-2"><KeyRound className="w-5 h-5 text-pencil-purple" /> Change Password</h3>
              <SketchDivider className="my-3" />
              <div className="space-y-4">
                <Field label="New password"><TextInput type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={6} required autoComplete="new-password" /></Field>
                <Field label="Confirm new password"><TextInput type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} minLength={6} required autoComplete="new-password" /></Field>
              </div>
              <div className="flex justify-end mt-5">
                <Button type="submit" variant="outline" disabled={savingPassword}>{savingPassword ? 'Updating…' : 'Update password'}</Button>
              </div>
            </Sheet>
          </form>

          <Sheet>
            <h3 className="font-hand text-3xl leading-none flex items-center gap-2"><ShieldCheck className="w-5 h-5 text-pencil-green" /> Privacy & Security</h3>
            <ul className="mt-3 space-y-2 text-xs text-ink-soft dark:text-night-ink/75 leading-relaxed">
              <li>• Row Level Security restricts every table and file to your user ID.</li>
              <li>• We never ask for coding platform passwords.</li>
              <li>• No email notifications — only in-app and browser push.</li>
              <li>• Private VAPID keys and job secrets stay on the server.</li>
            </ul>
            <SketchDivider className="my-4" />
            <Button variant="danger" onClick={() => void signOut()} className="w-full"><LogOut className="w-4 h-4" /> Sign out</Button>
          </Sheet>
        </div>
      </div>
    </div>
  );
}
