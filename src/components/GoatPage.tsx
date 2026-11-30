// GOAT mentality: daily routines with streaks, the Harada method (64-box chart and goal sheet), mood and energy, a
// 3-line diary, the urge pause, the daily trade budget, breathing, a focus timer, a parking lot, a dopamine menu, and a
// library of quotes, scripture (Douay-Rheims) and Mark Douglas-style rules. Your own records only (saved in this
// browser). Reminders and reflection: nothing here places, blocks or changes an order.
import { useEffect, useMemo, useState } from 'react';
import {
  cellId, dailyPick, dayKey, daysLabel, DAY_NAMES, energyPattern, goalCount, haradaProgress, history, isDone, isDue, newChart, patchDay,
  setGoat, streak, toggleDone, tradesToday, uid, useGoat, type CellStatus, type GoatState, type Habit, type Harada, type HaradaSheet, type Urge,
} from '../lib/goat';
import { MOMENTS, QUOTES, VERSES, type Moment, type Quote } from '../lib/goatLib';
import { CHALLENGES, DOUGLAS_RULES, DOUGLAS_TRUTHS, MIND_TIPS, URGE_QUESTIONS } from '../lib/goatMind';
import { usePersisted } from '../lib/store';

type Tab = 'today' | 'harada' | 'mind' | 'library';
const pick = <T,>(xs: T[]) => { const r = new Uint32Array(1); crypto.getRandomValues(r); return xs[r[0] % xs.length]; };
const fmtMin = (ms: number) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const allQuotes = (s: GoatState): Quote[] => [...QUOTES, ...s.myQuotes.map((q) => ({ text: q.text, by: q.by || 'Me', src: 'my quote', tag: 'trader' as const }))];

export default function GoatPage({ entries, price }: { entries: number[]; price: (sym: string) => number | null }) {
  const [tab, setTab] = usePersisted<Tab>('goatTab', 'today');
  const tabs: { id: Tab; label: string }[] = [{ id: 'today', label: 'Today' }, { id: 'harada', label: 'Harada' }, { id: 'mind', label: 'Mind' }, { id: 'library', label: 'Library' }];
  return (
    <div className="goat">
      <div className="goat-top">
        <h2>GOAT mentality</h2>
        <div className="goat-tabs" role="tablist">{tabs.map((t) => <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>{t.label}</button>)}</div>
      </div>
      {tab === 'today' && <Today entries={entries} price={price} />}
      {tab === 'harada' && <HaradaTab />}
      {tab === 'mind' && <Mind />}
      {tab === 'library' && <Library />}
    </div>
  );
}

