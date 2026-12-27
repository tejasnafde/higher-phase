# Assets: what we take and what we make (2026-12-27)

Five search agents catalogued open material on 2026-12-27. Their tables are
the `sources-*.md` files in this folder. This page is the lead's triage of
them against the licence rules in `THIRD-PARTY.md`.

Nothing has been downloaded. The licence claims come from one agent's read of
each page and have not been checked a second time. Check the licence file
inside each download before it is committed, and add its row to
`THIRD-PARTY.md` in the same commit.

## 1. Take

Licence allowed and confirmed on the source's own page.

| Need | Source | Licence | Work still needed |
|---|---|---|---|
| Factory, warehouse and conveyor pieces | Kenney City Kit (Industrial), Conveyor Kit | CC0 | New materials and colour; shapes are toy-like |
| Rail track, generic rolling stock | Kenney Train Kit | CC0 | Confirm it has freight wagons; repaint |
| Trees, rocks, plants | Kenney Nature Kit, Poly Haven Fir Tree | CC0 | Pick one style and keep to it |
| Facades for factories and housing, poles, pipes | Poly Haven modular sets | CC0 | Scanned and realistic; needs a stylised pass |
| Concrete, brick, asphalt, rust, corrugated sheet, gravel, snow, planks, mud | Poly Haven, ambientCG, cgbookcase | CC0 | Downscale to 1K or 2K before committing |
| Dusk, overcast and starry night skies | Poly Haven HDRIs | CC0 | None |
| Coastlines, rivers, lakes, cities, borders | Natural Earth | Public domain | None |
| Sea floor and land height | GEBCO grid | Public domain | Downsample for the globe |
| Day surface of the globe | NASA Blue Marble | Public domain in practice, credit NASA | Check the credit line on the chosen image |
| Land cover | ESA WorldCover | CC-BY 4.0 | Credit line; downsample from 10 m |
| Soil | SoilGrids | CC-BY 4.0 | Credit line |
| Place names and populations | GeoNames | CC-BY 4.0 | Credit line |
| Input-output tables, consumption-based carbon | WIOD, Our World in Data | CC-BY 4.0 | Cite; check third-party series inside OWID |
| Text faces with Cyrillic | Golos Text, Onest, PT Sans, Libre Franklin | SIL OFL | Ship the OFL text beside the files |
| Condensed faces for timetables | PT Sans Narrow, Fira Sans Condensed | SIL OFL | Same |
| Figures and minutes | PT Mono, IBM Plex Mono | SIL OFL | Same |
| Other scripts | Noto Sans Devanagari, Arabic, SC | SIL OFL | Subset the Chinese file |
| Map symbols | Maki, Temaki | CC0 | Redraw line weight to match our print style |
| Interface icons | Tabler, Phosphor, Lucide | MIT, ISC | Keep the notices |
| Orchestral samples for the score | VSCO 2 Community Edition, VCSL | CC0 | Read the LICENSE file in the repo |
| Piano | Salamander Grand | CC-BY 3.0 | Credit line |
| Score engine | Tone.js | MIT | None |
| A few effects | Freesound items marked CC0 or CC-BY in `sources-audio.md` | CC0, CC-BY | Credit the CC-BY ones |
| Melodies and words | The Internationale (pre-1923 scores), Bella Ciao, the Polish Warszawianka | Public domain compositions | We perform or synthesise them ourselves; no recording is free |
| One poster as a printed reference | El Lissitzky, Beat the Whites with the Red Wedge | Public domain | None |

## 2. Take only after one more check

| Source | What blocks it |
|---|---|
| Quaternius packs (trains, ships, tanks, farm, city) | Checked again on 2026-12-27. The train and tank pack pages say CC0. The site licence (QAL v1.0, dated 2026-08-28) forbids redistributing the files "in original or modified form", free or paid. A public repository is redistribution. Commit a pack only if the zip itself carries a CC0 licence file. |
| KayKit packs | CC0 on the page; formats not checked. |
| OpenGameArt models (industrial pack, locomotive, silo, rail) | Per-file licences from CC0 to CC-BY-SA. Take share-alike files under CC-BY-SA, not GPL. |
| 3dtextures.me, TextureCan | Licence read on one page only. |
| game-icons.net | CC-BY, version not confirmed. |
| OpenStreetMap railways and ports | ODbL. Not needed at globe scale: use Natural Earth's railways and ports (public domain) and confirm both layers exist in the download. Keep OpenStreetMap for district maps, as a separate ODbL file, with the owner's yes. |
| Time use and unpaid care work by sex | Our World in Data's chart is CC-BY 4.0, but its underlying source was not readable. The UN and ILO terms pages refused the fetch. System 2 needs this. |
| NASA Black Marble, ETOPO, SRTM, Copernicus DEM, MODIS, USGS minerals, power plant database | Pages blocked or silent. Most are probably public domain. Retry by hand. |
| WorldPop, UN population, FAOSTAT, Global Carbon Project | Terms not read. |
| Philharmonia and Iowa samples, Sonatina | Licences unclear or in conflict. |
| Klutsis and Izostat prints | No file opened. A repressed author's Russian term can run from the year of rehabilitation, so death year alone does not settle it. |

