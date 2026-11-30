// GOAT mentality library: every quote names its author and work, every moment has verses, nothing repeats. (The words
// themselves were copied by script from the public-domain texts named in src/lib/goatLib.ts, 2026-11-30.)
import { describe, expect, it } from 'vitest';
import { MOMENTS, QUOTES, VERSES } from '../src/lib/goatLib';
import { CHALLENGES, DOUGLAS_RULES, DOUGLAS_TRUTHS, MIND_TIPS } from '../src/lib/goatMind';

describe('GOAT library', () => {
  it('quotes name the author and the work, with no duplicates', () => {
    expect(QUOTES.length).toBeGreaterThanOrEqual(25);
    for (const q of QUOTES) { expect(q.by).toBeTruthy(); expect(q.src).toMatch(/Meditations|Imitation|Letter|Enchiridion/); expect(q.text.length).toBeGreaterThan(15); }
    expect(new Set(QUOTES.map((q) => q.text)).size).toBe(QUOTES.length);
  });
  it('scripture: every moment has verses, each with a reference, no duplicates', () => {
    for (const m of MOMENTS) expect(VERSES.filter((v) => v.moment === m.id).length).toBeGreaterThanOrEqual(3);
    for (const v of VERSES) expect(v.ref).toMatch(/^(\d )?[A-Z][a-z]+ \d+:\d+(-\d+)?$/);
    expect(new Set(VERSES.map((v) => v.ref)).size).toBe(VERSES.length);
    expect(VERSES.find((v) => v.ref === 'Matthew 6:9-13')?.text).toMatch(/^Thus therefore shall you pray: Our Father who art in heaven, hallowed be thy name\..*deliver us from evil\. Amen\.$/);
  });
  it('own-words content is there and not repeated', () => {
    expect(DOUGLAS_TRUTHS).toHaveLength(5); expect(DOUGLAS_RULES).toHaveLength(7);
    for (const xs of [MIND_TIPS, CHALLENGES]) { expect(xs.length).toBeGreaterThanOrEqual(30); expect(new Set(xs).size).toBe(xs.length); }
  });
});