/* ---------------- Today ---------------- */
function Today({ entries, price }: { entries: number[]; price: (sym: string) => number | null }) {
  const s = useGoat(), today = dayKey();
  const due = s.habits.filter((h) => isDue(h, today)), doneN = due.filter((h) => isDone(s, h.id, today)).length;
  return (
    <div className="goat-today">
      <div className="goat-col">
        <div className="goat-day"><b>{new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</b><span className="goat-pill">{doneN}/{due.length} done</span></div>
        <Checklist />
        <Goals />
      </div>
      <div className="goat-col">
        <DailyCards />
        <Budget entries={entries} />
        <UrgeBox price={price} />
        <MoodEnergy entries={entries} />
        <Diary />
      </div>
    </div>
  );
}

function Checklist() {
  const s = useGoat(), today = dayKey();
  const [edit, setEdit] = useState<string | null>(null), [open, setOpen] = useState<string | null>(null);
  const [collapsed, setCollapsed] = usePersisted<string[]>('goatCollapsed', []);
  const upd = (f: (x: GoatState) => GoatState) => setGoat(f);
  const setHabit = (id: string, p: Partial<Habit>) => upd((x) => ({ ...x, habits: x.habits.map((h) => (h.id === id ? { ...h, ...p } : h)) }));
  const moveHabit = (h: Habit, dir: -1 | 1) => upd((x) => {
    const mine = x.habits.filter((y) => y.routine === h.routine), i = mine.findIndex((y) => y.id === h.id), j = i + dir;
    if (j < 0 || j >= mine.length) return x;
    const a = x.habits.indexOf(mine[i]), b = x.habits.indexOf(mine[j]), hs = [...x.habits]; [hs[a], hs[b]] = [hs[b], hs[a]]; return { ...x, habits: hs };
  });
  const moveRoutine = (id: string, dir: -1 | 1) => upd((x) => { const i = x.routines.findIndex((r) => r.id === id), j = i + dir; if (j < 0 || j >= x.routines.length) return x; const rs = [...x.routines]; [rs[i], rs[j]] = [rs[j], rs[i]]; return { ...x, routines: rs }; });
  return (
    <div className="goat-list">
      {s.routines.map((r) => {
        const hs = s.habits.filter((h) => h.routine === r.id), dueHs = hs.filter((h) => isDue(h, today)), n = dueHs.filter((h) => isDone(s, h.id, today)).length;
        const isEdit = edit === r.id, isCol = collapsed.includes(r.id) && !isEdit;
        return (
          <section key={r.id} className={`goat-routine c${r.color}`}>
            <header>
              <button className="goat-rh" onClick={() => setCollapsed((c) => (c.includes(r.id) ? c.filter((x) => x !== r.id) : [...c, r.id]))} aria-expanded={!isCol}>
                <span className="goat-emo">{r.emoji}</span><b>{r.name}</b><span className="small muted">{n}/{dueHs.length}</span><span className="goat-caret">{isCol ? '▸' : '▾'}</span>
              </button>
              <button className="chip sm" onClick={() => setEdit(isEdit ? null : r.id)}>{isEdit ? 'Done' : 'Edit'}</button>
            </header>
            {isEdit && (
              <div className="goat-redit">
                <input className="goat-emoin" value={r.emoji} onChange={(e) => upd((x) => ({ ...x, routines: x.routines.map((y) => (y.id === r.id ? { ...y, emoji: e.target.value.slice(0, 4) } : y)) }))} aria-label="Routine emoji" />
                <input value={r.name} onChange={(e) => upd((x) => ({ ...x, routines: x.routines.map((y) => (y.id === r.id ? { ...y, name: e.target.value.slice(0, 40) } : y)) }))} aria-label="Routine name" />
                <span className="goat-colors">{[1, 2, 3, 4, 5, 6].map((c) => <button key={c} className={`goat-sw c${c} ${r.color === c ? 'on' : ''}`} onClick={() => upd((x) => ({ ...x, routines: x.routines.map((y) => (y.id === r.id ? { ...y, color: c } : y)) }))} aria-label={`Colour ${c}`} />)}</span>
                <span className="goat-arrows"><button onClick={() => moveRoutine(r.id, -1)} aria-label="Move routine up">↑</button><button onClick={() => moveRoutine(r.id, 1)} aria-label="Move routine down">↓</button></span>
                <DeleteBtn label={`Delete ${r.name} and its items`} onYes={() => { upd((x) => ({ ...x, routines: x.routines.filter((y) => y.id !== r.id), habits: x.habits.filter((h) => h.routine !== r.id) })); setEdit(null); }} />
              </div>
            )}
            {!isCol && hs.map((h) => {
              const done = isDone(s, h.id, today), st = streak(s, h, today), dueToday = isDue(h, today);
              if (isEdit) return (
                <div key={h.id} className="goat-hedit">
                  <input className="goat-emoin" value={h.emoji} onChange={(e) => setHabit(h.id, { emoji: e.target.value.slice(0, 4) })} aria-label="Item emoji" />
                  <input value={h.name} onChange={(e) => setHabit(h.id, { name: e.target.value.slice(0, 80) })} aria-label="Item name" />
                  <span className="goat-days">{DAY_NAMES.map((d, i) => <button key={d} className={!h.days.length || h.days.includes(i) ? 'on' : ''} onClick={() => { const cur = h.days.length ? h.days : [0, 1, 2, 3, 4, 5, 6]; const nx = cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i].sort(); setHabit(h.id, { days: nx.length === 7 ? [] : nx }); }} aria-label={`Repeat on ${d}`}>{d}</button>)}</span>
                  <input type="time" value={h.time ?? ''} onChange={(e) => setHabit(h.id, { time: e.target.value || undefined })} aria-label="Time (optional)" />
                  <span className="goat-arrows"><button onClick={() => moveHabit(h, -1)} aria-label="Move item up">↑</button><button onClick={() => moveHabit(h, 1)} aria-label="Move item down">↓</button></span>
                  <DeleteBtn label={`Delete ${h.name}`} onYes={() => upd((x) => ({ ...x, habits: x.habits.filter((y) => y.id !== h.id) }))} />
                </div>
              );
              return (
                <div key={h.id} className={`goat-row ${done ? 'done' : ''} ${dueToday ? '' : 'off'}`}>
                  <button className="goat-rowmain" onClick={() => setOpen(open === h.id ? null : h.id)} title="Show history">
                    <span className="goat-emo">{h.emoji}</span>
                    <span className="goat-rowtxt"><span>{h.name}</span><small className="muted">{daysLabel(h.days)}{h.time ? ` · ⏰ ${h.time}` : ''}{st.cur > 0 ? ` · ✓ ${st.cur}` : ''}{!dueToday ? ' · not today' : ''}</small></span>
                  </button>
                  <button className={`goat-check ${done ? 'on' : ''}`} onClick={() => setGoat((x) => toggleDone(x, h.id))} aria-pressed={done} aria-label={`${done ? 'Uncheck' : 'Check off'} ${h.name}`}>{done ? '✓' : ''}</button>
                  {open === h.id && <HabitHistory h={h} />}
                </div>
              );
            })}
            {isEdit && <button className="chip sm goat-add" onClick={() => upd((x) => ({ ...x, habits: [...x.habits, { id: uid(), routine: r.id, name: 'New item', emoji: '⭐', days: [] }] }))}>+ Add item</button>}
          </section>
        );
      })}
      <button className="chip sm goat-add" onClick={() => { const id = uid(); setGoat((x) => ({ ...x, routines: [...x.routines, { id, name: 'New routine', emoji: '✨', color: (x.routines.length % 6) + 1 }] })); setEdit(id); }}>+ Add routine</button>
    </div>
  );
}