## 3. Do not take

- HydroSHEDS and HydroBASINS. Checked on 2026-12-27 in the licence
  agreement of the Technical Documentation v1.4: free for commercial use, but
  derived products must go out under an end user licence at least as
  protective, and the licensee must guard against copying (sections 2.1.2
  and 2.1.3). That cannot sit in an open repository. Watersheds are made
  here: see section 4.
- Eora and EXIOBASE 1 and 2 (academic or paid), Princeton's Soviet poster scans (non-commercial), Unsplash photographs, Sonniss bundles, EchoThief, BBC Sound Effects, Fontshare fonts.
- WebAudioFont (GPL 3.0) and Strudel (AGPL 3.0): other people's copyleft code cannot receive our store exception.
- Rodchenko (died 1956), Vladimir Stenberg (died 1982) and any other artist still in copyright somewhere we will sell. Look, do not copy.
- Every recording of the revolutionary songs found so far.
- Russian words of the Warszawianka, the words of the Soviet anthem, and Solidarity Forever outside the United States.

## 4. Make here

Nothing usable exists, or what exists would make the game look like every
other low-poly kit game. This is most of what gives the game its face.

Made from scratch, working from our own drawings and from public domain
references. For anything in the style of an artist still in copyright: no
tracing, no sampling, no redrawing of one specific work. A style is free to
work in; a particular poster is not.

| What | Why it is ours to make |
|---|---|
| Harbour and gantry cranes, cargo ships, containers, bulk goods | No open model found. Central to the corridor scenario. |
| Steam, diesel and electric locomotives, freight wagons | One open locomotive found. Trains are the most-watched thing on the map. |
| Steelworks, power station, grain elevator, drying shed, silo | None found. |
| Panel housing blocks, canteen, creche, school, clinic, palace of culture | Kits are American suburbs. The architecture is the art direction. |
| Tractors, combines, trucks | None found. |
| Militia figures, artillery, armoured train | Only toy figures and steampunk turrets found. |
| River basins and watersheds | HydroSHEDS is closed to us. Derive coarse basins from the GEBCO height grid and Natural Earth rivers, both public domain. |
| Mosaic, enamel, painted metal | None found. Generate in code or paint. |
| Wheat, ploughed furrows, water surface | None found. Shader work. |
| Night with sodium light | No sky has it. It is lighting, built in the scene. |
| Paper, halftone and letterpress grain | Not searched; simple to generate. |
| Title lettering and poster compositions | Display faces found are web defaults. The title is drawn by hand. |
| Every chart, timetable and flow map | They are the game. |
| The score, and choir | No open choir library. Synthesise voices or record our own. |
| Factory, rain, river, crowd, stamp and paper sounds | Generate in code, or record ourselves. |

Models made here are Blender Python scripts in `assets/blender/`, so they can
be rebuilt and restyled together.

## Order of work

1. Globe data (Natural Earth, GEBCO, Blue Marble): needed by the first map.
2. Fonts and map symbols: needed by the first screen.
3. Corridor set, made here: two locomotives, wagons, a crane, a drying shed,
   a common kitchen, a panel block.
4. Materials for that set: concrete, rust and sheet taken; mosaic and enamel
   made.
5. Score engine and the first theme.

## For the owner to check in a browser

These pages refused the agents. Each line says what to look for.

1. Quaternius: download the Modular Train pack from
   https://quaternius.com/packs/modulartrain.html and open the zip. Is there
   a licence text file, and does it say CC0?
2. Time use by sex: open
   https://ourworldindata.org/grapher/time-spent-in-domestic-work-female-vs-male
   and the "Sources" tab. Which organisation is the source, and what licence
   is named?
3. ILO data: https://ilostat.ilo.org/about/copyright-and-permissions/ . Is
   reuse allowed for commercial products, and under which licence?
4. OECD time use: https://www.oecd.org/en/data/datasets/oecd-time-use-database.html .
   Find "Terms and conditions". Is the data CC-BY 4.0?
5. Night lights: https://blackmarble.gsfc.nasa.gov/ . Does any page state a
   data use policy or "no restrictions"?
6. Elevation: https://www.ncei.noaa.gov/products/etopo-global-relief-model .
   Any "use constraints" line? GEBCO already covers this, so low priority.
7. Population: https://www.worldpop.org/ (look for "Data licence", expect
   CC-BY 4.0) and https://population.un.org/wpp/ (look for a copyright or
   licence line, expect CC-BY 3.0 IGO).
8. Food balances: https://www.fao.org/faostat/en/ . Footer, "Terms of use":
   is the database CC-BY 4.0?
9. Carbon: https://globalcarbonproject.org/ , the "Data use" page of the
   Global Carbon Atlas.
10. Power plants: https://datasets.wri.org/dataset/globalpowerplantdatabase .
    Licence field on the dataset page.
11. Izostat prints: https://commons.wikimedia.org/wiki/Category:Izostat .
    Open three files you like and read the licence box on each.
12. Posters: https://www.loc.gov/item/2017658452 . Read "Rights and Access".

The expected licences in items 4, 7 and 8 are the lead's memory, not a
reading.
