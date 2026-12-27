import { Bell, CheckCheck, Trash2, Sparkles } from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';
import { useAuth } from '../context/AuthContext';
import { formatDateTime } from '../lib/date';
import { Badge, Button, EmptyState, SketchDivider } from './ui';

export function NotificationBell() {
  const { notifications, unreadCount, panelOpen, setPanelOpen, loading, markAsRead, markAllAsRead, deleteNotification } = useNotifications();
  const { profile } = useAuth();
  const tz = profile?.timezone ?? 'Asia/Kolkata';

  return (
    <div className="relative">
      <button
        onClick={() => setPanelOpen(!panelOpen)}
        className="relative p-2.5 rounded-xl border border-ink/15 dark:border-night-ink/15 bg-[var(--paper-sheet)] shadow-sm hover:border-pencil-blue/50 transition-colors"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={panelOpen}
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-pencil-red text-white text-[11px] font-bold flex items-center justify-center animate-pop">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {panelOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setPanelOpen(false)} />
          <div className="absolute right-0 top-full mt-2 z-50 w-[min(92vw,390px)] max-h-[70vh] flex flex-col notebook-sheet rounded-2xl shadow-sticky p-0 overflow-hidden">
            <div className="flex items-center justify-between px-5 pt-4 pb-2">
              <div>
                <h3 className="font-hand text-2xl leading-none">Notebook Alerts</h3>
                <p className="text-xs text-ink-faint mt-1">{unreadCount} unread</p>
              </div>
              {unreadCount > 0 && (
                <Button variant="ghost" className="text-xs px-2.5 py-1.5" onClick={() => void markAllAsRead().catch(() => {})}>
                  <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                </Button>
              )}
            </div>
            <SketchDivider className="my-2" />
            <div className="overflow-y-auto px-4 pb-4 flex-1">
              {loading ? (
                <p className="text-sm text-ink-faint py-6 text-center">Opening your alerts…</p>
              ) : notifications.length === 0 ? (
                <EmptyState icon={<Bell className="w-8 h-8" />} title="All quiet here" text="Your reminders and milestone notes will appear in this notebook." />
              ) : (
                <ul className="space-y-2.5">
                  {notifications.map((n) => (
                    <li
                      key={n.id}
                      className={`group rounded-xl border p-3.5 transition-colors ${n.is_read
                        ? 'border-ink/10 bg-transparent opacity-80'
                        : 'border-pencil-blue/35 bg-pencil-blue/5 dark:bg-pencil-blue/10'}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-semibold text-sm leading-snug">{n.title}</p>
                            {!n.is_read && <span className="w-2 h-2 rounded-full bg-pencil-blue shrink-0" title="Unread" />}
                          </div>
                          <p className="text-xs text-ink-soft dark:text-night-ink/70 mt-1 leading-relaxed">{n.message}</p>
                          <div className="flex items-center gap-2 mt-2">
                            <span className="text-[11px] text-ink-faint">{formatDateTime(n.created_at, tz)}</span>
                            <Badge color={n.type === 'milestone' ? 'yellow' : n.type === 'reminder' ? 'blue' : 'purple'}>
                              {n.type === 'milestone' && <Sparkles className="w-3 h-3" />}
                              {n.type}
                            </Badge>
                          </div>
                        </div>
                        <div className="flex flex-col gap-1 shrink-0">
                          {!n.is_read && (
                            <button onClick={() => void markAsRead(n.id).catch(() => {})} className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 text-ink-faint hover:text-pencil-blue" title="Mark as read" aria-label="Mark as read">
                              <CheckCheck className="w-4 h-4" />
                            </button>
                          )}
                          <button onClick={() => void deleteNotification(n.id).catch(() => {})} className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 text-ink-faint hover:text-pencil-red" title="Delete notification" aria-label="Delete notification">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