function HabitHistory({ h }: { h: Habit }) {
  const s = useGoat(), st = streak(s, h), days = history(s, h, 35);
  return (
    <div className="goat-hist">
      <div className="goat-cal">{days.map((d) => <button key={d.k} className={`goat-cd ${d.st}`} title={`${d.k}: ${d.st === 'done' ? 'done' : d.st === 'miss' ? 'missed' : d.st === 'open' ? 'today' : 'not scheduled'}`} onClick={() => d.st !== 'off' && setGoat((x) => toggleDone(x, h.id, d.k))} aria-label={`${d.k} ${d.st}`} />)}</div>
      <span className="small muted">Current streak {st.cur} · best {st.best} · tap a past day to fix it</span>
    </div>
  );
}

function DeleteBtn({ label, onYes }: { label: string; onYes: () => void }) {
  const [ask, setAsk] = useState(false);
  return ask ? <span className="goat-del"><button className="chip sm dn" onClick={onYes}>Delete</button><button className="chip sm" onClick={() => setAsk(false)}>Keep</button></span>
    : <button className="goat-x" onClick={() => setAsk(true)} aria-label={label} title={label}>✕</button>;
}

function Goals() {
  const s = useGoat(), today = dayKey();
  const [edit, setEdit] = useState(false);
  const upd = (id: string, p: Partial<GoatState['goals'][number]>) => setGoat((x) => ({ ...x, goals: x.goals.map((g) => (g.id === id ? { ...g, ...p } : g)) }));
  return (
    <section className="goat-card">
      <header className="goat-ch"><b>🎯 Goals</b><button className="chip sm" onClick={() => setEdit((e) => !e)}>{edit ? 'Done' : 'Edit'}</button></header>
      {s.goals.map((g) => {
        const n = goalCount(s, g, today), pct = Math.round((n / Math.max(1, g.target)) * 100), marked = g.manual.includes(today);
        return (
          <div key={g.id} className="goat-goal">
            {edit ? (
              <div className="goat-gedit">
                <input value={g.name} onChange={(e) => upd(g.id, { name: e.target.value.slice(0, 60) })} aria-label="Goal" />
                <input type="number" min={1} max={365} value={g.target} onChange={(e) => upd(g.id, { target: Math.max(1, Math.min(365, Number(e.target.value) || 1)) })} aria-label="Days" />
                <select value={g.habit ?? ''} onChange={(e) => upd(g.id, { habit: e.target.value || undefined })} aria-label="Counts days when this item is done"><option value="">Mark days by hand</option>{s.habits.map((h) => <option key={h.id} value={h.id}>Counts: {h.name}</option>)}</select>
                <DeleteBtn label={`Delete goal ${g.name}`} onYes={() => setGoat((x) => ({ ...x, goals: x.goals.filter((y) => y.id !== g.id) }))} />
              </div>
            ) : <div className="goat-gh"><span>{g.name}</span>{!g.habit && <button className={`chip sm ${marked ? 'on' : ''}`} onClick={() => upd(g.id, { manual: marked ? g.manual.filter((k) => k !== today) : [...g.manual, today] })}>{marked ? '✓ Today' : 'Mark today'}</button>}</div>}
            <div className="goat-bar"><i style={{ width: `${pct}%` }} /><span>{pct}% · {n} of {g.target} days</span></div>
          </div>
        );
      })}
      {edit && <button className="chip sm goat-add" onClick={() => setGoat((x) => ({ ...x, goals: [...x.goals, { id: uid(), name: 'New goal', target: 30, start: today, manual: [] }] }))}>+ Add goal</button>}
    </section>
  );
}

