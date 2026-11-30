// GOAT mentality across the desk: the focus banner (one task, time left, optional hidden news ticker), a calm card when
// the daily trade budget is reached (once a day), and the Home "Today" checklist widget. Reminders only.
import { useEffect, useState } from 'react';
import { dayKey, isDone, isDue, patchDay, setGoat, streak, toggleDone, tradesToday, useGoat } from '../lib/goat';

const openGoat = () => window.dispatchEvent(new CustomEvent('desk:page', { detail: 'goat' }));

export function GoatLayer({ entries }: { entries: number[] }) {
  const s = useGoat(), [now, setNow] = useState(Date.now());
  const f = s.focus && s.focus.until > now ? s.focus : null;
  useEffect(() => { if (!s.focus) return; const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, [s.focus]);
  useEffect(() => { if (s.focus && s.focus.until <= now) setGoat((x) => ({ ...x, focus: null })); }, [s.focus, now]);
  useEffect(() => { const el = document.documentElement; el.classList.toggle('goat-hide-news', !!f?.hideNews); return () => el.classList.remove('goat-hide-news'); }, [f?.hideNews]);
  const n = tradesToday(entries), seen = s.days[dayKey()]?.budgetSeen;
  const left = f ? f.until - now : 0;
  return (
    <>
      {f && (
        <div className="goat-focusbar" role="status">
          <span>⏱ Now doing: <b>{f.task}</b></span>
          <span className="num">{Math.floor(left / 60_000)}:{String(Math.floor((left % 60_000) / 1000)).padStart(2, '0')} left</span>
          <button className="chip sm" onClick={() => setGoat((x) => ({ ...x, focus: null }))}>Done</button>
        </div>
      )}
      {n >= s.budget && n > 0 && !seen && (
        <div className="goat-budgetcard" role="alertdialog" aria-label="Trade budget reached">
          <b>🎟 Trade budget reached</b>
          <p className="small">{n} of {s.budget} trades today. Your plan says close the chart for today. Breathe, touch grass, review.</p>
          <div className="goat-mact"><button className="btn primary" onClick={() => { setGoat((x) => patchDay(x, { budgetSeen: true })); openGoat(); }}>Open GOAT mentality</button><button className="btn" onClick={() => setGoat((x) => patchDay(x, { budgetSeen: true }))}>OK</button></div>
        </div>
      )}
    </>
  );
}

/** Home widget: today's checklist. */
export function GoatTodayWidget() {
  const s = useGoat(), today = dayKey();
  const due = s.habits.filter((h) => isDue(h, today)), done = due.filter((h) => isDone(s, h.id, today)).length;
  return (
    <div className="goat-w">
      <div className="goat-w-h"><b>{done}/{due.length} done today</b><button className="chip sm" onClick={() => openGoat()}>Open</button></div>
      <ul>{due.map((h) => { const d = isDone(s, h.id, today), st = streak(s, h, today).cur; return (
        <li key={h.id} className={d ? 'done' : ''}><button className={`goat-check ${d ? 'on' : ''}`} onClick={() => setGoat((x) => toggleDone(x, h.id))} aria-pressed={d} aria-label={`${d ? 'Uncheck' : 'Check off'} ${h.name}`}>{d ? '✓' : ''}</button><span>{h.emoji} {h.name}</span>{st > 0 && <small className="muted">✓ {st}</small>}</li>); })}</ul>
    </div>
  );
}
