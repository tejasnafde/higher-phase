"""Draws the country round the grain line in the folded space of the map.

Out: src/render/globe/region.png  red: metres to the coast, green: relief lit from the north-west, blue: how dry or wet the country is
     src/render/globe/region.json rivers, canals and towns as lines in steps of 5 m
In (a folder with, see THIRD-PARTY.md for sources and licences):
     e_N{15,30,45}E{060,075}.tif  ETOPO 2022, 15 arc-seconds
     ne_10m_{land,rivers_lake_centerlines,urban_areas,geography_regions_polys}.json  Natural Earth
     vm/sas/hydro-water-course-l.shp  VMap Level 0
Run: python assets/map/region.py <folder>   (numpy scipy pillow tifffile shapely pyshp imagecodecs)
The fold here is the one of src/render/fold.ts; tests/render/globe.test.ts holds the two together.
"""
import json, math, os, sys
import numpy as np, tifffile, shapefile
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from shapely.geometry import shape, LineString, Polygon, box

IN = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'render', 'globe')
RAD = math.pi / 180
# Folded place (x east, z south) and true place of the districts, the junction first, and of the stations.
MARKS = [(0, 0, 28.19, 76.62), (-3500, -9000, 30.25, 75.84), (-5000, 12000, 18.95, 72.84), (5000, -2000, 28.41, 77.31)]
STATIONS = [(m['x'], m['z'], m['lat'], m['lon']) for m in json.load(open(f'{OUT}/marks.json'))['stations']]
X0, Z0, SIDE = -32000.0, -32000.0, 64000.0
REACH = 2500.0  # metres of the coast's channel

def sheet(lat, lon):
    lat, lon = np.asarray(lat, float) * RAD, np.asarray(lon, float) * RAD
    a, b = MARKS[0][2] * RAD, MARKS[0][3] * RAD
    c = np.arccos(np.clip(np.sin(a) * np.sin(lat) + np.cos(a) * np.cos(lat) * np.cos(lon - b), -1, 1))
    k = np.where(c < 1e-9, 1, c / np.sin(np.maximum(c, 1e-9)))
    return np.stack([k * np.cos(lat) * np.sin(lon - b), -k * (np.cos(a) * np.sin(lat) - np.sin(a) * np.cos(lat) * np.cos(lon - b))], -1)
def unsheet(p):
    x, y = p[..., 0], -p[..., 1]
    a, b = MARKS[0][2] * RAD, MARKS[0][3] * RAD
    c = np.maximum(np.hypot(x, y), 1e-9)
    lat = np.arcsin(np.clip(np.cos(c) * np.sin(a) + y * np.sin(c) / c * np.cos(a), -1, 1))
    return lat / RAD, (b + np.arctan2(x * np.sin(c), c * np.cos(a) * np.cos(c) - y * np.sin(a) * np.sin(c))) / RAD

own = np.array([m[:2] for m in MARKS], float)
true = sheet([m[2] for m in MARKS], [m[3] for m in MARKS])
RADIUS = np.hypot(*own.T).sum() / np.hypot(*true.T).sum()
ALL = MARKS + STATIONS
P = np.array([m[:2] for m in ALL], float) / 1000
T = sheet([m[2] for m in ALL], [m[3] for m in ALL]) * RADIUS
n = len(ALL)
ker = lambda q: np.where(q > 0, 0.5 * q * np.log(np.maximum(q, 1e-12)), 0)
K = ker(((P[:, None] - P[None]) ** 2).sum(-1))
L = np.c_[np.ones(n), P]
W = np.linalg.solve(np.block([[K, L], [L.T, np.zeros((3, 3))]]), np.r_[T - P * 1000, np.zeros((3, 2))])
def unfold(q):
    q = np.asarray(q, float).reshape(-1, 2); out = np.empty_like(q)
    for i in range(0, len(q), 200000):
        s = q[i:i + 200000] / 1000
        out[i:i + 200000] = s * 1000 + ker(((s[:, None] - P[None]) ** 2).sum(-1)) @ W[:n] + np.c_[np.ones(len(s)), s] @ W[n:]
    return out
