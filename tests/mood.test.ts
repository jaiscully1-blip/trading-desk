// Public mood parsers, on real responses saved 2026-11-28 (trimmed): Wikipedia polling pages, OECD and Eurostat
// consumer confidence, Kalshi approval ladders, Polymarket election events.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseKalshiEvents } from '../shared/econodds';
import { kalshiBoard } from '../shared/oddsboard';
import { APPROVAL_PAGES, approvalOf, electionCountry, parseWikiApproval, parseDbnomicsCci, parseOwidTrust, electionOf, parseEurostatCci, parseOecdCci, parseWikiPolls } from '../shared/mood';

const F = (f: string) => readFileSync(new URL(`./fixtures/mood/${f}`, import.meta.url), 'utf8');
const approval = (s: string) => { const ev = parseKalshiEvents(JSON.parse(F(`kalshi-${s}.json`)))[0]; const b = kalshiBoard(ev, { group: 'Rates', series: s, name: s }); return approvalOf(ev, b.median ?? b.likeliest); };

describe('Wikipedia party polls', () => {
  it('reads the UK page: whole-word exclusions keep Reform ("Ref")', () => {
    const p = parseWikiPolls(F('wiki-gb.html'), 'gb')!;
    expect(p.polls).toBe(8);
    expect(p.parties.slice(0, 3).map((x) => x.name)).toEqual(['Lab', 'Con', 'Ref']);
    expect(p.parties.some((x) => /sample/i.test(x.name))).toBe(false);
    const sum = p.parties.reduce((a, b) => a + b.pct, 0); expect(sum).toBeGreaterThan(90); expect(sum).toBeLessThan(105);
  });
  it('reads Germany (two-row header) and keeps Die Linke', () => {
    const p = parseWikiPolls(F('wiki-de.html'), 'de')!;
    expect(p.parties[0]).toEqual({ name: 'AfD', pct: 27.6 });
    expect(p.parties.map((x) => x.name)).toContain('Linke');
    expect(p.date).toBe('24–26 Nov 2026');
  });
  it('reads Japan', () => expect(parseWikiPolls(F('wiki-jp.html'), 'jp')!.parties.map((x) => x.name)).toContain('LDP'));
  it('reads Australia first-preference votes and leaves out the two-party-preferred columns', () => {
    const p = parseWikiPolls(F('wiki-au.html'), 'au')!;
    expect(p.parties.map((x) => x.name).sort()).toEqual(['ALP', 'Grn', 'Lib', 'Nat', 'ONP']);
    expect(p.parties.filter((x) => x.name === 'ALP')).toHaveLength(1);
  });
  // headers stacked over rows, logo headers (Spain, Portugal), coalition / government totals (Italy, Finland, Norway)
  it.each([
    ['es', 'PP', ['PSOE', 'Vox']], ['pt', 'PS', ['CH', 'AD']], ['it', 'FdI', ['PD', 'M5S']],
    ['fi', 'SDP', ['KOK', 'PS']], ['no', 'FrP', ['Ap', 'H']], ['dk', 'Social Democrats', ["Danish People's Party", 'Venstre']],
  ])('reads %s', (cc, first, also) => {
    const p = parseWikiPolls(F(`wiki-${cc}.html`), cc)!;
    expect(p.parties[0].name).toBe(first);
    for (const n of also) expect(p.parties.map((x) => x.name)).toContain(n);
    expect(p.parties.some((x) => /^(gov|opp|csx|cdx|red|blue|lead|others?)\.?$/i.test(x.name))).toBe(false);
    const sum = p.parties.reduce((a, b) => a + b.pct, 0); expect(sum).toBeGreaterThan(70); expect(sum).toBeLessThan(110);
  });
});

