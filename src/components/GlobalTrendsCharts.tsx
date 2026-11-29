// Global trends → Charts: the database compiled into pictures. A world map (new since the last collection, things on one
// country's charts only, or ban headlines per country), the app-category mix by region, US startup money by industry per
// week (SEC Form D), and how many countries the most widespread things are in, collection by collection. Hover any mark for
// its numbers. Colours: a tested colour-blind-safe categorical order (dataviz palette), a one-hue blue ramp for the map.
import { useMemo, useState } from 'react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import world from 'world-atlas/countries-110m.json';
import { SRC_LABEL, type Charts } from '../../shared/globaltrends';
import { Seg } from './common';

const W = 960, H = 470;
const topo = world as any;
const SHAPES = (feature(topo, topo.objects.countries) as any).features as { id: string; properties: { name: string }; geometry: any }[];
const proj = geoNaturalEarth1().fitSize([W, H], { type: 'Sphere' } as any);
const path = geoPath(proj);
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
// map shape names that differ from the desk's country names
const ALIAS: Record<string, string> = { unitedstatesofamerica: 'us', unitedarabemirates: 'ae', demrepcongo: 'cd', congo: 'cg', dominicanrep: 'do', myanmar: 'mm', macedonia: 'mk', solomonis: 'sb', trinidadandtobago: 'tt' };
const money = (v: number) => (v >= 1e9 ? `$${(v / 1e9).toFixed(1)}B` : v >= 1e6 ? `$${(v / 1e6).toFixed(0)}M` : v >= 1e3 ? `$${Math.round(v / 1e3)}K` : `$${Math.round(v)}`);
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

type Metric = 'fresh' | 'local' | 'bans';
const METRIC: Record<Metric, string> = { fresh: 'New since the last collection', local: 'On only its own charts', bans: 'Ban headlines' };

function Tip({ t }: { t: { x: number; y: number; text: string } | null }) {
  return t ? <div className="gtc-tip" style={{ left: t.x + 12, top: t.y + 12 }}>{t.text}</div> : null;
}

function WorldMap({ map, warm, onPick }: { map: Charts['map']; warm: boolean; onPick: (cc: string) => void }) {
  const [m, setM] = useState<Metric>(warm ? 'local' : 'fresh');
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);
  const byCc = useMemo(() => new Map(map.map((c) => [c.cc, c])), [map]);
  const byName = useMemo(() => new Map(map.map((c) => [norm(c.name), c.cc])), [map]);
  const max = Math.max(1, ...map.map((c) => c[m]));
  const step = (v: number) => (v <= 0 ? 0 : Math.min(5, 1 + Math.floor((v / max) * 4.999)));
  const onMap = new Set<string>();
  const shapes = SHAPES.map((f) => { const cc = ALIAS[norm(f.properties.name)] ?? byName.get(norm(f.properties.name)); if (cc) onMap.add(cc); return { f, cc }; });
  const small = map.filter((c) => !onMap.has(c.cc) && c[m] > 0).sort((a, b) => b[m] - a[m]);
  return (
    <div className="gtc-card">
      <div className="gtc-h"><b>World map</b><Seg value={m} onChange={setM} options={(Object.keys(METRIC) as Metric[]).filter((k) => !(k === 'fresh' && warm)).map((k) => ({ id: k, label: METRIC[k], hint: k === 'fresh' ? 'Things that reached its charts since the collection before' : undefined }))} /></div>
      <div className="gtc-map" onMouseLeave={() => setTip(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`World map: ${METRIC[m]} per country`}>
          <path d={path({ type: 'Sphere' } as any) ?? ''} className="gtc-sea" />
          {shapes.map(({ f, cc }, i) => {
            const c = cc ? byCc.get(cc) : undefined, v = c ? c[m] : 0;
            return <path key={i} d={path(f as any) ?? ''} className={`gtc-land ${c ? `s${step(v)} in` : 'out'}`}
              onMouseMove={(e) => setTip({ x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY, text: c ? `${c.name}: ${v} · ${c.region}` : `${f.properties.name}: not collected` })}
              onClick={() => c && onPick(c.cc)} />;
          })}
        </svg>
        <Tip t={tip} />
      </div>
      <div className="gtc-legend small"><span>0</span>{[1, 2, 3, 4, 5].map((s) => <i key={s} className={`gtc-sw s${s}`} />)}<span>{max}</span><span className="muted">· click a country for its charts</span></div>
      {!!small.length && <p className="small muted">Too small to draw: {small.slice(0, 18).map((c) => `${c.name} ${c[m]}`).join(' · ')}</p>}
    </div>
  );
}

