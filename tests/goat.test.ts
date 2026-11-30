// GOAT mentality: streaks over scheduled days, goal bars, Harada progress, the daily pick, trade budget and the
// energy pattern.
import { describe, expect, it } from 'vitest';
import { dailyPick, daysLabel, energyPattern, goalCount, haradaProgress, history, isDue, newChart, starter, streak, toggleDone, tradesToday, type GoatState } from '../src/lib/goat';

const withDone = (ids: Record<string, string[]>): Pick<GoatState, 'days'> => ({ days: Object.fromEntries(Object.entries(ids).map(([k, d]) => [k, { done: d }])) });

describe('streaks', () => {
  const daily = { id: 'h', days: [] as number[] };
  it('counts days done in a row; today not done yet does not break it', () => {
    const s = withDone({ '2026-11-26': ['h'], '2026-11-27': ['h'], '2026-11-28': ['h'] });
    expect(streak(s, daily, '2026-11-29')).toEqual({ cur: 3, best: 3 });
    expect(streak(s, daily, '2026-11-28').cur).toBe(3);
  });
  it('a missed day starts again, best is kept', () => {
    const s = withDone({ '2026-11-20': ['h'], '2026-11-21': ['h'], '2026-11-22': ['h'], '2026-11-23': ['h'], '2026-11-25': ['h'], '2026-11-26': ['h'] });
    expect(streak(s, daily, '2026-11-27')).toEqual({ cur: 2, best: 4 });
  });
  it('days a habit is not due are skipped (Mon/Wed/Fri)', () => {
    const mwf = { id: 'h', days: [1, 3, 5] }; // 2026-11-23 is a Monday
    const s = withDone({ '2026-11-23': ['h'], '2026-11-25': ['h'], '2026-11-27': ['h'] });
    expect(isDue(mwf, '2026-11-28')).toBe(false);
    expect(streak(s, mwf, '2026-11-29').cur).toBe(3);
    expect(daysLabel([1, 3, 5])).toBe('M W F'); expect(daysLabel([])).toBe('Daily'); expect(daysLabel([1, 2, 3, 4, 5])).toBe('Weekdays');
  });
  it('history strip marks done, missed, off days and today open', () => {
    const h = history(withDone({ '2026-11-27': ['h'] }), { id: 'h', days: [1, 2, 3, 4, 5] }, 4, '2026-11-30');
    expect(h.map((x) => x.st)).toEqual(['done', 'off', 'off', 'open']); // Fri done, Sat/Sun off, Mon today
  });
});

describe('goals, Harada, budget', () => {
  it('goal bar counts linked habit days and hand-marked days since it started, capped at the target', () => {
    const s = withDone({ '2026-11-25': ['h'], '2026-11-26': ['h'], '2026-11-20': ['h'] });
    expect(goalCount(s, { id: 'g', name: 'x', target: 30, habit: 'h', start: '2026-11-24', manual: ['2026-11-27'] }, '2026-11-29')).toBe(3);
    expect(goalCount(s, { id: 'g', name: 'x', target: 2, habit: 'h', start: '2026-11-24', manual: [] }, '2026-11-29')).toBe(2);
  });
  it('Harada progress per pillar counts only written actions', () => {
    const c = newChart('t');
    c.actions[0][0] = { text: 'journal every trade', status: 2 }; c.actions[0][1] = { text: 'size check', status: 1 }; c.actions[3][0] = { text: 'meditate', status: 0 };
    const p = haradaProgress(c);
    expect(p.pillars[0]).toEqual({ done: 1, doing: 1, of: 2 });
    expect(p).toMatchObject({ done: 1, of: 3, pct: 33 });
  });
  it('trades opened today count against the budget', () => {
    const now = new Date(2026, 10, 29, 10).getTime();
    expect(tradesToday([now, now - 3600_000, now - 86400_000 * 2], '2026-11-29')).toBe(2);
  });
});

describe('daily pick', () => {
  it('is the same all day and walks the whole list before repeating', () => {
    const xs = Array.from({ length: 30 }, (_, i) => i);
    const seen = new Set<number>();
    for (let d = 1; d <= 30; d++) seen.add(dailyPick(xs, `2026-11-${String(d).padStart(2, '0')}`)!);
    expect(seen.size).toBe(30);
    expect(dailyPick(xs, '2026-11-05')).toBe(dailyPick(xs, '2026-11-05'));
    expect(dailyPick([], '2026-11-05')).toBeUndefined();
  });
});

describe('energy pattern and starter', () => {
  it('compares trades on low- and high-energy days once there are enough days', () => {
    const days: GoatState['days'] = { '2026-11-02': { done: [], energy: 1 }, '2026-11-03': { done: [], energy: 2 }, '2026-11-04': { done: [], energy: 1 }, '2026-11-05': { done: [], energy: 5 }, '2026-11-06': { done: [], energy: 4 }, '2026-11-09': { done: [], energy: 5 } };
    const at = (k: string, n: number) => Array.from({ length: n }, () => new Date(`${k}T15:00:00`).getTime());
    const created = [...at('2026-11-02', 6), ...at('2026-11-03', 4), ...at('2026-11-04', 5), ...at('2026-11-05', 1), ...at('2026-11-06', 2), ...at('2026-11-09', 0)];
    expect(energyPattern({ days }, created).energy).toEqual({ low: 5, high: 1, lowDays: 3, highDays: 3 });
    expect(energyPattern({ days: {} }, created).energy.low).toBeNull();
  });
  it('starts with Jai\'s habits and toggles a check', () => {
    const s = starter('2026-11-29');
    expect(s.habits.map((h) => h.name).join(' ')).toMatch(/Workout.*Pray|Pray.*Workout/);
    expect(s.habits.some((h) => /Cardio/.test(h.name)) && s.habits.some((h) => /Touch grass/.test(h.name)) && s.habits.some((h) => /Journal/.test(h.name))).toBe(true);
    const t = toggleDone(s, s.habits[0].id, '2026-11-29');
    expect(t.days['2026-11-29'].done).toEqual([s.habits[0].id]);
    expect(toggleDone(t, s.habits[0].id, '2026-11-29').days['2026-11-29'].done).toEqual([]);
  });
});
