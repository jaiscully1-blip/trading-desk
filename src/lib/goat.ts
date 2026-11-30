// GOAT mentality: daily routines with streaks, Harada method charts, mood and energy, a 3-line diary, the urge log,
// a daily trade budget, a parking lot, a dopamine menu and a focus timer. Saved in this browser for the desk account
// (part of "Download my desk"). Streaks are allowed here only (Jai's choice); the rest of the desk stays quiet.
// Reminders and reflection only: nothing here places or blocks an order. Pure functions + a small store.
import { useSyncExternalStore } from 'react';
import { load, save } from './store';

export interface Routine { id: string; name: string; emoji: string; color: number }
/** days: weekdays it repeats on (0 = Sunday); empty = every day */
export interface Habit { id: string; routine: string; name: string; emoji: string; days: number[]; time?: string; harada?: string }
/** a goal bar: "18 of 30 days" counts days the linked habit was done (or days marked by hand) since it started */
export interface GoalBar { id: string; name: string; target: number; habit?: string; start: string; manual: string[] }
export type CellStatus = 0 | 1 | 2; // not started, doing, done
export interface Cell { text: string; status: CellStatus }
export interface HaradaSheet { why: string; deadline: string; success: string; obstacles: string; fixes: string; service: string }
export interface Harada { id: string; name: string; goal: string; pillars: string[]; actions: Cell[][]; sheet: HaradaSheet }
export interface DayLog { done: string[]; mood?: number; energy?: number; diary?: { good: string; bad: string; focus: string }; budgetSeen?: boolean }
export interface Urge { id: string; t: number; sym?: string; price?: number; why?: string; plan?: boolean; size?: boolean; tomorrow?: boolean; outcome: 'skipped' | 'took' | 'open' }
export interface Parked { id: string; t: number; text: string; done: boolean }
export interface Focus { until: number; task: string; mins: number; hideNews: boolean }
export interface GoatState {
  v: 1; routines: Routine[]; habits: Habit[]; goals: GoalBar[]; charts: Harada[]; chart: string; days: Record<string, DayLog>;
  myQuotes: { id: string; text: string; by: string }[]; favorites: string[]; parking: Parked[]; dopamine: string[]; budget: number;
  urges: Urge[]; focus: Focus | null;
}

export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
/** Local calendar day, YYYY-MM-DD. */
export const dayKey = (d: Date | number = Date.now()) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const fromKey = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k: string, n: number) => { const d = fromKey(k); d.setDate(d.getDate() + n); return dayKey(d); };
export const DAY_NAMES = ['Su', 'M', 'T', 'W', 'Th', 'F', 'Sa'];
export const daysLabel = (days: number[]) => (!days.length || days.length === 7 ? 'Daily' : days.length === 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d)) ? 'Weekdays' : [...days].sort().map((d) => DAY_NAMES[d]).join(' '));

/** Does the habit repeat on this day? */
export const isDue = (h: Pick<Habit, 'days'>, key: string) => !h.days.length || h.days.includes(fromKey(key).getDay());
export const isDone = (s: Pick<GoatState, 'days'>, id: string, key: string) => !!s.days[key]?.done.includes(id);

/** Current and best streak: days it was due and done in a row. Days it was not due are skipped; today not done yet
 *  does not break the streak (the day is not over). */
export function streak(s: Pick<GoatState, 'days'>, h: Pick<Habit, 'id' | 'days'>, today = dayKey(), lookback = 400) {
  let cur = 0, best = 0, run = 0, counting = true;
  for (let i = 0; i < lookback; i++) {
    const k = addDays(today, -i);
    if (!isDue(h, k)) continue;
    const done = isDone(s, h.id, k);
    if (i === 0 && !done) continue; // today still open
    if (done) { run++; if (counting) cur = run; } else { counting = false; best = Math.max(best, run); run = 0; }
  }
  return { cur, best: Math.max(best, run, cur) };
}

/** Days counted towards a goal bar since it started. */
export function goalCount(s: Pick<GoatState, 'days'>, g: GoalBar, today = dayKey()) {
  let n = 0;
  for (let k = g.start; k <= today; k = addDays(k, 1)) if ((g.habit && isDone(s, g.habit, k)) || g.manual.includes(k)) n++;
  return Math.min(n, g.target);
}

/** The last n days of one habit for a calendar strip: done, missed (was due), or not due. */
export function history(s: Pick<GoatState, 'days'>, h: Pick<Habit, 'id' | 'days'>, n = 35, today = dayKey()) {
  return Array.from({ length: n }, (_, i) => { const k = addDays(today, i - n + 1); return { k, st: isDone(s, h.id, k) ? 'done' : isDue(h, k) ? (k === today ? 'open' : 'miss') : 'off' } as const; });
}

/** Harada chart progress: per pillar, actions done out of actions written; overall the same. */
export function haradaProgress(c: Harada) {
  const pillars = c.actions.map((row) => { const filled = row.filter((x) => x.text.trim()); return { done: filled.filter((x) => x.status === 2).length, doing: filled.filter((x) => x.status === 1).length, of: filled.length }; });
  const done = pillars.reduce((a, p) => a + p.done, 0), of = pillars.reduce((a, p) => a + p.of, 0);
  return { pillars, done, of, pct: of ? Math.round((done / of) * 100) : 0 };
}
export const cellId = (chart: string, p: number, a: number) => `${chart}:${p}:${a}`;