function Mix({ mix }: { mix: Charts['mix'] }) {
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);
  if (!mix.regions.length) return <div className="gtc-card"><div className="gtc-h"><b>App categories by region</b></div><p className="small muted">App categories fill in on the next collection.</p></div>;
  return (
    <div className="gtc-card" onMouseLeave={() => setTip(null)}>
      <div className="gtc-h"><b>App categories by region</b><span className="small muted">top free apps · share of chart places · {mix.coverage}% categorised</span></div>
      <div className="gtc-legend small">{mix.cats.map((c, i) => <span key={c}><i className={`gtc-c c${c === 'Other' ? 'o' : i + 1}`} />{c}</span>)}</div>
      <div className="gtc-mix">
        {mix.regions.map((r) => (
          <div key={r.region} className="gtc-mixrow">
            <span className="small gtc-mixlab">{r.region}</span>
            <div className="gtc-bar100">{mix.cats.map((c, i) => { const v = r.n[c] ?? 0, pct = (v / r.total) * 100; return v ? <i key={c} className={`gtc-c c${c === 'Other' ? 'o' : i + 1}`} style={{ width: `${pct}%` }} onMouseMove={(e) => { const box = (e.currentTarget.closest('.gtc-card') as HTMLElement).getBoundingClientRect(); setTip({ x: e.clientX - box.left, y: e.clientY - box.top, text: `${r.region} · ${c}: ${Math.round(pct)}% (${v} of ${r.total})` }); }}>{pct >= 9 ? <b>{Math.round(pct)}%</b> : null}</i> : null; })}</div>
          </div>
        ))}
      </div>
      <Tip t={tip} />
    </div>
  );
}

function Money({ money: m }: { money: Charts['money'] }) {
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);
  if (!m.weeks.length) return null;
  const tot = m.weeks.map((w) => Object.values(w.v).reduce((a, b) => a + b, 0)), max = Math.max(1, ...tot);
  const bw = 100 / m.weeks.length;
  return (
    <div className="gtc-card" onMouseLeave={() => setTip(null)}>
      <div className="gtc-h"><b>US startup money by industry</b><span className="small muted">sold so far, per week (SEC Form D, companies only)</span></div>
      <div className="gtc-legend small">{m.industries.map((c, i) => <span key={c}><i className={`gtc-c c${c === 'Other' ? 'o' : i + 1}`} />{c}</span>)}</div>
      <div className="gtc-cols">
        {m.weeks.map((w, wi) => (
          <div key={w.week} className="gtc-col" style={{ width: `${bw}%` }}>
            <span className="small num gtc-tot">{money(tot[wi])}</span>
            <div className="gtc-stack" style={{ height: `${(tot[wi] / max) * 100}%` }}>
              {m.industries.map((c, i) => { const v = w.v[c] ?? 0; return v ? <i key={c} className={`gtc-c c${c === 'Other' ? 'o' : i + 1}`} style={{ height: `${(v / tot[wi]) * 100}%` }} onMouseMove={(e) => { const card = e.currentTarget.closest('.gtc-card') as HTMLElement, r = card.getBoundingClientRect(); setTip({ x: e.clientX - r.left, y: e.clientY - r.top, text: `Week of ${day(w.week)} · ${c}: ${money(v)}` }); }} /> : null; })}
            </div>
            <span className="small muted gtc-x">{day(w.week)}</span>
          </div>
        ))}
      </div>
      <Tip t={tip} />
    </div>
  );
}

function Timelines({ t }: { t: Charts['timelines'] }) {
  if (t.nights.length < 2) return <div className="gtc-card"><div className="gtc-h"><b>How far the biggest things reach</b></div><p className="small muted">Countries per collection for the most widespread apps, songs and games: the lines start after the second collection. Today: {t.items.slice(0, 5).map((x) => `${x.name} ${x.pts.at(-1)}`).join(' · ')}.</p></div>;
  const pct = (v: number, j: number) => (t.of[j] ? (v / t.of[j]) * 100 : 0), max = 100, w = 1200, h = 260, px = (i: number) => 90 + (i / Math.max(1, t.nights.length - 1)) * (w - 290), py = (v: number) => h - 24 - (v / max) * (h - 40);
  // direct labels for the top 4 lines only, nudged apart so they never overlap (the legend names every line)
  const labels: { id: string; name: string; v: number; y: number }[] = [];
  for (const x of t.items.slice(0, 4).map((x) => ({ id: x.id, name: x.name, v: Math.round(pct(x.pts.at(-1)!, x.pts.length - 1)), y: py(pct(x.pts.at(-1)!, x.pts.length - 1)) })).sort((a, b) => a.y - b.y)) labels.push({ ...x, y: Math.max(x.y, (labels.at(-1)?.y ?? -99) + 16) });
  return (
    <div className="gtc-card">
      <div className="gtc-h"><b>How far the biggest things reach</b><span className="small muted">share of collected countries whose charts it is on</span></div>
      <svg viewBox={`0 0 ${w} ${h}`} className="gtc-lines" role="img" aria-label="Countries per collection for the most widespread items">
        {t.items.map((x, i) => <polyline key={x.id} points={x.pts.map((v, j) => `${px(j)},${py(pct(v, j))}`).join(' ')} className={`gtc-l c${(i % 7) + 1}`}><title>{x.name} ({SRC_LABEL[x.src]}): {x.pts.map((v, j) => `${v} of ${t.of[j]}`).join(' → ')} countries</title></polyline>)}
        {labels.map((l) => <text key={l.id} x={px(t.nights.length - 1) + 8} y={l.y + 4} className="gtc-dl">{l.name.slice(0, 24)} · {l.v}%</text>)}
        {t.nights.map((n, j) => <text key={n} x={px(j)} y={h - 6} className="gtc-ax" textAnchor="middle">{day(n)} · {t.of[j]} countries</text>)}
        {[0, 50, 100].map((v) => <text key={v} x={80} y={py(v) + 4} className="gtc-ax" textAnchor="end">{v}%</text>)}
      </svg>
      <div className="gtc-legend small">{t.items.map((x, i) => <span key={x.id}><i className={`gtc-c c${(i % 7) + 1}`} />{x.name.slice(0, 28)}</span>)}</div>
    </div>
  );
}