function DailyCards() {
  const s = useGoat(), today = dayKey();
  const [moment, setMoment] = usePersisted<Moment>('goatMoment', 'morning');
  const qs = useMemo(() => allQuotes(s), [s]);
  const q = dailyPick(qs, today, 1), tip = dailyPick(MIND_TIPS, today, 2), ch = dailyPick(CHALLENGES, today, 3);
  const verses = VERSES.filter((v) => v.moment === moment), v = dailyPick(verses, today, 4);
  const fav = q ? s.favorites.includes(q.text) : false;
  return (
    <>
      {q && <section className="goat-card goat-quote"><header className="goat-ch"><b>💬 Quote of the day</b><button className={`goat-star ${fav ? 'on' : ''}`} onClick={() => setGoat((x) => ({ ...x, favorites: fav ? x.favorites.filter((t) => t !== q.text) : [...x.favorites, q.text] }))} aria-pressed={fav} aria-label="Save to favorites">{fav ? '★' : '☆'}</button></header><blockquote>{q.text}</blockquote><span className="small muted">{q.by}{q.src !== 'my quote' ? ` · ${q.src}` : ''}</span></section>}
      <section className="goat-card goat-verse">
        <header className="goat-ch"><b>✝️ Scripture</b><span className="small muted">Douay-Rheims</span></header>
        <div className="goat-chips">{MOMENTS.map((m) => <button key={m.id} className={`chip sm ${m.id === moment ? 'on' : ''}`} onClick={() => setMoment(m.id)}>{m.label}</button>)}</div>
        {v ? <><blockquote>{v.text}</blockquote><span className="small muted">{v.ref}</span></> : <p className="small muted">No verse for this moment yet.</p>}
      </section>
      <section className="goat-card"><header className="goat-ch"><b>🧠 Today's mindset</b></header><p>{tip}</p><p className="goat-chal"><b>Challenge:</b> {ch}</p></section>
    </>
  );
}

function Budget({ entries }: { entries: number[] }) {
  const s = useGoat(), n = tradesToday(entries);
  return (
    <section className="goat-card">
      <header className="goat-ch"><b>🎟 Trade budget</b><label className="small muted">max <input type="number" min={1} max={20} value={s.budget} onChange={(e) => setGoat((x) => ({ ...x, budget: Math.max(1, Math.min(20, Number(e.target.value) || 1)) }))} aria-label="Trades per day" /> a day</label></header>
      <div className="goat-dots">{Array.from({ length: Math.max(s.budget, n) }, (_, i) => <i key={i} className={i < n ? (i >= s.budget ? 'over' : 'used') : ''} />)}</div>
      <span className="small muted">{n >= s.budget ? `Budget reached (${n} of ${s.budget}). Close the chart for today.` : `${n} of ${s.budget} trades today (from your journal).`}</span>
    </section>
  );
}

function UrgeBox({ price }: { price: (sym: string) => number | null }) {
  const s = useGoat();
  const [open, setOpen] = useState(false);
  const recent = s.urges.slice(0, 6), skipped = s.urges.filter((u) => u.outcome === 'skipped').length;
  return (
    <section className="goat-card">
      <header className="goat-ch"><b>🛑 Urge to chase?</b><span className="small muted">{skipped} skipped so far</span></header>
      <button className="btn primary goat-urge" onClick={() => setOpen(true)}>I want to chase</button>
      {recent.length > 0 && <ul className="goat-urges">{recent.map((u) => { const now = u.sym ? price(u.sym) : null, ch = u.price && now ? ((now - u.price) / u.price) * 100 : null; return <li key={u.id} className="small"><span className="muted">{new Date(u.t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span> {u.sym && <b>{u.sym}</b>} {u.outcome === 'skipped' ? 'skipped' : 'took it'}{ch != null && <span className={ch >= 0 ? 'up' : 'down'}> · since then {ch >= 0 ? '+' : ''}{ch.toFixed(1)}%</span>}{u.why && <span className="muted"> · {u.why}</span>}</li>; })}</ul>}
      {open && <UrgeFlow price={price} onClose={() => setOpen(false)} />}
    </section>
  );
}

function UrgeFlow({ price, onClose }: { price: (sym: string) => number | null; onClose: () => void }) {
  const [start] = useState(Date.now()), [now, setNow] = useState(Date.now());
  const [ans, setAns] = useState<Record<string, boolean | undefined>>({}), [sym, setSym] = useState(''), [why, setWhy] = useState('');
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(id); }, []);
  const left = 90_000 - (now - start), waiting = left > 0, phase = Math.floor(((now - start) / 4000) % 4);
  const log = (outcome: Urge['outcome']) => { const S = sym.trim().toUpperCase(); setGoat((x) => ({ ...x, urges: [{ id: uid(), t: Date.now(), sym: S || undefined, price: S ? price(S) ?? undefined : undefined, why: why.trim() || undefined, plan: ans.plan, size: ans.size, tomorrow: ans.tomorrow, outcome }, ...x.urges].slice(0, 300) })); onClose(); };
  const allYes = URGE_QUESTIONS.every((q) => ans[q.key] === true);
  return (
    <div className="goat-modal" role="dialog" aria-label="Urge pause">
      <div className="goat-mbox">
        {waiting ? (
          <>
            <h3>Pause. Breathe with the square.</h3>
            <div className={`goat-breath p${phase}`}><span>{['Breathe in', 'Hold', 'Breathe out', 'Hold'][phase]}</span></div>
            <p className="big num">{fmtMin(left)}</p>
            <p className="small muted">The urge peaks and fades. You can answer the questions when the timer ends.</p>
            <button className="chip sm" onClick={onClose}>The urge passed, close</button>
          </>
        ) : (
          <>
            <h3>Three questions</h3>
            {URGE_QUESTIONS.map((q) => <div key={q.key} className="goat-q"><span>{q.q}</span><span><button className={`chip sm ${ans[q.key] === true ? 'on' : ''}`} onClick={() => setAns((a) => ({ ...a, [q.key]: true }))}>Yes</button><button className={`chip sm ${ans[q.key] === false ? 'on' : ''}`} onClick={() => setAns((a) => ({ ...a, [q.key]: false }))}>No</button></span></div>)}
            <div className="goat-urgein"><input value={sym} onChange={(e) => setSym(e.target.value.toUpperCase().slice(0, 10))} placeholder="Ticker (optional)" aria-label="Ticker" /><input value={why} onChange={(e) => setWhy(e.target.value.slice(0, 120))} placeholder="What triggered it? (optional)" aria-label="Trigger" /></div>
            <p className="small">{allYes ? 'All yes: if it is your setup, follow your plan.' : 'Any "no" means it is not your trade. Skipping costs nothing.'}</p>
            <div className="goat-mact"><button className="btn primary" onClick={() => log('skipped')}>Skip it</button><button className="btn" onClick={() => log('took')}>It's in my plan</button></div>
          </>
        )}
      </div>
    </div>
  );
}

