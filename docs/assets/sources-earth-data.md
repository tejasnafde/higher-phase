# Earth imagery and geographic data sources

Research list for Higher Phase. Each licence was read on the source's own page on 2026-12-27. Rows marked "licence not verified" could not be opened (HTTP 403, 503, 404, timeout, or the page named no licence). Those rows do not count as verified.

Verified entries: 15 in total. Of these, 2 are listed under "Not usable as is".

## 1. Globe imagery

| Dataset | What it gives | URL | Licence (as stated) | Resolution and size | Notes |
|---|---|---|---|---|---|
| NASA media policy (Blue Marble and Earth Observatory images) | Day-side Earth images, cloud and surface views | https://www.nasa.gov/nasa-brand-center/images-and-media/ | Public domain in practice: NASA images "generally are not subject to copyright in the United States". Credit NASA as the source. Third-party images marked as copyright need permission from the holder. | Not stated on the page | Policy page, not a dataset licence. Check the credit line on each image. |
| NASA Black Marble (night lights) | Night-time lights | https://blackmarble.gsfc.nasa.gov/ | Licence not verified. The page is a redirect to the Earthdata project page and states no licence. | Not verified | Follow the redirect and read the Earthdata data policy. |
| NASA Earthdata data policy (GIBS tiles: clouds, sea ice) | Cloud and sea-ice layers | https://www.earthdata.nasa.gov/engage/open-data-services-and-software/data-and-information-policy | Licence not verified (HTTP 403). | Not verified | Retry from another network. |
| Copernicus Sentinel data (Sentinel-2 optical imagery) | Optical satellite imagery | https://dataspace.copernicus.eu/terms-and-conditions | Custom terms. Section 3: Sentinel data is "available on a free, full and open basis", with access governed by a separate Legal Notice. Other portal content is "for non-commercial use only" and must be credited. | Sentinel-2 is 10 m (standard product spec, not checked on this page) | The portal wording is narrower than the Sentinel wording. Read the Legal Notice before using portal material. |
| GEBCO Gridded Bathymetry | Ocean depth and seabed relief | https://www.gebco.net/data-products/gridded-bathymetry-data/ | Public domain: "The GEBCO Grid is placed in the public domain and may be used free of charge." Use also means accepting the linked conditions and disclaimer. | 15 arc-second grid. Formats: netCDF, ESRI ASCII raster, GeoTIFF. Size not stated. | Covers ocean and land. Good for the water and sea-floor layer. |

No source yet for a specular or water mask, or a standalone clouds or sea-ice product with a verified licence.

## 2. Elevation

| Dataset | What it gives | URL | Licence (as stated) | Resolution and size | Notes |
|---|---|---|---|---|---|
| ETOPO Global Relief Model | Land and sea height | https://www.ncei.noaa.gov/products/etopo-global-relief-model | Licence not verified. The page has no licence or usage statement, only a citation example and a contact address (dem.info@noaa.gov). | 15, 30 and 60 arc-second. Formats: GeoTIFF, NetCDF. Grid Extract gives subsets. | Read the NOAA data policy before use. |
| SRTM (NASA/USGS) | Land elevation | https://lpdaac.usgs.gov/products/srtmgl1v003/ | Licence not verified (HTTP 503). | 1 arc-second, taken from the product name (not checked on page) | Retry later. |
| Copernicus DEM | Land elevation | https://spacedata.copernicus.eu/collections/copernicus-digital-elevation-model | Licence not verified (timeout). | 30 m and 90 m (not checked on page) | Retry later. |

## 3. Vector data

