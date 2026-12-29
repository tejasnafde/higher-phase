import { describe, expect, it } from 'vitest';
import { crowdOf, figuresOf, MILLIONS } from '../../src/render/planet/figures';
import { Orbit, placeOf, pointOf } from '../../src/render/planet/orbit';
import { indexOf, NOBODY, NONE, REGIONS, regionAt, regionNear, SEA, SEAT_OF, seatsOf, SHAPES } from '../../src/render/planet/planet';
import { MARKS, SEATS, type Seat } from '../../src/render/planet/seats';

/** Cities whose region anyone can check on an atlas: latitude, longitude, region. */
const CITIES: readonly (readonly [name: string, lat: number, lon: number, region: string])[] = [
  ['Delhi', 28.65, 77.2, 'malwa-sutlej'], ['Ludhiana', 30.9, 75.85, 'malwa-sutlej'], ['Mumbai', 19.1, 72.9, 'konkan'], ['Pune', 18.52, 73.86, 'desh'],
  ['Nagpur', 21.15, 79.09, 'vidarbha'], ['Lucknow', 26.85, 80.95, 'awadh'], ['Varanasi', 25.33, 83.0, 'purvanchal'], ['Patna', 25.58, 85.14, 'south-bihar'],
  ['Dhaka', 23.8, 90.4, 'dhaka-padma'], ['Karachi', 24.95, 67.05, 'sindh'], ['Kabul', 34.52, 69.18, 'kabul-hindu-kush'], ['Beijing', 39.9, 116.4, 'beijing-hebei'],
  ['Wuhan', 30.58, 114.3, 'hubei'], ['Shanghai', 31.2, 121.4, 'yangtze-delta'], ['Shenzhen', 22.62, 114.05, 'pearl-delta'], ['Urumqi', 43.82, 87.6, 'dzungaria'],
  ['Kashgar', 39.47, 75.98, 'tarim'], ['Taipei', 25.03, 121.52, 'taiwan'], ['Tokyo', 35.69, 139.6, 'kanto'], ['Seoul', 37.55, 127.0, 'southern-korea'],
  ['Hanoi', 21.03, 105.83, 'red-river'], ['Jakarta', -6.25, 106.83, 'western-java'], ['Alice Springs', -23.7, 133.88, 'northern-australia'], ['Sydney', -33.86, 150.95, 'murray-darling'],
  ['Moscow', 55.75, 37.6, 'moscow-oka'], ['Novosibirsk', 55.03, 82.92, 'west-siberia'], ['Yakutsk', 62.03, 129.73, 'lena-yakutia'], ['Tashkent', 41.3, 69.27, 'zeravshan-tashkent'],
  ['Kyiv', 50.45, 30.45, 'middle-dnieper'], ['Berlin', 52.52, 13.4, 'elbe-lands'], ['Paris', 48.86, 2.33, 'seine-channel'], ['Milan', 45.46, 9.19, 'po-valley'],
  ['Madrid', 40.42, -3.7, 'duero-tagus'], ['Cairo', 30.05, 31.3, 'nile-delta'], ['Baghdad', 33.33, 44.4, 'mesopotamia'], ['Tehran', 35.7, 51.4, 'tehran-plateau'],
  ['Khartoum', 15.55, 32.53, 'gezira-khartoum'], ['Kano', 12.0, 8.52, 'kano-plains'], ['Lagos', 6.6, 3.35, 'lagos-yoruba-lands'], ['Kinshasa', -4.4, 15.3, 'lower-congo'],
  ['Lubumbashi', -11.66, 27.48, 'katanga'], ['Addis Ababa', 9.02, 38.75, 'western-ethiopia'], ['Nairobi', -1.29, 36.82, 'southern-kenya'], ['Johannesburg', -26.2, 28.05, 'highveld'],
  ['Mexico City', 19.43, -99.13, 'valley-of-mexico'], ['Bogota', 4.65, -74.1, 'colombian-andes'], ['Manaus', -3.1, -60.0, 'western-amazon'], ['Sao Paulo', -23.55, -46.63, 'sao-paulo'],
  ['La Paz', -16.5, -68.13, 'bolivia'], ['Buenos Aires', -34.65, -58.5, 'pampas'], ['Chicago', 41.85, -87.75, 'upper-mississippi'], ['Houston', 29.76, -95.4, 'east-texas'],
  ['Los Angeles', 34.05, -118.25, 'southern-california'], ['Montreal', 45.52, -73.65, 'st-lawrence'],
];
const WATER = [['Atlantic', 30, -45], ['Pacific', 0, -140], ['Caspian Sea', 41, 51], ['Lake Victoria', -1, 33], ['Lake Superior', 47.8, -87.5], ['Bay of Bengal', 14, 88], ['Antarctica', -80, 60], ['North Pole', 89.9, 0]] as const;