function MoodEnergy({ entries }: { entries: number[] }) {
  const s = useGoat(), d = s.days[dayKey()];
  const pat = energyPattern(s, entries).energy;
  const row = (k: 'mood' | 'energy', faces: string[]) => <div className="goat-scale"><span className="small">{k === 'mood' ? 'Mood' : 'Energy'}</span>{faces.map((f, i) => <button key={i} className={d?.[k] === i + 1 ? 'on' : ''} onClick={() => setGoat((x) => patchDay(x, { [k]: i + 1 }))} aria-label={`${k} ${i + 1} of 5`}>{f}</button>)}</div>;
  return (
    <section className="goat-card">
      <header className="goat-ch"><b>🧭 Mood and energy</b></header>
      {row('mood', ['😞', '😕', '😐', '🙂', '😄'])}
      {row('energy', ['🪫', '😴', '🙂', '⚡', '🔥'])}
      {pat.low != null && pat.high != null ? <p className="small">On low-energy days you average <b>{pat.low}</b> trades; on high-energy days <b>{pat.high}</b>.</p> : <p className="small muted">After a few low- and high-energy days, this shows how energy affects your trading.</p>}
    </section>
  );
}

function Diary() {
  const s = useGoat(), d = s.days[dayKey()]?.diary ?? { good: '', bad: '', focus: '' };
  const set = (k: keyof typeof d, v: string) => setGoat((x) => patchDay(x, { diary: { ...d, [k]: v.slice(0, 300) } }));
  return (
    <section className="goat-card">
      <header className="goat-ch"><b>📓 3-line diary</b></header>
      <input value={d.good} onChange={(e) => set('good', e.target.value)} placeholder="What went well today" aria-label="What went well" />
      <input value={d.bad} onChange={(e) => set('bad', e.target.value)} placeholder="What didn't" aria-label="What didn't go well" />
      <input value={d.focus} onChange={(e) => set('focus', e.target.value)} placeholder="Tomorrow's one focus" aria-label="Tomorrow's focus" />
    </section>
  );
}

