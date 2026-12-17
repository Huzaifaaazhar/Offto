#!/usr/bin/env python3
"""
Builds src/data/palettes.json: four colours per place taken from its photo, so a place page can be tinted
to match its pictures with no work at run time.   id -> [dominant, accent, deep, light]   (hex strings)

Sources: remote photos are fetched at 250px from Wikimedia (cached in scripts/.cache/pal-*), bundled photos are read from
assets/places. Places without a photo get no entry; the app falls back to the category colours.
Run: python3 scripts/build-palettes.py        (resumable; safe to re-run after the catalog changes)
"""
import colorsys, hashlib, io, json, os, re, sys, time, urllib.request, urllib.error
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CATALOG = os.path.join(ROOT, 'src/data/catalog.json')
WORLD = os.path.join(ROOT, 'src/data/world.json')
OUT = os.path.join(ROOT, 'src/data/palettes.json')
CACHE = os.path.join(HERE, '.cache')
os.makedirs(CACHE, exist_ok=True)
UA = 'PlaceDataBuilder/1.0'

def local_files():
    """id -> first bundled photo file, read from src/data/localPhotos.ts."""
    src = open(os.path.join(ROOT, 'src/data/localPhotos.ts'), encoding='utf8').read()
    out = {}
    for m in re.finditer(r"'([^']+)':\s*\[\s*require\('\.\./\.\./(assets/places/[^']+)'\)", src):
        out[m.group(1)] = os.path.join(ROOT, m.group(2))
    return out

def fetch(url):
    small = re.sub(r'/(\d+)px-', '/250px-', url)
    f = os.path.join(CACHE, 'pal-' + hashlib.md5(small.encode()).hexdigest() + '.jpg')
    if os.path.exists(f) and os.path.getsize(f) > 500:
        return f
    for attempt in range(7):
        try:
            req = urllib.request.Request(small, headers={'User-Agent': UA})
            data = urllib.request.urlopen(req, timeout=30).read()
            open(f, 'wb').write(data)
            time.sleep(0.5)
            return f
        except urllib.error.HTTPError as e:
            if e.code in (429, 503): time.sleep(4 + attempt * 4); continue
            return None
        except Exception:
            time.sleep(2)
    return None

def hsl(rgb):
    h, l, s = colorsys.rgb_to_hls(*(v / 255 for v in rgb))
    return h, s, l

def hexof(rgb): return '#%02X%02X%02X' % tuple(int(round(v)) for v in rgb)

def palette_of(path):
    im = Image.open(path).convert('RGB')
    im.thumbnail((80, 80))
    q = im.quantize(colors=8, method=Image.Quantize.MEDIANCUT)
    pal = q.getpalette()[:24]
    counts = sorted(q.getcolors(), reverse=True)  # (count, index)
    total = sum(c for c, _ in counts)
    cols = []
    for c, i in counts:
        rgb = tuple(pal[i * 3:i * 3 + 3]); h, s, l = hsl(rgb)
        cols.append({'rgb': rgb, 'pop': c / total, 'h': h, 's': s, 'l': l})
    # dominant: popular, but not near-black / near-white
    dom = max(cols, key=lambda c: c['pop'] * (1.0 if 0.10 < c['l'] < 0.90 else 0.35) * (0.6 + c['s']))
    # accent: the most vivid colour that actually appears in the picture
    vivid = [c for c in cols if c['s'] > 0.22 and 0.18 < c['l'] < 0.82 and c['pop'] > 0.02]
    acc = max(vivid, key=lambda c: (c['pop'] ** 0.5) * c['s'] * (1 - abs(c['l'] - 0.5))) if vivid else dom
    meaningful = [c for c in cols if c['pop'] > 0.03] or cols
    deep = min(meaningful, key=lambda c: c['l'])
    light = max(meaningful, key=lambda c: c['l'])
    return [hexof(dom['rgb']), hexof(acc['rgb']), hexof(deep['rgb']), hexof(light['rgb'])]

def main():
    places = json.load(open(CATALOG, encoding='utf8'))
    if os.path.exists(WORLD):
        places += json.load(open(WORLD, encoding='utf8'))
    places = places if isinstance(places, list) else places['places']
    local = local_files()
    out = json.load(open(OUT)) if os.path.exists(OUT) else {}
    todo = [p for p in places if p['id'] in local or p.get('photoUrl')]
    done = miss = 0
    for n, p in enumerate(todo, 1):
        path = local.get(p['id']) or fetch(p['photoUrl'])
        if not path: miss += 1; print('miss', p['name'][:50]); continue
        try: out[p['id']] = palette_of(path); done += 1
        except Exception as e: miss += 1; print('bad', p['name'][:50], e)
        if n % 25 == 0:
            json.dump(out, open(OUT, 'w'), separators=(',', ':')); print(n, '/', len(todo), flush=True)
    keep = {p['id'] for p in todo}
    out = {k: v for k, v in out.items() if k in keep}
    json.dump(out, open(OUT, 'w'), separators=(',', ':'))
    print(f'palettes: {len(out)} (computed {done}, missing {miss}) of {len(todo)} places with a photo')

main()