describe('the regions of the world', () => {
  it('are 250 to 320, with ids of their own', () => {
    expect(REGIONS.length).toBeGreaterThanOrEqual(250);
    expect(REGIONS.length).toBeLessThanOrEqual(320);
    expect(new Set(REGIONS.map((r) => r.id)).size).toBe(REGIONS.length);
    expect(new Set(REGIONS.map((r) => r.name)).size).toBe(REGIONS.length);
    for (const r of REGIONS) { expect(r.id).toMatch(/^[a-z]+(-[a-z]+)*$/); expect(r.name && r.basin).toBeTruthy(); expect(r.km2).toBeGreaterThan(0); }
  });
  it('hold the people of the Earth between them', () => {
    const all = REGIONS.reduce((s, r) => s + r.people, 0);
    // Natural Earth: 7,677 million, nearly all as of 2019.
    expect(all).toBeGreaterThan(7600);
    expect(all).toBeLessThan(7750);
    for (const r of REGIONS) { expect(r.people, r.id).toBeGreaterThan(0); expect(r.people, r.id).toBeLessThan(150); expect(['country', 'share', 'guess']).toContain(r.peopleFrom); expect(r.peopleYear).toBeGreaterThan(2008); }
  });
  it('leave no land out', () => {
    // The land of the Earth is about 149 million square kilometres, 14 of them Antarctica; the large lakes are left out here.
    const all = REGIONS.reduce((s, r) => s + r.km2, 0) / 1e6;
    expect(all).toBeGreaterThan(131);
    expect(all).toBeLessThan(136);
  });
  it('are neighbours of each other both ways, and of none that is not there', () => {
    for (const r of REGIONS) for (const n of r.near) {
      expect(n).not.toBe(r.id);
      expect(REGIONS[indexOf(n)]?.near, `${r.id} and ${n}`).toContain(r.id);
    }
  });
  it('are none of them orphans: each meets another or the sea, and all hang together by land and sea', () => {
    for (const r of REGIONS) expect(r.sea || r.near.length > 0, r.id).toBe(true);
    const seen = new Set<string>();
    const go = REGIONS.filter((r) => r.sea).map((r) => r.id);
    while (go.length) { const id = go.pop() as string; if (seen.has(id)) continue; seen.add(id); go.push(...(REGIONS[indexOf(id)]?.near ?? [])); }
    expect(REGIONS.filter((r) => !seen.has(r.id)).map((r) => r.id)).toEqual([]);
  });
  it('know which of them have a coast', () => {
    const coast = (id: string): boolean | undefined => REGIONS[indexOf(id)]?.sea;
    for (const id of ['konkan', 'yangtze-delta', 'greenland', 'mesopotamia', 'lower-congo']) expect(coast(id), id).toBe(true);
    // The Caspian and the great lakes are no sea.
    for (const id of ['nepal', 'bolivia', 'uganda', 'eastern-mongolia', 'karakum-khorezm', 'awadh', 'great-lakes-states', 'middle-danube']) expect(coast(id), id).toBe(false);
  });
  it('have their centre inside', () => { for (const r of REGIONS) expect(REGIONS[regionAt(r.centre[1], r.centre[0])]?.id).toBe(r.id); });
});