/** Consumer confidence, OECD: bars from the 100 line (the country's long-run average), above in blue, below in orange. */
function MoodChart({ mood, onPick }: { mood: Charts['mood']; onPick: (cc: string) => void }) {
  if (!mood?.length) return null;
  const span = Math.max(2, ...mood.map((r) => Math.abs(r.v - 100)));
  return (
    <div className="gtc-card">
      <div className="gtc-h"><b>Consumer confidence</b><span className="small muted">OECD, latest month · 100 = that country's long-run average · click a country to open it</span></div>
      <div className="gtc-legend small"><span><i className="gtc-c c1" />More upbeat than usual</span><span><i className="gtc-c c2" />Gloomier than usual</span></div>
      <ul className="gtc-mood">{mood.map((r) => { const d = r.v - 100, w = (Math.abs(d) / span) * 50; return (
        <li key={r.cc} title={`${r.name}: ${r.v.toFixed(1)} (${r.period})`} onClick={() => onPick(r.cc)}>
          <span className="small gtc-mn">{r.name}</span>
          <span className="gtc-mb"><i className={`gtc-c ${d >= 0 ? 'c1 pos' : 'c2 neg'}`} style={{ width: `${Math.max(0.5, w)}%`, [d >= 0 ? 'left' : 'right']: '50%' }} /></span>
          <span className="small num">{r.v.toFixed(1)}</span>
        </li>); })}</ul>
    </div>
  );
}

/** Trust in the national government, % of people (OECD, latest year): one series, so one colour and no legend. */
function TrustChart({ trust, other, onPick }: { trust: Charts['trust']; other: Charts['trustOther']; onPick: (cc: string) => void }) {
  if (!trust?.length && !other?.length) return null;
  const row = (r: Charts['trust'][number]) => (
    <li key={r.cc} title={`${r.name}: ${r.v}% (${r.year})`} onClick={() => onPick(r.cc)}>
      <span className="small gtc-mn">{r.name}</span>
      <span className="gtc-mb gtc-tb"><i className="gtc-c c1 pos" style={{ width: `${Math.max(1, r.v)}%`, left: 0 }} /></span>
      <span className="small num">{r.v}%</span>
    </li>);
  return (
    <div className="gtc-card">
      <div className="gtc-h"><b>Trust in national government</b><span className="small muted">% who say they have confidence in it · OECD via Our World in Data, latest year · click a country to open it</span></div>
      <ul className="gtc-mood">{trust.map(row)}</ul>
      {other?.length > 0 && <>
        <div className="gtc-h gtc-sub"><b className="small">Not in the OECD data</b><span className="small muted">Edelman Trust Barometer {other[0].year}: % who trust government to do what is right. A different survey, so not comparable one to one with the list above</span></div>
        <ul className="gtc-mood">{other.map(row)}</ul>
      </>}
    </div>
  );
}

export function GlobalTrendsCharts({ charts, warm, onPick }: { charts: Charts; warm: boolean; onPick: (cc: string) => void }) {
  return (
    <div className="gtc">
      <WorldMap map={charts.map} warm={warm} onPick={onPick} />
      <div className="gtr-two"><Mix mix={charts.mix} /><Money money={charts.money} /></div>
      <Timelines t={charts.timelines} />
      <MoodChart mood={charts.mood} onPick={onPick} />
      <TrustChart trust={charts.trust} other={charts.trustOther} onPick={onPick} />
    </div>
  );
}
