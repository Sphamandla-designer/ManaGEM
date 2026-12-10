#!/usr/bin/env python3
"""Unpack the bundled product prototype into a normal project folder at app/.

    python3 tools/unpack-app.py [--force]  # writes app/ from reference/product/managem-app.html

app/ is now edited directly (data in app/data, screens wired to it), so the script refuses to
replace an existing app/ unless --force is given.

reference/product/managem-app.html is left untouched. The bundle is a loader script
plus a JSON manifest of gzip+base64 resources keyed by UUID, and a page template that
refers to every resource by its UUID. This script decodes each resource, gives it a
readable path, rewrites the template's UUID references to those paths, and moves the
template's inline CSS and inline JSX into their own files.

Result:
    app/index.html               the page: links the CSS, vendor scripts and JSX in order
    app/vendor/                  React, ReactDOM, Babel standalone, Chart.js (unchanged)
    app/src/*.jsx                the app's components, one file per bundled module
    app/src/app.jsx              the router (was inline in the template)
    app/styles/fonts.css         @font-face rules
    app/styles/app.css           the design system
    app/assets/                  logos, favicons
    app/assets/fonts/            woff2 files

The JSX is compiled in the browser by Babel standalone, which fetches each src with
XHR, so app/ must be served over http (python3 -m http.server), not opened as a file.
"""
import base64, gzip, json, os, re, shutil, sys, zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROTO = os.path.join(ROOT, 'reference', 'product', 'managem-app.html')
OUT = os.path.join(ROOT, 'app')

VENDOR = {'react.development.js': 'vendor/react.development.js',
          'react-dom.development.js': 'vendor/react-dom.development.js',
          'chart.js@': 'vendor/chart.umd.js'}


def slug(text):
    return re.sub(r'[^a-z0-9]+', '-', text.lower()).strip('-')


def main():
    src = open(PROTO, encoding='utf-8').read()
    man = json.loads(re.search(r'<script type="__bundler/manifest">(.*?)</script>', src, re.S).group(1))
    tpl = json.loads(re.search(r'<script type="__bundler/template">(.*?)</script>', src, re.S).group(1))

    data = {}
    for k, v in man.items():
        raw = base64.b64decode(v['data'])
        if v.get('compressed'):
            try: raw = gzip.decompress(raw)
            except OSError: raw = zlib.decompress(raw, -15)
        data[k] = (v['mime'], raw)

    if os.path.isdir(OUT):
        # app/ is now the source of the product: never overwrite it by accident.
        if '--force' not in sys.argv:
            sys.exit('app/ already exists and is now edited directly. Re-run with --force to replace it from the bundle.')
        shutil.rmtree(OUT)
    for d in ('vendor', 'src', 'styles', 'assets/fonts'):
        os.makedirs(os.path.join(OUT, d))

    paths, used = {}, set()

    def place(uuid, rel):
        base, ext = os.path.splitext(rel); n = 2
        while rel in used:
            rel = f'{base}-{n}{ext}'; n += 1
        used.add(rel); paths[uuid] = rel
        open(os.path.join(OUT, rel), 'wb').write(data[uuid][1])

    # Logo images: the __MG_ASSETS script maps the app's own asset paths to data URIs.
    assets_script = None
    for k, (mime, raw) in data.items():
        if raw.startswith(b'window.__MG_ASSETS='):
            assets_script = k
            body = raw.decode()
            m = json.loads(body[len('window.__MG_ASSETS='):body.index('};') + 1])
            for name, uri in m.items():
                os.makedirs(os.path.join(OUT, os.path.dirname(name)), exist_ok=True)
                open(os.path.join(OUT, name), 'wb').write(base64.b64decode(uri.split(',', 1)[1]))
                used.add(name)
            # The favicons in the template are byte-identical copies of two of these.
            for k2, (mime2, raw2) in data.items():
                if mime2 == 'image/png':
                    for name, uri in m.items():
                        if base64.b64decode(uri.split(',', 1)[1]) == raw2:
                            paths[k2] = name

    for k, (mime, raw) in data.items():
        if k in paths or k == assets_script:
            continue
        head = raw[:400].decode('utf-8', 'replace')
        if mime == 'image/png':
            place(k, f'assets/{k[:8]}.png')
        elif mime == 'font/woff2':
            # Named from the first @font-face rule that uses it.
            face = re.search(r'@font-face\s*\{([^}]*?)src:\s*url\("' + k + r'"\)', tpl, re.S)
            fam = re.search(r"font-family:\s*'([^']+)'", face.group(1)).group(1)
            wt = re.search(r'font-weight:\s*([^;]+);', face.group(1)).group(1).replace(' ', '-')
            sub = re.search(r'/\*\s*([a-z-]+)\s*\*/\s*@font-face\s*\{[^}]*' + k, tpl)
            place(k, f'assets/fonts/{slug(fam)}-{wt}{"-" + sub.group(1) if sub else ""}.woff2')
        elif head.startswith('!function(e,t)') and 'Babel' in head:
            place(k, 'vendor/babel.min.js')
        else:
            vend = next((p for key, p in VENDOR.items() if key in head), None)
            if vend:
                place(k, vend)
            else:
                first = head.split('\n')[0]
                m = re.match(r'//\s*=+\s*(.*?)\s*=+', first)
                title = m.group(1) if m else first
                name = slug(re.split(r'[—(]', title)[0])[:40] or k[:8]
                place(k, f'src/{name}.jsx')

    # Template -> index.html
    html = tpl
    html = re.sub(r'<script src="' + assets_script + r'"></script>\n?', '', html)
    for k, rel in paths.items():
        html = html.replace(k, rel)
    html = re.sub(r'\s+integrity="[^"]*"', '', html)
    html = re.sub(r'(<script[^>]*?)\s+crossorigin="[^"]*"', r'\1', html)

    styles = re.findall(r'<style>(.*?)</style>', html, re.S)
    assert len(styles) == 2, len(styles)
    fonts_css = styles[0].replace('url("assets/fonts/', 'url("../assets/fonts/')
    open(os.path.join(OUT, 'styles/fonts.css'), 'w', encoding='utf-8').write(fonts_css)
    open(os.path.join(OUT, 'styles/app.css'), 'w', encoding='utf-8').write(styles[1])
    html = html.replace('<style>' + styles[0] + '</style>', '<link rel="stylesheet" href="styles/fonts.css">', 1)
    html = html.replace('<style>' + styles[1] + '</style>', '<link rel="stylesheet" href="styles/app.css">', 1)

    inline = re.search(r'<script type="text/babel">(.*?)</script>', html, re.S)
    open(os.path.join(OUT, 'src/app.jsx'), 'w', encoding='utf-8').write(inline.group(1).lstrip('\n'))
    html = html[:inline.start()] + '<script type="text/babel" src="src/app.jsx"></script>' + html[inline.end():]

    open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(html)
    print('wrote', OUT)
    for k, rel in sorted(paths.items(), key=lambda x: x[1]):
        print(f'  {rel:48} {len(data[k][1]):>9}')


if __name__ == '__main__':
    main()