describe('the seats', () => {
  it('hold every region once', () => {
    const all = SEATS.flatMap((s) => s.regions);
    expect(new Set(all).size).toBe(all.length);
    expect([...all].sort()).toEqual(REGIONS.map((r) => r.id).sort());
    expect([...SEAT_OF]).not.toContain(NONE);
  });
  it('are ten, each with a playable number of regions and a mark of its own', () => {
    expect(SEATS).toHaveLength(10);
    expect(new Set(SEATS.map((s) => s.mark)).size).toBe(10);
    for (const s of SEATS) { expect(MARKS).toContain(s.mark); expect(s.regions.length, s.id).toBeGreaterThanOrEqual(20); expect(s.regions.length, s.id).toBeLessThanOrEqual(40); }
    expect(Object.fromEntries(SEATS.map((s) => [s.id, s.regions.length]))).toMatchInlineSnapshot(`
      {
        "china-mongolia": 33,
        "eastern-southern-africa": 29,
        "europe": 35,
        "latin-america-caribbean": 35,
        "north-america": 25,
        "northern-eurasia": 29,
        "pacific-arc": 35,
        "south-asia": 38,
        "west-asia-north-africa": 30,
        "west-central-africa": 26,
      }
    `);
  });
  it('may be cut another way without a new map', () => {
    const own = (s: Seat): Seat[] => [{ ...s, regions: s.regions.slice(0, 12) }, { ...s, id: `${s.id}-2`, regions: s.regions.slice(12) }];
    const of = seatsOf(REGIONS, SEATS.flatMap(own));
    expect(Math.max(...of)).toBe(19);
    expect(Math.min(...of)).toBe(0);
  });
});

describe('the outlines', () => {
  const { vertices: v, triangles: t, owners, cells, cell } = SHAPES;
  const columns = 360 / cell;
  const twice = (i: number): number => {
    const [a, b, c] = [t[i] as number, t[i + 1] as number, t[i + 2] as number].map((k) => [v[k * 2] as number, v[k * 2 + 1] as number] as const) as [readonly [number, number], readonly [number, number], readonly [number, number]];
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  };
  it('never cover more of a cell than there is', () => {
    const full = ((65535 * cell) / 360) * ((65535 * cell) / 180) * 2;
    for (let k = 0; k + 1 < cells.length; k += 1) {
      let sum = 0;
      for (let i = (cells[k] as number) * 3; i < (cells[k + 1] as number) * 3; i += 3) { const own = twice(i); expect(own).toBeGreaterThan(0); sum += own; }
      expect(sum, `cell ${k}`).toBeLessThan(full * 1.004);
    }
  });
  it('do not overlap', () => {
    let twiceOver = 0;
    let land = 0;
    for (let y = 100; y < 65535; y += 163) for (let x = 40; x < 65535; x += 91) {
      const k = Math.floor((y / 65535) * (180 / cell)) * columns + Math.floor((x / 65535) * columns);
      let first = -1;
      for (let i = (cells[k] as number) * 3; i < (cells[k + 1] as number) * 3; i += 3) {
        let inside = true;
        for (let e = 0; inside && e < 3; e += 1) {
          const [a, b] = [t[i + e] as number, t[i + ((e + 1) % 3)] as number];
          const [ax, ay, bx, by] = [v[a * 2] as number, v[a * 2 + 1] as number, v[b * 2] as number, v[b * 2 + 1] as number];
          // A step and a half inside the edge: the outlines are kept in whole steps.
          inside = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / Math.hypot(bx - ax, by - ay) > 1.5;
        }
        if (!inside) continue;
        const own = owners[t[i] as number] as number;
        if (first >= 0 && own !== first) twiceOver += 1;
        first = own;
        land += 1;
      }
    }
    expect(land).toBeGreaterThan(50000);
    expect(twiceOver).toBe(0);
  });
  it('have a border wherever two regions are neighbours, and only there', () => {
    const met = new Set<string>();
    const { arcSides } = SHAPES;
    for (let i = 0; i < arcSides.length; i += 2) { const [a, b] = [arcSides[i] as number, arcSides[i + 1] as number]; expect(a).toBeLessThan(REGIONS.length); if (b < REGIONS.length) met.add([a, b].sort((p, q) => p - q).join()); else expect(b).toBeGreaterThanOrEqual(SEA - 1); }
    for (const [i, r] of REGIONS.entries()) for (const n of r.near) expect(met.has([i, indexOf(n)].sort((p, q) => p - q).join()), `${r.id} and ${n}`).toBe(true);
  });
  it('give each corner to a region or to nobody', () => { for (const o of owners) expect(o < REGIONS.length || o === NOBODY).toBe(true); });
});

