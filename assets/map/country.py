"""The country round the four places, for the map that is drawn by src/render/place: what the land is, and the light on its hills.

Out: src/render/place/country-land.webp    red trees, green town, blue open land, as shares of a point; what is missing is field
     src/render/place/country-light.webp   red the light on the hills (half is flat land), green water, as a share
     src/render/place/rivers.json          the larger rivers as lines
In (fetched into a folder outside the repository, about 140 MB; sources and licences are in THIRD-PARTY.md):
     wc/      ESA WorldCover 2021 v200, the overview with 1,125 points to a tile of three degrees
     etopo/   ETOPO 2022, 15 arc-seconds, four tiles
     ne/      ne_10m_rivers_lake_centerlines of Natural Earth
Run: python -I assets/map/country.py <folder>   (numpy scipy pillow tifffile imagecodecs shapely>=2, and curl)
"""
import concurrent.futures, json, math, os, subprocess, sys
import numpy as np, tifffile
from PIL import Image
from scipy import ndimage as nd
from shapely.geometry import box, shape
from shapely.ops import linemerge

IN = os.path.abspath(sys.argv[1])
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'render', 'place')
WEST, SOUTH, EAST, NORTH, PER = 60, 15, 90, 36, 80       # the window in degrees, and points to a degree
W, H = (EAST - WEST) * PER, (NORTH - SOUTH) * PER
WC = 'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{}_Map.tif'
ETOPO = 'https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/15s/15s_surface_elev_gtif/ETOPO_2022_v1_15s_{}_surface.tif'
NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/ca96624a56bd078437bca8184e78163e5039ad19/geojson/ne_10m_rivers_lake_centerlines.geojson'
def curl(url, *more): return subprocess.run(['curl', '-sSfL', '--retry', '4', *more, url], check=True, capture_output=True).stdout
for d in ('wc', 'etopo', 'ne'): os.makedirs(f'{IN}/{d}', exist_ok=True)

SIDE = 1125
def tile(at):
    """One tile of three degrees as classes, at 1,125 points a side. A tile that does not exist is open sea."""
    lat, lon = at; name = f'N{lat:02}E{lon:03}'; path = f'{IN}/wc/{name}.npy'
    if os.path.exists(path): return at, np.load(path)
    out = np.zeros((SIDE, SIDE), np.uint8)
    try: head = curl(WC.format(name), '-r', '0-262143')
    except subprocess.CalledProcessError: head = None
    if head:
        open(f'{IN}/wc/{name}.head', 'wb').write(head)
        page = next(p for p in tifffile.TiffFile(f'{IN}/wc/{name}.head').pages if p.shape[0] == SIDE)
        across = math.ceil(page.shape[1] / page.tilewidth)
        for i, (o, n) in enumerate(zip(page.dataoffsets, page.databytecounts)):
            if n == 0: continue
            data = head[o:o + n] if o + n <= len(head) else curl(WC.format(name), '-r', f'{o}-{o + n - 1}')
            part = np.squeeze(page.decode(data, i, jpegtables=page.jpegtables)[0])
            y, x = i // across * page.tilelength, i % across * page.tilewidth
            part = part[:SIDE - y, :SIDE - x]; out[y:y + part.shape[0], x:x + part.shape[1]] = part
    np.save(path, out)
    return at, out

