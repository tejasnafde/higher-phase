"""Real ground for the four places: what each 250 m cell is, how high and how steep, the outline, and the quarters.

Out: src/ground/real/{faridabad,malwa,mumbai,rewari}.ground   read by src/ground/real/index.ts
     src/ground/real/mumbai-coast.json                       the finer coast of Salsette, Thane Creek and the harbour
     docs/open-ground/{faridabad,malwa,mumbai,rewari,mumbai-coast}-real.jpg   drawn from those files and nothing else
In (fetched into a folder outside the repository, about 270 MB; sources and licences are in THIRD-PARTY.md):
     wc/      ESA WorldCover 2021 v200, only the blocks inside the windows
     etopo/   ETOPO 2022, 15 arc-seconds, four tiles
     wb/      World Bank Official Boundaries, second level
Run: python -I assets/map/real_ground.py <folder> [--fetch]   (numpy scipy pillow tifffile imagecodecs shapely>=2.2 pyshp, and curl)
What is measured, what is estimated and what is our own line: docs/open-ground/REAL-GROUND.md.
"""
import collections, concurrent.futures, io, json, math, os, subprocess, sys, zipfile
import numpy as np, shapefile, shapely, tifffile
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box, shape
from shapely.ops import unary_union

IN = os.path.abspath(sys.argv[1])
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'src', 'ground', 'real')
PICS = os.path.join(HERE, '..', '..', 'docs', 'open-ground')
FONT = os.path.join(HERE, '..', '..', 'src', 'ui', 'fonts', 'PTSansNarrow-Bold.ttf')

CELL = 250                 # metres
FINE = 16                  # parts of a cell in which outlines and quarters are written
NANO = 10 ** 9             # a degree in the files
WATER, FIELD, TOWN, TREES, OPEN, MARSH = range(6)
# WorldCover's classes. Nothing (0) is open sea: the map ends off the coast.
KIND_OF = {0: WATER, 10: TREES, 20: OPEN, 30: OPEN, 40: FIELD, 50: TOWN, 60: OPEN, 70: OPEN, 80: WATER, 90: MARSH, 95: MARSH, 100: OPEN}
WET = .40                  # a cell is water from this share on: a river or creek is often narrower than a cell
BUILT = .30                # and town from this share of its land on: streets, yards and trees stand between the houses
STEEP = (.03, .08, .15)    # rise over run where slope classes 1, 2 and 3 begin

# ---- the places. People: the census of 2011 by ward, tehsil or town, times what we think it grew by until 2030.
# (name, latitude, longitude, thousands in 2011, growth). Every person of a place belongs to one quarter, so a quarter stands for the country round it too.
PLACES = json.load(open(os.path.join(HERE, 'real_places.json')))

def steps(lat):
    """Degrees of a cell on the WGS84 ellipsoid: north to south, west to east."""
    a, e2, s = 6378137.0, .00669437999014, math.sin(math.radians(lat)) ** 2
    m, n = a * (1 - e2) / (1 - e2 * s) ** 1.5, a / math.sqrt(1 - e2 * s)
    return CELL / math.radians(1) / m, CELL / (math.radians(1) * n * math.cos(math.radians(lat)))

def frame(p):
    """The grid in billionths of a degree: the north-west corner and the steps."""
    lat, lon = p['centre']; dy, dx = steps(lat)
    p['dy'], p['dx'] = round(dy * NANO), round(dx * NANO)
    p['north'], p['west'] = round(lat * NANO) + p['dy'] * p['rows'] // 2, round(lon * NANO) - p['dx'] * p['cols'] // 2
    return p
for p in PLACES: frame(p)
window = lambda p: (p['west'] / NANO, (p['north'] - p['dy'] * p['rows']) / NANO, (p['west'] + p['dx'] * p['cols']) / NANO, p['north'] / NANO)
COAST = (72.60, 18.60, 73.30, 19.60)