describe('the region under a point', () => {
  it.each(CITIES)('%s', (_, lat, lon, region) => { expect(REGIONS[regionNear(lat, lon, 0.2)]?.id).toBe(region); });
  it.each(WATER)('is none for %s', (_, lat, lon) => { expect(regionAt(lat, lon)).toBe(NONE); });
  it('is found past 180 degrees either way', () => {
    expect(regionAt(28.65, 77.2 + 360)).toBe(regionAt(28.65, 77.2));
    expect(REGIONS[regionAt(66.5, -179.5)]?.id).toBe('bering-okhotsk');
    expect(REGIONS[regionAt(67.5, 179.5)]?.id).toBe('bering-okhotsk');
  });
});

describe('the camera round the Earth', () => {
  it('finds under the hand the place it draws there', () => {
    const o = new Orbit();
    o.width = 1440;
    o.height = 900;
    const [p, s, back] = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { lat: 0, lon: 0 }];
    for (const [lat, lon, far] of [[22, 78, 4.6], [-40, 179, 2], [70, -100, 1.2]] as const) {
      o.look(lat, lon, far, true);
      for (const [dy, dx] of [[0, 0], [3, -4], [-2, 5]] as const) {
        o.project(pointOf(lat + dy, lon + dx, p), s);
        expect(s.z).toBeGreaterThan(0);
        expect(o.under(s.x, s.y, back)).toBe(true);
        expect(back.lat).toBeCloseTo(lat + dy, 5);
        expect(Math.abs(((back.lon - lon - dx + 540) % 360) - 180)).toBeLessThan(1e-4);
      }
    }
    expect(o.under(-4000, 0, back)).toBe(false);
  });
  it('comes to rest', () => {
    const o = new Orbit();
    o.look(10, -170, 2);
    let n = 0;
    while (o.step(0.016)) { n += 1; if (n > 1000) break; }
    expect(n).toBeLessThan(300);
    expect(o.lon).toBeCloseTo(-170, 2);
    expect(o.lat).toBeCloseTo(10, 2);
    expect(placeOf(pointOf(10, -170, { x: 0, y: 0, z: 0 }), { lat: 0, lon: 0 }).lon).toBeCloseTo(-170, 6);
  });
});

describe('the figures of the people layer', () => {
  const all = figuresOf(REGIONS);
  it('stand one for every ten million', () => { expect(all).toHaveLength(REGIONS.reduce((s, r) => s + Math.round(r.people / MILLIONS), 0)); });
  it('sort regions by how crowded they are', () => {
    const of = (id: string): number => crowdOf(REGIONS[indexOf(id)] as { people: number; km2: number });
    expect(of('greenland')).toBe(0);
    expect(of('dhaka-padma')).toBe(5);
    expect(of('lena-yakutia')).toBeLessThan(of('moscow-oka'));
  });
});
