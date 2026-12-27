import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { requireSupabase, supabase } from '../lib/supabase';
import { LOCAL_TIMEZONE } from '../lib/date';
import type { Profile } from '../lib/types';
import { useTheme } from './ThemeContext';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  needsEmailVerification: boolean;
  signUp: (email: string, password: string, displayName: string) => Promise<{ needsVerification: boolean }>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  updateProfile: (updates: Partial<Pick<Profile, 'display_name' | 'avatar_url' | 'theme' | 'timezone'>>) => Promise<void>;
  uploadAvatar: (file: File) => Promise<string>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
  const { setTheme } = useTheme();
  const profileThemeRef = useRef<string | null>(null);

  const loadProfile = useCallback(async (userId: string) => {
    const client = requireSupabase();
    const { data, error } = await client.from('profiles').select('*').eq('id', userId).maybeSingle();
    if (error) throw error;
    if (data) {
      const p = data as Profile;
      setProfile(p);
      // Only apply the profile's theme when it actually changes (or on first load),
      // so a local toggle isn't overwritten by unrelated profile refreshes.
      if ((p.theme === 'light' || p.theme === 'dark') && profileThemeRef.current !== p.theme) {
        profileThemeRef.current = p.theme;
        setTheme(p.theme);
      }
    }
  }, [setTheme]);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      setNeedsEmailVerification(Boolean(data.session?.user && !data.session.user.email_confirmed_at));
      if (data.session?.user) {
        try { await loadProfile(data.session.user.id); } catch { /* profile trigger may not have run yet */ }
      }
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, newSession) => {
      setSession(newSession);
      setNeedsEmailVerification(Boolean(newSession?.user && !newSession.user.email_confirmed_at));
      if (newSession?.user) {
        try { await loadProfile(newSession.user.id); } catch { /* ignore */ }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
    return () => subscription.unsubscribe();
  }, [loadProfile]);

  const signUp = async (email: string, password: string, displayName: string) => {
    const client = requireSupabase();
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: displayName },
        emailRedirectTo: `${window.location.origin}/`,
      },
    });
    if (error) throw error;
    return { needsVerification: !data.session };
  };

  const signIn = async (email: string, password: string) => {
    const client = requireSupabase();
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (!data.user.email_confirmed_at) {
      setNeedsEmailVerification(true);
      await client.auth.signOut();
      throw new Error('Please verify your email address before signing in. Check your inbox for the verification link.');
    }
  };

  const signOut = async () => {
    await requireSupabase().auth.signOut();
    setSession(null);
    setProfile(null);
  };

  const resendVerification = async (email: string) => {
    const { error } = await requireSupabase().auth.resend({ type: 'signup', email });
    if (error) throw error;
  };

  const requestPasswordReset = async (email: string) => {
    const { error } = await requireSupabase().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/?mode=reset`,
    });
    if (error) throw error;
  };

  const updatePassword = async (newPassword: string) => {
    const { error } = await requireSupabase().auth.updateUser({ password: newPassword });
    if (error) throw error;
  };

  const updateProfile = async (updates: Partial<Pick<Profile, 'display_name' | 'avatar_url' | 'theme' | 'timezone'>>) => {
    if (!session?.user) throw new Error('Not signed in');
    const client = requireSupabase();
    const { data, error } = await client
      .from('profiles')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', session.user.id)
      .select()
      .single();
    if (error) throw error;
    setProfile(data as Profile);
    if (updates.theme && (updates.theme === 'light' || updates.theme === 'dark')) {
      profileThemeRef.current = updates.theme;
      setTheme(updates.theme);
    }
  };

  const uploadAvatar = async (file: File): Promise<string> => {
    if (!session?.user) throw new Error('Not signed in');
    const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
    const path = `${session.user.id}/avatar-${Date.now()}.${ext}`;
    const { error } = await requireSupabase().storage.from('avatars').upload(path, file, { upsert: true });
    if (error) throw error;
    const { data } = requireSupabase().storage.from('avatars').getPublicUrl(path);
    await updateProfile({ avatar_url: data.publicUrl });
    return data.publicUrl;
  };

  const refreshProfile = async () => {
    if (session?.user) await loadProfile(session.user.id);
  };

  // Default timezone for new users is Asia/Kolkata (set in DB migration); also sync browser preference on first login if desired.
  void LOCAL_TIMEZONE;

  return (
    <AuthContext.Provider value={{
      session, user: session?.user ?? null, profile, loading, needsEmailVerification,
      signUp, signIn, signOut, resendVerification, requestPasswordReset, updatePassword,
      updateProfile, uploadAvatar, refreshProfile,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
