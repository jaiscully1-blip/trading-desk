// Odds page: every Kalshi and Polymarket price range in one place. Indexes (S&P 500, Nasdaq-100 closes and year end),
// single stocks (price ladders, market caps), earnings beats, crypto, commodities and currencies, the Fed, and the desk's
// economy odds cards. Odds are what traders pay for each outcome: not a forecast from the desk and not advice.
import { useEffect, useMemo, useState } from 'react';
import { ODDS_GROUPS, type Board, type OddsGroup } from '../../shared/oddsboard';
import type { DataMode } from '../data/live';
import { usePersisted } from '../lib/store';
import EconOdds from './EconOdds';
import { getDeskJson } from './PatentsSection';
import { Fresh, Q, Seg } from './common';

type Tab = OddsGroup | 'Economy & Fed';
interface Resp { boards: Board[]; errors: string[]; asOf: number; source: string; error?: string }
const pc = (p: number) => (p >= 0.995 ? '>99%' : p > 0 && p < 0.005 ? '<1%' : `${Math.round(p * 100)}%`);
const vol = (v: number) => (v >= 1e6 ? `$${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `$${Math.round(v / 1e3)}K` : `$${Math.round(v)}`);
const day = (d: string | null) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '');

function Card({ b }: { b: Board }) {
  const [all, setAll] = useState(false);
  // long Kalshi ladders: show the ranges that matter (5% or more, plus the likeliest), the rest on click
  const show = all || b.rungs.length <= 12 ? b.rungs : b.rungs.filter((r) => r.p >= 0.05 || r.label === b.likeliest);
  return (
    <div className="ob-card">
      <div className="ob-h"><a href={b.url} target="_blank" rel="noreferrer noopener">{b.title}</a><span className={`chip sm ob-src ${b.src === 'Kalshi' ? 'k' : 'p'}`}>{b.src}</span></div>
      <div className="small muted">{b.closes && `closes ${day(b.closes)}`}{b.vol > 0 && ` · ${vol(b.vol)} traded${b.src === 'Polymarket' ? ' (24 h)' : ''}`}</div>
      {(b.likeliest || b.median) && <div className="small ob-sum">{b.likeliest && <>Most likely: <b>{b.likeliest}</b></>}{b.median && b.median !== b.likeliest && <> · middle of the odds: <b>{b.median}</b></>}</div>}
      <ul className="ob-rungs">{show.map((r) => <li key={r.label} className={r.label === b.likeliest ? 'top' : ''}><span className="ob-lab small">{r.label}</span><span className="ob-bar"><i style={{ width: `${Math.max(1, r.p * 100)}%` }} /></span><span className="num small ob-p">{pc(r.p)}</span></li>)}</ul>
      {show.length < b.rungs.length && <button className="linkish small" onClick={() => setAll(true)}>All {b.rungs.length} ranges</button>}
    </div>
  );
}

export default function OddsPage({ mode }: { mode: DataMode }) {
  const [d, setD] = useState<Resp | null>(null);
  const [tab, setTab] = usePersisted<Tab>('oddsTab', 'Indexes');
  const [q, setQ] = useState('');
  useEffect(() => {
    let stop = false;
    const go = () => getDeskJson<Resp>('/api/research?fn=oddsboard').then((j) => { if (!stop) setD(j); }).catch((e) => { if (!stop) setD({ boards: [], errors: [], asOf: 0, source: '', error: (e as Error).message }); });
    go(); const id = setInterval(() => { if (!document.hidden) go(); }, 5 * 60_000);
    return () => { stop = true; clearInterval(id); };
  }, []);
  const shown = useMemo(() => { const s = q.trim().toLowerCase(); return (d?.boards ?? []).filter((b) => (s ? `${b.title} ${b.rungs.map((r) => r.label).join(' ')}`.toLowerCase().includes(s) : b.group === tab)); }, [d, q, tab]);
  const count = (g: OddsGroup) => (d?.boards ?? []).filter((b) => b.group === g).length;
  return (
    <div className="pp ob">
      <section className="panel">
        <div className="gx-h"><Q k="delayed" src="Kalshi and Polymarket public data, refreshed every 5 minutes" /><b>Odds</b><span className="small muted">Kalshi and Polymarket, all in one place</span>{d?.asOf ? <Fresh kind="delayed" at={d.asOf} src="Kalshi and Polymarket public market data, refreshed about every 5 min" /> : null}</div>
        <div className="gx-pad ob-bar-top">
          <Seg value={q ? ('' as Tab) : tab} onChange={(t) => { setTab(t); setQ(''); }} options={[...ODDS_GROUPS.map((g) => ({ id: g as Tab, label: d ? `${g} ${count(g)}` : g })), { id: 'Economy & Fed' as Tab, label: 'Economy & Fed' }]} />
          <input className="ob-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search all odds (NVDA, Bitcoin, oil...)" aria-label="Search all odds" />
        </div>
        <p className="note small gx-pad">Odds are the prices traders pay for each outcome (a 60% price = the market sees about a 60% chance). Not a forecast from the desk and not advice.</p>
      </section>
      {tab === 'Economy & Fed' && !q ? <EconOdds mode={mode} /> : (
        <section className="panel">
          <div className="gx-pad">
            {!d && <p className="small muted">Reading Kalshi and Polymarket…</p>}
            {d?.error && <p className="small down">{d.error}</p>}
            {d && !d.error && (shown.length ? <div className="ob-grid">{shown.map((b) => <Card key={b.src + b.title} b={b} />)}</div> : <p className="small muted">{q ? 'Nothing matches.' : 'No open markets in this group right now.'}</p>)}
            {d && d.errors.length > 0 && <p className="small muted">Not loaded this time: {d.errors.join(' · ')}</p>}
          </div>
        </section>
      )}
    </div>
  );
}
