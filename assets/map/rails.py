"""The railways between the four places, for the map that is drawn by src/render/place.

Out: src/render/place/rails.json    one line a railway, in steps of 1/1000 degree
In:  ne_10m_railroads of Natural Earth, public domain, fetched into a folder outside the repository (40 MB)
Run: python -I assets/map/rails.py <folder>    (nothing but the standard library, and curl)

Natural Earth has the tracks but not which of them make one line, so each line here is the shortest way over its tracks
through a few towns. Those towns only choose the tracks: every point that is written is Natural Earth's.
"""
import heapq, json, math, os, subprocess, sys
IN, HERE = os.path.abspath(sys.argv[1]), os.path.dirname(os.path.abspath(__file__))
NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/ca96624a56bd078437bca8184e78163e5039ad19/geojson/ne_10m_railroads.geojson'
LINES = {
    'Bathinda line': ('malwa', 'rewari', [(74.94, 30.21), (75.72, 29.15), (76.14, 28.79), (76.62, 28.19)]),
    'Delhi line': ('malwa', 'faridabad', [(74.94, 30.21), (75.86, 30.91), (76.83, 30.36), (76.97, 29.39), (77.22, 28.66), (77.31, 28.4), (77.33, 28.15), (77.67, 27.48)]),
    'Rewari line': ('faridabad', 'rewari', [(77.157, 28.662), (77.01, 28.49), (76.62, 28.19)]),
    'Western line': ('rewari', 'mumbai', [(76.62, 28.19), (74.64, 26.45), (72.43, 24.17), (72.6, 23.03), (73.18, 22.3), (72.83, 21.2), (72.83, 19.45), (72.833, 19.096)]),
    'Central line': ('mumbai', 'mumbai', [(73.3, 19.45), (73.138, 19.233), (72.98, 19.19), (72.865, 19.056)]),
}
WEST, SOUTH, EAST, NORTH = 70, 18, 79, 32
os.makedirs(IN, exist_ok=True); path = f'{IN}/railroads.json'
if not os.path.exists(path): subprocess.run(['curl', '-sSfL', '--retry', '4', NE, '-o', path], check=True)
apart = lambda a, b: math.hypot((a[0] - b[0]) * math.cos(math.radians((a[1] + b[1]) / 2)), a[1] - b[1]) * 111.2
near, ends = {}, []
def join(a, b, more=1.0):
    d = apart(a, b) * more; near.setdefault(a, []).append((b, d)); near.setdefault(b, []).append((a, d))
for f in json.load(open(path))['features']:
    g = f['geometry']
    for line in ([g['coordinates']] if g['type'] == 'LineString' else g['coordinates']):
        line = [(round(x, 3), round(y, 3)) for x, y, *_ in line]
        if not any(WEST < x < EAST and SOUTH < y < NORTH for x, y in line): continue
        for a, b in zip(line, line[1:]):
            if a != b: join(a, b)
        ends += [line[0], line[-1]]
# Some tracks stop a little short of the next.
box = {}
for p in near: box.setdefault((int(p[0] * 20), int(p[1] * 20)), []).append(p)
for a in sorted(set(ends)):
    i, j = int(a[0] * 20), int(a[1] * 20)
    for b in [p for x in (i - 1, i, i + 1) for y in (j - 1, j, j + 1) for p in box.get((x, y), [])]:
        if a != b and apart(a, b) < 3: join(a, b, 3)
def way(a, b):
    best, back, heap = {a: 0}, {}, [(0, a)]
    while heap:
        d, p = heapq.heappop(heap)
        if p == b: break
        if d > best[p]: continue
        for q, more in near[p]:
            if d + more < best.get(q, 1e9): best[q] = d + more; back[q] = p; heapq.heappush(heap, (best[q], q))
    else: sys.exit(f'no way from {a} to {b}')
    out = [b]
    while out[-1] != a: out.append(back[out[-1]])
    return out[::-1]
out = {}
for name, (start, end, towns) in LINES.items():
    snapped = [min(near, key=lambda p: apart(p, t)) for t in towns]
    line = [snapped[0]]
    for a, b in zip(snapped, snapped[1:]):
        if a != b: line += way(a, b)[1:]
    # Points lie about a kilometre apart. Where tracks meet some lie close together, and a smooth line through those would curl.
    thin = [line[0]]
    for p in line[1:-1]:
        if apart(p, thin[-1]) > .4 and apart(p, line[-1]) > .4: thin.append(p)
    thin.append(line[-1]); steps = [round(v * 1000) for v in thin[0]]
    for a, b in zip(thin, thin[1:]): steps += [round((b[0] - a[0]) * 1000), round((b[1] - a[1]) * 1000)]
    out[name] = {'from': start, 'to': end, 'by': steps}
    print(name, len(line), 'points,', len(thin), 'kept,', round(sum(apart(a, b) for a, b in zip(thin, thin[1:]))), 'km; snapped by km', [round(apart(a, b), 1) for a, b in zip(snapped, towns)])
json.dump({'perDegree': 1000, 'lines': out}, open(os.path.join(HERE, '..', '..', 'src', 'render', 'place', 'rails.json'), 'w'), separators=(',', ':'))