| Dataset | What it gives | URL | Licence (as stated) | Resolution and size | Notes |
|---|---|---|---|---|---|
| Natural Earth | Coastlines, rivers, lakes, populated places, land and admin boundaries, raster relief | https://www.naturalearthdata.com/about/terms-of-use/ | Public domain: "All versions of Natural Earth raster + vector map data found on this website are in the public domain." | Scales 1:10m, 1:50m, 1:110m. Full vector packages: SHP 576 MB, SQLite 423 MB, GeoPackage 436 MB. Per-scale sizes not given. | Best first choice for coastlines and basemap vectors. |
| HydroSHEDS and HydroBASINS | River networks and basins | https://www.hydrosheds.org/ | Licence not verified. The homepage names no licence and does not mention HydroBASINS. The product-license page returned HTTP 404. | Not verified | Needed for watersheds. Find the licence page first. |
| OpenStreetMap | Roads, rail, ports, cities, land use | https://www.openstreetmap.org/copyright | ODbL: "Open Data Commons Open Database License". Attribution: "Provide credit to OpenStreetMap". Must say the data is ODbL. | Varies by extract | Share-alike duty on a derived database under ODbL. Check before shipping a derived file. |
| Geofabrik OSM extracts | Regional OSM extracts | https://download.geofabrik.de/ | ODbL 1.0. Footer: "Data processed by Geofabrik GmbH and created by OpenStreetMap Contributors." | Formats offered: .osm.pbf and .gpkg.zip. Sizes not on the page. | Same ODbL duties as OSM. |
| GeoNames | Cities, places, population fields | https://www.geonames.org/about.html | CC BY 4.0 (page names "Creative Commons Attribution 4.0 License"). Attribution required. Some included third-party data has its own credit lines. | Not stated | Attribution to GeoNames needed. |

## 4. Land and resources

| Dataset | What it gives | URL | Licence (as stated) | Resolution and size | Notes |
|---|---|---|---|---|---|
| ESA WorldCover | Land cover, 2020 and 2021 | https://www.esa-worldcover.org/en/data-access | CC BY 4.0 ("Creative Commons Attribution 4.0 International License"). Attribution: "© ESA WorldCover project [year] / Contains modified Copernicus Sentinel data ([year]) processed by ESA WorldCover consortium". | 10 m. Cloud-Optimized GeoTIFF, EPSG:4326. | Best land-cover source here. |
| MODIS land cover (MCD12Q1) | Global land cover classes | https://lpdaac.usgs.gov/products/mcd12q1v061/ | Licence not verified (HTTP 503). | 500 m (from product name, not checked) | Retry later. |
| SoilGrids (ISRIC) | Soil properties | https://www.isric.org/explore/soilgrids | CC BY 4.0 ("CC-BY 4.0 License"). | 250 m. 14 properties across six depth intervals. | Use for soil and cropland suitability. |
| FAOSTAT (crops, food balances) | Production, food supply, land use | https://www.fao.org/faostat/en/ | Licence not verified. The fetched page had no terms. | Not verified | Food balance page also failed to show terms. |
| Global Forest Watch | Tree cover and forest loss | https://globalnaturewatch.org/terms/ (redirect from globalforestwatch.org/terms) | Custom, per dataset: "users must comply with the licenses of Our datasets". No single licence. Attribution is required for API use ("please credit Us"). | Not stated | Check each dataset's metadata before use. |
| WRI Global Power Plant Database | Power plants by fuel and capacity | https://datasets.wri.org/dataset/globalpowerplantdatabase | Licence not verified. The fetched page showed only the title. | Not verified | Retry the download page. |
| USGS Mineral Deposit Database (MRDS) | Mineral deposits and mines | https://mrdata.usgs.gov/deposit/ | Licence not verified (HTTP 403). | Not verified | USGS copyright page also returned empty content. Likely public domain, but not confirmed. |

## 5. Economy and people

