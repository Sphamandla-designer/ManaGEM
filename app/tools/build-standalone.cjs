// Builds the whole app into ONE self-contained HTML file (dist/ManaGEM.html) that opens on
// any device without a server: double-click it, email it, or open it on a phone.
//
//   cd app && node tools/build-standalone.cjs
//
// What it does, with only what is already in the repository (vendor/babel.min.js):
//  - the data modules (data/browser.js and everything it imports) become one plain script;
//  - the screens (src/*.jsx, in index.html's order) are compiled from JSX ahead of time, so
//    the page doesn't need Babel in the browser and starts faster on phones;
//  - React, ReactDOM, Chart.js, the CSS, the fonts and the images are inlined.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
// Babel's browser build: run it the way a page would, and take window.Babel.
const Babel = (() => { const ctx = { console }; ctx.globalThis = ctx; ctx.self = ctx; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(ROOT, 'vendor/babel.min.js'), 'utf8'), ctx); return ctx.Babel; })();
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const dataUri = (p) => {
  const ext = path.extname(p).slice(1);
  const mime = { png: 'image/png', woff2: 'font/woff2', woff: 'font/woff' }[ext] || 'application/octet-stream';
  return `data:${mime};base64,${fs.readFileSync(path.join(ROOT, p)).toString('base64')}`;
};
// a script can't contain "</script" literally
const safe = (js) => js.replace(/<\/(script)/gi, '<\\/$1');

// ---------- 1. the data modules: ES modules → one script with a tiny module registry ----------
const modules = new Map();   // id (path from ROOT) → compiled CommonJS code
const collect = (id) => {
  if (modules.has(id)) return;
  modules.set(id, null);
  const src = read(id);
  const out = Babel.transform(src, { plugins: ['transform-modules-commonjs'], sourceType: 'module', compact: false, comments: false }).code;
  // map every relative require to the module's id
  const code = out.replace(/require\((["'])(\.{1,2}\/[^"']+)\1\)/g, (m, q, rel) => {
    const dep = path.posix.normalize(path.posix.join(path.posix.dirname(id), rel));
    collect(dep);
    return `__req(${JSON.stringify(dep)})`;
  });
  modules.set(id, code);
};
collect('data/browser.js');
const dataBundle = `(function(){
var __defs = {}, __cache = {};
function __req(id){ if (__cache[id]) return __cache[id].exports; var m = __cache[id] = { exports: {} }; __defs[id](m, m.exports); return m.exports; }
${[...modules].map(([id, code]) => `__defs[${JSON.stringify(id)}] = function(module, exports){\n${code}\n};`).join('\n')}
__req('data/browser.js');
})();`;

// ---------- 2. the screens: JSX compiled ahead of time, in index.html's order ----------
const html = read('index.html');
const screens = [...html.matchAll(/<script type="text\/babel" src="([^"]+)"><\/script>/g)].map((m) => m[1]);
const IMAGES = ['assets/managem-logo-reversed.png', 'assets/managem-logo.png', 'assets/managem-mark.png'];
const inlineImages = (js) => IMAGES.reduce((s, img) => s.split(`"${img}"`).join(JSON.stringify(dataUri(img))), js);
const compiled = screens.map((f) => {
  const js = Babel.transform(read(f), { presets: ['react'], sourceType: 'script', compact: false, comments: false }).code;
  return `<script>/* ${f} */\n${safe(inlineImages(js))}\n</script>`;
});

// ---------- 3. styles and fonts ----------
const fonts = read('styles/fonts.css').replace(/url\("\.\.\/(assets\/[^"]+)"\)/g, (m, p) => `url("${dataUri(p)}")`);
const css = fonts + '\n' + read('styles/app.css');

const out = `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ManaGEM</title>
<link rel="icon" type="image/png" sizes="32x32" href="${dataUri('assets/managem-favicon-32.png')}">
<link rel="apple-touch-icon" href="${dataUri('assets/managem-favicon-180.png')}">
<style>
${css}
</style>
</head>
<body>
<div id="root"></div>
<script>${safe(read('vendor/react.development.js'))}</script>
<script>${safe(read('vendor/react-dom.development.js'))}</script>
<script>${safe(read('vendor/chart.umd.js'))}</script>
<script>/* data */\n${safe(dataBundle)}</script>
${compiled.join('\n')}
</body></html>
`;
fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'dist/ManaGEM.html'), out);
console.log(`dist/ManaGEM.html: ${(out.length / 1024 / 1024).toFixed(2)} MB, ${modules.size} data modules, ${screens.length} screens`);
