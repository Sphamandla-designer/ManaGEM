// ===== SEARCH PALETTE (⌘K / Ctrl+K, or the header search box) =====
// One palette for the whole app. Results come from data/search.js, grouped by type.
//   ↑ ↓      move through the results (across groups)
//   Enter    open the highlighted result; a full job, quote or invoice number opens that record
//   Esc      close
// With the box empty it lists the records opened from here most recently.
const RECENT_KEY = 'mg.search.recent';
const RECENT_MAX = 6;
const readRecent = () => { try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || []; } catch (e) { return []; } };
const pushRecent = (item) => {
  const next = [item, ...readRecent().filter(r => !(r.type === item.type && r.id === item.id))].slice(0, RECENT_MAX);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch (e) { /* private mode: no recents */ }
};
const TYPE_META = Object.fromEntries(MG.SEARCH_TYPES.map(t => [t.type, t]));

const openSearch = () => window.dispatchEvent(new Event('mg:search'));

const SearchPalette = ({ onNavigate }) => {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [active, setActive] = React.useState(0);
  const inputRef = React.useRef(null);
  const listRef = React.useRef(null);

  React.useEffect(() => {
    const show = () => { setOpen(true); setQuery(''); setActive(0); };
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); show(); }
    };
    window.addEventListener('mg:search', show);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('mg:search', show); window.removeEventListener('keydown', onKey); };
  }, []);

  const q = query.trim();
  // Only records in modules the current role may open.
  // Jobs open the job page, which anyone who can view Enquiries or Site jobs may open.
  const typeOk = (t) => t === 'job' ? MGPERM.canRoute(mgRole(), 'jobs/MG-0000') : mgCan(MGPERM.SEARCH_MODULE[t]);
  const allowed = (it) => typeOk(it.type) && MGPERM.canRoute(mgRole(), it.route.split('?')[0]);
  const ex = q ? MG.exactMatch(q) : null;
  const exact = ex && allowed(ex) ? ex : null;
  const groups = q
    ? MG.searchAll(q).filter(g => typeOk(g.type)).map(g => ({ key: g.type, label: g.label, icon: g.icon, total: g.total, items: g.items }))
    : [{ key: 'recent', label: 'Recent', icon: 'clock', items: readRecent().filter(allowed) }].filter(g => g.items.length);
  // One flat list for the keyboard; an exact number goes first.
  const flat = [];
  if (exact) flat.push({ ...exact, _exact: true });
  for (const g of groups) for (const it of g.items) if (!(exact && it.type === exact.type && it.id === exact.id)) flat.push(it);
  const idx = Math.min(active, Math.max(flat.length - 1, 0));

  React.useEffect(() => {
    const el = listRef.current && listRef.current.querySelector('[data-active="true"]');
    if (el) el.scrollIntoView({ block: 'nearest' });
  }, [idx, query]);

  const close = () => setOpen(false);
  const go = (item) => {
    if (!item) return;
    pushRecent({ type: item.type, id: item.id, ref: item.ref, title: item.title, sub: item.sub, route: item.route, select: item.select });
    if (item.select) MG.select(item.select.kind, item.select.id);
    close();
    onNavigate(item.route);
  };
  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(Math.min(idx + 1, flat.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(Math.max(idx - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); go(exact || flat[idx]); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  };

  if (!open) return null;
  let n = 0;
  const row = (it) => {
    const i = n++;
    const t = TYPE_META[it.type] || {};
    return (
      <button key={(it._exact ? 'x-' : '') + it.type + it.id} className={`cmd-item${i === idx ? ' active' : ''}`} data-active={i === idx}
        onMouseMove={() => i !== idx && setActive(i)} onClick={() => go(it)}>
        <span className="cmd-icon"><Icon name={t.icon || 'search'} size={14}/></span>
        <span className="cmd-ref mono">{it.ref}</span>
        <span className="cmd-text"><span className="cmd-title">{it.title}</span>{it.sub && <span className="cmd-sub">{it.sub}</span>}</span>
        {i === idx && <span className="kbd">↵</span>}
      </button>
    );
  };

  return (
    <div className="cmd-bg" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="cmd" role="dialog" aria-label="Search">
        <div className="cmd-input">
          <Icon name="search" size={16}/>
          <input ref={inputRef} autoFocus value={query} placeholder="Search jobs, quotes, invoices, customers, contacts, products…"
            onChange={(e) => { setQuery(e.target.value); setActive(0); }} onKeyDown={onKeyDown}
            aria-autocomplete="list" spellCheck={false}/>
          <span className="kbd">Esc</span>
        </div>
        <div className="cmd-list" ref={listRef}>
          {exact && (
            <div className="cmd-group">
              <div className="cmd-group-hd"><Icon name="arrow-down" size={11} style={{ transform: 'rotate(-90deg)' }}/> Go to</div>
              {row({ ...exact, _exact: true })}
            </div>
          )}
          {groups.map(g => {
            const items = g.items.filter(it => !(exact && it.type === exact.type && it.id === exact.id));
            if (!items.length) return null;
            return (
              <div className="cmd-group" key={g.key}>
                <div className="cmd-group-hd"><Icon name={g.icon} size={11}/> {g.label}{g.total > g.items.length && <span className="cmd-more">top {g.items.length} of {g.total}</span>}</div>
                {items.map(row)}
              </div>
            );
          })}
          {q && !flat.length && <div className="cmd-empty">No matches for “{q}”.</div>}
          {!q && !flat.length && <div className="cmd-empty">Type a job number (MG-0124), quote, invoice, customer, site, contact or product.</div>}
        </div>
        <div className="cmd-foot">
          <span><span className="kbd">↑</span><span className="kbd">↓</span> move</span>
          <span><span className="kbd">↵</span> open</span>
          <span><span className="kbd">Esc</span> close</span>
          <span style={{ marginLeft: 'auto' }}>A full job, quote or invoice number opens it directly</span>
        </div>
      </div>
    </div>
  );
};

Object.assign(window, { SearchPalette, openSearch });
