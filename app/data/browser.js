// Loads the dataset and helpers into the page as window.MG for the screens (which are
// classic Babel scripts and can't import). Module scripts run before DOMContentLoaded,
// so MG is ready before Babel compiles the screens. The navigation table (src/routes.js)
// goes on window.MGNAV the same way.
//
// Changes made in the app (data/changes.js) are kept in sessionStorage and replayed here
// on every load, before any screen reads the data.
import * as M from './index.js';
import * as V from './views.js';
import * as S from './search.js';
import * as C from './changes.js';
import * as J from './job-page.js';
import * as R from './record-pages.js';
import * as NAV from '../src/routes.js';
import * as PERM from './permissions.js';

const KEY = 'mg.changes';
const load = () => { try { return JSON.parse(sessionStorage.getItem(KEY) || '[]'); } catch (e) { return []; } };
const kept = load();
C.applyChanges(M.db, kept, M.TODAY);

/** Make a change: checks it, applies it, keeps it for this browser session and tells the
 *  screens (event mg:data). Returns null, or the reason it was refused. */
const change = (c) => {
  const err = C.checkChange(M.db, c, M.TODAY);
  if (err) return err;
  C.applyChange(M.db, c, M.TODAY);
  const list = load(); list.push(c);
  try { sessionStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {}
  S.clearSearchIndex(M.db);
  window.MG.changed = true;
  window.dispatchEvent(new CustomEvent('mg:data', { detail: c }));
  return null;
};
const changes = () => load();
const resetChanges = () => { try { sessionStorage.removeItem(KEY); } catch (e) {} };

window.MG = { ...M, ...V, ...S, ...J, ...R, LOST_REASONS: C.LOST_REASONS, INTERACTION_METHODS: C.INTERACTION_METHODS, checkChange: (c) => C.checkChange(M.db, c, M.TODAY), change, changes, resetChanges, changed: false, today: M.TODAY };
window.MGNAV = NAV;
window.MGPERM = PERM;