# ---- fetching
WC = 'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{}_Map.tif'
WB = 'https://datacatalogfiles.worldbank.org/ddh-published/0038272/3/DR0095371/World%20Bank%20Official%20Boundaries%20%28Shapefiles%29/World%20Bank%20Official%20Boundaries%20-%20Admin%202.zip'
ETOPO = 'https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/15s/15s_surface_elev_gtif/ETOPO_2022_v1_15s_{}_surface.tif'
def curl(url, *more): return subprocess.run(['curl', '-sSfL', '--retry', '4', *more, url], check=True, capture_output=True).stdout

def blocks(w):
    """The 1024-point blocks of WorldCover that touch a window: tile, block column, block row."""
    for lat in range(3 * math.floor(w[1] / 3), math.ceil(w[3]), 3):
        for lon in range(3 * math.floor(w[0] / 3), math.ceil(w[2]), 3):
            x0, x1 = (max(0, min(36000, (v - lon) * 12000)) for v in (w[0], w[2]))
            y0, y1 = (max(0, min(36000, (lat + 3 - v) * 12000)) for v in (w[3], w[1]))
            for by in range(int(y0) // 1024, math.ceil(y1 / 1024)):
                for bx in range(int(x0) // 1024, math.ceil(x1 / 1024)): yield f'N{lat:02}E{lon:03}', bx, by

def page(tile):
    return tifffile.TiffFile(f'{IN}/wc/{tile}.head').pages[0]

def fetch():
    for d in ('wc', 'etopo', 'wb'): os.makedirs(f'{IN}/{d}', exist_ok=True)
    if not os.path.exists(f'{IN}/wb/adm2.zip'): curl(WB, '-o', f'{IN}/wb/adm2.zip')
    for t in ('N30E060', 'N30E075', 'N45E060', 'N45E075'):
        if not os.path.exists(f'{IN}/etopo/{t}.tif'): curl(ETOPO.format(t), '-o', f'{IN}/etopo/{t}.tif')
    want = sorted({b for w in [*map(window, PLACES), COAST] for b in blocks(w)})
    for t in sorted({b[0] for b in want}):
        # The first 64 kB hold the index of the full-size picture.
        if not os.path.exists(f'{IN}/wc/{t}.head'): open(f'{IN}/wc/{t}.head', 'wb').write(curl(WC.format(t), '-r', '0-65535'))
    pages = {t: page(t) for t in {b[0] for b in want}}
    def one(b):
        t, bx, by = b; path = f'{IN}/wc/{t}_{bx}_{by}.bin'; i = by * 36 + bx
        n, at = pages[t].databytecounts[i], pages[t].dataoffsets[i]
        if n and not (os.path.exists(path) and os.path.getsize(path) == n):
            got = curl(WC.format(t), '-r', f'{at}-{at + n - 1}')
            assert len(got) == n
            open(path, 'wb').write(got)
        return n
    with concurrent.futures.ThreadPoolExecutor(6) as pool: print('WorldCover:', len(want), 'blocks,', round(sum(pool.map(one, want)) / 1e6), 'MB')

def read_blocks(w):
    """Each block as (west, north) in points of 1/12000 degree, counted from 0 E and 90 N, and its classes."""
    pages = {}
    for t, bx, by in blocks(w):
        q = pages.setdefault(t, page(t)); i = by * 36 + bx
        side = np.zeros((1024, 1024), np.uint8)
        if q.databytecounts[i]:
            d = np.squeeze(q.decode(open(f'{IN}/wc/{t}_{bx}_{by}.bin', 'rb').read(), i)[0]); side[:d.shape[0], :d.shape[1]] = d
        lat, lon = int(t[1:3]), int(t[4:])
        # Blocks hang over the edge of a tile; what lies past it belongs to the next one.
        yield lon * 12000 + bx * 1024, (87 - lat) * 12000 + by * 1024, side[:min(1024, 36000 - by * 1024), :min(1024, 36000 - bx * 1024)]

LUT = np.zeros(256, np.uint8)
for k, v in KIND_OF.items(): LUT[k] = v

def shares_of(p):
    """How much of each cell is of each kind."""
    n = p['cols'] * p['rows']; out = np.zeros(n * 6, np.int64)
    for x0, y0, side in read_blocks(window(p)):
        # Whole numbers: the middle of a point in billionths of a degree.
        cx = ((2 * (x0 + np.arange(side.shape[1])) + 1) * NANO // 24000 - p['west']) // p['dx']
        cy = (p['north'] - (90 * NANO - (2 * (y0 + np.arange(side.shape[0])) + 1) * NANO // 24000)) // p['dy']
        ix, iy = np.flatnonzero((cx >= 0) & (cx < p['cols'])), np.flatnonzero((cy >= 0) & (cy < p['rows']))
        if len(ix) and len(iy):
            out += np.bincount(((cy[iy][:, None] * p['cols'] + cx[ix]) * 6 + LUT[side[np.ix_(iy, ix)]]).ravel(), minlength=n * 6)
    out = out.reshape(p['rows'], p['cols'], 6); total = out.sum(-1, keepdims=True)
    assert total.min() > 0, 'a cell without a point'
    return out / total

def kinds_of(s):
    land = np.maximum(1 - s[..., WATER], 1e-9); rest = s.copy(); rest[..., [WATER, TOWN]] = -1
    return np.where(s[..., WATER] >= WET, WATER, np.where(s[..., TOWN] >= BUILT * land, TOWN, rest.argmax(-1))).astype(np.uint8)

def heights_of(p):
    """Metres above the sea and rise over run at the middle of each cell, from points about 460 m apart."""
    w = window(p); pad = .05
    y0, y1, x0, x1 = (round(v * 240) for v in (w[1] - pad, w[3] + pad, w[0] - pad, w[2] + pad))
    sheet = np.full((y1 - y0, x1 - x0), np.nan, np.float64)     # row 0 is the south
    for t in ('N30E060', 'N30E075', 'N45E060', 'N45E075'):
        top, left = int(t[1:3]) * 240, int(t[4:]) * 240
        r0, r1, c0, c1 = max(y0, top - 3600), min(y1, top), max(x0, left), min(x1, left + 3600)
        if r0 < r1 and c0 < c1: sheet[r0 - y0:r1 - y0, c0 - x0:c1 - x0] = tifffile.imread(f'{IN}/etopo/{t}.tif')[top - r1:top - r0, c0 - left:c1 - left][::-1]
    assert not np.isnan(sheet).any()
    lat = (p['north'] - p['dy'] * (np.arange(p['rows']) + .5)) / NANO; lon = (p['west'] + p['dx'] * (np.arange(p['cols']) + .5)) / NANO
    at = np.meshgrid(lat * 240 - y0 - .5, lon * 240 - x0 - .5, indexing='ij')
    dry = np.maximum(sheet, 0)
    gy, gx = np.gradient(dry); my, mx = (CELL / (v * 240) for v in steps(p['centre'][0]))
    look = lambda a: nd.map_coordinates(a, at, order=1)
    return look(dry), look(np.hypot(gx / mx, gy / my))

# ---- outlines
def districts():
    z = zipfile.ZipFile(f'{IN}/wb/adm2.zip'); stem = next(n for n in z.namelist() if n.endswith('.shp') and 'MACOSX' not in n)[:-4]
    r = shapefile.Reader(**{k: io.BytesIO(z.read(f'{stem}.{k}')) for k in ('shp', 'dbf', 'shx')})
    want = {d for p in PLACES for d in p.get('districts', [])}
    return {rec['ADM2CD_c']: shapely.make_valid(shape(r.shape(i).__geo_interface__)) for i, rec in enumerate(r.iterRecords()) if rec['ADM2CD_c'] in want}

def rings_of(mask):
    """The edges of a mask as closed lines of corners (x, y), the full side on the right hand as rows run down."""
    m = np.pad(mask, 1).astype(np.int8); nxt = collections.defaultdict(list)
    for dy, dx, a, b in ((-1, 0, (0, 0), (1, 0)), (0, 1, (1, 0), (1, 1)), (1, 0, (1, 1), (0, 1)), (0, -1, (0, 1), (0, 0))):
        ys, xs = np.nonzero(m & (1 - np.roll(m, (-dy, -dx), (0, 1))))
        for y, x in zip((ys - 1).tolist(), (xs - 1).tolist()): nxt[(x + a[0], y + a[1])].append((x + b[0], y + b[1]))
    rings = []
    while nxt:
        start = next(iter(nxt)); ring, at, came = [start], start, None
        while True:
            ways = nxt[at]
            # Where two corners touch, turn so that the two stay apart.
            if len(ways) > 1 and came: ways.sort(key=lambda q: (q[0] - at[0]) * came[1] - (q[1] - at[1]) * came[0])
            to = ways.pop(); came = (to[0] - at[0], to[1] - at[1])
            if not ways: del nxt[at]
            at = to; ring.append(at)
            if at == start: break
        rings.append(ring)
    return rings

def polygons(rings):
    """Rings of a mask as polygons with their holes."""
    solid, holes = [], []
    for r in rings:
        a = np.array(r, float); area = (a[:-1, 0] * a[1:, 1] - a[1:, 0] * a[:-1, 1]).sum() / 2
        (solid if area > 0 else holes).append(Polygon(r))
    return shapely.make_valid(unary_union(solid).difference(unary_union(holes)))

THIRD = 3   # points of WorldCover to one of the coast sheet: about 31 m by 33 m
def coast_sheet():
    """True where there is land, over COAST, in squares of three points."""
    w = COAST; X0, Y0 = round(w[0] * 12000), round((90 - w[3]) * 12000); W, H = round((w[2] - w[0]) * 12000), round((w[3] - w[1]) * 12000)
    big = np.zeros((H, W), bool)
    for x0, y0, side in read_blocks(w):
        a, b, c, d = max(x0, X0), min(x0 + side.shape[1], X0 + W), max(y0, Y0), min(y0 + side.shape[0], Y0 + H)
        if a < b and c < d: big[c - Y0:d - Y0, a - X0:b - X0] = LUT[side[c - y0:d - y0, a - x0:b - x0]] != WATER
    wet = ~(big.reshape(H // THIRD, THIRD, W // THIRD, THIRD).sum((1, 3)) >= 5)
    # Bridges are land to the satellite. Water closes over anything up to about 90 m wide that has water on both sides, and only the sea and what hangs together with it is kept.
    shut = nd.binary_closing(np.pad(wet, 4, mode='edge'), iterations=2, structure=np.ones((3, 3)))[4:-4, 4:-4] | wet
    names, _ = nd.label(shut); sea = names == names[H // THIRD // 2, 0]
    return ~sea
to_degrees = lambda g: shapely.transform(g, lambda a: np.stack([COAST[0] + a[:, 0] * THIRD / 12000, COAST[3] - a[:, 1] * THIRD / 12000], -1))
METRES = np.array([1 / 105300, 1 / 110680])        # degrees in a metre at 19 N, west to east and south to north
def ease(g, m, lat):
    """Simplified by so many metres, measured alike both ways."""
    k = math.cos(math.radians(lat))
    return shapely.make_valid(shapely.transform(shapely.transform(g, lambda a: a * [k, 1]).simplify(m / 110800), lambda a: a / [k, 1]))

def outline_of(p, shapes, land):
    lat = p['centre'][0]
    if 'line' not in p: g = unary_union([shapes[d].buffer(1e-4) for d in p['districts']]).buffer(-1e-4)
    else:
        # Mumbai. The two districts end where our own line says, the land by what the satellite saw, and the harbour lies inside.
        own, bay = Polygon([(x, y) for y, x in p['line']]), Polygon([(x, y) for y, x in p['harbour']])
        g = unary_union([to_degrees(land).intersection(own), bay.intersection(own)])
        g = g.buffer(.0012).buffer(-.0012)
        # Specks of land and the ponds of salt pans are left out of the line; their cells keep their kind.
        g = unary_union([Polygon(q.exterior, [r for r in q.interiors if Polygon(r).area * 110.7 * 105.3 > 2]) for q in parts(g) if q.area * 110.7 * 105.3 > .3])
    return ease(g, 40, lat)
parts = lambda g: [q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon' and not q.is_empty]

def onto(p, lon, lat):
    """A place in sixteenths of a cell from the north-west corner."""
    return round((lon * NANO - p['west']) * FINE / p['dx']), round((p['north'] - lat * NANO) * FINE / p['dy'])

# ---- the file. Whole numbers of any size as groups of seven bits, the lowest first.
def u(n):
    out = bytearray()
    while n > 127: out.append(n & 127 | 128); n >>= 7
    out.append(n); return bytes(out)
s = lambda n: u(n * 2 if n >= 0 else -n * 2 - 1)
text = lambda t: u(len(t)) + t.encode('ascii')
def packed(a):
    """Bytes as runs: an even head 2n is n times the next byte, an odd head 2n+1 is n bytes as they stand."""
    a = a.ravel(); cut = np.flatnonzero(np.diff(a)) + 1; starts, ends = np.r_[0, cut], np.r_[cut, len(a)]; out, loose = bytearray(), bytearray()
    def flush():
        if loose: out.extend(u(len(loose) * 2 + 1) + loose); loose.clear()
    for b, e in zip(starts.tolist(), ends.tolist()):
        if e - b < 3: loose.extend(a[b:e].tobytes())
        else: flush(); out.extend(u((e - b) * 2)); out.append(int(a[b]))
    flush(); return bytes(out)

def pack(p, shapes, land):
    share = shares_of(p); kind = kinds_of(share); high, grade = heights_of(p); g = outline_of(p, shapes, land)
    rings = [[onto(p, *c) for c in r.coords[:-1]] for q in parts(g) for r in (q.exterior, *q.interiors)]
    # The cell belongs to the place if its middle does, by the same rings as are written.
    lot = unary_union([Polygon(r) for r in rings if len(r) > 2 and Polygon(r).is_valid]) if 'line' not in p else None
    grid = shapely.points(*np.meshgrid((np.arange(p['cols']) + .5) * FINE, (np.arange(p['rows']) + .5) * FINE))
    flat = lot if lot is not None else shapely.transform(g, lambda a: np.stack([(a[:, 0] * NANO - p['west']) * FINE / p['dx'], (p['north'] - a[:, 1] * NANO) * FINE / p['dy']], -1))
    shapely.prepare(flat); inside = shapely.contains(flat, grid)
    edge = np.r_[inside[0], inside[-1], inside[:, 0], inside[:, -1]]
    assert not edge.any(), p['id'] + ' runs over its grid'
    slope = np.where(kind == WATER, 0, np.digitize(grade, STEEP)).astype(np.uint8)
    floor = math.floor(high.min()); rise = max(1, math.ceil((high.max() - floor) / 255)); step = np.round((high - floor) / rise).astype(np.uint8)
    cells = kind | inside.astype(np.uint8) << 3 | slope << 4
    town = np.stack(np.nonzero((kind == TOWN) & inside), -1); folk = []
    for name, lat, lon, then, growth in p['quarters']:
        x, y = onto(p, lon, lat); d = np.hypot(*(town * FINE + FINE // 2 - [y, x]).T); i = d.argmin()
        if d[i] > 8 * FINE: print('   FAR from any town cell:', p['id'], name, round(d[i] / FINE * .25, 1), 'km')
        if not (town == [y // FINE, x // FINE]).all(1).any(): y, x = (town[i] * FINE + FINE // 2).tolist()      # moved onto the nearest built cell
        folk.append((name, x, y, round(then * growth) * 1000))
    out = bytearray(b'HPG1')
    for n in (p['cols'], p['rows'], p['west'], p['north'], p['dx'], p['dy'], floor, rise): out += u(n)
    out += text(p['id']) + text(p['name']) + u(len(folk))
    for name, x, y, n in folk: out += text(name) + u(x) + u(y) + u(n)
    out += u(len(rings))
    for r in rings:
        out += u(len(r)); a = b = 0
        for x, y in r: out += s(x - a) + s(y - b); a, b = x, y
    for plane in (cells, np.diff(step, axis=1, prepend=np.uint8(0))): q = packed(plane); out += u(len(q)) + q
    open(f"{OUT}/{p['id']}.ground", 'wb').write(out)
    # For the table of areas: a cell is a little wider or narrower than 250 m away from the middle row.
    wide = np.cos(np.radians((p['north'] - p['dy'] * (np.arange(p['rows']) + .5)) / NANO)) / math.cos(math.radians(p['centre'][0]))
    km = lambda m: round(float((m * wide[:, None]).sum()) / 16, 1)
    print(p['id'], f"{p['cols']}x{p['rows']}", len(out), 'bytes; inside', km(inside), 'km2, land', km(inside & (kind != WATER)), {n: km(inside & (kind == k)) for k, n in enumerate(('water', 'field', 'town', 'trees', 'open', 'marsh'))},
          'slopes', [km(inside & (slope == k)) for k in range(4)], f'heights {floor} to {floor + int(step.max()) * rise} by {rise}', 'people', sum(f[3] for f in folk), 'rings', len(rings), sum(map(len, rings)))
    for name, d in p.get('check', {}).items():
        poly = shapes[d]; rows, cols = np.ogrid[:p['rows'], :p['cols']]
        m = shapely.contains_xy(poly, (p['west'] + p['dx'] * (cols + .5)) / NANO * np.ones_like(rows), (p['north'] - p['dy'] * (rows + .5)) / NANO * np.ones_like(cols)); print('  ', name, km(m), 'km2, land', km(m & (kind != WATER)))

def coast(solid):
    """Lines of the shore, land on the left hand, in steps of 1/100000 degree; a closed line is an island or a lagoon."""
    w = box(*COAST).buffer(-2e-4); lines = []
    for q in parts(ease(to_degrees(solid), 60, 19)):
        if q.area * 110.7 * 105.3 < .04: continue
        for r in (shapely.orient_polygons(q).exterior, *shapely.orient_polygons(q).interiors):
            if Polygon(r).area * 110.7 * 105.3 < .04: continue
            cut = LineString(r.coords) if w.contains(r) else LineString(r.coords).intersection(w)
            if cut.geom_type != 'LineString': cut = shapely.line_merge(cut)
            got = getattr(cut, 'geoms', [cut])
            lines += [[[round(v * 1e5) for v in c] for c in l.coords] for l in got if not l.is_empty]
    lines.sort(key=lambda l: (-len(l), l)); flat = []
    for l in lines:
        a = np.array(l); flat.append(np.r_[a[:1], np.diff(a, axis=0)].ravel().tolist())
    json.dump({'perDegree': 100000, 'window': [round(v * 1e5) for v in COAST], 'lines': flat}, open(f'{OUT}/mumbai-coast.json', 'w'), separators=(',', ':'))
    print('coast', len(flat), 'lines', sum(len(f) // 2 for f in flat), 'points')

# ---- pictures, from the files alone
def unpack(path):
    b = open(path, 'rb').read(); at = 4; assert b[:4] == b'HPG1'
    def n():
        nonlocal at; v = k = 0
        while True:
            c = b[at]; at += 1; v |= (c & 127) << k; k += 7
            if c < 128: return v
    def z(): v = n(); return v // 2 if v % 2 == 0 else -(v + 1) // 2
    def t():
        nonlocal at; k = n(); at += k; return b[at - k:at].decode('ascii')
    g = dict(zip(('cols', 'rows', 'west', 'north', 'dx', 'dy', 'floor', 'rise'), (n() for _ in range(8)))); g['id'], g['name'] = t(), t()
    g['quarters'] = [(t(), n(), n(), n()) for _ in range(n())]; g['rings'] = []
    for _ in range(n()):
        x = y = 0; r = []
        for _ in range(n()): x += z(); y += z(); r.append((x, y))
        g['rings'].append(r)
    for name in ('cells', 'steps'):
        end = n() + at; out = bytearray()
        while at < end:
            h = n(); k = h >> 1
            if h & 1: out += b[at:at + k]; at += k
            else: out += b[at:at + 1] * k; at += 1
        g[name] = np.frombuffer(bytes(out), np.uint8).reshape(g['rows'], g['cols'])
    g['steps'] = np.cumsum(g['steps'], 1, dtype=np.uint8); assert at == len(b)
    return g

INKS = np.array([(126, 158, 166), (222, 205, 150), (120, 66, 52), (104, 124, 80), (196, 184, 158), (140, 156, 128)], float)
PAPER, INK, RED = np.array((236, 228, 208), float), (34, 30, 28), (190, 38, 28)
def draw(name, scale):
    g = unpack(f'{OUT}/{name}.ground'); kind, inside = g['cells'] & 7, g['cells'] >> 3 & 1
    high = g['steps'] * float(g['rise']); gy, gx = np.gradient(nd.gaussian_filter(high, .7))
    lit = np.clip(1 + (gx + gy) * .018, .62, 1.25); lit[kind == WATER] = 1
    im = INKS[kind] * lit[..., None]; im = np.where(inside[..., None] == 1, im, im * .45 + PAPER * .55)
    im = Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).resize((g['cols'] * scale, g['rows'] * scale), Image.NEAREST); d = ImageDraw.Draw(im)
    for r in g['rings']: d.line([(x * scale / FINE, y * scale / FINE) for x, y in r + r[:1]], fill=RED, width=2)
    font, small = ImageFont.truetype(FONT, 19), ImageFont.truetype(FONT, 15)
    for q, x, y, n in g['quarters']:
        x, y = x * scale / FINE, y * scale / FINE; d.ellipse((x - 4, y - 4, x + 4, y + 4), fill=(250, 246, 234), outline=INK, width=2)
        label = f'{q}  {n // 1000:,}k'; wide = d.textlength(label, small); tx = x + 7 if x + 7 + wide < im.width else x - 7 - wide
        d.text((tx, y - 9), label, font=small, fill=INK, stroke_width=2, stroke_fill=(240, 234, 216))
    km = 5 if g['cols'] < 400 else 20; long = km * 4 * scale
    d.rectangle((14, im.height - 20, 14 + long, im.height - 14), fill=INK)
    d.text((14, im.height - 44), f"{g['name']}: {km} km", font=font, fill=INK, stroke_width=2, stroke_fill=(240, 234, 216))
    im.save(f'{PICS}/{name}-real.jpg', quality=84, optimize=True)

def draw_coast():
    c = json.load(open(f'{OUT}/mumbai-coast.json')); w, k = c['window'], 1000 / (c['window'][2] - c['window'][0]); tall = round((w[3] - w[1]) * k / math.cos(math.radians(19.1)))
    im = Image.new('RGB', (1000, tall), tuple(int(v) for v in PAPER)); d = ImageDraw.Draw(im)
    for l in c['lines']:
        a = np.cumsum(np.array(l).reshape(-1, 2), 0); d.line([((x - w[0]) * k, (w[3] - y) * k / math.cos(math.radians(19.1))) for x, y in a.tolist()], fill=INK, width=2)
    im.save(f'{PICS}/mumbai-coast-real.jpg', quality=84, optimize=True)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    if '--fetch' in sys.argv: fetch()
    shapes = districts(); dry = coast_sheet(); solid = polygons(rings_of(dry))
    coast(solid); draw_coast()
    for p in PLACES: pack(p, shapes, solid); draw(p['id'], p['scale'])
