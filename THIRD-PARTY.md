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
| `src/render/planet/shapes.json`, `regions.json`, `cities.json` (outlines, lakes, rivers, names of units, country totals of people, great cities) | The planning regions of the world | Natural Earth (`ne_10m_admin_1_states_provinces`, `ne_10m_admin_0_countries`, `ne_10m_lakes`, `ne_10m_populated_places`, `ne_10m_geography_regions_polys`, `ne_50m_rivers_lake_centerlines`, `ne_50m_land`) | https://github.com/nvkelso/natural-earth-vector at commit `ca96624a56bd078437bca8184e78163e5039ad19` | Public domain, by https://www.naturalearthdata.com/about/terms-of-use/ | First-level units joined into planning regions, some cut by our own lines, outlines eased, small uninhabited islands dropped, by `assets/map/world.py`. Which units make a region, and its name and river basin, are our own |
| `src/render/planet/regions.json` (how a country's people are shared among its first-level units) | People of first-level units, the dated figure nearest to 2019 | Wikidata contributors (property P1082) | https://query.wikidata.org/ , fetched 2026-12-29 | CC0 1.0, by https://www.wikidata.org/wiki/Wikidata:Licensing | Used only as shares of the country totals of Natural Earth, then summed by region by `assets/map/world.py` |
| `src/render/planet/relief.webp`, `regions.json` (terrain) | Height of land and depth of sea | NOAA National Centers for Environmental Information, ETOPO 2022, 60 arc-second surface (doi 10.25921/fd45-gt74) | https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/ | CC0 1.0, as for the 15 arc-second grid above | Reduced to 4096 by 2048 points of shade and height by `assets/map/world.py`; the dry regions in the same file are Natural Earth's |
| `src/ground/real/*.ground` (kind of each cell), `src/ground/real/mumbai-coast.json`, `docs/open-ground/*-real.jpg`, `src/ui/pictures/fourPlaces.jpg` (a picture of our map) | Water, fields, towns, trees, open land and marsh of four places in India; the coast of Mumbai | ESA WorldCover 2021 v200. Required credit: © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium | https://esa-worldcover.org/en/data-access , tiles on the public bucket `esa-worldcover` (`v200/2021/map`) | CC BY 4.0: "provided free of charge, without restriction of use. For the full license information see the Creative Commons Attribution 4.0 International License" (read 2027-01-02; the files say the same) | Counted into cells of 250 m and sorted into six kinds, coast simplified, by `assets/map/real_ground.py` |
| `src/ground/real/*.ground` (height and slope) | Height of the land | NOAA National Centers for Environmental Information, ETOPO 2022, 15 arc-second surface (doi 10.25921/fd45-gt74) | https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/ | CC0 1.0, as for the 15 arc-second grid above | Read at the middle of each cell, rounded, slope in four classes, by the same script |
| `src/render/place/country-land.webp`, `country-light.webp` (water) | Trees, towns, open land and water of north and west India, for the land round the four places | ESA WorldCover 2021 v200. Required credit: © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium | https://esa-worldcover.org/en/data-access , the overviews of 1,125 points on the public bucket `esa-worldcover` (`v200/2021/map`) | CC BY 4.0, as above | Counted into shares of a point of 1/80 degree, by `assets/map/country.py` |
| `src/render/place/country-light.webp` (light on the hills) | The same land | NOAA National Centers for Environmental Information, ETOPO 2022, 15 arc-second surface (doi 10.25921/fd45-gt74) | https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/ | CC0 1.0, as for the 15 arc-second grid above | Turned into the light of a sun in the south-west, by the same script |
| `src/render/place/rivers.json` | The larger rivers of the same land | Natural Earth (`ne_10m_rivers_lake_centerlines`) | https://github.com/nvkelso/natural-earth-vector at commit `ca96624a56bd078437bca8184e78163e5039ad19` | Public domain | Cut to the window, simplified and written as whole steps of 1/1000 degree, by the same script |
| `src/render/place/rails.json` | The railways between the four places | Natural Earth (`ne_10m_railroads`) | https://github.com/nvkelso/natural-earth-vector at commit `ca96624a56bd078437bca8184e78163e5039ad19` | Public domain | The shortest way over its tracks through a few towns, simplified and written as whole steps of 1/1000 degree, by `assets/map/rails.py` |
| `src/ground/real/faridabad.ground`, `malwa.ground`, `rewari.ground` (outline) | Outlines of Faridabad, Rewari, Bathinda, Moga, Muktsar and Sangrur districts | The World Bank, World Bank Official Boundaries, second level, edition of 2026-12-17 | https://datacatalog.worldbank.org/search/dataset/0038272/world-bank-official-boundaries | CC BY 4.0: "This dataset is licensed under Creative Commons Attribution 4.0" (read 2027-01-02) | Joined where districts touch, simplified by 40 m, written in steps of 1/16 cell. The outline of Mumbai is our own |
| `assets/map/real_places.json` (positions of some quarters) | Where towns and quarters lie | Wikidata contributors (property P625) | https://www.wikidata.org/ , fetched 2027-01-02 | CC0 1.0, by https://www.wikidata.org/wiki/Wikidata:Licensing | Rounded, some moved by us. The numbers of people are our own estimate from census counts, see `docs/open-ground/REAL-GROUND.md` |
| `src/audio/samples/` `cbp_*`, `cl_*`, `fl_*`, `glk_*`, `hn_*`, `hnf_*`, `pno_*`, `tb_*`, `tbs_*`, `tp_*`, `tu_*`, `tus_*`, `vc_*`, `vcs_*`, `vla_*`, `vln_*`, `vns_*`, `vcr_*` (.ogg) | Single notes of strings, winds, brass, piano and glockenspiel, for the score | Versilian Studios, VSCO 2 Community Edition; recorded by Sam Gossner and Simon Dalzell, cut by Elan Hickler | https://github.com/sgossner/VSCO-2-CE at commit `52ceb8232052f43e60090dbdccc6eff7d0252ac2` | CC0 1.0, by https://github.com/sgossner/VSCO-2-CE/blob/master/LICENSE (read 2027-01-01) | Chosen notes only, renamed, trimmed at both ends, set to one peak, encoded as Opus; pitch and loudness of each measured into `index.json` |
| `src/audio/samples/` `anv_*`, `brk_*`, `bd_*`, `fd_*`, `sn_*`, `chm_*` (.ogg) | Single strokes of anvil, brake drum, bass drum, frame drum, rope snare and tubular bell, for the same | Versilian Studios, Versilian Community Sample Library (VCSL) | https://github.com/sgossner/VCSL at commit `7f9e4b50cf48d03092cbcb8091c77bc67cd81409` | CC0 1.0, by https://github.com/sgossner/VCSL/blob/master/LICENSE and its README (read 2027-01-01) | The same |
