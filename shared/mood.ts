// Public mood per country for Global trends: consumer confidence (OECD, 40 countries; Eurostat, EU), party polling averages
// from Wikipedia's opinion-polling pages (a self-checking table reader: a page it cannot read is reported, never guessed),
// leader approval implied by Kalshi markets, and Polymarket election odds. Free public sources. Research, not advice.
// Pure + tested.

export interface Cci { v: number; period: string; src: 'OECD' | 'Eurostat'; base: string }
export interface Poll { page: string; date: string; polls: number; parties: { name: string; pct: number }[] }
export interface Approval { leader: string; pct: string; src: string; url: string; closes: string }
export interface Election { title: string; url: string; leader: string; p: number; vol: number }
export interface Mood { cci?: Cci; euCci?: Cci; poll?: Poll | { page: string; unreadable: true }; approval?: Approval[]; elections?: Election[] }

// OECD reference areas are 3-letter codes: the ones we collect
const ISO3: Record<string, string> = { USA: 'us', GBR: 'gb', CAN: 'ca', DEU: 'de', FRA: 'fr', JPN: 'jp', KOR: 'kr', CHN: 'cn', IND: 'in', BRA: 'br', MEX: 'mx', IDN: 'id', AUS: 'au', ITA: 'it', ESP: 'es', NLD: 'nl', SWE: 'se', CHE: 'ch', POL: 'pl', TUR: 'tr', ISR: 'il', ZAF: 'za', CHL: 'cl', COL: 'co', IRL: 'ie', AUT: 'at', BEL: 'be', DNK: 'dk', FIN: 'fi', NZL: 'nz', PRT: 'pt', CZE: 'cz', GRC: 'gr', HUN: 'hu', LTU: 'lt', LVA: 'lv', LUX: 'lu', SVK: 'sk', SVN: 'si', CRI: 'cr', NOR: 'no', EST: 'ee', ISL: 'is' };