describe('consumer confidence', () => {
  it('OECD: latest month per country, 100 = long-run average', () => {
    const o = parseOecdCci(F('oecd.csv'));
    expect(Object.keys(o).sort()).toEqual(['de', 'gb', 'jp', 'pl', 'us']);
    expect(o.us).toMatchObject({ v: 96, period: '2026-10', src: 'OECD' });
  });
  it('DBnomics mirror: latest value per country, aggregates and year-old series left out', () => {
    const d = parseDbnomicsCci(JSON.parse(F('dbnomics-cci.json')), Date.parse('2026-11-28'));
    expect(Object.keys(d).sort()).toEqual(['gb', 'jp', 'mx', 'us']); // OECD total has no country; Russia stopped in 2023
    expect(d.us).toMatchObject({ v: 95.6, period: '2026-05', src: 'OECD' });
  });
  it('trust in government (OECD via Our World in Data): latest year per country, newly mapped countries included', () => {
    const t = parseOwidTrust(F('owid-trust.csv'));
    expect(Object.keys(t).length).toBeGreaterThanOrEqual(45);
    expect(t.ar).toMatchObject({ v: 34, year: 2024 });
    expect(Object.values(t).every((x) => x.v >= 0 && x.v <= 100)).toBe(true);
  });
  it('Eurostat: net balance per country, Greece is EL, aggregates left out', () => {
    const e = parseEurostatCci(JSON.parse(F('eurostat.json')));
    expect(e.gr).toMatchObject({ v: -50.5, period: '2026-11' });
    expect(e.de.v).toBe(-14.3);
    expect(Object.keys(e).every((k) => k.length === 2)).toBe(true);
  });
});

describe('leader approval from Kalshi', () => {
  it('range ladder: the range where the odds pass 50%', () => expect(approval('KXAPRPOTUS')).toBe('37.4–37.6%'));
  it('"at least" ladder is cumulative: between the last rung above 50% and the next', () => expect(approval('KXSHEINBAUMAPPROVE')).toBe('68–70%'));
});

describe('election odds from Polymarket', () => {
  const evs = JSON.parse(F('pm-elections.json')) as any[];
  it('maps titles to countries', () => expect(evs.map((e) => electionCountry(e.title))).toEqual(['fr', 'es', 'il', 'us']));
  it('takes the leading outcome by its Yes price', () => {
    expect(electionOf(evs[1])).toMatchObject({ leader: 'Alberto Núñez Feijóo', p: 0.885 });
    expect(electionOf({ title: 'French presidential odds runner-up on December 31?', markets: [{ outcomes: '["Yes","No"]', outcomePrices: '["0.8","0.2"]' }] })).toBeNull();
    expect(electionOf(JSON.parse(F('pm-ballot.json')))).toBeNull(); // "who will be on the ballot": many can be true
    expect(electionOf(evs[0])!.url).toBe('https://polymarket.com/event/next-french-presidential-election');
  });
});

describe('leader approval from Wikipedia polls (saved 2026-11-29)', () => {
  const now = Date.parse('2026-11-29');
  const A = (cc: string) => parseWikiApproval(F(`approval-${cc}.html`), APPROVAL_PAGES[cc], now);
  it('UK: leader named in the column group, positive / negative ratings', () => expect(A('gb')).toMatchObject({ leader: 'Andy Burnham', pct: '45.1%', net: 9.3, polls: 8, closes: '20–23 Nov' }));
  it('Australia: skips the preferred-PM table, reads net satisfaction (dates are header cells)', () => expect(A('au')).toMatchObject({ leader: 'Albanese', pct: '34%', net: -23.3 }));
  it('Korea: no name in the table, taken from the page title', () => expect(A('kr')).toMatchObject({ leader: 'Lee Jae Myung', pct: '41.8%', net: -12.9 }));
  it('Japan: cabinet approval, leader from the section heading (not "2026")', () => expect(A('jp')).toMatchObject({ leader: 'Sanae Takaichi', pct: '51.3%', net: 18.9 }));
  it('France: the page stopped in Nov 2025, so it is left out rather than shown as current', () => {
    expect(A('fr')).toBeNull();
    expect(parseWikiApproval(F('approval-fr.html'), APPROVAL_PAGES.fr, Date.parse('2026-01-15'))?.leader).toBe('Emmanuel Macron');
  });
});

describe('more voting intention pages', () => {
  it('South Korea (party support)', () => expect(parseWikiPolls(F('wiki-kr.html'), 'kr')!.parties.slice(0, 2).map((x) => x.name)).toEqual(['DPK', 'PPP']));
  it('India: two alliances plus Others (header row with empty cells)', () => {
    expect(parseWikiPolls(F('wiki-in.html'), 'in', 2)).toMatchObject({ date: 'August 2026', parties: [{ name: 'NDA' }, { name: 'INDIA' }] });
    expect(parseWikiPolls(F('wiki-in.html'), 'in')).toBeNull(); // two parties only count where allowed
  });
});
