import { requireSupabase, vapidKey } from './supabase';
import type { PushSubscriptionRow } from './types';

export type PermissionStatus = 'granted' | 'denied' | 'default' | 'unsupported';

export function getNotificationPermission(): PermissionStatus {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return 'unsupported';
  }
  return Notification.permission as PermissionStatus;
}

export function isPushSupported(): boolean {
  return typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    Boolean(vapidKey);
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}

export async function ensureServiceWorker(): Promise<ServiceWorkerRegistration> {
  if (!('serviceWorker' in navigator)) throw new Error('This browser does not support Service Workers.');
  return await navigator.serviceWorker.register('/sw.js', { scope: '/' });
}

/**
 * Requests permission ONLY when the user explicitly enables browser reminders.
 * Returns the resulting permission state; never prompts repeatedly on load.
 */
export async function enableBrowserPush(userId: string): Promise<{
  permission: PermissionStatus;
  subscription: PushSubscriptionRow | null;
  error?: string;
}> {
  if (!('Notification' in window)) return { permission: 'unsupported', subscription: null, error: 'Browser notifications are not supported.' };
  if (!vapidKey) return { permission: getNotificationPermission(), subscription: null, error: 'VITE_VAPID_PUBLIC_KEY is not configured.' };

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    return { permission: permission as PermissionStatus, subscription: null, error: permission === 'denied' ? 'Notifications are blocked in browser settings.' : 'Permission was not granted.' };
  }

  const registration = await ensureServiceWorker();
  await navigator.serviceWorker.ready;
  let sub = await registration.pushManager.getSubscription();
  if (!sub) {
    sub = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidKey) as BufferSource,
    });
  }

  const json = sub.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    throw new Error('Browser did not return a complete push subscription.');
  }

  const { error } = await requireSupabase().from('push_subscriptions').upsert(
    {
      user_id: userId,
      endpoint: json.endpoint,
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
      user_agent: navigator.userAgent.slice(0, 300),
      last_error: null,
    },
    { onConflict: 'endpoint' }
  );
  if (error) throw error;

  const { data } = await requireSupabase()
    .from('push_subscriptions')
    .select('*')
    .eq('endpoint', json.endpoint)
    .maybeSingle();

  return { permission: 'granted', subscription: data as PushSubscriptionRow | null };
}

export async function disableBrowserPush(): Promise<void> {
  const registration = await ensureServiceWorker();
  const sub = await registration.pushManager.getSubscription();
  if (sub) {
    const endpoint = sub.endpoint;
    await sub.unsubscribe();
    await requireSupabase().from('push_subscriptions').delete().eq('endpoint', endpoint);
  } else {
    await requireSupabase().from('push_subscriptions').delete().eq('user_id', (await requireSupabase().auth.getUser()).data.user?.id ?? '');
  }
}

export async function hasStoredSubscription(userId: string): Promise<boolean> {
  const { count, error } = await requireSupabase()
    .from('push_subscriptions')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId);
  if (error) throw error;
  return (count ?? 0) > 0;
}
