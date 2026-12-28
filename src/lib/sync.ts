import { useCallback, useEffect, useRef } from 'react';
import { requireSupabase, supabase } from './supabase';

const THROTTLE_MS = 45_000;
const STORAGE_KEY = 'codebuddy-last-auto-sync';

function lastSyncAt(): number {
  try {
    return Number(localStorage.getItem(STORAGE_KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
}

/**
 * Calls the verified sync function with the signed-in user's JWT so the user can
 * only sync their own platforms. Throttled to avoid hammering the APIs on every
 * render/focus, while still making new LeetCode submissions appear immediately.
 */
export async function syncMyPlatforms(options?: {
  platforms?: string[];
  force?: boolean;
  throttleMs?: number;
}): Promise<boolean> {
  if (!supabase) return false;
  const throttleMs = options?.throttleMs ?? THROTTLE_MS;
  if (!options?.force && Date.now() - lastSyncAt() < throttleMs) return false;
  try {
    try { localStorage.setItem(STORAGE_KEY, String(Date.now())); } catch { /* ignore */ }
    const { data: { session } } = await requireSupabase().auth.getSession();
    if (!session) return false;
    const { error } = await requireSupabase().functions.invoke('sync-platforms', {
      headers: { Authorization: `Bearer ${session.access_token}` },
      body: options?.platforms?.length ? { platforms: options.platforms } : {},
    });
    return !error;
  } catch {
    return false;
  }
}

/** Refreshes verified platform data on page open, tab focus and mobile resume. */
export function useAutoSync(onSynced: () => void, platforms?: string[]) {
  const callbackRef = useRef(onSynced);
  callbackRef.current = onSynced;
  const platformsKey = platforms?.join(',') ?? '';

  const run = useCallback(async () => {
    const synced = await syncMyPlatforms({ platforms: platformsKey ? platformsKey.split(',') : undefined });
    if (synced) callbackRef.current();
  }, [platformsKey]);

  useEffect(() => {
    void run();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void run();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [run]);
}
