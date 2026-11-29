// Global trends page: what is popular, new or launched country by country (and worldwide), from the database collected
// every 2 weeks (published/trends.json). Leads with trends spreading from one country to others; also each country's charts and
// what is new there since the last collection, things everywhere now, things big in one country only (copycat leads), worldwide AI models /
// GitHub projects / launches, and each language's most-read Wikipedia pages. Global research, not investment advice.
import { useEffect, useRef, useState } from 'react';
import { COUNTRIES, ECON, REGIONS, SRC_LABEL, placeName, type CountrySum, type Econ, type Holiday, type Quote, type Row, type Src, type TrendSummary } from '../../shared/globaltrends';
import { usePersisted } from '../lib/store';
import { GlobalTrendsCharts } from './GlobalTrendsCharts';
import type { EdelmanTrust } from '../../shared/edelman';
import type { Mood } from '../../shared/mood';
import { getDeskJson } from './PatentsSection';
import { Fresh, Seg } from './common';

type Resp = TrendSummary & { error?: string; errors?: string[]; source?: string };
type Tab = 'charts' | 'spread' | 'countries' | 'startups' | 'bans' | 'world' | 'wiki';
const money = (v: number | null | undefined) => (v == null ? '—' : v >= 1e9 ? `$${(v / 1e9).toFixed(1)}B` : v >= 1e6 ? `$${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `$${Math.round(v / 1e3)}K` : `$${v}`);
const edgar = (r: { cik: string; adsh: string }) => `https://www.sec.gov/Archives/edgar/data/${r.cik}/${r.adsh.replace(/-/g, '')}/`;
const flag = (cc: string) => (cc.length === 2 ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0))) : '🌐');
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const CHART_SRC: Src[] = ['apps-free', 'apps-paid', 'music', 'video', 'steam'];
/** the explanation lives in a small ⓘ tooltip instead of a paragraph */
const Info = ({ t }: { t: string }) => <i className="gtr-i" title={t} aria-label={t} role="img">ⓘ</i>;

function Name({ r }: { r: { name: string; url?: string; by?: string } }) {
  return <>{r.url ? <a href={r.url} target="_blank" rel="noreferrer noopener">{r.name}</a> : r.name}{r.by && <span className="muted small"> · {r.by}</span>}</>;
}
const Trend = ({ t }: { t: number | null }) => (t == null || t === 0 ? null : <span className={`small ${t > 0 ? 'up' : 'down'}`} title="Places moved since the last collection">{t > 0 ? `▲${t}` : `▼${-t}`}</span>);

function RowList({ rows, empty }: { rows: Row[] | undefined; empty?: string }) {
  if (!rows?.length) return <p className="small muted">{empty ?? 'Nothing on this list.'}</p>;
  return <ol className="gtr-list">{rows.map((r) => <li key={r.id}><span className="num gtr-rank">{r.rank}</span><span className="gtr-name"><Name r={r} />{r.note && <span className="muted small gtr-note">{r.note}</span>}</span><Trend t={r.trend} /></li>)}</ol>;
}

/** "Everywhere now": a coverage bar and counts per row; the countries and ranks open on click (no wall of flags). */
function Wide({ rows, total }: { rows: TrendSummary['wide']; total: number }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <table className="ad-table gtr-t gtr-wide"><tbody>{rows.map((w) => {
      const n = w.places.length, ones = w.places.filter((p) => p.rank === 1).length, best = w.places[0];
      return <tr key={w.id} onClick={() => setOpen(open === w.id ? null : w.id)} className="gtr-click" title="Click for the countries">
        <td><Name r={w} /><div className="muted small">{SRC_LABEL[w.src]}</div>
          {open === w.id && <div className="gtr-flags small">{w.places.map((p) => <span key={p.cc} title={placeName(p.cc)}>{flag(p.cc)} {p.rank}</span>)}</div>}</td>
        <td className="gtr-cov"><span className="gtr-bar"><i style={{ width: `${(n / total) * 100}%` }} /></span><span className="small num">{n} / {total}{ones ? ` · #1 in ${ones}` : best ? ` · best #${best.rank}` : ''}</span></td>
      </tr>;
    })}</tbody></table>
  );
}

