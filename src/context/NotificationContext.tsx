import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { requireSupabase, supabase } from '../lib/supabase';
import type { AppNotification } from '../lib/types';
import { useAuth } from './AuthContext';

interface NotificationContextValue {
  notifications: AppNotification[];
  unreadCount: number;
  panelOpen: boolean;
  setPanelOpen: (open: boolean) => void;
  loading: boolean;
  refresh: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [panelOpen, setPanelOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!user || !supabase) return;
    setLoading(true);
    try {
      const { data, error } = await requireSupabase()
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      setNotifications(((data ?? []) as AppNotification[]).filter((n) => n.channel !== 'push'));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user || !supabase) {
      setNotifications([]);
      return;
    }
    void refresh();

    const channel = supabase
      .channel(`notifications:${user.id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${user.id}`,
      }, (payload) => {
        const incoming = payload.new as AppNotification;
        if (incoming.channel === 'push') return;
        setNotifications((prev) => prev.some((n) => n.id === incoming.id) ? prev : [incoming, ...prev]);
      })
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${user.id}`,
      }, (payload) => {
        const updated = payload.new as AppNotification;
        setNotifications((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
      })
      .on('postgres_changes', {
        event: 'DELETE',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${user.id}`,
      }, (payload) => {
        const removed = payload.old as { id?: string };
        setNotifications((prev) => prev.filter((n) => n.id !== removed.id));
      })
      .subscribe();

    return () => { void requireSupabase().removeChannel(channel); };
  }, [user, refresh]);

  const markAsRead = async (id: string) => {
    const { error } = await requireSupabase()
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', user?.id ?? '');
    if (error) throw error;
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  const markAllAsRead = async () => {
    const { error } = await requireSupabase()
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('user_id', user?.id ?? '')
      .eq('is_read', false);
    if (error) throw error;
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const deleteNotification = async (id: string) => {
    const { error } = await requireSupabase()
      .from('notifications')
      .delete()
      .eq('id', id)
      .eq('user_id', user?.id ?? '');
    if (error) throw error;
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <NotificationContext.Provider value={{
      notifications, unreadCount, panelOpen, setPanelOpen, loading,
      refresh, markAsRead, markAllAsRead, deleteNotification,
    }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used inside NotificationProvider');
  return ctx;
}