tiles = [(lat, lon) for lat in range(SOUTH, NORTH, 3) for lon in range(WEST, EAST, 3)]
big = np.zeros(((NORTH - SOUTH) // 3 * SIDE, (EAST - WEST) // 3 * SIDE), np.uint8)
with concurrent.futures.ThreadPoolExecutor(6) as pool:
    for (lat, lon), t in pool.map(tile, tiles):
        y, x = (NORTH - 3 - lat) // 3 * SIDE, (lon - WEST) // 3 * SIDE; big[y:y + SIDE, x:x + SIDE] = t
# WorldCover's classes: 10 trees, 20 shrubs, 30 grass, 40 crops, 50 built, 60 bare, 70 snow, 80 water, 90 and 95 marsh and mangrove, 100 moss; 0 is open sea.
def share(*kinds):
    a = np.isin(big, kinds).astype(np.float32)
    # Points do not fall on whole points of the overview, so each row and column is shared out by how much of it lies where.
    for n in (H, W):
        edges = np.linspace(0, a.shape[0], n + 1); total = np.vstack([np.zeros((1, a.shape[1]), np.float32), np.cumsum(a, 0, dtype=np.float64)])
        lo = np.floor(edges).astype(int).clip(0, a.shape[0]); hi = np.minimum(lo + 1, a.shape[0]); f = (edges - lo)[:, None]
        at = total[lo] * (1 - f) + total[hi] * f
        a = ((at[1:] - at[:-1]) / (a.shape[0] / n)).astype(np.float32).T
    return a
water = share(0, 80); dry = np.maximum(1 - water, .05)
land = [np.clip(share(*k) / dry, 0, 1) for k in ((10, 95), (50,), (20, 30, 60, 70, 90, 100))]
# A town is drawn where three tenths of the land are built on, as in real_ground.py; here a half stands for that line.
land[1] = np.clip(land[1] / .6, 0, 1)
byte = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)

high = np.zeros(((NORTH - SOUTH) * 240, (EAST - WEST) * 240), np.float32)
for name, top, left in (('N30E060', 30, 60), ('N30E075', 30, 75), ('N45E060', 45, 60), ('N45E075', 45, 75)):
    path = f'{IN}/etopo/{name}.tif'
    if not os.path.exists(path): curl(ETOPO.format(name), '-o', path)
    t = tifffile.imread(path); y, x = (NORTH - top) * 240, (left - WEST) * 240; y0 = max(0, -y); part = t[y0:]
    part = part[:high.shape[0] - max(0, y)]; high[max(0, y):max(0, y) + part.shape[0], x:x + part.shape[1]] = part
high = nd.zoom(np.maximum(nd.gaussian_filter(high, 1.1), 0), (H / high.shape[0], W / high.shape[1]), order=1)
metres = 111_200 / PER; lat = np.radians(NORTH - (np.arange(H) + .5) / PER)[:, None]
# The sun of the map: from the south-west (sheet.ts). Hills are drawn five times as steep as they are.
dz, dx = np.gradient(high * 5, metres); dx = dx / np.cos(lat); sun = np.array([-.62, .86, .5]); sun /= np.linalg.norm(sun)
light = np.maximum((-dx * sun[0] + sun[1] - dz * sun[2]) / np.sqrt(dx * dx + 1 + dz * dz), 0) / sun[1]
Image.fromarray(np.dstack([byte(a) for a in land])).save(f'{OUT}/country-land.webp', quality=72, method=6)
Image.fromarray(np.dstack([byte(light * .5), byte(water), np.zeros((H, W), np.uint8)])).save(f'{OUT}/country-light.webp', quality=78, method=6)

path = f'{IN}/ne/rivers.json'
if not os.path.exists(path): curl(NE, '-o', path)
names = {}
for f in json.load(open(path))['features']:
    p = f['properties']; g = shape(f['geometry']).intersection(box(WEST, SOUTH, EAST, NORTH))
    if g.is_empty or 'Lake' in (p.get('featurecla') or '') or p['scalerank'] > 7: continue
    names.setdefault(p['name'] or '', []).extend(g.geoms if g.geom_type != 'LineString' else [g])
out = []
for name, lines in sorted(names.items()):
    lines = [l for l in lines if l.geom_type == 'LineString']; m = linemerge(lines) if len(lines) > 1 else lines[0]
    for l in (m.geoms if m.geom_type == 'MultiLineString' else [m]):
        pts = [(round(x * 1000), round(y * 1000)) for x, y in l.simplify(.004).coords]
        if l.length < .25: continue
        out.append([pts[0][0], pts[0][1], *(v for a, b in zip(pts, pts[1:]) for v in (b[0] - a[0], b[1] - a[1]))])
json.dump({'perDegree': 1000, 'lines': out}, open(f'{OUT}/rivers.json', 'w'), separators=(',', ':'))
print(sorted((n, len(l)) for n, l in names.items()))
for f in ('country-land.webp', 'country-light.webp', 'rivers.json'): print(f, os.path.getsize(f'{OUT}/{f}'))
