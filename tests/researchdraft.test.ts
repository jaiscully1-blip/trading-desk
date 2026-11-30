// Journal → Research: an unsent note or an open edit is kept in the browser, and the Journal opens on Research until
// it is added, saved or cancelled.
import { describe, expect, it } from 'vitest';

const mem = new Map<string, string>();
(globalThis as any).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
(globalThis as any).window = Object.assign((globalThis as any).window ?? {}, { location: { search: '', hostname: 'x' } });

describe('research drafts', () => {
  it('opens on Research only while something is unfinished', async () => {
    const { save } = await import('../src/lib/store');
    const { hasResearchDraft } = await import('../src/components/ResearchTab');
    expect(hasResearchDraft()).toBe(false);
    save('researchDraft', { sym: 'SPY', title: '', body: '', url: '' });
    expect(hasResearchDraft()).toBe(false); // a ticker kept for the next note is not a draft
    save('researchDraft', { sym: 'SPY', title: '', body: 'good trading day…', url: '' });
    expect(hasResearchDraft()).toBe(true);
    save('researchDraft', { sym: 'SPY', title: '', body: '', url: '' }); // "Add note" clears it
    expect(hasResearchDraft()).toBe(false);
    save('researchEdits', { n1: 'half-edited text' });
    expect(hasResearchDraft()).toBe(true); // a note opened for editing
    save('researchEdits', {});
    expect(hasResearchDraft()).toBe(false);
  });
});