const csvRows = (csv: string) => { const lines = csv.trim().split(/\r?\n/); const head = lines[0].split(','); return lines.slice(1).map((l) => { const c = l.match(/("([^"]|"")*"|[^,]*)(,|$)/g)?.map((x) => x.replace(/,$/, '').replace(/^"|"$/g, '')) ?? []; return Object.fromEntries(head.map((h, i) => [h, c[i] ?? ''])); }); };
/** OECD consumer confidence (CSV with labels): latest month per country. 100 = the country's long-run average. */
export function parseOecdCci(csv: string): Record<string, Cci> {
  const out: Record<string, Cci> = {};
  for (const r of csvRows(csv)) {
    const cc = ISO3[r.REF_AREA], v = Number(r.OBS_VALUE), p = r.TIME_PERIOD;
    if (cc && Number.isFinite(v) && p && (!out[cc] || p > out[cc].period)) out[cc] = { v: Math.round(v * 10) / 10, period: p, src: 'OECD', base: '100 = long-run average' };
  }
  return out;
}
/** The same OECD series from the DBnomics mirror (used when OECD refuses the collector; the mirror can be months behind,
 *  and the month is shown). Series older than a year are left out. */
export function parseDbnomicsCci(j: any, now = Date.now()): Record<string, Cci> {
  const out: Record<string, Cci> = {}, cutoff = new Date(now - 365 * 86400_000).toISOString().slice(0, 7);
  for (const s of (j?.series?.docs ?? []) as any[]) {
    const cc = ISO3[s?.dimensions?.REF_AREA], ps: string[] = s?.period ?? [], vs: unknown[] = s?.value ?? [];
    for (let i = ps.length - 1; i >= 0; i--) { const v = Number(vs[i]); if (cc && Number.isFinite(v) && vs[i] !== 'NA') { if (ps[i] >= cutoff) out[cc] = { v: Math.round(v * 10) / 10, period: ps[i], src: 'OECD', base: '100 = long-run average (via DBnomics)' }; break; } }
  }
  return out;
}
/** Eurostat consumer confidence (JSON-stat, one month): net balance, 0 = as many optimists as pessimists. Greece is "EL". */
export function parseEurostatCci(j: any): Record<string, Cci> {
  const out: Record<string, Cci> = {}, geo = j?.dimension?.geo?.category?.index ?? {}, times = Object.keys(j?.dimension?.time?.category?.index ?? {});
  const nT = times.length || 1;
  for (const [code, gi] of Object.entries<number>(geo)) {
    if (code.length !== 2) continue; // EU27_2020, EA20...
    const cc = code === 'EL' ? 'gr' : code === 'UK' ? 'gb' : code.toLowerCase();
    for (let t = nT - 1; t >= 0; t--) { const v = j?.value?.[String(gi * nT + t)]; if (Number.isFinite(v)) { out[cc] = { v, period: times[t], src: 'Eurostat', base: 'net balance, 0 = neutral' }; break; } }
  }
  return out;
}

/** Wikipedia opinion-polling pages per country (voting intention). */
export const POLL_PAGES: Record<string, string> = {
  gb: 'Opinion polling for the next United Kingdom general election', de: 'Opinion polling for the next German federal election',
  ca: 'Opinion polling for the next Canadian federal election', au: 'Opinion polling for the next Australian federal election',
  // France: no 'next legislative' page, and the presidential page's only clean table is one hypothetical June matchup: left out
  es: 'Opinion polling for the next Spanish general election',
  it: 'Opinion polling for the next Italian general election', nl: 'Opinion polling for the next Dutch general election',
  se: 'Opinion polling for the next Swedish general election', pl: 'Opinion polling for the next Polish parliamentary election',
  nz: 'Opinion polling for the next New Zealand general election', at: 'Opinion polling for the next Austrian legislative election',
  dk: 'Opinion polling for the next Danish general election', no: 'Opinion polling for the next Norwegian parliamentary election',
  ie: 'Opinion polling for the next Irish general election', pt: 'Opinion polling for the next Portuguese legislative election',
  jp: 'Opinion polling for the next Japanese general election', fi: 'Opinion polling for the next Finnish parliamentary election',
};
const txt = (h: string) => h.replace(/<sup[\s\S]*?<\/sup>/g, '').replace(/<[^>]+>/g, '').replace(/&#91;.*?&#93;/g, '').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#\d+;/g, '').replace(/\s+/g, ' ').trim();
// whole words only: "Linke" (a German party) contains "link", "Ref" is Reform UK
const NOT_PARTY = /\b(date|fieldwork|conducted|polls?|pollster|polling|firm|client|area|sample|size|method|mode|link|lead|margin|others?|abs|undecided|turnout|source)\b|sample|don.t know|und\.|no ans|^\s*$|^#$/i;
/** The average of the latest polls (up to 8) from the first table on the page that reads cleanly: a date column, three
 *  or more party columns, rows that line up with the header, and party shares that add to roughly 100. Else null. */
export function parseWikiPolls(html: string, page: string): Poll | null {
  for (const t of html.match(/<table class="wikitable[\s\S]*?<\/table>/g) ?? []) {
    const rows = t.match(/<tr[^>]*>[\s\S]*?<\/tr>/g) ?? [];
    const headRow = rows.find((r) => /<th/.test(r) && !/<td/.test(r)); if (!headRow) continue;
    if (/colspan="?[2-9]/.test(headRow)) continue; // grouped columns (e.g. first preferences vs two-party): not one column per party
    const head = (headRow.match(/<th[^>]*>[\s\S]*?<\/th>/g) ?? []).map(txt);
    const dateCol = head.findIndex((h) => /date|fieldwork|conducted/i.test(h));
    const parties = head.map((h, i) => ({ h, i })).filter(({ h, i }) => i !== dateCol && h.length <= 14 && !NOT_PARTY.test(h));
    if (dateCol < 0 || parties.length < 3) continue;
    const data: { date: string; vals: number[] }[] = [];
    for (const r of rows) {
      if (r === headRow || /colspan="?[2-9]/.test(r)) continue;
      const cells = (r.match(/<t[dh][^>]*>[\s\S]*?<\/t[dh]>/g) ?? []).map(txt);
      if (cells.length !== head.length) continue;
      const vals = parties.map(({ i }) => Number(cells[i].replace('%', '').replace(',', '.')));
      if (vals.filter((v) => Number.isFinite(v)).length < 3) continue;
      data.push({ date: cells[dateCol], vals });
      if (data.length >= 8) break;
    }
    if (data.length < 3) continue;
    const avg = parties.map((p, k) => { const xs = data.map((d) => d.vals[k]).filter((v) => Number.isFinite(v)); return { name: p.h, pct: xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : NaN }; }).filter((p) => Number.isFinite(p.pct) && p.pct >= 0.5);
    const sum = avg.reduce((a, b) => a + b.pct, 0);
    if (avg.length < 3 || sum < 70 || sum > 110) continue;
    return { page, date: data[0].date.replace(/([a-z])(\d{4})$/i, '$1 $2'), polls: data.length, parties: avg.sort((a, b) => b.pct - a.pct).slice(0, 8) };
  }
  return null;
}

/** Kalshi approval series per country (market-implied approval of the leader). */
export const APPROVAL_SERIES: { cc: string; series: string; leader: string }[] = [
  { cc: 'us', series: 'KXAPRPOTUS', leader: 'Donald Trump' },
  { cc: 'mx', series: 'KXSHEINBAUMAPPROVE', leader: 'Claudia Sheinbaum' },
];

/** The approval level Kalshi traders expect. Range ladders ("37.4 to 37.6"): the range where the odds pass 50%. "At least"
 *  ladders (each rung includes the ones above it): between the highest rung still above 50% and the next one up. */
export function approvalOf(e: { outcomes: { label: string; p: number; strike: number | null }[] }, rangeMedian: string | null): string | null {
  const o = e.outcomes;
  if (o.length && o.every((x) => /^at least/i.test(x.label) && x.strike != null)) {
    const s = [...o].sort((a, b) => a.strike! - b.strike!), i = s.reduce((k, x, j) => (x.p >= 0.5 ? j : k), -1);
    if (i < 0) return `below ${s[0].strike}%`;
    return i === s.length - 1 ? `${s[i].strike}% or more` : `${s[i].strike}–${s[i + 1].strike}%`;
  }
  return rangeMedian ? `${rangeMedian.replace(/^(\d+(\.\d+)?) to (\d+(\.\d+)?)$/, '$1–$3')}${/%|\d$/.test(rangeMedian) && !/%/.test(rangeMedian) ? '%' : ''}` : null;
}

/** Country words in election market titles -> country code. */
const ELECTION_WORDS: [RegExp, string][] = [[/\bFrench|France\b/i, 'fr'], [/\bSpain|Spanish\b/i, 'es'], [/\bIsrael/i, 'il'], [/\bSwed(en|ish)/i, 'se'], [/\bSerbia/i, 'rs'], [/\bTaiwan|Taipei|Kaohsiung/i, 'tw'], [/\bUS\b|Presidential Election Winner 2028|Presidential Nominee 2028|\bTrump\b|Congress|Senate|House/i, 'us'], [/\bUK\b|United Kingdom|British|Starmer/i, 'gb'], [/\bGerman/i, 'de'], [/\bCanad/i, 'ca'], [/\bJapan/i, 'jp'], [/\bBrazil/i, 'br'], [/\bMexic/i, 'mx'], [/\bAustrali/i, 'au'], [/\bIndia\b|Indian/i, 'in'], [/\bKorea/i, 'kr'], [/\bItal/i, 'it'], [/\bDutch|Netherlands/i, 'nl'], [/\bPol(and|ish)\b/i, 'pl'], [/\bHungar/i, 'hu'], [/\bColombia/i, 'co'], [/\bChile/i, 'cl'], [/\bPeru/i, 'pe'], [/\bArgentin/i, 'ar'], [/\bPortug/i, 'pt'], [/\bDenmark|Danish/i, 'dk'], [/\bNorw/i, 'no'], [/\bIreland|Irish/i, 'ie'], [/\bPhilippin/i, 'ph'], [/\bThai/i, 'th'], [/\bTurk(ey|ish)/i, 'tr'], [/\bNigeria/i, 'ng'], [/\bSouth Africa/i, 'za']];
export const electionCountry = (title: string): string | null => ELECTION_WORDS.find(([re]) => re.test(title))?.[1] ?? null;
const arr = (v: unknown): string[] => { if (Array.isArray(v)) return v.map(String); try { const j = JSON.parse(String(v ?? '[]')); return Array.isArray(j) ? j.map(String) : []; } catch { return []; } };
/** A Polymarket election event -> its leading outcome and odds. */
export function electionOf(e: any): Election | null {
  const ms = ((e?.markets ?? []) as any[]).filter((m) => !m.closed);
  // several outcomes that can all be true ("who will be on the ballot?") are not one race: left out
  if (/\bodds\b/i.test(String(e?.title ?? ''))) return null; // markets about other markets' odds
  if (ms.length > 1) { const sum = ms.reduce((a, m) => { const n = arr(m.outcomes), p = arr(m.outcomePrices).map(Number), y = n.findIndex((x) => /^yes$/i.test(x)); return a + (p[y >= 0 ? y : 0] || 0); }, 0); if (sum > 1.3) return null; }
  const best = ms.map((m) => { const n = arr(m.outcomes), p = arr(m.outcomePrices).map(Number), yes = n.findIndex((x) => /^yes$/i.test(x)); return { name: String(m.groupItemTitle || n[0] || ''), p: p[yes >= 0 ? yes : 0] }; }).filter((x) => x.name && Number.isFinite(x.p)).sort((a, b) => b.p - a.p)[0];
  return best ? { title: String(e.title ?? ''), url: `https://polymarket.com/event/${e.slug}`, leader: best.name, p: best.p, vol: Number(e.volume24hr) || 0 } : null;
}