/** Ban headlines and US recalls, loaded when the tab is opened (Google News links make them heavy). */
function Bans() {
  const [b, setB] = useState<{ bans: TrendSummary['bans']; recalls: TrendSummary['recalls']; error?: string } | null>(null);
  useEffect(() => { getDeskJson<{ bans: TrendSummary['bans']; recalls: TrendSummary['recalls']; error?: string }>('/api/research?fn=trends&part=bans').then(setB).catch((e) => setB({ bans: [], recalls: [], error: (e as Error).message })); }, []);
  if (!b) return <section className="panel"><div className="gx-pad"><p className="small muted">Loading ban headlines…</p></div></section>;
  const d = b;
  return <>
        <section className="panel">
          <div className="gx-h"><b>Ban watch</b><span className="small muted">last 14 days</span><Info t="News of bans on apps, products, sales or imports, searched per country in its own language (Google News, an unofficial feed). Keyword matches: some headlines are about another country's ban or only mention one. No mainland China edition." /></div>
          <div className="gx-pad gtr-cols">{d.bans.filter((b) => b.items.length).map((b) => <div key={b.cc} className="fi-box"><h5>{flag(b.cc)} {b.name} <span className="muted small">{b.items.length}</span></h5><ul className="gtr-news">{b.items.map((n) => <li key={n.id}><a href={n.url} target="_blank" rel="noreferrer noopener">{n.title}</a><span className="muted small"> · {n.source} · {day(n.date)}</span></li>)}</ul></div>)}</div>
        </section>
        <section className="panel">
          <div className="gx-h"><b>US recalls</b><span className="small muted">last 14 days</span><Info t="Consumer Product Safety Commission and FDA recalls." /></div>
          <div className="gx-pad"><ul className="gtr-news">{d.recalls.map((n) => <li key={n.id}>{n.url ? <a href={n.url} target="_blank" rel="noreferrer noopener">{n.title}</a> : n.title}<span className="muted small"> · {n.source} · {day(n.date)}</span></li>)}</ul></div>
        </section>
</>;
}

type Mkt = { index: Quote | null; fx: Quote | null; ccy: string | null };
type Extra = { econ: Econ | null; holidays: Holiday[] | null; mood: Mood | null; edelman: EdelmanTrust | null; market: Mkt | null };
const chg = (v: number | null) => (v == null ? '' : `${v > 0 ? '+' : ''}${v.toFixed(1)}%`);
const econFmt = (v: number, unit: string) => (unit === '%' ? `${v.toFixed(1)}%` : unit === '$' ? `$${Math.round(v).toLocaleString('en-US')}` : v >= 1e9 ? `${(v / 1e9).toFixed(2)}B` : v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : Math.round(v).toLocaleString('en-US'));

/** Country snapshot: main index and currency (live), economy (World Bank, latest year), next public holidays. */
function Snapshot({ x }: { x: Extra }) {
  const q = (t: Quote) => <span className="gtr-q"><b>{t.name}</b> <span className="num">{t.last.toLocaleString('en-US', { maximumFractionDigits: t.last < 10 ? 4 : 2 })}</span> <span className={`small num ${(t.d1 ?? 0) >= 0 ? 'up' : 'down'}`}>{chg(t.d1)} day</span> <span className={`small num ${(t.m1 ?? 0) >= 0 ? 'up' : 'down'}`}>{chg(t.m1)} month</span></span>;
  const m = x.market, e = x.econ;
  return (
    <div className="gtr-snap">
      <div className="fi-box"><h5>Market <Info t="Main stock index, and the currency against the US dollar (a rising number = the dollar buys more), from Yahoo Finance (unofficial, delayed). Some countries have no index there." /></h5>
        {m?.index ? q(m.index) : <p className="small muted">No main index available.</p>}
        {m?.fx ? q(m.fx) : m?.ccy === 'USD' ? <p className="small muted">Currency: US dollar.</p> : !m?.ccy ? <p className="small muted">Currency not mapped.</p> : null}</div>
      <div className="fi-box"><h5>Economy <Info t="World Bank, latest year available (yearly figures, often a year or two old)." /></h5>
        {e ? <div className="gtr-econ">{ECON.filter((k) => e[k.key]).map((k) => <span key={k.key} className="small" title={`${k.label}, ${e[k.key].year}`}><span className="muted">{k.label}</span> <b className="num">{econFmt(e[k.key].v, k.unit)}</b> <span className="muted">{e[k.key].year}</span></span>)}</div> : <p className="small muted">Fills in on the next collection.</p>}</div>
      <div className="fi-box"><h5>Public holidays, next 60 days <Info t="Nager.Date public holiday calendar: markets and app charts often move around holidays." /></h5>
        {x.holidays == null ? <p className="small muted">Fills in on the next collection (not every country is covered).</p> : x.holidays.length ? <ul className="gtr-news">{x.holidays.slice(0, 6).map((h) => <li key={h.date + h.name}><span className="num">{day(h.date)}</span> {h.name}{h.local && h.local !== h.name && <span className="muted small"> · {h.local}</span>}</li>)}</ul> : <p className="small muted">None in the next 60 days.</p>}</div>
      <MoodBox m={x.mood} e={x.edelman} />
    </div>
  );
}

