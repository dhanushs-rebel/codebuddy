import { useEffect, useState, type ReactNode } from 'react';
import { Award, BookOpen, Code2, LayoutDashboard, LogOut, Moon, BellRing, Sun, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { NotificationBell } from './NotificationBell';

export type PageId = 'dashboard' | 'platforms' | 'basics' | 'certificates' | 'reminders' | 'account';

export const PAGES: { id: PageId; label: string; short: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', short: 'Home', icon: LayoutDashboard },
  { id: 'platforms', label: 'My Coding Platforms', short: 'Platforms', icon: Code2 },
  { id: 'basics', label: 'Coding Basics', short: 'Basics', icon: BookOpen },
  { id: 'certificates', label: 'My Certificates', short: 'Certs', icon: Award },
  { id: 'reminders', label: 'Reminder Settings', short: 'Reminders', icon: BellRing },
  { id: 'account', label: 'Profile & Account', short: 'Account', icon: UserRound },
];

export function readPageFromHash(): PageId {
  const raw = window.location.hash.replace(/^#\/?/, '') as PageId;
  return PAGES.some((p) => p.id === raw) ? raw : 'dashboard';
}

export function navigate(page: PageId) {
  window.location.hash = `/${page}`;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export function Layout({ page, onNavigate, children }: { page: PageId; onNavigate: (p: PageId) => void; children: ReactNode }) {
  const { user, profile, signOut, updateProfile } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileMenu, setMobileMenu] = useState(false);

  const handleThemeToggle = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    toggleTheme();
    // Persist preference to the profile so it survives refresh/new devices.
    void updateProfile({ theme: next }).catch(() => { /* local theme already applied */ });
  };

  useEffect(() => {
    const onHash = () => onNavigate(readPageFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [onNavigate]);

  const displayName = profile?.display_name || user?.email?.split('@')[0] || 'Coder';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Desktop notebook sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 notebook-sheet rounded-none border-y-0 border-l-0 z-30">
        <div className="px-6 pt-7 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-pencil-blue/12 border border-pencil-blue/40 flex items-center justify-center text-pencil-blue font-mono font-bold text-lg">&lt;/&gt;</div>
            <div>
              <p className="font-hand text-3xl leading-none text-ink dark:text-night-ink">CodeBuddy</p>
              <p className="text-[11px] uppercase tracking-[0.18em] text-ink-faint mt-1">Coding notebook</p>
            </div>
          </div>
        </div>
        {/* binder holes */}
        <div className="binder-holes h-12 w-6 ml-1 opacity-80" aria-hidden="true" />
        <nav className="px-4 flex-1 space-y-1.5" aria-label="Main navigation">
          {PAGES.map((p) => {
            const Icon = p.icon;
            const active = page === p.id;
            return (
              <button
                key={p.id}
                onClick={() => onNavigate(p.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  active
                    ? 'bg-pencil-yellow/55 dark:bg-pencil-yellow/18 text-ink dark:text-night-ink border border-pencil-yellow/70 dark:border-pencil-yellow/30 -rotate-[0.4deg] shadow-sm'
                    : 'text-ink-soft dark:text-night-ink/70 hover:bg-black/5 dark:hover:bg-white/5'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon className="w-[18px] h-[18px]" />
                <span>{p.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="p-4 border-t border-ink/10 dark:border-night-ink/10 space-y-3">
          <div className="sticky-note px-3 py-2.5 font-hand text-lg leading-tight">
            “Small steps, every day.”
          </div>
          <div className="flex items-center gap-2.5">
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt="" className="w-9 h-9 rounded-full object-cover border border-ink/15" />
            ) : (
              <div className="w-9 h-9 rounded-full bg-pencil-purple/15 text-pencil-purple border border-pencil-purple/30 flex items-center justify-center font-bold text-sm uppercase">
                {displayName.slice(0, 1)}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold truncate">{displayName}</p>
              <p className="text-[11px] text-ink-faint truncate">{user?.email}</p>
            </div>
            <button onClick={() => void signOut()} className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-ink-faint hover:text-pencil-red" title="Sign out" aria-label="Sign out">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 border-b border-ink/10 dark:border-night-ink/10 bg-[var(--paper-bg)]/92 backdrop-blur-md">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 lg:hidden">
              <button onClick={() => setMobileMenu(!mobileMenu)} className="p-2 rounded-xl border border-ink/15 dark:border-night-ink/15" aria-label="Toggle menu" aria-expanded={mobileMenu}>
                <span className="block w-5 h-0.5 bg-current mb-1 rounded" /><span className="block w-5 h-0.5 bg-current mb-1 rounded" /><span className="block w-5 h-0.5 bg-current rounded" />
              </button>
              <span className="font-hand text-2xl leading-none">CodeBuddy</span>
            </div>
            <div className="hidden lg:block">
              <p className="font-hand text-2xl leading-none text-ink dark:text-night-ink">
                {PAGES.find((p) => p.id === page)?.label}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={handleThemeToggle} className="p-2.5 rounded-xl border border-ink/15 dark:border-night-ink/15 bg-[var(--paper-sheet)] shadow-sm hover:border-pencil-purple/50" title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'} aria-label="Toggle theme">
                {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
              </button>
              <NotificationBell />
              <button onClick={() => onNavigate('account')} className="lg:hidden p-2.5 rounded-xl border border-ink/15 dark:border-night-ink/15 bg-[var(--paper-sheet)] shadow-sm" aria-label="Profile and account">
                <UserRound className="w-5 h-5" />
              </button>
            </div>
          </div>
          {mobileMenu && (
            <nav className="lg:hidden px-4 pb-4 grid grid-cols-2 gap-2 animate-floatIn" aria-label="Mobile navigation">
              {PAGES.map((p) => {
                const Icon = p.icon;
                return (
                  <button key={p.id} onClick={() => { onNavigate(p.id); setMobileMenu(false); }}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold border ${page === p.id ? 'bg-pencil-yellow/55 dark:bg-pencil-yellow/18 border-pencil-yellow/70' : 'border-ink/10 dark:border-night-ink/10'}`}>
                    <Icon className="w-4 h-4" />{p.label}
                  </button>
                );
              })}
              <button onClick={() => void signOut()} className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold border border-ink/10 dark:border-night-ink/10 text-pencil-red">
                <LogOut className="w-4 h-4" />Sign out
              </button>
            </nav>
          )}
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-28 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-ink/10 dark:border-night-ink/10 bg-[var(--paper-sheet)]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]" aria-label="Bottom navigation">
        <div className="grid grid-cols-5">
          {[PAGES[0], PAGES[1], PAGES[2], PAGES[3], PAGES[4]].map((p) => {
            const Icon = p.icon;
            const active = page === p.id;
            return (
              <button key={p.id} onClick={() => onNavigate(p.id)} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${active ? 'text-pencil-blue dark:text-[#8cb8f0]' : 'text-ink-faint'}`} aria-current={active ? 'page' : undefined}>
                <Icon className={`w-5 h-5 ${active ? '-translate-y-0.5' : ''}`} />
                {p.short}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
