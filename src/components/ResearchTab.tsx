// Journal → Research: a notebook for research that isn't a trade. Clips saved from anywhere on the desk ("Save to
// research") land here next to notes you type yourself, grouped by ticker, searchable, and exportable as Markdown.
import { useEffect, useMemo, useState } from 'react';
import { load, usePersisted } from '../lib/store';
import { addResearch, toMarkdown, updateResearch, useResearch, type ResearchNote } from '../lib/research';

// Unsent work is kept in this browser as you type (per desk account), so leaving the page or closing the tab loses
// nothing: the note being written, and any note opened for editing. While either is unfinished the Journal opens on
// Research; once it is added, saved or cancelled, the Journal opens on Trades again.
type Draft = { sym: string; title: string; body: string; url: string };
const EMPTY: Draft = { sym: '', title: '', body: '', url: '' };
const DRAFT = 'researchDraft', EDITS = 'researchEdits';
const draftOpen = (d: Draft) => !!(d.title.trim() || d.body.trim() || d.url.trim()); // a ticker alone is kept for the next note, not unfinished work
/** Is there an unfinished research note or edit (the Journal then opens on Research)? */
export const hasResearchDraft = () => draftOpen(load<Draft>(DRAFT, EMPTY)) || Object.keys(load<Record<string, string>>(EDITS, {})).length > 0;

const when = (t: number) => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** A saved note as plain text: the title (unless it is just the start of the note), the note, and its link. */
export const noteText = (n: Pick<ResearchNote, 'title' | 'body' | 'url'>) => {
  const body = n.body.trim(), title = n.title.trim();
  return [title && !body.startsWith(title) ? title : '', body, n.url ?? ''].filter(Boolean).join('\n\n');
};
/** X's own compose window, filled in (X does not allow its post box inside other sites, so it opens as a small window). */
export const xPostUrl = (text: string) => `https://x.com/intent/post?text=${encodeURIComponent(text)}`;
const X_FREE = 280; // characters per post on a free X account (links count as 23)
const xLength = (text: string) => text.replace(/https?:\/\/\S+/g, 'x'.repeat(23)).length;
function openX(text: string) {
  const w = 560, h = 520, left = Math.max(0, window.screenX + (window.outerWidth - w) / 2), top = Math.max(0, window.screenY + (window.outerHeight - h) / 3);
  const win = window.open(xPostUrl(text), 'x-post', `popup=yes,width=${w},height=${h},left=${left},top=${top}`);
  if (win) win.opener = null; else window.open(xPostUrl(text), '_blank', 'noopener'); // pop-ups blocked: a new tab instead
}