# The way back, by Newton's method from the nearest point of a grid.
g = np.stack(np.meshgrid(np.arange(-40000, 40001, 1000.), np.arange(-40000, 40001, 1000.)), -1).reshape(-1, 2)
from scipy.spatial import cKDTree
gt = unfold(g); tree = cKDTree(gt)
def fold(t):
    t = np.asarray(t, float).reshape(-1, 2); q = g[tree.query(t)[1]].copy()
    for _ in range(14):
        e = unfold(q) - t
        a, b = (unfold(q + [1, 0]) - unfold(q - [1, 0])) / 2, (unfold(q + [0, 1]) - unfold(q - [0, 1])) / 2
        d = a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]
        s = np.stack([(e[:, 0] * b[:, 1] - e[:, 1] * b[:, 0]) / d, (a[:, 0] * e[:, 1] - a[:, 1] * e[:, 0]) / d], -1)
        l = np.hypot(*s.T)[:, None]; q -= s * np.minimum(1, 1500 / np.maximum(l, 1e-9))
    bad = np.hypot(*(unfold(q) - t).T) > 20
    q[bad] = np.nan
    return q
placed = lambda pts: fold(sheet([p[1] for p in pts], [p[0] for p in pts]) * RADIUS)

def feats(name, window=box(60, 5, 92, 40)):
    for f in json.load(open(f'{IN}/{name}.json'))['features']:
        if not f['geometry'] or not f['geometry']['coordinates']: continue
        s = shape(f['geometry'])
        if s.intersects(window): yield f['properties'], s
parts = lambda s: list(s.geoms) if hasattr(s, 'geoms') else [s]

# ---- the picture, first over latitude and longitude, a 120th of a degree to a point
W0, E0, S0, N0, STEP = 60, 90, 5, 45, 120
shp = ((N0 - S0) * STEP, (E0 - W0) * STEP)
def mask(shapes):
    im = Image.new('L', (shp[1], shp[0])); d = ImageDraw.Draw(im)
    for s in shapes:
        for p in parts(s):
            if p.geom_type != 'Polygon': continue
            to = lambda r: [((x - W0) * STEP, (N0 - y) * STEP) for x, y in r.coords]
            d.polygon(to(p.exterior), fill=1)
            for h in p.interiors: d.polygon(to(h), fill=0)
    return np.asarray(im, float)
land = mask(s for _, s in feats('ne_10m_land'))
high = np.zeros(shp)
for lat in (15, 30, 45):
    for lon in (60, 75):
        e = tifffile.imread(f'{IN}/e_N{lat}E0{lon}.tif').astype(float).reshape(1800, 2, 1800, 2).mean((1, 3))
        r0, c0 = (N0 - lat) * STEP, (lon - W0) * STEP
        b = min(shp[0], r0 + 1800)
        high[r0:b, c0:c0 + 1800] = e[:b - r0]
high = np.maximum(high, 0)
soft = nd.gaussian_filter(high, 1.6)
dy, dx = np.gradient(soft)  # metres for a 120th of a degree, about 900 m
lit = 0.5 + 0.5 * np.tanh((dx + dy) / 30)  # rows go south, so a slope that climbs to the south-east faces the light
steep = np.hypot(dx, dy)

regions = {}
for p, s in feats('ne_10m_geography_regions_polys'): regions.setdefault((p.get('NAME') or p.get('name') or '').upper(), []).append(s)
area = lambda *names: nd.gaussian_filter(mask(s for k in names for s in regions.get(k, [])), 28)
water = [(r.record['NAM'] or '', 'Non' in (r.record['HYC_DESCRI'] or ''), r.shape.points) for r in shapefile.Reader(f'{IN}/vm/sas/hydro-water-course-l', encoding='latin1').iterShapeRecords() if r.shape.bbox[0] < 88 and r.shape.bbox[2] > 62 and r.shape.bbox[1] < 38 and r.shape.bbox[3] > 6]
im = Image.new('L', (shp[1], shp[0])); d = ImageDraw.Draw(im)
for _, dry, pts in water:
    if not dry: d.line([((x - W0) * STEP, (N0 - y) * STEP) for x, y in pts], fill=1)
