import { addDays, daysBetween } from './date';

export const MOTIVATIONAL_MESSAGES = [
  "One missed day doesn't define your journey. Start again today!",
  "Your streak ended, but your journey hasn't.",
  'Consistency is built by coming back, not by never falling.',
  "Every expert was once a beginner. Let's build your next streak!",
];

export const CELEBRATION_MESSAGES: Record<number, string> = {
  7: 'Seven days of showing up! Your notebook is filling with momentum.',
  30: 'Thirty days of steady practice — that is real consistency!',
  100: 'A hundred days! You have built a habit that lasts.',
};

export interface ComputedStreak {
  currentStreak: number;
  longestStreak: number;
  previousLongestStreak: number;
  lastActivityDate: string | null;
  todayCompleted: boolean;
  missedYesterday: boolean;
}

/** Pure computation from distinct solved dates (YYYY-MM-DD), used for previews and tests. */
export function computeStreak(solvedDates: string[], today: string): ComputedStreak {
  const unique = [...new Set(solvedDates)].sort();
  if (unique.length === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      previousLongestStreak: 0,
      lastActivityDate: null,
      todayCompleted: false,
      missedYesterday: false,
    };
  }

  const segments: { start: string; end: string; length: number }[] = [];
  let start = unique[0];
  let prev = unique[0];
  let length = 1;

  for (let i = 1; i < unique.length; i++) {
    const cur = unique[i];
    if (daysBetween(prev, cur) === 1) {
      length++;
    } else {
      segments.push({ start, end: prev, length });
      start = cur;
      length = 1;
    }
    prev = cur;
  }
  segments.push({ start, end: prev, length });

  const sorted = [...segments].sort((a, b) => b.length - a.length);
  const longestStreak = sorted[0]?.length ?? 0;
  const previousLongestStreak = sorted[1]?.length ?? 0;

  const lastActivityDate = unique[unique.length - 1];
  const todayCompleted = unique.includes(today);
  const yesterday = addDays(today, -1);

  // A streak stays alive through today even before today's solve; it breaks only when yesterday was missed.
  const currentSegment = segments.find((s) => s.end === lastActivityDate);
  const streakAlive = lastActivityDate === today || lastActivityDate === yesterday;
  const currentStreak = streakAlive ? (currentSegment?.length ?? 0) : 0;
  const missedYesterday = !todayCompleted && !streakAlive && currentStreak === 0 && longestStreak > 0;

  return { currentStreak, longestStreak, previousLongestStreak, lastActivityDate, todayCompleted, missedYesterday };
}

export function motivationalMessage(currentStreak: number, missedYesterday: boolean): string {
  if (missedYesterday) {
    return MOTIVATIONAL_MESSAGES[Math.floor(Math.random() * MOTIVATIONAL_MESSAGES.length)];
  }
  if (currentStreak === 0) return "Every expert was once a beginner. Let's build your next streak!";
  if (currentStreak >= 30) return 'Look at you go — your consistency is becoming second nature.';
  return 'Small steps every day add up to something remarkable. Keep going!';
}