const pct0 = (p: number) => (p >= 0.995 ? '>99%' : p < 0.005 ? '<1%' : `${Math.round(p * 100)}%`);
/** Public mood: consumer confidence, party polling average, leader approval (market-implied), election odds. */
function MoodBox({ m, e }: { m: Mood | null; e: EdelmanTrust | null }) {
  const poll = m?.poll && !('unreadable' in m.poll) ? m.poll : null;
  const has = e || m && (m.trust || m.cci || m.euCci || poll || m.approval?.length || m.elections?.length);
  return (
    <div className="fi-box gtr-mood"><h5>Public mood <Info t="Trust in government: OECD (share with confidence in the national government, yearly) and Edelman Trust Barometer (share who trust government to do what is right, yearly, 28 countries; a different survey, so the two numbers differ). Consumer confidence: OECD (100 = the country's long-run average) and Eurostat (net balance, 0 = as many optimists as pessimists). Party polls: average of the latest polls on Wikipedia's opinion-polling page (unofficial collection). Approval: for the US and Mexico, what Kalshi traders pay (not a poll); elsewhere the average of the latest approval polls on Wikipedia (net = approve minus disapprove). Elections: Polymarket odds. Not advice." /></h5>
      {!has ? <p className="small muted">{m?.poll ? 'Polls page could not be read cleanly this time.' : 'No mood data for this country yet (covers about 45 countries).'}</p> : <>
        {(e || m?.trust || m?.cci || m?.euCci) && <div className="gtr-econ">
          {m?.trust && <span className="small"><span className="muted">Trust in government</span> <b className="num">{m.trust.v}%</b> <span className="muted">{m.trust.year} · OECD</span></span>}
          {e && <span className="small" title={e.source}><span className="muted">Trust in government</span> <b className="num">{e.v}%</b> <span className="muted">{e.year} · <a href={e.url} target="_blank" rel="noreferrer noopener">Edelman</a></span></span>}
          {m!.cci && <span className="small"><span className="muted">Consumer confidence</span> <b className={`num ${m!.cci.v >= 100 ? 'up' : 'down'}`}>{m!.cci.v.toFixed(1)}</b> <span className="muted">{m!.cci.period} · OECD, 100 = normal</span></span>}
          {m!.euCci && <span className="small"><span className="muted">EU survey</span> <b className={`num ${m!.euCci.v >= 0 ? 'up' : 'down'}`}>{m!.euCci.v > 0 ? '+' : ''}{m!.euCci.v.toFixed(1)}</b> <span className="muted">{m!.euCci.period} · Eurostat, 0 = neutral</span></span>}
        </div>}
        {poll && <div className="gtr-poll"><span className="small muted">Voting intention polls, average of {poll.polls} (latest {poll.date})</span>
          <ul>{poll.parties.slice(0, 6).map((p) => <li key={p.name}><span className="small gtr-pn">{p.name}</span><span className="ob-bar"><i style={{ width: `${Math.min(100, p.pct * 2)}%` }} /></span><span className="small num">{p.pct.toFixed(1)}%</span></li>)}</ul>
          <a className="small" href={`https://en.wikipedia.org/wiki/${encodeURIComponent(poll.page.replace(/ /g, '_'))}`} target="_blank" rel="noreferrer noopener">Source: Wikipedia</a></div>}
        {m!.approval?.map((a) => a.src === 'Kalshi market'
          ? <p key={a.leader} className="small"><span className="muted">{a.leader} approval</span> <b className="num">{a.pct}</b> <span className="muted">· what traders expect on <a href={a.url} target="_blank" rel="noreferrer noopener">Kalshi</a></span></p>
          : <p key={a.leader} className="small"><span className="muted">{a.leader} approval</span> <b className="num">{a.pct}</b>{a.net != null && <span className={`num ${a.net >= 0 ? 'up' : 'down'}`}> net {a.net > 0 ? '+' : ''}{a.net}</span>} <span className="muted">· average of {a.polls} polls, latest {a.closes} · <a href={a.url} target="_blank" rel="noreferrer noopener">Wikipedia</a></span></p>)}
        {m!.elections?.length ? <ul className="gtr-news">{m!.elections.map((e) => <li key={e.url}><a href={e.url} target="_blank" rel="noreferrer noopener">{e.title}</a><span className="small muted"> · leading: </span><b className="small">{e.leader} {pct0(e.p)}</b></li>)}</ul> : null}
      </>}
    </div>
  );
}

