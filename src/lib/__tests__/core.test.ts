import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, localDate, weekdayIndex } from '../date';
import { computeStreak, motivationalMessage } from '../streaks';
import { CATEGORY_NAMES, LANGUAGES } from '../codingBasics';
import { PLATFORMS } from '../platforms';

describe('date helpers', () => {
  it('formats local date in Asia/Kolkata', () => {
    expect(localDate(new Date('2026-01-01T18:30:00Z'), 'Asia/Kolkata')).toBe('2026-01-02');
    expect(localDate(new Date('2026-01-01T18:29:00Z'), 'Asia/Kolkata')).toBe('2026-01-01');
  });
  it('computes weekday in timezone', () => {
    expect(weekdayIndex(new Date('2026-01-04T12:00:00Z'), 'Asia/Kolkata')).toBe(0); // Sunday
  });
  it('adds days across month boundaries', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(daysBetween('2026-01-01', '2026-01-08')).toBe(7);
  });
});

describe('streak computation', () => {
  const today = '2026-03-10';
  it('handles empty history', () => {
    const s = computeStreak([], today);
    expect(s.currentStreak).toBe(0);
    expect(s.longestStreak).toBe(0);
  });
  it('keeps streak alive before today if yesterday was solved', () => {
    const s = computeStreak(['2026-03-05', '2026-03-06', '2026-03-07', '2026-03-08', '2026-03-09'], today);
    expect(s.currentStreak).toBe(5);
    expect(s.todayCompleted).toBe(false);
    expect(s.missedYesterday).toBe(false);
  });
  it('breaks streak when yesterday missed, preserves longest and previous longest', () => {
    const s = computeStreak(['2026-02-01', '2026-02-02', '2026-02-03', '2026-03-01', '2026-03-02'], today);
    expect(s.currentStreak).toBe(0);
    expect(s.longestStreak).toBe(3);
    expect(s.previousLongestStreak).toBe(2);
    expect(s.missedYesterday).toBe(true);
    expect(motivationalMessage(0, true)).toMatch(/doesn't define|journey|coming back|beginner/i);
  });
  it('counts gaps as separate segments', () => {
    const s = computeStreak(['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-08', '2026-03-09', '2026-03-10'], today);
    expect(s.currentStreak).toBe(3);
    expect(s.longestStreak).toBe(3);
    expect(s.previousLongestStreak).toBe(3);
    expect(s.todayCompleted).toBe(true);
  });
});

describe('coding basics reference', () => {
  it('contains all 5 languages in order with all 10 topics', () => {
    expect(LANGUAGES.map((l) => l.id)).toEqual(['c', 'cpp', 'java', 'python', 'javascript']);
    for (const lang of LANGUAGES) {
      expect(lang.topics.map((t) => t.category)).toEqual([...CATEGORY_NAMES]);
      expect(lang.methods.length).toBeGreaterThanOrEqual(10);
      for (const m of lang.methods) {
        expect(CATEGORY_NAMES).toContain(m.category);
        expect(m.syntax.length).toBeGreaterThan(0);
        expect(m.example.length).toBeGreaterThan(0);
        expect(m.output.length).toBeGreaterThan(0);
      }
    }
  });
  it('includes required methods', () => {
    const byLang = Object.fromEntries(LANGUAGES.map((l) => [l.id, l.methods.map((m) => m.name)]));
    for (const name of ['append()', 'len()', 'sort()', 'split()', 'join()']) expect(byLang.python).toContain(name);
    for (const name of ['push_back()', 'size()', 'sort()', 'substr()']) expect(byLang.cpp).toContain(name);
    for (const name of ['add()', 'size()', 'contains()', 'substring()']) expect(byLang.java).toContain(name);
    for (const name of ['push()', 'map()', 'filter()', 'reduce()']) expect(byLang.javascript).toContain(name);
  });
});

describe('platform catalog', () => {
  it('includes all required platforms', () => {
    const keys = PLATFORMS.map((p) => p.key);
    expect(keys).toEqual(expect.arrayContaining([
      'leetcode', 'geeksforgeeks', 'codechef', 'codeforces', 'hackerrank', 'atcoder', 'codingninjas', 'hackerearth', 'other',
    ]));
  });
});