| Dataset | What it gives | URL | Licence (as stated) | Resolution and size | Notes |
|---|---|---|---|---|---|
| WorldPop | Population grids | https://www.worldpop.org/ | Licence not verified. The homepage names no licence and sets use conditions. Formal terms are in the WorldPop Data Catalog. | Not verified | Open the catalog page for the licence. |
| Gridded Population of the World v4 (SEDAC) | Population density grids | https://sedac.ciesin.columbia.edu/data/collection/gpw-v4 | Licence not verified (timeout). | Not verified | Retry later. |
| UN World Population Prospects | Population by age and sex | https://population.un.org/wpp/ | Licence not verified. Fetched page showed only the title. | Not verified | Find the data-use page. |
| Our World in Data (energy data repository) | Energy, electricity, emissions | https://github.com/owid/energy-data | CC BY. README: data produced by OWID is "completely open access under the Creative Commons BY license". Third-party data follows its own terms. | Not stated | Check each source inside the dataset. |
| Our World in Data (charts and data) | Charts and data across topics | https://ourworldindata.org/faqs | CC BY ("CC BY license", version not stated on the page). Third-party charts follow their own terms. | Not stated | Cite OWID. |
| WIOD (World Input-Output Database) | Input-output tables by country and sector | https://www.rug.nl/ggdc/valuechain/wiod/ | CC BY 4.0 ("licensed under a Creative Commons Attribution 4.0 International License"). A citation of the reference paper is required. | Not stated | Good basis for consumption-based emissions. |
| Global Carbon Project and Global Carbon Atlas | Carbon budget, emissions by country | https://globalcarbonproject.org/ | Licence not verified. DNS lookup failed. The Atlas page names no licence and links to a separate "Data use" page. | Not verified | Read the Data use page. |
| OECD Inter-Country Input-Output tables | Input-output tables | https://www.oecd.org/en/data/datasets/inter-country-input-output-tables.html | Licence not verified (HTTP 403). | Not verified | Retry later. |
| OECD Time Use Database | Time use by sex | https://www.oecd.org/en/data/datasets/oecd-time-use-database.html | Licence not verified (HTTP 403). | Not verified | Needed for unpaid care work. |
| GHS-POP and GHS-BUILT (JRC) | Population and built-up grids | https://human-settlement.emergency.copernicus.eu/datasets.php | Licence not verified. The page redirected to a JRC "temporary unavailability" notice. | Not verified | Retry later. |

## Not usable as is

| Dataset | URL | Reason |
|---|---|---|
| EXIOBASE (EXIOBASE 1 and 2 EULA) | https://exiobase.eu/index.php/terms-of-use | End User Licence Agreement. Commercial use is "subject to the payment of a fee". The same page also says credited use is allowed for "an unlimited number of commercial or educational projects", which conflicts with the fee clause. EXIOBASE3 terms are on Zenodo and were not checked. |
| Eora MRIO | https://worldmrio.com/ | Free licence only for "academic use at degree-granting academic institutions", with email registration. Other users must buy a licence. Not usable as is for a public open source repo. |

## Gaps

- No verified source yet for a specular or water mask, or for clouds and sea ice as a dataset (NASA GIBS page returned 403).
- Failed fetches to retry from another network: NASA Earthdata policy (403), SRTM (503), Copernicus DEM (timeout), MODIS land cover (503), USGS mineral database (403), OECD ICIO and OECD Time Use (403), GHS-POP (redirect to outage notice), GPWv4 (timeout), Global Carbon Project (DNS failure), WRI power plants (no terms shown).
- Licence pages still needed: HydroSHEDS and HydroBASINS (the licence is the main blocker for watersheds), WorldPop (catalog), UN WPP, and FAOSTAT.
- Time use by sex: only the OECD database was found, and it was not opened. No second source checked.
- Consumption-based carbon accounts: OWID and WIOD are verified. Global Carbon Project is not verified.
- Cropland and forest cover: SoilGrids and ESA WorldCover are verified. MODIS and GFW are either unverified or per dataset.
- Sizes: only Natural Earth full packages and GeoNames-style extracts have sizes. Most rows say "not stated". Check download pages before choosing a resolution.
- Ports and railways: Natural Earth and OSM cover them in principle, but no port or rail dataset was checked on its own page.
- The entry count is below the 30 to 45 target because many pages were blocked. A second pass from another network would likely add most of the failed rows.