/* ---------------- Harada ---------------- */
// 9 x 9: the centre block holds the goal and the 8 pillars; each outer block holds one pillar and its 8 actions
const RING = [0, 1, 2, 3, 5, 6, 7, 8];
type Sel = { kind: 'goal' } | { kind: 'pillar'; p: number } | { kind: 'action'; p: number; a: number };
function HaradaTab() {
  const s = useGoat(), c = s.charts.find((x) => x.id === s.chart) ?? s.charts[0];
  const [sel, setSel] = useState<Sel | null>(null);
  if (!c) return <button className="btn primary" onClick={() => { const n = newChart('My chart'); setGoat((x) => ({ ...x, charts: [n], chart: n.id })); }}>Start a Harada chart</button>;
  const prog = haradaProgress(c);
  const updC = (f: (h: Harada) => Harada) => setGoat((x) => ({ ...x, charts: x.charts.map((h) => (h.id === c.id ? f(h) : h)) }));
  const cell = (b: number, i: number) => {
    if (b === 4) return i === 4 ? { sel: { kind: 'goal' } as Sel, text: c.goal, cls: 'goal' } : { sel: { kind: 'pillar', p: RING.indexOf(i) } as Sel, text: c.pillars[RING.indexOf(i)], cls: 'pillar' };
    const p = RING.indexOf(b);
    if (i === 4) return { sel: { kind: 'pillar', p } as Sel, text: c.pillars[p], cls: 'pillar' };
    const a = RING.indexOf(i), x = c.actions[p][a];
    return { sel: { kind: 'action', p, a } as Sel, text: x.text, cls: `action s${x.status}` };
  };
  const same = (a: Sel | null, b: Sel) => !!a && a.kind === b.kind && (a.kind === 'goal' || (a.p === (b as { p: number }).p && (a.kind !== 'action' || a.a === (b as { a: number }).a)));
  return (
    <div className="goat-harada">
      <div className="goat-hgrid" role="grid" aria-label="Harada 64-box chart">
        {Array.from({ length: 9 }, (_, b) => (
          <div key={b} className={`goat-hblock ${b === 4 ? 'center' : ''}`}>
            {Array.from({ length: 9 }, (_, i) => { const x = cell(b, i); const pp = x.sel.kind === 'pillar' ? prog.pillars[x.sel.p] : null; return (
              <button key={i} className={`goat-hc ${x.cls} ${same(sel, x.sel) ? 'sel' : ''}`} onClick={() => setSel(x.sel)} title={x.text || 'Empty: click to write'}>
                <span>{x.text || (x.cls === 'goal' ? 'Main goal' : x.cls === 'pillar' ? 'Pillar' : '')}</span>
                {pp && pp.of > 0 && <small>{pp.done}/{pp.of}</small>}
              </button>); })}
          </div>
        ))}
      </div>
      <div className="goat-hside">
        <div className="goat-card"><header className="goat-ch"><b>Progress</b><span className="small muted">{prog.done} of {prog.of} actions done · {prog.pct}%</span></header>
          <div className="goat-bar"><i style={{ width: `${prog.pct}%` }} /><span>{prog.pct}%</span></div>
          {c.pillars.map((p, i) => p.trim() ? <div key={i} className="goat-pbar"><span className="small">{p}</span><div className="goat-bar sm"><i style={{ width: `${prog.pillars[i].of ? (prog.pillars[i].done / prog.pillars[i].of) * 100 : 0}%` }} /></div></div> : null)}
        </div>
        {sel ? <CellEditor c={c} sel={sel} updC={updC} onClose={() => setSel(null)} /> : <p className="small muted">Click any box to write in it. Middle: your main goal and 8 pillars. Around each pillar: 8 actions. Mark actions Doing or Done, or add them to your daily checklist.</p>}
        <GoalSheet sheet={c.sheet} set={(p) => updC((h) => ({ ...h, sheet: { ...h.sheet, ...p } }))} />
      </div>
    </div>
  );
}

function CellEditor({ c, sel, updC, onClose }: { c: Harada; sel: Sel; updC: (f: (h: Harada) => Harada) => void; onClose: () => void }) {
  const s = useGoat();
  const text = sel.kind === 'goal' ? c.goal : sel.kind === 'pillar' ? c.pillars[sel.p] : c.actions[sel.p][sel.a].text;
  const setText = (t: string) => updC((h) => sel.kind === 'goal' ? { ...h, goal: t } : sel.kind === 'pillar' ? { ...h, pillars: h.pillars.map((x, i) => (i === sel.p ? t : x)) } : { ...h, actions: h.actions.map((row, i) => (i === sel.p ? row.map((x, j) => (j === sel.a ? { ...x, text: t } : x)) : row)) });
  const status = sel.kind === 'action' ? c.actions[sel.p][sel.a].status : null;
  const setStatus = (st: CellStatus) => sel.kind === 'action' && updC((h) => ({ ...h, actions: h.actions.map((row, i) => (i === sel.p ? row.map((x, j) => (j === sel.a ? { ...x, status: st } : x)) : row)) }));
  const link = sel.kind === 'action' ? cellId(c.id, sel.p, sel.a) : '';
  const linked = link ? s.habits.find((h) => h.harada === link) : undefined;
  const addDaily = () => setGoat((x) => {
    let r = x.routines.find((y) => y.name === 'Harada');
    const routines = r ? x.routines : [...x.routines, (r = { id: uid(), name: 'Harada', emoji: '🎯', color: 5 })];
    return { ...x, routines, habits: [...x.habits, { id: uid(), routine: r.id, name: text.trim() || 'Harada action', emoji: '🎯', days: [], harada: link }] };
  });
  return (
    <div className="goat-card goat-cell">
      <header className="goat-ch"><b>{sel.kind === 'goal' ? 'Main goal' : sel.kind === 'pillar' ? `Pillar ${sel.p + 1}` : `${c.pillars[sel.p] || `Pillar ${sel.p + 1}`}: action ${sel.a + 1}`}</b><button className="goat-x" onClick={onClose} aria-label="Close editor">✕</button></header>
      <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, 120))} rows={2} autoFocus placeholder={sel.kind === 'action' ? 'A concrete action, e.g. "journal every trade"' : 'Write it here'} />
      {status != null && <div className="goat-chips">{(['Not started', 'Doing', 'Done'] as const).map((l, i) => <button key={l} className={`chip sm ${status === i ? 'on' : ''}`} onClick={() => setStatus(i as CellStatus)}>{l}</button>)}</div>}
      {sel.kind === 'action' && (linked ? <span className="small muted">On your daily checklist ({linked.name}) · ✓ {streak(s, linked).cur} day streak</span> : <button className="chip sm" onClick={addDaily} disabled={!text.trim()}>+ Add to daily checklist</button>)}
    </div>
  );
}