/** One item per day from a list, the same all day, walking the whole list before repeating (stable order by salt). */
export function dailyPick<T>(xs: readonly T[], key = dayKey(), salt = 0): T | undefined {
  if (!xs.length) return undefined;
  const d = Math.floor(fromKey(key).getTime() / 86400_000 + 0.5);
  const step = [7, 11, 13, 17, 19, 23, 29, 31].find((p) => xs.length % p !== 0) ?? 1; // coprime step: every item once per cycle
  return xs[(((d + salt * 101) * step) % xs.length + xs.length) % xs.length];
}

/** Trades counted for the daily budget: those opened today. */
export const tradesToday = (created: number[], key = dayKey()) => created.filter((t) => dayKey(t) === key).length;

/** Mood / energy vs how much you traded: average trades on low (1-2) and high (4-5) days, once there are enough days. */
export function energyPattern(s: Pick<GoatState, 'days'>, created: number[], min = 3) {
  const per = new Map<string, number>(); for (const t of created) per.set(dayKey(t), (per.get(dayKey(t)) ?? 0) + 1);
  const bucket = (pick: (d: DayLog) => number | undefined) => {
    const lo: number[] = [], hi: number[] = [];
    for (const [k, d] of Object.entries(s.days)) { const v = pick(d); if (v == null) continue; (v <= 2 ? lo : v >= 4 ? hi : []).push(per.get(k) ?? 0); }
    const avg = (xs: number[]) => (xs.length >= min ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
    return { low: avg(lo), high: avg(hi), lowDays: lo.length, highDays: hi.length };
  };
  return { energy: bucket((d) => d.energy), mood: bucket((d) => d.mood) };
}

const emptyChart = (name: string, goal = ''): Harada => ({ id: uid(), name, goal, pillars: Array(8).fill(''), actions: Array.from({ length: 8 }, () => Array.from({ length: 8 }, () => ({ text: '', status: 0 as CellStatus }))), sheet: { why: '', deadline: '', success: '', obstacles: '', fixes: '', service: '' } });
export const newChart = emptyChart;

/** Starter routines from Jai's own habits (workout, pray, cardio, touch grass, journal), all editable or deletable. */
export function starter(today = dayKey()): GoatState {
  const r = (name: string, emoji: string, color: number): Routine => ({ id: uid(), name, emoji, color });
  const morning = r('Morning', '🌅', 1), pre = r('Pre-market', '📈', 2), after = r('After the close', '🌿', 3), evening = r('Evening', '🌙', 4);
  const h = (routine: Routine, name: string, emoji: string, days: number[] = [], time?: string): Habit => ({ id: uid(), routine: routine.id, name, emoji, days, time });
  const habits = [
    h(morning, 'Pray: morning verse and prayer', '🙏'), h(morning, 'Workout', '💪', [1, 2, 3, 4, 5]), h(morning, 'Mood and energy check', '🧭'),
    h(pre, 'Write my 3 rules for today', '📝', [1, 2, 3, 4, 5]), h(pre, 'No trades before 9:45', '⏳', [1, 2, 3, 4, 5]), h(pre, '3 minutes of breathing', '🫁', [1, 2, 3, 4, 5]),
    h(after, 'Cardio', '🏃'), h(after, 'Touch grass: 15 minutes outside', '🌱'),
    h(evening, 'Journal: 3-line diary', '📓'), h(evening, 'Evening prayer', '✝️'),
  ];
  const chart = emptyChart('Trading', 'Become a consistently profitable, calm trader');
  chart.pillars = ['Discipline', 'Risk', 'Setups', 'Mindset', 'Health', 'Faith', 'Review', 'Learning'];
  return {
    v: 1, routines: [morning, pre, after, evening], habits,
    goals: [{ id: uid(), name: 'No revenge trades', target: 30, start: today, manual: [] }],
    charts: [chart], chart: chart.id, days: {}, myQuotes: [], favorites: [], parking: [],
    dopamine: ['10 pushups', 'Walk around the block', 'Cold water on your face', 'One song, eyes closed', 'Stretch for 2 minutes', 'Step outside and look at the sky', 'Text someone you love', 'Make a coffee or tea slowly'],
    budget: 3, urges: [], focus: null,
  };
}

// ---------- store (shared by the page, the Home widget and the focus banner) ----------
const KEY = 'goat';
let state: GoatState | null = null;
const subs = new Set<() => void>();
const get = () => (state ??= load<GoatState | null>(KEY, null) ?? starter());
export const setGoat = (f: (s: GoatState) => GoatState) => { state = f(get()); save(KEY, state); subs.forEach((x) => x()); };
export const useGoat = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, get);
export const goatNow = get;

/** Check or uncheck a habit for a day. */
export const toggleDone = (s: GoatState, id: string, key = dayKey()): GoatState => {
  const d = s.days[key] ?? { done: [] };
  return { ...s, days: { ...s.days, [key]: { ...d, done: d.done.includes(id) ? d.done.filter((x) => x !== id) : [...d.done, id] } } };
};
export const patchDay = (s: GoatState, patch: Partial<DayLog>, key = dayKey()): GoatState => ({ ...s, days: { ...s.days, [key]: { ...(s.days[key] ?? { done: [] }), ...patch } } });
/** Is every habit due today done? */
export const routineDone = (s: GoatState, routine: string, key = dayKey()) => { const hs = s.habits.filter((h) => h.routine === routine && isDue(h, key)); return hs.length > 0 && hs.every((h) => isDone(s, h.id, key)); };
