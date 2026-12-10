"""
Startbilder (apple-touch-startup-image) für den Start vom Home-Bildschirm erzeugen.
Ein ruhiger Teller in der Mitte – wie der Tagesteller auf „Heute“ –, hell und dunkel.
Aufruf: python3 scripts/make-splash.py  (braucht Python-Playwright mit Chromium)
Schreibt public/splash/*.png und den Block <!-- SPLASH --> in index.html.
"""
import pathlib, re
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'splash'
OUT.mkdir(parents=True, exist_ok=True)

# (CSS-Breite, CSS-Höhe, Pixeldichte) – alle iPhones ab iOS 16, Hochformat
DEVICES = [(440, 956, 3), (420, 912, 3), (402, 874, 3), (430, 932, 3), (393, 852, 3), (428, 926, 3),
           (390, 844, 3), (375, 812, 3), (414, 896, 3), (414, 896, 2), (414, 736, 3), (375, 667, 2)]

THEMES = {
    'light': dict(bg='#E9ECE6', plate='#FFFFFF', rim='#ECEEE8', line='#F1F2EE', shadow='rgba(27,36,32,.06)', p='#A23B6A', c='#E0A526', f='#7E8F2E'),
    'dark': dict(bg='#141A17', plate='#222B26', rim='#2F3934', line='#29322D', shadow='rgba(0,0,0,.35)', p='#E58AB2', c='#EDBB4C', f='#B6C65C'),
}

def page(t, w):
    size = round(w * 0.42)
    return f"""<!doctype html><html><body style="margin:0;background:{t['bg']};height:100vh;display:grid;place-items:center">
<svg viewBox="0 0 100 100" width="{size}" height="{size}">
  <circle cx="50.8" cy="51.6" r="48" fill="{t['shadow']}"/><circle cx="50" cy="50" r="48" fill="{t['plate']}"/>
  <g fill="none" stroke-width="5" transform="rotate(-90 50 50)">
    <circle cx="50" cy="50" r="44" stroke="{t['rim']}"/>
    <circle cx="50" cy="50" r="44" stroke="{t['p']}" stroke-dasharray="58 400"/>
    <circle cx="50" cy="50" r="44" stroke="{t['c']}" stroke-dasharray="46 400" stroke-dashoffset="-58"/>
    <circle cx="50" cy="50" r="44" stroke="{t['f']}" stroke-dasharray="30 400" stroke-dashoffset="-104"/>
  </g>
  <circle cx="50" cy="50" r="36" fill="none" stroke="{t['line']}" stroke-width=".8"/>
</svg></body></html>"""

links = []
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for (w, h, dpr) in DEVICES:
        for name, t in THEMES.items():
            ctx = browser.new_page(viewport={'width': w, 'height': h}, device_scale_factor=dpr)
            ctx.set_content(page(t, w))
            fn = f'splash-{w * dpr}x{h * dpr}-{name}.png'
            ctx.screenshot(path=str(OUT / fn))
            ctx.close()
            media = (f'(device-width: {w}px) and (device-height: {h}px) and (-webkit-device-pixel-ratio: {dpr}) '
                     f'and (orientation: portrait) and (prefers-color-scheme: {name})')
            links.append(f'    <link rel="apple-touch-startup-image" media="{media}" href="./splash/{fn}" />')
    browser.close()

html = (ROOT / 'index.html').read_text()
block = '<!-- SPLASH -->\n' + '\n'.join(links) + '\n    <!-- /SPLASH -->'
html = re.sub(r'<!-- SPLASH -->(.*?<!-- /SPLASH -->)?', block, html, count=1, flags=re.S)
(ROOT / 'index.html').write_text(html)
print(len(links), 'Startbilder')