function Note({ n, draft, setDraft }: { n: ResearchNote; draft: string | undefined; setDraft: (v: string | undefined) => void }) {
  const edit = draft !== undefined, body = draft ?? n.body;
  const [copied, setCopied] = useState(false);
  const text = noteText(n), len = xLength(text);
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ } };
  return (
    <article className="rs-note">
      <header><b>{n.title}</b><span className="small muted">{when(n.t)}{n.kind && n.kind !== 'My note' ? ` · ${n.kind}` : ''}{n.src ? ` · ${n.src}` : ''}</span></header>
      {edit ? <textarea value={body} onChange={(e) => setDraft(e.target.value)} rows={5} autoFocus /> : <p className="rs-body">{n.body}</p>}
      {n.url && <a className="small" href={n.url} target="_blank" rel="noreferrer noopener">{n.url.replace(/^https?:\/\//, '').slice(0, 70)} ↗</a>}
      <div className="rs-acts">
        {edit ? <><button className="chip sm on" onClick={() => { updateResearch(n.id, { body }); setDraft(undefined); }}>Save</button><button className="chip sm" onClick={() => setDraft(undefined)}>Cancel</button>{body !== n.body && <span className="small muted">Unsaved changes are kept if you leave</span>}</> : <>
          <button className="chip sm" onClick={() => setDraft(n.body)}>Edit</button>
          <button className="chip sm" onClick={copy}>{copied ? '✓ Copied' : 'Copy'}</button>
          <button className="chip sm" onClick={() => openX(text)} title="Opens X's post window filled with this note; you review and post it there">Post to X</button>
          {len > X_FREE && <span className="small muted">{len} characters: over X's {X_FREE} for free accounts</span>}
        </>}
      </div>
    </article>
  );
}

export function ResearchTab() {
  const notes = useResearch();
  const [q, setQ] = useState(''), [sym, setSym] = useState('All'), [copied, setCopied] = useState(false);
  const [d, setD] = usePersisted<Draft>(DRAFT, EMPTY);
  const [edits, setEdits] = usePersisted<Record<string, string>>(EDITS, {});
  const setEdit = (id: string, v: string | undefined) => setEdits((m) => { const x = { ...m }; if (v === undefined) delete x[id]; else x[id] = v; return x; });
  // an edit left open on a note that was since deleted is not unfinished work
  useEffect(() => { const ids = new Set(notes.map((n) => n.id)); if (Object.keys(edits).some((id) => !ids.has(id))) setEdits((m) => Object.fromEntries(Object.entries(m).filter(([id]) => ids.has(id)))); }, [notes, edits, setEdits]);
  const syms = useMemo(() => ['All', ...[...new Set(notes.map((n) => n.sym ?? 'General'))].sort()], [notes]);
  const xs = notes.filter((n) => (sym === 'All' || (n.sym ?? 'General') === sym) && (!q || `${n.title} ${n.body} ${n.sym ?? ''}`.toLowerCase().includes(q.toLowerCase())));
  const groups = new Map<string, ResearchNote[]>(); for (const n of xs) groups.set(n.sym ?? 'General', [...(groups.get(n.sym ?? 'General') ?? []), n]);
  const add = (e: React.FormEvent) => { e.preventDefault(); if (!d.title.trim() && !d.body.trim()) return; addResearch({ sym: d.sym.trim() || undefined, title: d.title.trim() || d.body.trim().slice(0, 60), body: d.body.trim(), url: /^https?:\/\//.test(d.url.trim()) ? d.url.trim() : undefined, kind: 'My note' }); setD({ ...EMPTY, sym: d.sym }); };
  const copy = async () => { try { await navigator.clipboard.writeText(toMarkdown(xs)); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ } };
  return (
    <div className="rs">
      <form className="rs-add" onSubmit={add}>
        <input value={d.sym} onChange={(e) => setD({ ...d, sym: e.target.value.toUpperCase() })} placeholder="Ticker (optional)" maxLength={10} aria-label="Ticker" />
        <input value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} placeholder="Title" aria-label="Title" />
        <textarea value={d.body} onChange={(e) => setD({ ...d, body: e.target.value })} placeholder="What you found, why it matters, what to check next…" rows={3} aria-label="Note" />
        <input value={d.url} onChange={(e) => setD({ ...d, url: e.target.value })} placeholder="Link (optional)" aria-label="Link" />
        <div className="rs-send"><button className="btn primary" type="submit">Add note</button>{draftOpen(d) && <><span className="small muted">Draft kept if you leave</span><button type="button" className="chip sm" onClick={() => setD({ ...EMPTY, sym: d.sym })}>Clear</button></>}</div>
      </form>
      <div className="ln-chips">
        {syms.map((s) => <button key={s} className={`chip sm ${s === sym ? 'on' : ''}`} onClick={() => setSym(s)}>{s}{s !== 'All' ? ` · ${notes.filter((n) => (n.sym ?? 'General') === s).length}` : ''}</button>)}
        <input className="ln-search" placeholder={`Search ${notes.length} notes…`} value={q} onChange={(e) => setQ(e.target.value)} />
        {xs.length > 0 && <button className="chip sm" onClick={copy}>{copied ? '✓ Copied' : 'Copy as Markdown'}</button>}
      </div>
      {!notes.length && <p className="small muted">Nothing yet. Click any underlined term, diagram box or transcript line and press “Save to research”, or type a note above.</p>}
      {[...groups].map(([k, v]) => <section key={k} className="rs-group"><h4>{k} <span className="muted small">· {v.length}</span></h4>{v.map((n) => <Note key={n.id} n={n} draft={edits[n.id]} setDraft={(x) => setEdit(n.id, x)} />)}</section>)}
      <p className="small muted">Saved in this browser for this desk account. Research notes, not advice.</p>
    </div>
  );
}