dense = nd.gaussian_filter(np.asarray(im, float), 14)
lats = N0 - (np.arange(shp[0]) + 0.5)[:, None] / STEP
lons = W0 + (np.arange(shp[1]) + 0.5)[None, :] / STEP
flat = np.clip(1 - steep / 21, 0, 1)
wet = 0.40 + 0.30 * np.clip(dense * 9, 0, 1) * flat * (lats > 26.2) + 0.10 * area('GANGES PLAIN')
wet = wet * (1 - area('THAR DESERT') * (1 - np.clip(dense * 7, 0, 1)) * 0.78)
wet = np.where(lons < 71.5, wet * np.where(dense > 0.05, 1, 0.55), wet)
inland = nd.distance_transform_edt(land)
konkan = nd.gaussian_filter(((inland < 75) & (lats < 21.2) & (lons > 72) & (lons < 77) & (land > 0)).astype(float), 10)
wet = np.maximum(wet, konkan * 0.98)
wet = np.maximum(wet, np.clip(steep / 50, 0, 1) * (lats > 28.8) * (lons > 73) * 0.86)
wet = nd.gaussian_filter(np.clip(wet, 0, 1), 6)

SIZE = 1024
c = (np.arange(SIZE * 2) + 0.5) / (SIZE * 2) * SIDE
q = np.stack(np.meshgrid(X0 + c, Z0 + c), -1)
lat, lon = unsheet(unfold(q) / RADIUS)
at = [((N0 - lat) * STEP - 0.5).reshape(q.shape[:2]), ((lon - W0) * STEP - 0.5).reshape(q.shape[:2])]
sample = lambda a: nd.map_coordinates(a, at, order=1, mode='nearest')
dry = sample(nd.gaussian_filter(land, 0.7)) > 0.5
m = SIDE / (SIZE * 2)
off = (nd.distance_transform_edt(dry) - nd.distance_transform_edt(~dry)) * m
# Round the port the shore is where the port's own ground has it.
ox, oz = -6600, 11000
sea = [(ox + 2600, ox + 9000, oz - 1500, oz + 40000), (ox - 60000, ox - 640, oz - 1200, oz + 40000), (ox - 640, ox + 2600, oz + 2900, oz + 40000)]
port = np.zeros(q.shape[:2], bool)
for a, b, e, f in sea: port |= (q[..., 0] > a) & (q[..., 0] < b) & (q[..., 1] > e) & (q[..., 1] < f)
built = (nd.distance_transform_edt(~port) - nd.distance_transform_edt(port)) * m
away = np.hypot(np.maximum(np.maximum(ox - q[..., 0], q[..., 0] - ox - 3200), 0), np.maximum(np.maximum(oz - q[..., 1], q[..., 1] - oz - 2000), 0))
# A little way off its straight edges give way to a shore. The land may only grow: the water of the district ends where it ends.
rough = np.random.default_rng(1917)
def rolls(size): return nd.zoom(rough.normal(size=(int(SIDE / size) + 3,) * 2), size / m, order=3)[:SIZE * 2, :SIZE * 2]
shore = nd.gaussian_filter(np.clip(built, -2500, 2500), 520 / m) + 330 + 210 * rolls(1900) + 110 * rolls(700) + 45 * rolls(260)
u = np.clip((away - 250) / 1100, 0, 1); u = u * u * (3 - 2 * u)
built = built + (np.maximum(built, shore) - built) * u
t = np.clip((away - 1500) / 3400, 0, 1); t = t * t * (3 - 2 * t)
off = built * (1 - t) + off * t
off = nd.gaussian_filter(off, 1.2)
half = lambda a: a.reshape(SIZE, 2, SIZE, 2).mean((1, 3))
out = np.stack([np.clip(half(off) / REACH * 0.5 + 0.5, 0, 1), half(sample(lit)), half(np.maximum(sample(wet), 0.97 * np.clip(1.6 - np.abs(off) / 2300, 0, 1) * np.clip((q[..., 1] - 9600) / 1500, 0, 1) * np.clip((9000 - q[..., 0]) / 3000, 0, 1)))], -1)
pic = (out * 255 + 0.5).astype('uint8')
pic[..., 1] = (pic[..., 1].astype(int) + 2) // 5 * 5
pic[..., 2] = np.minimum((pic[..., 2].astype(int) + 4) // 8 * 8, 255)
Image.fromarray(pic, 'RGB').save(f'{OUT}/region.png', optimize=True)

# ---- lines
def inside(q): return np.isfinite(q[:, 0]) & (np.abs(q[:, 0] - X0 - SIDE / 2) < SIDE / 2) & (np.abs(q[:, 1] - Z0 - SIDE / 2) < SIDE / 2)
GROUNDS = [(-5100, -10000), (-6600, 11000), (3400, -3000), (-1600, -1000)]
def clear(q):
    ok = inside(q)
    for x, z in GROUNDS: ok &= ~((q[:, 0] > x - 60) & (q[:, 0] < x + 3260) & (q[:, 1] > z - 60) & (q[:, 1] < z + 2060))
    s = np.clip(((np.nan_to_num(q, nan=1e6) - [X0, Z0]) / SIDE * SIZE * 2).astype(int), 0, SIZE * 2 - 1)
    return ok & (off[s[:, 1], s[:, 0]] > -80)
def eased(q, by):
    """Bends of a river that the fold has pressed together are drawn as one easy line."""
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    if d[-1] < by: return q
    s = np.linspace(0, d[-1], max(3, int(d[-1] / 15)))
    r = np.stack([np.interp(s, d, q[:, k]) for k in (0, 1)], -1)
    ends = r[[0, -1]].copy(); pad = int(by / 15 * 3)
    wide = np.pad(r, ((pad, pad), (0, 0)), mode='reflect', reflect_type='odd') if len(r) > pad else r
    r = nd.gaussian_filter1d(wide, by / 15, axis=0, mode='nearest')
    r = r[pad:len(r) - pad] if len(wide) != len(s) else r
    r[[0, -1]] = ends
    return r
def write(q, tol):
    l = np.array(LineString(q).simplify(tol).coords); s = np.round(l / 5).astype(int)
    d = np.diff(s, axis=0, prepend=[[0, 0]]); return [int(v) for p in d for v in p]
NEAR = (-21000, 19000, -22000, 21000)  # small water is drawn only where the camera looks by day
def lines(runs, tol, least, near=False, by=60):
    """Runs of (lon, lat) into the fold, cut where they leave the country drawn, joined where they meet."""
    out = []
    dense = [np.array(LineString(r).segmentize(0.04).coords)[:, :2] for r in runs if len(r) > 1]
    if not dense: return out
    all_ = placed(np.concatenate(dense)); k = 0
    for r in dense:
        q = all_[k:k + len(r)]; k += len(r); ok = clear(q); i = 0
        if near: ok &= (q[:, 0] > NEAR[0]) & (q[:, 0] < NEAR[1]) & (q[:, 1] > NEAR[2]) & (q[:, 1] < NEAR[3])
        while i < len(q):
            if not ok[i]: i += 1; continue
            j = i
            while j < len(q) and ok[j]: j += 1
            if j - i > 1: out.append(q[i:j])
            i = j
    ends = {}; joined = []
    from shapely.ops import linemerge
    merged = linemerge([LineString(np.round(o / 5) * 5) for o in out if np.ptp(np.round(o / 5), 0).max() > 0])
    return [write(eased(np.array(p.coords), by), tol) for p in parts(merged) if p.length > least]
rivers = {}
for p, s in feats('ne_10m_rivers_lake_centerlines'):
    for l in parts(s): rivers.setdefault('great' if p['scalerank'] <= 7 else 'small', []).append(list(l.coords))
# The Ghaggar has no name in the source. It is the seasonal bed that runs from the hills past Ambala and Sirsa.
GUIDE = LineString([(76.93, 30.75), (76.82, 30.5), (76.55, 30.2), (76.2, 30.02), (75.95, 29.83), (75.4, 29.68), (75.05, 29.53), (74.65, 29.6), (74.2, 29.35), (73.4, 29.2)])
bed = [p for _, dry_, p in water if (dry_ or p[0][0] < 75) and GUIDE.buffer(0.1).contains(LineString(p))]
at_ = np.concatenate([np.array(LineString(p).segmentize(0.01).coords)[:, :2] for p in bed])
from shapely.geometry import Point
along = np.array([GUIDE.project(Point(p)) for p in at_])
# Its pieces, end to end; the gaps between them are a few kilometres, less than the width of the line.
ghaggar = [[tuple(np.median(at_[(along >= s) & (along < s + 0.03)], 0)) for s in np.arange(0, GUIDE.length, 0.03) if ((along >= s) & (along < s + 0.03)).any()]]
MAIN = ('CANAL', 'BRANCH', 'WESTERN YAMUNA')
main = [p for name, _, p in water if any(k in name.upper() for k in MAIN)]
courses = [p for name, dry_, p in water if not dry_ and not any(k in name.upper() for k in MAIN)]
seasonal = [p for _, dry_, p in water if dry_]
towns = []
for p, s in feats('ne_10m_urban_areas'):
    for a in parts(s):
        q = placed(list(a.exterior.segmentize(0.03).coords))
        if not clear(q).all(): continue
        # The fold presses some towns flat. Their outline is kept and the pressing half undone.
        mid = q.mean(0); val, vec = np.linalg.eigh(np.cov((q - mid).T))
        r_ = np.sqrt(np.maximum(val, 1)); m_ = np.sqrt(r_[0] * r_[1]); k_ = np.clip(r_, m_ / 1.3, m_ * 1.3) / r_
        q = mid + ((q - mid) @ vec * k_) @ vec.T
        soft = Polygon(q).buffer(0).buffer(45).buffer(-60).buffer(15)
        if soft.is_empty: continue
        soft = max(parts(soft), key=lambda k: k.area)
        if soft.area < 9000: continue
        q = np.array(soft.exterior.coords)
        if not clear(q).all(): continue
        l = LineString(q)
        if np.ptp(q, 0).max() < 40: continue
        r = np.array(l.simplify(9).coords)[:-1]
        if len(r) < 3: continue
        s_ = np.round(r / 5).astype(int); towns.append([int(v) for p_ in np.diff(s_, axis=0, prepend=[[0, 0]]) for v in p_])
doc = {'great': lines(rivers['great'], 5, 200, by=110), 'small': lines(rivers['small'], 6, 200, by=80), 'ghaggar': lines(ghaggar, 6, 60, by=90), 'canals': lines(main, 7, 200, True, 60), 'courses': lines(courses, 13, 340, True, 45), 'seasonal': lines(seasonal, 16, 620, True, 45), 'towns': towns}
json.dump(doc, open(f'{OUT}/region.json', 'w'), separators=(',', ':'))
print({k: len(v) for k, v in doc.items()}, os.path.getsize(f'{OUT}/region.json'), os.path.getsize(f'{OUT}/region.png'), 'radius', RADIUS)
if len(sys.argv) > 2:
    im = Image.fromarray((out * 255).astype('uint8'), 'RGB').resize((1600, 1600)); d = ImageDraw.Draw(im)
    for key, colour, w in (('ghaggar', '#fff', 3), ('canals', '#0ff', 2), ('courses', '#48f', 1), ('seasonal', '#a70', 1), ('small', '#04c', 2), ('great', '#02a', 3)):
        for l in doc[key]: s = np.cumsum(np.array(l).reshape(-1, 2), 0) * 5; d.line([tuple((p - [X0, Z0]) / SIDE * 1600) for p in s], fill=colour, width=w)
    for l in doc['towns']: s = np.cumsum(np.array(l).reshape(-1, 2), 0) * 5; d.polygon([tuple((p - [X0, Z0]) / SIDE * 1600) for p in s], fill='#d22')
    for x, z in GROUNDS: d.rectangle([(x - X0) / SIDE * 1600, (z - Z0) / SIDE * 1600, (x + 3200 - X0) / SIDE * 1600, (z + 2000 - Z0) / SIDE * 1600], outline='white')
    im.save(sys.argv[2])
