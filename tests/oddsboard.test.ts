// Real public responses (2026-11-28): Kalshi S&P 500 range events, Polymarket equities events.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseKalshiEvents } from '../shared/econodds';
import { kalshiBoard, pmBoard, pmGroup, tidy } from '../shared/oddsboard';

const fx = (f: string) => JSON.parse(readFileSync(new URL(`./fixtures/odds/${f}`, import.meta.url), 'utf8'));

describe('odds board', () => {
  it('tidies Kalshi range ends', () => {
    expect(tidy('7,250 to 7,274.9999')).toBe('7,250 to 7,275');
    expect(tidy('6,824.9999 or below')).toBe('6,825 or below');
    expect(tidy('3.4999% or below')).toBe('3.5% or below');
    expect(tidy('Above 4.25%')).toBe('Above 4.25%');
  });
  it('turns a Kalshi S&P 500 range event into a ladder that adds to 100%, with its middle and likeliest range', () => {
    const e = parseKalshiEvents(fx('kalshi-inx.json'))[0];
    const b = kalshiBoard(e, { group: 'Indexes', series: 'KXINX', name: 'S&P 500 close' });
    expect(b.rungs.length).toBeGreaterThan(10);
    expect(b.rungs.reduce((a, r) => a + r.p, 0)).toBeCloseTo(1, 5);
    expect(b.median).toBeTruthy();
    expect(b.likeliest).toBe([...b.rungs].sort((a, c) => c.p - a.p)[0].label);
    expect(b.rungs.some((r) => /\.9999/.test(r.label))).toBe(false);
  });
  it('turns a Polymarket price ladder into open levels, highest target first', () => {
    const ev = fx('pm-equities.json').find((e: any) => /SpaceX \(SPCX\) hit/.test(e.title));
    const b = pmBoard(ev, 'Stocks')!;
    expect(b.rungs[0].label).toBe('↑ $180');
    expect(b.rungs.every((r) => !/↓ \$14[05]/.test(r.label))).toBe(true); // resolved levels left out
  });
  it('groups Polymarket events', () => {
    expect(pmGroup('What will NVIDIA (NVDA) hit in November 2026?', 'equities')).toBe('Stocks');
    expect(pmGroup('Will Micron (MU) beat quarterly earnings?', 'earnings')).toBe('Earnings');
    expect(pmGroup('S&P 500 above 7,000 on Friday?', 'stocks')).toBe('Indexes');
    expect(pmGroup('Will Bitcoin hit $150k in 2026?', 'crypto')).toBe('Crypto');
    expect(pmGroup('Which memecoin flips?', 'crypto')).toBeNull();
  });
});
