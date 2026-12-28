export type ScheduleMode = 'everyday' | 'weekdays';
export type TrackingMode = 'manual' | 'automatic';
export type NotificationType = 'reminder' | 'milestone' | 'test' | 'info';
export type NotificationChannel = 'in_app' | 'push' | 'both';

export interface Profile {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  theme: 'light' | 'dark';
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface ConnectedPlatform {
  id: string;
  user_id: string;
  platform_key: string;
  custom_name: string | null;
  profile_handle: string | null;
  profile_url: string;
  tracking_mode: TrackingMode;
  verified_total_solved: number | null;
  verified_active_days: number | null;
  verified_current_streak: number | null;
  verified_longest_streak: number | null;
  verified_calendar: Record<string, number> | null;
  verified_contests_participated: number | null;
  verified_rank: string | null;
  verified_score: string | null;
  verified_extra: Record<string, unknown> | null;
  verified_stats_at: string | null;
  last_synced_at: string | null;
  last_sync_error: string | null;
  created_at: string;
}

export interface CodingActivity {
  id: string;
  user_id: string;
  platform_id: string | null;
  platform_key: string;
  solved_on: string; // YYYY-MM-DD in the user's timezone
  problems_solved: number;
  title: string | null;
  source: 'manual' | 'automatic';
  created_at: string;
}

export interface DailyStreak {
  user_id: string;
  streak_date: string;
  problems_solved: number;
  streak_length: number;
}

export interface StreakSummary {
  user_id: string;
  current_streak: number;
  longest_streak: number;
  previous_longest_streak: number;
  last_activity_date: string | null;
  celebrated_milestones: number[];
  updated_at: string;
}

export interface ReminderPreferences {
  user_id: string;
  enabled: boolean;
  schedule_mode: ScheduleMode;
  weekdays: number[]; // 0 = Sunday ... 6 = Saturday
  reminder_time: string; // HH:MM 24h
  timezone: string;
  in_app_enabled: boolean;
  push_enabled: boolean;
  updated_at: string;
}

export interface PushSubscriptionRow {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  user_agent: string | null;
  created_at: string;
  last_used_at: string | null;
  last_error: string | null;
}

export interface AppNotification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: NotificationType;
  channel: NotificationChannel;
  is_read: boolean;
  created_at: string;
  read_at: string | null;
}

export interface Certificate {
  id: string;
  user_id: string;
  title: string;
  issuing_organization: string;
  issue_date: string | null;
  description: string | null;
  file_path: string;
  file_name: string;
  file_type: string;
  file_size: number;
  storage_mode?: 'storage' | 'database';
  created_at: string;
  updated_at: string;
}

export interface DashboardData {
  summary: StreakSummary | null;
  weeklyActivity: { date: string; label: string; solved: number }[];
  todaySolved: number;
  todaySubmissions: number;
  todayByPlatform: Record<string, number>;
  totalCertificates: number;
  connectedPlatforms: ConnectedPlatform[];
  recentNotifications: AppNotification[];
  reminderPreferences: ReminderPreferences | null;
}
