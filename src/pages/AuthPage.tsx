import { useState, type FormEvent } from 'react';
import { BookOpen, CheckCircle2, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Button, Field, Sheet, SketchDivider, StickyNote, TextInput, useToast } from '../components/ui';
import { isConfigured } from '../lib/supabase';

type Mode = 'login' | 'register' | 'forgot' | 'reset' | 'verify';

export function AuthPage() {
  const { signIn, signUp, resendVerification, requestPasswordReset, updatePassword, needsEmailVerification } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const [mode, setMode] = useState<Mode>(() => new URLSearchParams(window.location.search).get('mode') === 'reset' ? 'reset' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(''); setInfo(''); setBusy(true);
    try {
      if (mode === 'login') {
        await signIn(email.trim(), password);
        toast('Welcome back to your notebook!', 'success');
      } else if (mode === 'register') {
        const { needsVerification } = await signUp(email.trim(), password, displayName.trim());
        setMode(needsVerification ? 'verify' : 'login');
        setInfo(needsVerification
          ? 'Account created! Check your inbox for the verification link, then sign in.'
          : 'Account created! You are signed in.');
        toast('Account created', 'success');
      } else if (mode === 'forgot') {
        await requestPasswordReset(email.trim());
        setInfo('Password reset link sent. Check your inbox.');
        toast('Reset email sent', 'success');
      } else if (mode === 'reset') {
        if (password.length < 6) throw new Error('Password must be at least 6 characters.');
        await updatePassword(password);
        setPassword('');
        setMode('login');
        setInfo('Password updated. Sign in with your new password.');
        toast('Password updated', 'success');
      } else if (mode === 'verify') {
        await resendVerification(email.trim());
        setInfo('Verification email resent.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-4xl grid md:grid-cols-[1fr_1.05fr] gap-6 items-start">
        {/* Left notebook cover */}
        <div className="space-y-5 md:pt-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-xl bg-pencil-blue/12 border border-pencil-blue/40 flex items-center justify-center text-pencil-blue font-mono font-bold text-lg">&lt;/&gt;</span>
              <span className="font-hand text-3xl leading-none">CodeBuddy</span>
            </div>
            <button onClick={toggleTheme} className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-ink/15 dark:border-night-ink/15">
              {theme === 'light' ? 'Dark mode' : 'Light mode'}
            </button>
          </div>
          <h1 className="font-hand text-5xl sm:text-6xl leading-[0.95]">
            Your coding journey, <span className="hand-underline"> neatly kept.</span>
          </h1>
          <p className="text-sm text-ink-soft dark:text-night-ink/70 leading-relaxed max-w-sm">
            A digital notebook for students who want steady progress: track platforms, celebrate streaks, set smart reminders, and keep certificates in one private vault.
          </p>
          <StickyNote className="max-w-xs text-lg">
            “Consistency is built by coming back, not by never falling.”
          </StickyNote>
          <div className="space-y-2 text-xs text-ink-soft dark:text-night-ink/70 pt-2">
            <p className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-pencil-green" /> Private account — your data is only yours</p>
            <p className="flex items-center gap-2"><BookOpen className="w-4 h-4 text-pencil-blue" /> Language reference, platform tracking & certificate vault</p>
            <p className="flex items-center gap-2"><Sparkles className="w-4 h-4 text-pencil-purple" /> Browser & in-app reminders — never email</p>
          </div>
        </div>

        {/* Right auth sheet */}
        <Sheet className="animate-floatIn">
          {!isConfigured ? (
            <div className="space-y-3">
              <h2 className="font-hand text-3xl leading-none">Connect your notebook</h2>
              <SketchDivider />
              <p className="text-sm leading-relaxed">Supabase environment variables are not set yet. Copy <code className="font-mono text-xs bg-black/5 dark:bg-white/10 px-1.5 py-0.5 rounded">.env.example</code> to <code className="font-mono text-xs bg-black/5 dark:bg-white/10 px-1.5 py-0.5 rounded">.env</code> and add your Supabase project URL and anon key, then restart the dev server.</p>
              <p className="text-xs text-ink-faint">See <code className="font-mono">codebuddy/README.md</code> and <code className="font-mono">codebuddy/supabase/README.md</code> for setup steps.</p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-hand text-3xl leading-none">
                  {mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create your notebook' : mode === 'forgot' ? 'Reset password' : mode === 'reset' ? 'Choose a new password' : 'Verify your email'}
                </h2>
                {needsEmailVerification && mode === 'login' && <Button variant="soft" className="text-xs py-1.5" onClick={() => { setMode('verify'); setError(''); }}>Resend link</Button>}
              </div>
              <SketchDivider className="my-3" />

              {error && <p className="mb-3 rounded-xl bg-pencil-red/10 border border-pencil-red/30 text-pencil-red px-3 py-2 text-sm">{error}</p>}
              {info && <p className="mb-3 rounded-xl bg-pencil-green/10 border border-pencil-green/30 text-pencil-green px-3 py-2 text-sm flex items-start gap-2"><CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />{info}</p>}

              <form onSubmit={submit} className="space-y-4">
                {mode === 'register' && (
                  <Field label="Your name">
                    <TextInput value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="e.g. Ananya" required autoComplete="name" />
                  </Field>
                )}
                {(mode === 'login' || mode === 'register' || mode === 'forgot' || mode === 'verify') && (
                  <Field label="Email address">
                    <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required autoComplete="email" />
                  </Field>
                )}
                {(mode === 'login' || mode === 'register' || mode === 'reset') && (
                  <Field label={mode === 'reset' ? 'New password' : 'Password'} hint={mode === 'register' ? 'At least 6 characters' : undefined}>
                    <TextInput type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required minLength={6} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
                  </Field>
                )}
                <Button type="submit" disabled={busy} className="w-full">
                  {busy ? 'One moment…' : mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : mode === 'reset' ? 'Update password' : 'Resend verification email'}
                </Button>
              </form>

              <SketchDivider className="my-4" />
              <div className="flex flex-wrap justify-between gap-2 text-xs font-semibold">
                {mode === 'login' ? (
                  <>
                    <button onClick={() => { setMode('register'); setError(''); }} className="text-pencil-blue hover:underline">New here? Create an account</button>
                    <button onClick={() => { setMode('forgot'); setError(''); }} className="text-ink-soft dark:text-night-ink/70 hover:underline">Forgot password?</button>
                  </>
                ) : (
                  <button onClick={() => { setMode('login'); setError(''); setInfo(''); }} className="text-pencil-blue hover:underline">← Back to sign in</button>
                )}
              </div>
              {mode === 'verify' && <p className="mt-3 text-xs text-ink-faint flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" /> We only use email for account verification and password recovery — never for reminders.</p>}
            </>
          )}
        </Sheet>
      </div>
    </div>
  );
}
