// Loads the dataset and helpers into the page as window.MG for the screens (which are
// classic Babel scripts and can't import). Module scripts run before DOMContentLoaded,
// so MG is ready before Babel compiles the screens. The navigation table (src/routes.js)
// goes on window.MGNAV the same way.
import * as M from './index.js';
import * as V from './views.js';
import * as S from './search.js';
import * as NAV from '../src/routes.js';
import * as PERM from './permissions.js';
window.MG = { ...M, ...V, ...S, today: M.TODAY };
window.MGNAV = NAV;
window.MGPERM = PERM;