function GoalSheet({ sheet, set }: { sheet: HaradaSheet; set: (p: Partial<HaradaSheet>) => void }) {
  const F: [keyof HaradaSheet, string][] = [['why', 'Why this goal matters to me'], ['deadline', 'Deadline'], ['success', 'What success looks like'], ['obstacles', 'What could get in the way'], ['fixes', 'How I will handle those'], ['service', 'How reaching it helps others']];
  return (
    <div className="goat-card goat-sheet"><header className="goat-ch"><b>Long-term goal sheet</b></header>
      {F.map(([k, l]) => <label key={k}><span className="small muted">{l}</span>{k === 'deadline' ? <input type="date" value={sheet[k]} onChange={(e) => set({ [k]: e.target.value })} /> : <textarea rows={2} value={sheet[k]} onChange={(e) => set({ [k]: e.target.value.slice(0, 500) })} />}</label>)}
    </div>
  );
}

/* ---------------- Mind ---------------- */
function Mind() {
  return <div className="goat-mind"><Breathing /><FocusTimer /><Parking /><Dopamine /></div>;
}

function Breathing() {
  const [mins, setMins] = useState(1), [start, setStart] = useState<number | null>(null), [now, setNow] = useState(Date.now());
  useEffect(() => { if (!start) return; const id = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(id); }, [start]);
  const el = start ? now - start : 0, left = mins * 60_000 - el, phase = Math.floor((el / 4000) % 4);
  useEffect(() => { if (start && left <= 0) setStart(null); }, [start, left]);
  return (
    <section className="goat-card">
      <header className="goat-ch"><b>🫁 Box breathing</b><span className="small muted">in 4 · hold 4 · out 4 · hold 4</span></header>
      {start ? <><div className={`goat-breath p${phase}`}><span>{['Breathe in', 'Hold', 'Breathe out', 'Hold'][phase]}</span></div><p className="num">{fmtMin(left)}</p><button className="chip sm" onClick={() => setStart(null)}>Stop</button></>
        : <div className="goat-chips">{[1, 3, 5].map((m) => <button key={m} className={`chip sm ${mins === m ? 'on' : ''}`} onClick={() => setMins(m)}>{m} min</button>)}<button className="btn primary" onClick={() => { setNow(Date.now()); setStart(Date.now()); }}>Start</button></div>}
    </section>
  );
}

function FocusTimer() {
  const s = useGoat();
  const [task, setTask] = useState(''), [mins, setMins] = useState(25), [hide, setHide] = useState(true);
  const f = s.focus && s.focus.until > Date.now() ? s.focus : null;
  return (
    <section className="goat-card">
      <header className="goat-ch"><b>⏱ Focus timer</b><span className="small muted">one thing at a time</span></header>
      {f ? <><p>Now doing: <b>{f.task}</b></p><p className="small muted">The timer shows at the top of every page until {new Date(f.until).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}.</p><button className="chip sm" onClick={() => setGoat((x) => ({ ...x, focus: null }))}>Stop</button></>
        : <>
          <input value={task} onChange={(e) => setTask(e.target.value.slice(0, 80))} placeholder="Now doing: one thing (e.g. review my last 10 trades)" aria-label="Focus task" />
          <div className="goat-chips">{[15, 25, 50].map((m) => <button key={m} className={`chip sm ${mins === m ? 'on' : ''}`} onClick={() => setMins(m)}>{m} min</button>)}<label className="small"><input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} /> Hide the news ticker meanwhile</label></div>
          <button className="btn primary" disabled={!task.trim()} onClick={() => setGoat((x) => ({ ...x, focus: { task: task.trim(), mins, until: Date.now() + mins * 60_000, hideNews: hide } }))}>Start focus</button>
        </>}
    </section>
  );
}

function Parking() {
  const s = useGoat(), [t, setT] = useState('');
  const add = (e: React.FormEvent) => { e.preventDefault(); if (!t.trim()) return; setGoat((x) => ({ ...x, parking: [{ id: uid(), t: Date.now(), text: t.trim().slice(0, 200), done: false }, ...x.parking].slice(0, 200) })); setT(''); };
  return (
    <section className="goat-card">
      <header className="goat-ch"><b>🅿️ Parking lot</b><span className="small muted">park stray thoughts and tickers; look after the close</span></header>
      <form onSubmit={add} className="goat-inline"><input value={t} onChange={(e) => setT(e.target.value)} placeholder="A thought, a ticker, an idea…" aria-label="Park a thought" /><button className="btn sm" type="submit">Park</button></form>
      <ul className="goat-park">{s.parking.map((p) => <li key={p.id} className={p.done ? 'done' : ''}><label><input type="checkbox" checked={p.done} onChange={() => setGoat((x) => ({ ...x, parking: x.parking.map((y) => (y.id === p.id ? { ...y, done: !y.done } : y)) }))} /> {p.text}</label><DeleteBtn label="Remove" onYes={() => setGoat((x) => ({ ...x, parking: x.parking.filter((y) => y.id !== p.id) }))} /></li>)}</ul>
    </section>
  );
}

