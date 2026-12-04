// Loads the dataset and helpers into the page as window.MG for the screens (which are
// classic Babel scripts and can't import). Module scripts run before DOMContentLoaded,
// so MG is ready before Babel compiles the screens.
import * as M from './index.js';
import * as V from './views.js';
window.MG = { ...M, ...V, today: M.TODAY };
