# ManaGEM app (unpacked prototype)

The product prototype as a normal project folder, unpacked from
`reference/product/managem-app.html` by `tools/unpack-app.py`. The bundled file is
left as it is; this folder is where the app's code is now edited.

## Run it

Babel compiles the JSX in the browser and fetches each `src/*.jsx` file, so serve
the folder rather than opening `index.html` directly:

```
python3 -m http.server 8080 --directory app
```

Then open http://localhost:8080/ (add `#dashboard`, `#enquiries` and so on to go
straight to a screen).

## Layout

| Path | What it is |
| --- | --- |
| `index.html` | The page: styles, vendor scripts, then the JSX files in load order |
| `src/*.jsx` | The screens and shared components, one file per bundled module |
| `src/app.jsx` | The router (hash routes) |
| `styles/` | `fonts.css` (@font-face) and `app.css` (the design system) |
| `assets/` | Logos, favicons and the woff2 fonts |
| `vendor/` | React 18, ReactDOM, Babel standalone and Chart.js 4.4.1, unchanged |

Load order matters: every file puts its components on `window`, and later files
use what earlier files defined.
