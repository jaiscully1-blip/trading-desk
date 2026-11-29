// Edelman trust in government, entered by hand from the 2026 report (p. 52), and how it reaches the page.
import { describe, expect, it } from 'vitest';
import { EDELMAN_EDITION, EDELMAN_GOV, edelmanTrust } from '../shared/edelman';
import { chartsData, emptyDb } from '../shared/globaltrends';

describe('Edelman trust in government', () => {
  it('has the 28 countries of the 2026 edition, values as printed (Saudi Arabia highest, France lowest)', () => {
    expect(Object.keys(EDELMAN_GOV)).toHaveLength(28);
    expect(EDELMAN_GOV).toMatchObject({ sa: 89, cn: 86, ae: 86, in: 75, us: 39, fr: 30 });
    const vals = Object.values(EDELMAN_GOV); expect(vals.every((v) => v >= 0 && v <= 100)).toBe(true);
    expect(EDELMAN_EDITION.year).toBe(2026);
  });
  it('per country, null where not surveyed (Taiwan, Hong Kong)', () => {
    expect(edelmanTrust('cn')).toMatchObject({ v: 86, year: 2026 });
    expect(edelmanTrust('tw')).toBeNull(); expect(edelmanTrust('hk')).toBeNull();
  });
  it('the chart lists only countries without OECD trust data, so the two surveys are never mixed', () => {
    const db = { ...emptyDb(), mood: { us: { trust: { v: 28, year: 2024, src: 'OECD' } } } };
    const other = chartsData(db, []).trustOther;
    expect(other.find((r) => r.cc === 'us')).toBeUndefined();
    expect(other[0]).toMatchObject({ cc: 'sa', name: 'Saudi Arabia', v: 89 });
    expect(other.map((r) => r.cc)).toContain('cn');
  });
});
