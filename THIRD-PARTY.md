# Third-party material

Every file or library in this repository that was not made here is listed
below with its source and licence. Add the row in the same commit as the
file. A download link is not a licence: open the licence page and record what
it says.

## What may come in

| Kind | Allowed | Needs the owner's yes | Never |
|---|---|---|---|
| Code libraries | MIT, BSD, ISC, Apache 2.0, zlib, CC0 | MPL 2.0, LGPL | GPL or AGPL code from others (we cannot extend the store exception in `LICENSE.md` to it), anything closed |
| Models, textures, images, sound | CC0, public domain, CC-BY 3.0 or 4.0, CC-BY-SA 3.0 or 4.0 | Custom "free" licences, files offered under GPL only | Non-commercial (NC), no-derivatives (ND), "personal use", no licence stated |
| Fonts | SIL OFL 1.1, Apache 2.0, CC0 | Other licences that allow bundling | Fontshare-style licences that forbid redistribution, unverified |
| Data sets | Public domain, CC0, CC-BY 4.0 | ODbL (OpenStreetMap): the derived file ships as a separate ODbL file | Academic-only or paid licences (Eora, EXIOBASE 1 and 2) |

A file offered under several licences is taken under the first one in the
"Allowed" column that applies.

## Libraries

Installed from the npm registry and not copied into this repository. Exact
versions are in `pnpm-lock.yaml` and, for the desktop shell,
`desktop/pnpm-lock.yaml`. Licences were read from each package's own
`package.json` on 2026-12-27, those of the desktop shell on 2026-12-29.

| Library | Version | Used for | Ships with the game | Licence | Source |
|---|---|---|---|---|---|
| three | 0.188.0 | Drawing the map | Yes | MIT | https://github.com/mrdoob/three.js |
| @types/three | 0.188.0 | Types for three | No | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped |
| typescript | 7.1.2 | Type checking | No | Apache 2.0 | https://github.com/microsoft/TypeScript |
| vite | 8.4.6 | Dev server and build | No | MIT | https://github.com/vitejs/vite |
| vitest | 5.1.2 | Tests | No | MIT | https://github.com/vitest-dev/vitest |
| electron | 45.8.2 | Desktop shell; brings Chromium and Node, whose notices are in the package under `licences/chromium.html` | Yes, in the desktop packages | MIT | https://github.com/electron/electron |
| electron-builder | 26.18.0 | Making the desktop packages | Only the frame of the Windows installer (NSIS, zlib licence) | MIT | https://github.com/electron-userland/electron-builder |
| playwright-core | 1.66.1 | Checking a desktop package | No | Apache 2.0 | https://github.com/microsoft/playwright |

One package that Vite brings along, lightningcss, is under MPL 2.0. The owner
approved it on 2026-12-27: it is a build tool and is not shipped in the game.

## Assets and data

More candidates are in `docs/assets/`. The interface fonts were downloaded on
2026-12-27 and the licence text beside each was read.

| File or folder | What it is | Author | Source URL | Licence | Changes made |
|---|---|---|---|---|---|
| `src/ui/fonts/PTSansNarrow-Regular.ttf`, `PTSansNarrow-Bold.ttf` | Condensed face for tables and timetables, with Cyrillic | ParaType Ltd | https://github.com/google/fonts/tree/main/ofl/ptsansnarrow | SIL OFL 1.1, text in `src/ui/fonts/OFL-PTSansNarrow.txt` | Files renamed only |
| `src/ui/fonts/GolosText-Variable.ttf` | Headings and running text, with Cyrillic | The Golos Text Project Authors | https://github.com/google/fonts/tree/main/ofl/golostext | SIL OFL 1.1, text in `src/ui/fonts/OFL-GolosText.txt` | File renamed only |
| `src/render/globe/coast.json` | Coasts and large rivers of the Earth, for the globe | Natural Earth (`ne_50m_land`, `ne_50m_rivers_lake_centerlines`) | https://github.com/nvkelso/natural-earth-vector at commit `ca96624a56bd078437bca8184e78163e5039ad19` | Public domain, by https://www.naturalearthdata.com/about/terms-of-use/ (read 2026-12-28) | Lines simplified, small islands dropped, only the rivers of South Asia and the largest others kept, written as whole steps of 1/50 degree |
| `src/render/globe/region.json`, `region.png` (coast, rivers, towns, dry regions) | The country round the grain line, for the region view | Natural Earth (`ne_10m_land`, `ne_10m_rivers_lake_centerlines`, `ne_10m_urban_areas`, `ne_10m_geography_regions_polys`) | https://github.com/nvkelso/natural-earth-vector at commit `ca96624a56bd078437bca8184e78163e5039ad19` | Public domain | Drawn into the folded space of the map, eased and simplified by `assets/map/region.py`; the shore near the port is our own |
| `src/render/globe/region.png` (relief) | Shade of the hills | NOAA National Centers for Environmental Information, ETOPO 2022, 15 arc-second surface (doi 10.25921/fd45-gt74) | https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/ | CC0 1.0, stated in the NCEI metadata record `gov.noaa.ngdc.mgg.dem:etopo_2022`, read 2026-12-28 | Reduced to shade under a light from the north-west by `assets/map/region.py` |
| `src/render/globe/region.json` (canals, small water, the Ghaggar) | Canals and seasonal rivers | VMap Level 0, US National Geospatial-Intelligence Agency (water course layer), as repacked by GIS-Lab | https://gis-lab.info/qa/vmap0-eng.html (`sas.7z`) | Public domain; the page excepts only the boundary and reference library layers, which are not used. Read 2026-12-28 | The same; the pieces of the Ghaggar joined into one line |