function Dopamine() {
  const s = useGoat(), [t, setT] = useState(''), [got, setGot] = useState<string | null>(null);
  return (
    <section className="goat-card">
      <header className="goat-ch"><b>🎲 Dopamine menu</b><span className="small muted">bored? pick a healthy hit instead of a trade</span></header>
      <button className="btn primary" disabled={!s.dopamine.length} onClick={() => setGot(pick(s.dopamine))}>Spin</button>
      {got && <p className="goat-got">→ <b>{got}</b></p>}
      <ul className="goat-park">{s.dopamine.map((d, i) => <li key={d + i} className={got === d ? 'hit' : ''}><span>{d}</span><DeleteBtn label={`Remove ${d}`} onYes={() => setGoat((x) => ({ ...x, dopamine: x.dopamine.filter((_, j) => j !== i) }))} /></li>)}</ul>
      <form className="goat-inline" onSubmit={(e) => { e.preventDefault(); if (t.trim()) { setGoat((x) => ({ ...x, dopamine: [...x.dopamine, t.trim().slice(0, 60)] })); setT(''); } }}><input value={t} onChange={(e) => setT(e.target.value)} placeholder="Add one (e.g. 20 squats)" aria-label="Add to the dopamine menu" /><button className="btn sm" type="submit">Add</button></form>
    </section>
  );
}

/* ---------------- Library ---------------- */
function Library() {
  const s = useGoat();
  const [f, setF] = usePersisted<'all' | 'fav' | 'mine' | 'stoic' | 'monk'>('goatLibFilter', 'all');
  const [text, setText] = useState(''), [by, setBy] = useState('');
  const qs = allQuotes(s).filter((q) => f === 'all' || (f === 'fav' ? s.favorites.includes(q.text) : f === 'mine' ? q.src === 'my quote' : q.tag === f));
  return (
    <div className="goat-lib">
      <section className="goat-card"><header className="goat-ch"><b>Thinking in probabilities</b><span className="small muted">in the spirit of Mark Douglas, Trading in the Zone (my wording)</span></header>
        <h4>Five truths</h4><ol>{DOUGLAS_TRUTHS.map((t) => <li key={t}>{t}</li>)}</ol>
        <h4>Rules for consistency</h4><ol>{DOUGLAS_RULES.map((t) => <li key={t}>{t}</li>)}</ol>
      </section>
      <section className="goat-card"><header className="goat-ch"><b>Quotes</b><span className="small muted">{qs.length}</span></header>
        <div className="goat-chips">{([['all', 'All'], ['fav', '★ Favorites'], ['mine', 'Mine'], ['stoic', 'Stoics'], ['monk', 'Monks']] as const).map(([k, l]) => <button key={k} className={`chip sm ${f === k ? 'on' : ''}`} onClick={() => setF(k)}>{l}</button>)}</div>
        <form className="goat-inline" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { setGoat((x) => ({ ...x, myQuotes: [...x.myQuotes, { id: uid(), text: text.trim().slice(0, 400), by: by.trim().slice(0, 60) }] })); setText(''); setBy(''); } }}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add your own quote (joins the daily rotation)" aria-label="Your quote" /><input className="goat-by" value={by} onChange={(e) => setBy(e.target.value)} placeholder="Who said it" aria-label="Who said it" /><button className="btn sm" type="submit">Add</button>
        </form>
        <ul className="goat-qlist">{qs.map((q) => { const fav = s.favorites.includes(q.text), mine = s.myQuotes.find((m) => m.text === q.text); return <li key={q.text}><blockquote>{q.text}</blockquote><span className="small muted">{q.by}{q.src !== 'my quote' ? ` · ${q.src}` : ''}</span><span className="goat-qa"><button className={`goat-star ${fav ? 'on' : ''}`} onClick={() => setGoat((x) => ({ ...x, favorites: fav ? x.favorites.filter((y) => y !== q.text) : [...x.favorites, q.text] }))} aria-label="Favorite">{fav ? '★' : '☆'}</button>{mine && <DeleteBtn label="Remove my quote" onYes={() => setGoat((x) => ({ ...x, myQuotes: x.myQuotes.filter((m) => m.id !== mine.id) }))} />}</span></li>; })}</ul>
      </section>
      <section className="goat-card"><header className="goat-ch"><b>Scripture by moment</b><span className="small muted">Douay-Rheims Bible</span></header>
        {MOMENTS.map((m) => <div key={m.id}><h4>{m.label}</h4><ul className="goat-qlist">{VERSES.filter((v) => v.moment === m.id).map((v) => <li key={v.ref}><blockquote>{v.text}</blockquote><span className="small muted">{v.ref}</span></li>)}</ul></div>)}
      </section>
    </div>
  );
}
