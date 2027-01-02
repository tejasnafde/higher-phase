"""Checks docs/cities/atlas-1.json. Run from the repo root: python3 docs/cities/atlas-1-check.py"""
import base64, json, math, re, struct, sys
from collections import Counter

FIRST, LAST = 0, 104
NEAR = 0.45  # degrees a town may lie outside the drawn edge of its region (coasts are simplified)
NEAR_LANDMARK = 1.1
SURE = {"high", "middling", "low"}
WHERE = {"core", "middle", "edge", "everywhere"}

regions = json.load(open("src/render/planet/regions.json", encoding="utf8"))[FIRST:LAST + 1]
ids = [r["id"] for r in regions]
text = open("docs/cities/atlas-1.json", encoding="utf8").read()
atlas = json.loads(text)
shapes = json.load(open("src/render/planet/shapes.json"))


def array(key, kind):
    raw = base64.b64decode(shapes[key])
    return struct.unpack("<%d%s" % (len(raw) // struct.calcsize(kind), kind), raw)


vertices, owners, triangles = array("vertices", "H"), array("owners", "H"), array("triangles", "H")
cells, corners = array("cells", "I"), array("cellCorners", "I")
points = [(vertices[i] / 65535 * 360 - 180, vertices[i + 1] / 65535 * 180 - 90) for i in range(0, len(vertices), 2)]
grid = {}
for cell in range(len(cells) - 1):
    for i in range(cells[cell], cells[cell + 1]):
        tri = [triangles[3 * i + j] + corners[cell] for j in range(3)]
        owner = owners[tri[0]]
        if owner > LAST:
            continue
        p = [points[j] for j in tri]
        for gx in range(math.floor(min(q[0] for q in p)), math.floor(max(q[0] for q in p)) + 1):
            for gy in range(math.floor(min(q[1] for q in p)), math.floor(max(q[1] for q in p)) + 1):
                grid.setdefault((gx, gy), []).append((p, owner))


def side(p, q, r):
    return (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1])


def inside(x, y, region):
    for p, owner in grid.get((math.floor(x), math.floor(y)), []):
        if owner != region:
            continue
        s = [side((x, y), p[i], p[(i + 1) % 3]) for i in range(3)]
        if not (min(s) < 0 < max(s)):
            return True
    return False


def near(place, region, reach):
    steps = range(-6, 7)
    return any(inside(place["lon"] + a * reach / 6, place["lat"] + b * reach / 6, region) for a in steps for b in steps)


wrong, notes = [], []
seen = [e["id"] for e in atlas]
wrong += [f"no entry: {i}" for i in ids if i not in seen]
wrong += [f"unknown or double id: {i}" for i, n in Counter(seen).items() if i not in ids or n > 1]
if "\u2014" in text:
    wrong.append("em dash in the text")
builds = {}
for e in atlas:
    here = e["id"]
    region = ids.index(here) if here in ids else -1
    for key in ("country", "wild", "moves", "sources", "landmarks"):
        if not e.get(key):
            wrong.append(f"{here}: empty {key}")
    if e.get("sure") not in SURE:
        wrong.append(f"{here}: sure")
    if not 3 <= len(e["towns"]) <= 6:
        wrong.append(f"{here}: {len(e['towns'])} towns")
    for t in e["towns"]:
        name = f"{here} / {t['name']}"
        if sum(b["share"] for b in t["builds"]) != 100:
            wrong.append(f"{name}: shares do not add to 100")
        if any(b["where"] not in WHERE or len(b["what"]) < 80 for b in t["builds"]):
            wrong.append(f"{name}: a build without a place or with a thin description")
        colours = t["colours"]["walls"] + t["colours"]["roofs"]
        if not 3 <= len(colours) <= 6 or not all(re.fullmatch("#[0-9a-f]{6}", c) for c in colours):
            wrong.append(f"{name}: colours")
        if set(t["heights"]) != {"core", "middle", "edge"} or not t["streets"] or not t["street"]:
            wrong.append(f"{name}: streets or heights")
        if not near(t, region, NEAR):
            wrong.append(f"{name}: {t['lon']}, {t['lat']} lies outside its region")
        key = json.dumps(t["builds"], sort_keys=True)
        if key in builds:
            wrong.append(f"{name}: same builds as {builds[key]}")
        builds[key] = name
    for m in e["landmarks"]:
        if not m["shape"]:
            wrong.append(f"{here} / {m['name']}: no shape")
        if not near(m, region, NEAR_LANDMARK):
            notes.append(f"{here} / {m['name']}: {m['lon']}, {m['lat']} lies outside its region")

print(len(atlas), "entries,", sum(len(e["towns"]) for e in atlas), "towns,", sum(len(e["landmarks"]) for e in atlas), "landmarks;",
      "sure:", dict(Counter(e["sure"] for e in atlas)))
for n in notes:
    print("look at:", n)
for w in wrong:
    print("WRONG:", w)
sys.exit(bool(wrong))