/** One country's lists, loaded when its tile is opened (the page itself carries only the tiles). */
function Country({ cc, warm, jump }: { cc: string; warm: boolean; jump: number }) {
  const [c, setC] = useState<CountrySum | null>(null), [err, setErr] = useState('');
  const [extra, setExtra] = useState<Extra | null>(null);
  const top = useRef<HTMLDivElement>(null);
  // a tile was clicked: bring this country's data into view once it has loaded (no scrolling down by hand)
  useEffect(() => { if (jump && c?.cc === cc) top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [jump, c, cc]);
  useEffect(() => {
    setC(null); setErr(''); setExtra(null);
    getDeskJson<{ country?: CountrySum; error?: string } & Extra>(`/api/research?fn=trends&cc=${cc}`)
      .then((j) => { if (j.country) { setC(j.country); setExtra({ econ: j.econ, holidays: j.holidays, mood: j.mood, edelman: j.edelman, market: j.market }); } else setErr(j.error ?? 'Not available'); })
      .catch((e) => setErr((e as Error).message));
  }, [cc]);
  if (err) return <p className="small down" ref={top}>{err}</p>;
  if (!c) return <p className="small muted">Loading {placeName(cc)}…</p>;
  return (
    <div className="gtr-country" ref={top}>
      <h4>{flag(c.cc)} {c.name}</h4>
      {extra && <Snapshot x={extra} />}
      {!warm && <div className="fi-box"><h5>New since the last collection</h5><RowList rows={c.fresh} empty="Nothing new." /></div>}
      <div className="gtr-cols">{CHART_SRC.filter((s) => c.now[s]?.length).map((s) => <div key={s} className="fi-box"><h5>{SRC_LABEL[s]}</h5><RowList rows={c.now[s]} /></div>)}</div>
    </div>
  );
}

export default function GlobalTrendsPage() {
  const [d, setD] = useState<Resp | null>(null);
  const [tab, setTab] = usePersisted<Tab>('gtTab', 'spread');
  const [cc, setCc] = usePersisted<string>('gtCountry', 'kr');
  const [jump, setJump] = useState(0);
  const pickCc = (x: string) => { setCc(x); setJump((n) => n + 1); };
  useEffect(() => { getDeskJson<Resp>('/api/research?fn=trends').then(setD).catch((e) => setD({ error: (e as Error).message } as Resp)); }, []);
  const c = d?.countries?.find((x) => x.cc === cc) ?? d?.countries?.[0];
  const maxHeat = Math.max(1, ...(d?.countries ?? []).map((x) => x.heat));
  return (
    <div className="pp gtr">
      <section className="panel">
        <div className="gx-h"><b>Global trends</b><span className="small muted">{d?.countries?.length ?? COUNTRIES.length} countries · every 2 weeks</span><Info t="What is getting popular, new or launched country by country, collected every 2 weeks from free public sources. Global research, not investment advice." />{d?.updated && <Fresh kind="eod" at={Date.parse(`${d.updated}T07:00:00Z`)} src={d.source} />}</div>
        <div className="gx-pad">
          {!d && <p className="small muted">Reading the trends database…</p>}
          {d?.error && <p className="small down">{d.error === 'not-run-yet' ? 'The collector has not run yet.' : d.error}</p>}
          {d && !d.error && <>
            <Seg value={tab} onChange={setTab} options={[{ id: 'charts', label: 'Charts' }, { id: 'spread', label: 'Spreading' }, { id: 'countries', label: 'Countries' }, { id: 'startups', label: 'Startups' }, { id: 'bans', label: 'Bans & recalls' }, { id: 'world', label: 'Worldwide' }, { id: 'wiki', label: 'What people read' }]} />
            {d.warmingUp && <p className="note small">First collection: "Spreading" and "new" start after the next one (1st or 15th of the month).</p>}
          </>}
        </div>
      </section>

      {d && !d.error && tab === 'charts' && d.charts && <GlobalTrendsCharts charts={d.charts} warm={d.warmingUp} onPick={(x) => { setTab('countries'); pickCc(x); }} />}

      {d && !d.error && tab === 'spread' && <>
        <section className="panel">
          <div className="gx-h"><b>Spreading</b><Info t="On one country's charts first, then reaching others (apps, songs, games). A country's first collection never counts as a spread." /></div>
          <div className="gx-pad">
            {d.spreading.length ? (
              <table className="ad-table gtr-t"><thead><tr><th>What</th><th>First</th><th>Then</th><th className="r">Countries</th></tr></thead><tbody>
                {d.spreading.map((s) => <tr key={s.id}><td><Name r={s} /><div className="muted small">{SRC_LABEL[s.src]}</div></td><td className="small">{flag(s.origin)} {s.originName}<div className="muted">{day(s.originFirst)}</div></td>
                  <td className="small">{s.later.map((l) => <span key={l.where} className="chip sm" title={`Best rank ${l.best}`}>{flag(l.where)} {day(l.first)}</span>)}</td><td className="r num">{s.places}</td></tr>)}
              </tbody></table>
            ) : <p className="small muted">{d.warmingUp ? 'Nothing yet.' : 'Nothing has spread between countries yet.'}</p>}
          </div>
        </section>
        <div className="gtr-two">
          <section className="panel">
            <div className="gx-h"><b>Everywhere now</b><span className="small muted">{d.wideMin}+ of {d.countries.length} countries</span><Info t="On the charts in a quarter of the countries or more. Click a row for the countries and ranks." /></div>
            <div className="gx-pad"><Wide rows={d.wide} total={d.countries.length} /></div>
          </section>
          <section className="panel">
            <div className="gx-h"><b>Big in one country only</b><Info t="Top 10 there and on no other country's chart: copycat leads." /></div>
            <div className="gx-pad"><table className="ad-table gtr-t"><tbody>{d.local.slice(0, 60).map((r) => <tr key={r.id + r.cc}><td className="small">{flag(r.cc)}</td><td><Name r={r} /><div className="muted small">{SRC_LABEL[r.src]} · #{r.rank}</div></td></tr>)}</tbody></table></div>
          </section>
        </div>
      </>}

      {d && !d.error && tab === 'countries' && c && (
        <section className="panel">
          <div className="gx-h"><b>Countries</b><Info t="Click a country for its charts. Once there are two collections, the colour and number show how many new things reached its charts since the last one." /></div>
          <div className="gx-pad">
            {REGIONS.map((rg) => { const xs = d.countries.filter((x) => x.region === rg); return xs.length ? <div key={rg}><div className="small muted gtr-stack">{rg} · {xs.length}</div><div className="gtr-tiles">{xs.map((x) => <button key={x.cc} className={`gtr-tile ${x.cc === c.cc ? 'on' : ''}`} style={{ ['--h' as string]: d.warmingUp ? 0 : x.heat / maxHeat }} onClick={() => pickCc(x.cc)} title={d.warmingUp ? x.name : `${x.name}: ${x.heat} new since the last collection`}><span className="gtr-flag">{flag(x.cc)}</span><span className="small">{x.name}</span>{!d.warmingUp && <b className="num">{x.heat}</b>}</button>)}</div></div> : null; })}
            <Country cc={c.cc} warm={d.warmingUp} jump={jump} />
          </div>
        </section>
      )}

      {d && !d.error && tab === 'startups' && (() => { const r = d.startups; return <>
        <section className="panel">
          <div className="gx-h"><b>Startup radar</b><span className="small muted">US raises, last 7 days</span><Info t="SEC Form D filings: filed after a private sale of shares starts; &quot;sold so far&quot; is what the company reported. Investment funds and vehicles left out (by name, so a few may remain). Most startups raising from investors file one, but not all." /></div>
          <div className="gx-pad">
            {r.warmingUp && <p className="note small">"Surge" (twice an industry's usual pace) starts after 3 weeks of filings.</p>}
            <table className="ad-table gtr-t"><thead><tr><th>Industry</th><th className="r">Raises, 7 days</th><th className="r">Sold so far</th><th className="r">Usual per week</th><th className="r">Founded this / last year</th></tr></thead><tbody>
              {r.industries.map((x) => <tr key={x.industry}><td>{x.industry}{x.surge && <span className="chip sm up" title="At least 3 raises and twice the usual weekly pace">surge</span>}</td><td className="r num">{x.n7}</td><td className="r num">{money(x.sold7)}</td><td className="r num muted">{r.warmingUp ? '—' : x.perWeek}</td><td className="r num">{x.young7 || ''}</td></tr>)}
            </tbody></table>
          </div>
        </section>
        <div className="gtr-two">
          <section className="panel"><div className="gx-h"><b>Biggest raises, 7 days</b></div><div className="gx-pad"><table className="ad-table gtr-t"><tbody>{r.biggest.map((x) => <tr key={x.adsh}><td><a href={edgar(x)} target="_blank" rel="noreferrer noopener">{x.name}</a><div className="muted small">{x.industry} · {x.state}{x.yearInc ? ` · founded ${x.yearInc}` : ''}</div></td><td className="r num">{money(x.sold)}<div className="muted small">of {money(x.offering)}</div></td></tr>)}</tbody></table></div></section>
          <section className="panel"><div className="gx-h"><b>Young companies raising</b><Info t="Founded this year or last." /></div><div className="gx-pad"><table className="ad-table gtr-t"><tbody>{r.young.map((x) => <tr key={x.adsh}><td><a href={edgar(x)} target="_blank" rel="noreferrer noopener">{x.name}</a><div className="muted small">{x.industry} · {x.state} · founded {x.yearInc}</div></td><td className="r num">{money(x.sold)}</td></tr>)}</tbody></table>
            {!!r.states.length && <p className="small muted">By state (7 days): {r.states.map((x) => `${x.state} ${x.n}`).join(' · ')}</p>}</div></section>
        </div>
      </>; })()}

      {d && !d.error && tab === 'bans' && <Bans />}


      {d && !d.error && tab === 'world' && (
        <section className="panel">
          <div className="gx-h"><b>Worldwide</b></div>
          <div className="gx-pad gtr-cols">{(['ai-models', 'github', 'launches'] as Src[]).map((s) => <div key={s} className="fi-box"><h5>{SRC_LABEL[s]}</h5><RowList rows={d.world[s]} /></div>)}</div>
        </section>
      )}

      {d && !d.error && tab === 'wiki' && (
        <section className="panel">
          <div className="gx-h"><b>What people read</b><Info t="Most-read Wikipedia pages the day before each collection, by language: a stand-in for search trends." /></div>
          <div className="gx-pad gtr-cols">{d.wiki.map((w) => <div key={w.lang} className="fi-box"><h5>{w.lang.toUpperCase()} · {COUNTRIES.filter((x) => x.wiki === w.lang).map((x) => flag(x.cc)).join(' ')}</h5><RowList rows={w.rows} /></div>)}</div>
        </section>
      )}
      {d?.errors && d.errors.length > 0 && <p className="small muted gx-pad">Not collected last time: {d.errors.length} feed{d.errors.length === 1 ? '' : 's'} <Info t={d.errors.join(' · ')} /></p>}
    </div>
  );
}
