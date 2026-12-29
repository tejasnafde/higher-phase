"""Cuts the whole Earth into planning regions and bakes them for src/render/planet.

Out, all in src/render/planet/:
     regions.json  the facts of each region: id, name, centre, neighbours, sea, basin, terrain, people
     shapes.json   its outline as arcs, its face as small triangles, and the great rivers, packed as base64
     cities.json   the great cities, for the dots on the map
     relief.webp   green: hills lit from the north-west, red: height and depth, blue: how dry
In (a folder with, see THIRD-PARTY.md for sources and licences):
     ne_10m_{admin_1_states_provinces,admin_0_countries,lakes,populated_places,geography_regions_polys}.json
     ne_50m_{rivers_lake_centerlines,land}.json   Natural Earth
     etopo60.tif            ETOPO 2022, 60 arc-seconds, surface
     wikidata_people.json   people of first-level units, written by `world.py --people <folder>`
Run: python -I assets/map/world.py <folder>   (numpy scipy pillow tifffile imagecodecs shapely>=2.2)

Which seat a region belongs to is NOT written here: src/render/planet/seats.ts holds that, and it can be
changed without a new bake. The headings in the table below only help to find a line.

The table: id | name | main river basin | what it is made of.
  IND                  a whole country, by the ADM0_A3 code of Natural Earth
  IND:Kerala,Punjab    first-level units by name; @X takes every unit whose `region` is X; * takes what no line names
  IND:Bihar%ganga.N    the part of a unit on that side of a line in CUTS
Regions are planning regions. They are not states and say nothing about whose a place is. The basin is
written by hand from general knowledge.
"""
import base64, collections, json, math, os, sys, time
TABLE = '''
# north-america
alaska|Alaska|Yukon|USA:Alaska
british-columbia|British Columbia|Fraser|CAN:British Columbia
canadian-prairies|Canadian Prairies|Saskatchewan and Nelson|CAN:Alberta,Saskatchewan,Manitoba
mackenzie-arctic|Mackenzie and the Arctic|Mackenzie|CAN:Yukon,Northwest Territories,Nunavut
greenland|Greenland|Ice sheet|GRL
hudson-shield|Hudson Bay Shield|Hudson Bay rivers|CAN:Ontario%ontario.N,Québec%quebec.N
southern-ontario|Southern Ontario|Great Lakes|CAN:Ontario%ontario.S
st-lawrence|Saint Lawrence Valley|Saint Lawrence|CAN:Québec%quebec.S
atlantic-canada|Atlantic Canada|Atlantic coast rivers|CAN:New Brunswick,Newfoundland and Labrador,Nova Scotia,Prince Edward Island;SPM
hudson-new-england|Hudson and New England|Hudson and Connecticut|USA:New York,New Jersey,Connecticut,Maine,Massachusetts,New Hampshire,Rhode Island,Vermont
pennsylvania-chesapeake|Pennsylvania and Chesapeake|Susquehanna|USA:Pennsylvania,Maryland,Delaware,District of Columbia,Virginia
appalachia-ohio|Appalachia and Upper Ohio|Ohio|USA:West Virginia,Kentucky,Tennessee
carolinas-georgia|Carolinas and Georgia|Savannah and Atlantic rivers|USA:North Carolina,South Carolina,Georgia;BMU
florida|Florida|Everglades and Gulf rivers|USA:Florida
great-lakes-states|Great Lakes States|Great Lakes and Ohio|USA:Ohio,Indiana,Michigan,Wisconsin
upper-mississippi|Upper Mississippi|Mississippi|USA:Minnesota,Iowa,Illinois,Missouri
lower-mississippi|Lower Mississippi|Mississippi|USA:Louisiana,Mississippi,Arkansas,Alabama
northern-plains|Northern Great Plains|Missouri|USA:North Dakota,South Dakota,Nebraska,Montana,Wyoming
southern-plains|Southern Great Plains|Arkansas|USA:Kansas,Oklahoma,Texas%texas.W
east-texas|East Texas|Brazos and Trinity|USA:Texas%texas.E
colorado-basin|Colorado Basin and Upper Rio Grande|Colorado|USA:Colorado,Utah,Nevada,Arizona,New Mexico
columbia-basin|Columbia Basin|Columbia|USA:Washington,Oregon,Idaho
northern-california|Northern California|Sacramento and San Joaquin|USA:California%california.N
southern-california|Southern California|Colorado, by canal|USA:California%california.S
hawaii|Hawaii|Island streams|USA:Hawaii
# europe
north-atlantic-isles|Iceland and Faroes|Island rivers|ISL;FRO
atlantic-isles|Azores, Madeira and Canaries|Island streams|PRT:Azores,Madeira;ESP:Las Palmas,Santa Cruz de Tenerife
ireland|Ireland|Shannon|IRL;GBR:@Northern Ireland
northern-britain|Scotland and Northern England|Humber, Mersey and Tay|GBR:@North West,@North East,@Yorkshire and the Humber,@Eastern,@South Western,@Highlands and Islands,@North Eastern;IMN
midlands-wales|English Midlands and Wales|Severn and Trent|GBR:@West Midlands,@East Midlands,@East Wales,@West Wales and the Valleys
thames-south|Thames and Southern England|Thames|GBR:@South West,@South East,@East,@Greater London;JEY;GGY
fjord-norway|Norway and Svalbard|Glomma|NOR
southern-scandinavia|Denmark and Southern Sweden|Göta and Gudenå|SWE:Blekinge,Gotland,Halland,Jönköping,Kalmar,Kronoberg,Orebro,Skåne,Stockholm,Södermanland,Uppsala,Värmland,Västmanland,Västra Götaland,Östergötland;DNK
finland-lapland|Finland and Northern Sweden|Kemi and Torne|FIN:*;ALD;SWE:Norrbotten,Västerbotten,Västernorrland,Jämtland,Gävleborg,Dalarna
baltic-lands|Baltic Lands|Daugava and Neman|EST;LVA;LTU
low-countries|Low Countries|Rhine and Meuse|NLD:Drenthe,Flevoland,Friesland,Gelderland,Groningen,Limburg,Noord-Brabant,Noord-Holland,Overijssel,Utrecht,Zeeland,Zuid-Holland;BEL;LUX
seine-channel|Seine Basin and Channel Coast|Seine|FRA:@Île-de-France,@Centre-Val de Loire,@Hauts-de-France,@Normandie
atlantic-france|Loire and Garonne|Loire and Garonne|FRA:@Bretagne,@Pays de la Loire,@Nouvelle-Aquitaine,@Occitanie;AND
eastern-france|Eastern France|Moselle and Saône|FRA:@Grand Est,@Bourgogne-Franche-Comté
rhone-provence|Rhône and Provence|Rhône|FRA:@Auvergne-Rhône-Alpes,@Provence-Alpes-Côte-d'Azur,@Corse;MCO
north-german-plain|North German Plain|Weser and Elbe|DEU:Niedersachsen,Bremen,Hamburg,Schleswig-Holstein,Mecklenburg-Vorpommern
rhine-ruhr|Rhine and Ruhr|Rhine|DEU:Nordrhein-Westfalen,Rheinland-Pfalz,Saarland,Hessen
elbe-lands|Middle Elbe|Elbe|DEU:Berlin,Brandenburg,Sachsen,Sachsen-Anhalt,Thüringen
upper-danube-germany|Upper Danube and Neckar|Danube|DEU:Bayern,Baden-Württemberg
alps|Eastern and Central Alps|Rhine and Inn|CHE;LIE;AUT
bohemia-moravia|Bohemia and Moravia|Elbe|CZE
vistula-plain|Vistula Plain and Pomerania|Vistula|POL:Masovian,Podlachian,Lublin,Łódź,Pomeranian,West Pomeranian,Kuyavian-Pomeranian,Warmian-Masurian,Greater Poland,Lubusz
silesia-lesser-poland|Silesia and Upper Vistula|Oder|POL:Silesian,Lower Silesian,Opole,Lesser Poland,Subcarpathian,Świętokrzyskie
middle-danube|Middle Danube|Danube|HUN;SVK
lower-danube|Lower Danube and Carpathians|Danube|ROU:*;BGR
sava-adriatic|Sava and Eastern Adriatic|Sava|SVN;HRV;BIH
morava-vardar|Morava, Drin and Vardar|Morava and Vardar|SRB;KOS;MKD;ALB;MNE
greece|Greece|Aliakmonas and Aegean rivers|GRC
po-valley|Po Valley|Po|ITA:@Piemonte,@Valle d'Aosta,@Lombardia,@Liguria,@Emilia-Romagna,@Veneto,@Friuli-Venezia Giulia,@Trentino-Alto Adige
central-italy|Central Italy|Tiber and Arno|ITA:@Toscana,@Umbria,@Marche,@Lazio,@Abruzzo,@Sardegna;SMR;VAT
southern-italy|Southern Italy and Sicily|Volturno and southern rivers|ITA:@Campania,@Molise,@Apulia,@Basilicata,@Calabria,@Sicily;MLT
ebro-valencia|Ebro and Valencia|Ebro|ESP:@Aragón,@Cataluña,@Valenciana,@Islas Baleares,@Murcia
duero-tagus|Duero and Tagus Tablelands|Duero and Tagus|ESP:@Madrid,@Castilla-La Mancha,@Extremadura,@Galicia,@Asturias,@Cantabria,@País Vasco,@Castilla y León,@La Rioja,@Foral de Navarra
andalusia|Andalusia|Guadalquivir|ESP:@Andalucía;GIB
portugal|Portugal|Tagus and Douro|PRT:*
# northern-eurasia
white-sea-pechora|White Sea and Pechora|Northern Dvina|RUS:Murmansk,Karelia,Arkhangel'sk,Nenets,Komi,Vologda
neva-ilmen|Neva and Ilmen|Neva|RUS:City of St. Petersburg,Leningrad,Novgorod,Pskov,Kaliningrad
moscow-oka|Moscow and Oka|Oka|RUS:Moskva,Moskovskaya,Tula,Kaluga,Ryazan',Vladimir
upper-volga|Upper Volga|Volga|RUS:Tver',Yaroslavl',Kostroma,Ivanovo,Nizhegorod,Smolensk
central-black-earth|Central Black Earth|Don|RUS:Voronezh,Belgorod,Kursk,Lipetsk,Tambov,Orel,Bryansk
middle-volga|Middle Volga|Volga|RUS:Tatarstan,Chuvash,Mariy-El,Mordovia,Ul'yanovsk,Penza,Samara,Kirov,Udmurt
lower-volga|Lower Volga|Volga|RUS:Saratov,Volgograd,Astrakhan',Kalmyk
don-kuban|Lower Don and Kuban|Don and Kuban|RUS:Rostov,Krasnodar,Adygey
north-caucasus|North Caucasus|Terek|RUS:Stavropol',Dagestan,Chechnya,Ingush,Kabardin-Balkar,Karachay-Cherkess,North Ossetia
urals|Middle and Southern Urals|Kama and Ural|RUS:Bashkortostan,Chelyabinsk,Orenburg,Perm',Sverdlovsk,Kurgan
lower-ob-taymyr|Lower Ob and Taymyr|Ob and Yenisei|RUS:Yamal-Nenets,Khanty-Mansiy,Tyumen',Krasnoyarsk%yenisei.N
west-siberia|Irtysh, Upper Ob and Kuzbass|Ob|RUS:Omsk,Novosibirsk,Tomsk,Altay,Gorno-Altay,Kemerovo
upper-yenisei|Upper Yenisei|Yenisei|RUS:Krasnoyarsk%yenisei.S,Khakass,Tuva
angara-baikal|Angara and Baikal|Angara|RUS:Irkutsk,Buryat,Chita
lena-yakutia|Lena and Yakutia|Lena|RUS:Sakha (Yakutia)
amur|Amur and Ussuri|Amur|RUS:Amur,Khabarovsk,Yevrey,Primor'ye,Sakhalin
bering-okhotsk|Bering and Okhotsk Coast|Kolyma|RUS:Chukchi Autonomous Okrug,Kamchatka,Maga Buryatdan
belarus|Belarus|Dnieper and Neman|BLR
western-ukraine|Upper Dniester and Volhynia|Dniester|UKR:L'viv,Ivano-Frankivs'k,Ternopil',Volyn,Rivne,Transcarpathia,Chernivtsi,Khmel'nyts'kyy
middle-dnieper|Middle Dnieper|Dnieper|UKR:Kiev,Kiev City,Zhytomyr,Chernihiv,Cherkasy,Vinnytsya,Kirovohrad,Poltava,Sumy
donets-dnieper-bend|Donets and Dnieper Bend|Donets|UKR:Kharkiv,Donets'k,Luhans'k,Dnipropetrovs'k,Zaporizhzhya
black-sea-steppe|Black Sea Steppe and Crimea|Dnieper|UKR:Odessa,Mykolayiv,Kherson;RUS:Crimea,Sevastopol;MDA
transcaucasia|South Caucasus|Kura|GEO;ARM;AZE
caspian-kazakhstan|Caspian Lowland and Mangystau|Ural|KAZ:Atyrau,Mangghystau,West Kazakhstan,Aqtöbe
kazakh-steppe|Kazakh Steppe and Altai|Irtysh|KAZ:Qostanay,North Kazakhstan,Aqmola,Astana,Pavlodar,Qaraghandy,East Kazakhstan
zhetysu-syr-darya|Zhetysu and Lower Syr Darya|Syr Darya and Ili|KAZ:*;KAB
karakum-khorezm|Karakum, Khorezm and Aral|Amu Darya|TKM:*;UZB:Karakalpakstan,Khorezm
zeravshan-tashkent|Zeravshan and Tashkent|Syr Darya and Zeravshan|UZB:*
ferghana-pamir|Ferghana, Tian Shan and Pamir|Syr Darya and Amu Darya|UZB:Andijon,Ferghana,Namangan;KGZ;TJK
# china-mongolia
beijing-hebei|Beijing, Tianjin and Hebei|Hai|CHN:Beijing,Tianjin,Hebei
shanxi|Shanxi|Fen|CHN:Shanxi
shandong|Shandong|Yellow River|CHN:Shandong
henan|Henan|Yellow River and Huai|CHN:Henan
yangtze-delta|Yangtze Delta|Yangtze|CHN:Shanghai,Jiangsu%jiangsu.S
zhejiang|Zhejiang|Qiantang|CHN:Zhejiang
huai-plain|Anhui and the Huai Plain|Huai|CHN:Anhui,Jiangsu%jiangsu.N
hubei|Hubei|Yangtze|CHN:Hubei
hunan|Hunan|Xiang|CHN:Hunan
jiangxi|Jiangxi|Gan|CHN:Jiangxi
fujian|Fujian|Min|CHN:Fujian;TWN:Kinmen
taiwan|Taiwan|Zhuoshui|TWN:*
pearl-delta|Pearl River Delta|Pearl|CHN:Guangdong%pearl.S;HKG;MAC
guangdong-uplands|Eastern, Northern and Western Guangdong|Han and Bei|CHN:Guangdong%pearl.N
guangxi|Guangxi|Xi|CHN:Guangxi
hainan|Hainan|Nandu|CHN:Hainan
guizhou|Guizhou|Wu|CHN:Guizhou
yunnan|Yunnan|Mekong and Jinsha|CHN:Yunnan
sichuan-basin|Sichuan Basin|Yangtze|CHN:Sichuan%sichuan.E
chongqing|Chongqing and the Gorges|Yangtze|CHN:Chongqing
kham|Western Sichuan Plateau|Yalong and Dadu|CHN:Sichuan%sichuan.W
shaanxi|Shaanxi|Wei and Han|CHN:Shaanxi
gansu-ningxia|Gansu and Ningxia|Yellow River|CHN:Gansu,Ningxia
qinghai|Qinghai|Yellow River and Yangtze headwaters|CHN:Qinghai
tibetan-plateau|Tibetan Plateau|Yarlung Tsangpo|CHN:Xizang
dzungaria|Dzungaria and Ili|Ili and Irtysh|CHN:Xinjiang%xinjiang.N
tarim|Tarim Basin|Tarim|CHN:Xinjiang%xinjiang.S
ordos-hetao|Ordos and Hetao|Yellow River|CHN:Inner Mongol%innermongolia.W
hulunbuir-xiliao|Hulunbuir and Xiliao|Liao and Hailar|CHN:Inner Mongol%innermongolia.E
liaoning-jilin|Liaoning and Jilin|Liao and Songhua|CHN:Liaoning,Jilin
heilongjiang|Heilongjiang|Songhua and Amur|CHN:Heilongjiang
western-mongolia|Western Mongolia|Khovd and Zavkhan|MNG:Bayan-Ölgiy,Hovd,Uvs,Dzavhan,Govi-Altay
eastern-mongolia|Orkhon, Kherlen and Gobi|Selenge and Kherlen|MNG:*
# south-asia
helmand-hari|Helmand and Hari Rud|Helmand|AFG:Hilmand,Kandahar,Nimroz,Farah,Hirat,Ghor,Badghis,Uruzgan,Zabul
kabul-hindu-kush|Kabul, Hindu Kush and Northern Plains|Kabul and Amu Darya|AFG:*
balochistan|Balochistan|Hingol and dry rivers|PAK:Baluchistan
sindh|Sindh|Indus|PAK:Sind
southern-punjab|Lower Punjab|Indus|PAK:Punjab%pakpunjab.S
upper-punjab-doabs|Upper Punjab Doabs|Indus|PAK:Punjab%pakpunjab.N,F.C.T.
peshawar-swat|Peshawar and Swat|Kabul and Indus|PAK:K.P.,F.A.T.A.
jhelum-chenab|Jhelum and Chenab Valleys|Indus|PAK:Azad Kashmir;IND:Jammu and Kashmir
karakoram-ladakh|Karakoram and Ladakh|Indus|PAK:Northern Areas;IND:Ladakh;KAS
malwa-sutlej|Punjab Plains and Haryana|Sutlej and Yamuna|IND:Punjab,Chandigarh,Haryana,Delhi
western-himalaya|Western Himalaya|Ganges and Sutlej|IND:Himachal Pradesh,Uttarakhand
rajasthan|Rajasthan|Chambal and Luni|IND:Rajasthan
upper-doab|Upper Ganges and Rohilkhand|Ganges|IND:Uttar Pradesh%upwest.W
awadh|Awadh and Central Ganges|Ganges|IND:Uttar Pradesh%upwest.E%upeast.W
purvanchal|Purvanchal|Ganges|IND:Uttar Pradesh%upeast.E
north-bihar|North Bihar|Ganges|IND:Bihar%ganga.N
south-bihar|South Bihar|Ganges|IND:Bihar%ganga.S
chota-nagpur|Chota Nagpur|Damodar|IND:Jharkhand
west-bengal|West Bengal and Sikkim|Ganges|IND:West Bengal,Sikkim
nepal|Nepal|Ganges|NPL
brahmaputra-hills|Brahmaputra Valley and Eastern Himalaya|Brahmaputra|BTN;IND:Assam,Arunachal Pradesh,Meghalaya,Manipur,Mizoram,Nagaland,Tripura
north-bengal|Northern Bengal|Brahmaputra|BGD:Rajshahi,Rangpur
dhaka-padma|Dhaka and the Padma|Ganges and Brahmaputra|BGD:Dhaka
bengal-delta|Southern Bengal Delta|Ganges|BGD:Khulna,Barisal
meghna-chittagong|Meghna and Chittagong|Meghna|BGD:Chittagong,Sylhet
gujarat|Gujarat|Sabarmati and Mahi|IND:Gujarat,Dadra and Nagar Haveli and Daman and Diu
malwa-plateau|Malwa Plateau and Nimar|Narmada and Chambal|IND:Madhya Pradesh%malwa.W
bundelkhand-baghelkhand|Bundelkhand and Upper Narmada|Son and Narmada|IND:Madhya Pradesh%malwa.E
mahanadi|Mahanadi Basin|Mahanadi|IND:Odisha,Chhattisgarh
konkan|Mumbai and Konkan|Ulhas and west coast rivers|IND:Maharashtra%ghats.W,Goa
desh|Desh and Khandesh|Bhima and Tapi|IND:Maharashtra%ghats.E%marathwada.W
vidarbha|Vidarbha and Marathwada|Godavari|IND:Maharashtra%marathwada.E
telangana|Telangana|Godavari and Krishna|IND:Telangana
andhra|Andhra and Rayalaseema|Krishna and Godavari|IND:Andhra Pradesh
karnataka|Karnataka|Krishna and Kaveri|IND:Karnataka
kerala|Kerala and the Atolls|Periyar|IND:Kerala,Lakshadweep;MDV
tamil-nadu|Tamil Nadu|Kaveri|IND:Tamil Nadu,Puducherry,Andaman and Nicobar
sri-lanka|Sri Lanka|Mahaweli|LKA
# pacific-arc
tohoku-hokkaido|Tohoku and Hokkaido|Kitakami and Ishikari|JPN:@Tohoku,@Hokkaido
kanto|Kanto|Tone|JPN:@Kanto
chubu|Chubu|Shinano and Kiso|JPN:@Chubu
kansai-seto|Kansai and Seto Inland Sea|Yodo|JPN:@Kinki,@Chugoku,@Shikoku
kyushu-ryukyu|Kyushu and the Ryukyus|Chikugo|JPN:@Kyushu,@Okinawa,Nagasaki,Saga
northern-korea|Northern Korea|Taedong and Yalu|PRK
southern-korea|Southern Korea|Han and Nakdong|KOR:*
red-river|Red River and Northern Highlands|Red River|VNM:@Đông Bắc,@Tây Bắc,@Đồng Bằng Sông Hồng,@Ðông B?c,Đông Bắc,Đồng Bằng Sông Hồng
central-vietnam|Annamite Coast and Highlands|Ma and Annamite rivers|VNM:@Bắc Trung Bộ,@Nam Trung Bộ,@Tây Nguyên,Quàng Nam
mekong-delta|Mekong Delta and Dong Nai|Mekong|VNM:*
middle-mekong|Middle Mekong and Khorat Plateau|Mekong|THA:@Northeastern;LAO
chao-phraya|Chao Phraya Basin|Chao Phraya|THA:@Northern,@Central,@Western,@Eastern
cambodia|Cambodia and Tonle Sap|Mekong|KHM
irrawaddy-delta|Lower Irrawaddy|Irrawaddy|MMR:Ayeyarwady,Yangon,Bago,Rakhine,Mon,Kayin,Tanintharyi
upper-myanmar|Upper Irrawaddy and Shan Hills|Irrawaddy and Salween|MMR:*
malay-peninsula|Malay Peninsula|Pahang and Perak|MYS:*;SGP;THA:@Southern
borneo|Borneo|Kapuas and Mahakam|IDN:Kalimantan Barat,Kalimantan Selatan,Kalimantan Tengah,Kalimantan Timur;MYS:Sabah,Sarawak,Labuan;BRN
sumatra|Sumatra|Musi and Batang Hari|IDN:Jambi,Sumatera Selatan,Bengkulu,Lampung,Bangka-Belitung,Aceh,Sumatera Utara,Sumatera Barat,Riau,Kepulauan Riau
western-java|Western Java|Citarum|IDN:Banten,Jakarta Raya,Jawa Barat
central-java|Central Java|Serayu and Progo|IDN:Jawa Tengah,Yogyakarta
eastern-java-bali|Eastern Java and Bali|Brantas and Solo|IDN:Jawa Timur,Bali
sulawesi-timor|Sulawesi, Maluku and Timor|Island rivers|IDN:Gorontalo,Sulawesi Barat,Sulawesi Selatan,Sulawesi Tengah,Sulawesi Tenggara,Sulawesi Utara,Maluku,Maluku Utara,Nusa Tenggara Barat,Nusa Tenggara Timur;TLS
luzon|Luzon and Palawan|Cagayan and Pampanga|PHL:@National Capital Region,@CALABARZON (Region IV-A),@Bicol (Region V),@MIMAROPA (Region IV-B),@Ilocos (Region I),@Cagayan Valley (Region II),@Cordillera Administrative Region (CAR),@Central Luzon (Region III)
visayas|Visayas|Panay and Jalaur|PHL:@Eastern Visayas (Region VIII),@Central Visayas (Region VII),@Western Visayas (Region VI)
mindanao|Mindanao|Mindanao|PHL:*
western-new-guinea|Western New Guinea|Mamberamo and Digul|IDN:Papua,Papua Barat
melanesia|Eastern New Guinea and Melanesia|Sepik and Fly|PNG;SLB;VUT;NCL;FJI
northern-australia|Pilbara, Kimberley and Top End|Fitzroy and Victoria|AUS:Northern Territory,Western Australia%swan.N
south-west-australia|Swan and Wheatbelt|Swan and Avon|AUS:Western Australia%swan.S
queensland|Queensland|Burdekin and Fitzroy|AUS:Queensland
murray-darling|New South Wales|Murray and Darling|AUS:New South Wales,Australian Capital Territory,Jervis Bay Territory,Lord Howe Island;NFK
lower-murray|Lower Murray, Victoria and Tasmania|Murray|AUS:Victoria,Tasmania,South Australia
new-zealand|Aotearoa New Zealand|Waikato and Clutha|NZL:@North Island,@South Island,@Chatham Islands
polynesia|Polynesia|Island streams|TON;WSM;ASM;TUV;WLF;NIU;COK;PYF;PCN;NZL:Tokelau
micronesia|Micronesia|Island streams|FSM;GUM;MNP;PLW;MHL;KIR;NRU
# west-asia-north-africa
atlantic-sahara|Atlantic Sahara|Inland, dry|SAH;MAR:Laâyoune - Boujdour - Sakia El Hamra,Oued el Dahab
atlas-morocco|Atlas and Atlantic Morocco|Sebou and Oum Er-Rbia|MAR:*;ESP:Ceuta,Melilla
algerian-tell|Algerian Tell and High Plains|Chelif|DZA:Alger,Annaba,Aïn Defla,Aïn Témouchent,Blida,Bordj Bou Arréridj,Bouira,Boumerdès,Béjaïa,Chlef,Constantine,El Tarf,Guelma,Jijel,Mascara,Mila,Mostaganem,Médéa,Oran,Relizane,Sidi Bel Abbès,Skikda,Souk Ahras,Sétif,Tipaza,Tissemsilt,Tizi Ouzou,Tlemcen,Batna,Djelfa,El Bayadh,Khenchela,Laghouat,M'Sila,Naâma,Oum el Bouaghi,Saïda,Tiaret,Tébessa,Biskra
algerian-sahara|Algerian Sahara|Inland, dry|DZA:*
tunisia|Tunisia|Medjerda|TUN
tripolitania-cyrenaica|Tripolitania, Fezzan and Cyrenaica|Inland, dry|LBY:*
nile-delta|Nile Delta and Cairo|Nile|EGY:Ad Daqahliyah,Al Buhayrah,Al Gharbiyah,Al Iskandariyah,Al Minufiyah,Al Qahirah,Al Qalyubiyah,Ash Sharqiyah,Dumyat,Kafr ash Shaykh,Al Isma`iliyah,Bur Sa`id
upper-egypt|Upper Egypt|Nile|EGY:Al Fayyum,Al Jizah,Al Minya,Aswan,Asyut,Bani Suwayf,Luxor,Qina,Suhaj
egyptian-deserts|Egyptian Deserts and Sinai|Inland, dry|EGY:As Suways,Janub Sina',Shamal Sina',Al Bahr al Ahmar,Matruh,Al Wadi at Jadid
nubia-red-sea|Nubia and Red Sea Coast|Nile|SDN:Northern,River Nile,Red Sea,Kassala
gezira-khartoum|Khartoum and Gezira|Nile|SDN:Khartoum,Gezira,Sennar,White Nile,Blue Nile,Gedarif
darfur-kordofan|Darfur and Kordofan|Wadis of Lake Chad and the Nile|SDN:*
southern-levant|Southern Levant|Jordan|ISR;PSX;JOR
northern-levant|Northern Levant|Orontes and Litani|LBN;SYR:Damascus,Rif Dimashq,Quneitra,UNDOF,Dar`a,As Suwayda',Lattakia,Tartus,Hamah,Homs (Hims),Idlib,Aleppo
jazira-zab|Jazira, Upper Tigris and Zab|Euphrates and Tigris|SYR:*;IRQ:Ninawa,Al-Anbar,Arbil,As-Sulaymaniyah,Dihok,At-Ta'mim
cyprus|Cyprus|Pedieos|CYP;CYN;WSB;ESB;CNM
marmara|Marmara and Thrace|Sakarya and Meriç|TUR:Istanbul,Edirne,Kirklareli,Tekirdag,Çanakkale,Balikesir,Bursa,Yalova,Kocaeli,Sakarya,Bilecik
aegean-cilicia|Aegean Anatolia and Cilicia|Menderes and Seyhan|TUR:Izmir,Manisa,Aydin,Mugla,Denizli,Usak,Kütahya,Afyonkarahisar,Antalya,Isparta,Burdur,Mersin,Adana,Osmaniye,Hatay,K. Maras
central-anatolia|Central and Black Sea Anatolia|Kızılırmak|TUR:Ankara,Eskisehir,Konya,Karaman,Aksaray,Nigde,Nevsehir,Kirsehir,Kinkkale,Yozgat,Kayseri,Sivas,Çankiri,Zinguldak,Bartın,Karabük,Bolu,Düzce,Kastamonu,Sinop,Samsun,Ordu,Giresun,Trabzon,Rize,Artvin,Gümüshane,Bayburt,Amasya,Tokat,Çorum
eastern-anatolia|Upper Euphrates and Tigris|Euphrates and Tigris|TUR:*
mesopotamia|Lower Mesopotamia|Tigris and Euphrates|IRQ:*
hejaz-asir|Hejaz and Asir|Inland, dry|SAU:Makkah,Al Madinah,Tabuk,Al Bahah,`Asir,Jizan,Najran
najd|Najd and Northern Arabia|Inland, dry|SAU:Ar Riyad,Al Quassim,Ha'il,Al Jawf,Al Hudud ash Shamaliyah
gulf-oman|Gulf Coast and Oman|Inland, dry|SAU:Ash Sharqiyah;KWT;BHR;QAT;ARE;OMN
yemen|Yemen|Wadi Hadhramaut|YEM
caspian-aras|Southern Caspian and Aras|Sefid Rud and Aras|IRN:Gilan,Mazandaran,Golestan,Ardebil,East Azarbaijan,West Azarbaijan,Zanjan,Kordestan
tehran-plateau|Tehran and Central Plateau|Zayandeh and Namak|IRN:Tehran,Alborz,Qazvin,Qom,Markazi,Semnan,Esfahan,Hamadan,Yazd
zagros-khuzestan|Zagros and Khuzestan|Karun|IRN:Khuzestan,Lorestan,Ilam,Kermanshah,Chahar Mahall and Bakhtiari,Kohgiluyeh and Buyer Ahmad
fars-hormozgan|Fars and Hormozgan|Mand|IRN:Fars,Bushehr,Hormozgan
khorasan-sistan|Khorasan, Kerman and Sistan|Helmand and dry rivers|IRN:Razavi Khorasan,North Khorasan,South Khorasan,Kerman,Sistan and Baluchestan
# west-central-africa
senegal-gambia|Senegal and Gambia|Senegal and Gambia|SEN;GMB;GNB;CPV
upper-guinea|Upper Guinea and Pepper Coast|Upper Niger and Saint Paul|GIN;SLE;LBR
ivory-coast|Côte d'Ivoire|Bandama|CIV
inner-niger-delta|Inner Niger Delta and Upper Niger|Niger|MLI:Bamako,Kayes,Koulikoro,Sikasso,Ségou,Mopti
western-sahel|Mauritania and Malian Sahara|Senegal and Niger|MLI:*;MRT
upper-volta|Upper Volta Basin|Volta|BFA;GHA:Northern,Upper East,Upper West
ghana-south|Southern Ghana|Volta|GHA:*
togo-benin|Togo and Benin|Mono and Ouémé|TGO;BEN
niger-valley-hausa|Niger Valley and Southern Niger|Niger|NER:Dosso,Niamey,Tillabéri,Tahoua,Maradi,Zinder
hausa-plains-west|Sokoto Basin|Sokoto|NGA:Sokoto,Kebbi,Zamfara,Katsina
kano-plains|Kano Plains and Jos|Hadejia|NGA:Kano,Jigawa,Kaduna,Bauchi,Plateau,Gombe
borno-chad|Borno and Upper Benue|Lake Chad and Benue|NGA:Borno,Yobe,Adamawa,Taraba
nigerian-middle-belt|Niger and Benue Confluence|Niger and Benue|NGA:Niger,Kwara,Kogi,Benue,Nassarawa,Federal Capital Territory
lagos-yoruba-lands|Lagos and the South-West|Ogun and Osun|NGA:Lagos,Ogun,Oyo,Osun,Ondo,Ekiti
niger-delta|Niger Delta and Cross River|Niger|NGA:*
southern-cameroon|Southern Cameroon|Sanaga|CMR:*
chari-benue|Chari, Logone and Upper Benue|Chari|TCD:*;CMR:Adamaoua,Nord,Extrême-Nord
central-sahara|Aïr, Tibesti and Lake Chad|Lake Chad|TCD:Tibesti,Borkou,Ennedi,Kanem,Barh El Gazel,Batha,Wadi Fira;NER:*
ubangi-shari|Ubangi and Shari|Ubangi|CAF
ogooue-sangha|Ogooué and Sangha|Ogooué and Congo|GAB;GNQ;STP;COG
lower-congo|Lower Congo and Kinshasa|Congo|COD:Kinshasa City,Bas-Congo;AGO:Cabinda
congo-cuvette|Congo Cuvette|Congo|COD:Équateur
tshopo-uele|Tshopo, Ituri and Uele|Congo|COD:Orientale
kivu-maniema|Kivu and Maniema|Congo|COD:Nord-Kivu,Sud-Kivu,Maniema
kasai|Kasai and Kwango|Kasai|COD:Kasaï-Occidental,Kasaï-Oriental,Bandundu
katanga|Katanga|Lualaba|COD:Katanga
# eastern-southern-africa
eritrea-djibouti|Eritrea, Afar and Djibouti|Awash and Barka|ERI;DJI;ETH:Afar
blue-nile-highlands|Blue Nile Highlands|Blue Nile|ETH:Amhara,Tigray
western-ethiopia|Addis Ababa and Western Ethiopia|Blue Nile and Baro|ETH:Oromiya%rift.W,Addis Ababa,Benshangul-Gumaz,Gambela Peoples
omo-rift-lakes|Omo and Rift Lakes|Omo|ETH:Southern Nations, Nationalities and Peoples
eastern-ethiopia|Bale, Harar and Ogaden|Shebelle and Jubba|ETH:Oromiya%rift.E,Somali,Dire Dawa,Harari People
somali-lands|Somali Coast, Jubba and Shebelle|Jubba and Shebelle|SOM:*;SOL
south-sudan|White Nile and Sudd|White Nile|SDS
northern-kenya|Turkana and Northern Kenya|Lake Turkana and Tana|KEN:Rift Valley%kenya.N,Eastern%kenya.N,North-Eastern
southern-kenya|Kenya Highlands and Coast|Tana and Athi|KEN:Rift Valley%kenya.S,Eastern%kenya.S,*
uganda|Uganda|White Nile|UGA:*
rwanda-burundi|Rwanda and Burundi|Kagera|RWA;BDI
victoria-tanganyika|Victoria and Tanganyika Shores|Lakes Victoria and Tanganyika|TZA:Mwanza,Geita,Kagera,Mara,Simiyu,Shinyanga,Kigoma,Tabora,Katavi,Rukwa,Mbeya,Singida
swahili-coast|Swahili Coast and Rufiji|Rufiji|TZA:*
northern-angola|Luanda and Kwanza|Cuanza|AGO:Bengo,Cuanza Norte,Cuanza Sul,Luanda,Malanje,Uíge,Zaire
angola-plateau|Angolan Plateau and Moxico|Zambezi and Cunene|AGO:*
zambezi-copperbelt|Copperbelt, Upper Zambezi and Luangwa|Zambezi|ZMB:*
malawi|Lake Malawi and Shire|Shire|MWI
northern-mozambique|Northern Mozambique|Ruvuma and Lúrio|MOZ:Cabo Delgado,Nampula,Niassa
lower-zambezi|Lower Zambezi|Zambezi|MOZ:Tete,Zambezia,Sofala,Manica
southern-mozambique|Southern Mozambique and Eswatini|Limpopo|MOZ:*;SWZ
zimbabwe|Zimbabwe|Zambezi and Save|ZWE
kalahari-okavango|Botswana and Okavango|Okavango|BWA
namib|Namibia|Orange and Cunene|NAM;SHN
highveld|Highveld and Limpopo|Vaal and Limpopo|ZAF:Gauteng,Mpumalanga,North West,Limpopo
orange-basin|Orange Basin and Lesotho|Orange|ZAF:Free State,Northern Cape;LSO
natal|KwaZulu-Natal|Tugela|ZAF:KwaZulu-Natal
cape|Western and Eastern Cape|Berg and Great Fish|ZAF:Western Cape,Eastern Cape
madagascar|Madagascar|Betsiboka and Mangoky|MDG:*
indian-ocean-isles|Indian Ocean Islands|Island streams|COM;MUS;SYC;FRA:La Réunion,Mayotte;IOT
# latin-america-caribbean
northern-mexico|Northern Mexico|Rio Grande and Yaqui|MEX:Chihuahua,Coahuila,Durango,Nuevo León,Tamaulipas,Baja California,Baja California Sur,Sonora,Sinaloa
bajio-jalisco|Bajío and Jalisco|Lerma|MEX:*
valley-of-mexico|Valley of Mexico and Puebla|Balsas and Pánuco|MEX:Distrito Federal,México,Hidalgo,Tlaxcala,Puebla,Morelos
southern-mexico|Southern Mexico|Balsas and Papaloapan|MEX:Guerrero,Oaxaca,Veracruz
usumacinta-yucatan|Usumacinta and Yucatán|Usumacinta|MEX:Chiapas,Tabasco,Campeche,Yucatán,Quintana Roo
central-america|Central America|Usumacinta, Lempa and San Juan|HND;SLV;NIC;GTM;BLZ;CRI;PAN
cuba-jamaica|Cuba, Jamaica and the Bahamas|Cauto|CUB;JAM;CYM;USG;BHS;TCA
hispaniola|Hispaniola|Artibonite|HTI;DOM
lesser-antilles|Puerto Rico and Lesser Antilles|Island streams|PRI;VIR;VGB;AIA;ATG;KNA;MSR;DMA;LCA;VCT;BRB;GRD;TTO;BLM;MAF;SXM;ABW;CUW;NLD:Bonaire,Saba,St. Eustatius;FRA:@Guadeloupe,@Martinique
magdalena-caribbean|Caribbean Colombia|Magdalena|COL:Atlántico,Bolívar,Cesar,Córdoba,La Guajira,Magdalena,Sucre,San Andrés y Providencia,Norte de Santander
colombian-andes|Colombian Andes|Magdalena and Cauca|COL:Antioquia,Bogota,Boyacá,Caldas,Cauca,Chocó,Cundinamarca,Huila,Nariño,Quindío,Risaralda,Santander,Tolima,Valle del Cauca
venezuelan-coast|Venezuelan Coast and Andes|Lake Maracaibo|VEN:Aragua,Carabobo,Distrito Capital,Falcón,Lara,Miranda,Mérida,Nueva Esparta,Sucre,Trujillo,Táchira,Vargas,Yaracuy,Zulia,Dependencias Federales
orinoco|Orinoco and Eastern Llanos|Orinoco|VEN:Amazonas,Anzoátegui,Apure,Barinas,Bolívar,Cojedes,Delta Amacuro,Guárico,Monagas,Portuguesa;COL:Amazonas,Arauca,Caquetá,Casanare,Guainía,Guaviare,Meta,Putumayo,Vaupés,Vichada
guianas|Guianas|Essequibo and Maroni|GUY;SUR;FRA:@Guyane française
ecuador|Ecuador|Guayas and Napo|ECU
peru-coast|Peruvian Coast|Rímac and Santa|PER:Arequipa,Callao,Ica,La Libertad,Lambayeque,Lima,Lima Province,Moquegua,Piura,Tacna,Tumbes,Áncash
peru-andes|Peruvian Andes|Mantaro and Urubamba|PER:Apurímac,Ayacucho,Cajamarca,Cusco,Huancavelica,Huánuco,Junín,Pasco,Puno
bolivia|Bolivian Andes and Lowlands|Mamoré|BOL:*
western-amazon|Western Amazon|Amazon|BRA:Amazonas,Acre,Roraima;PER:Amazonas,Loreto,Madre de Dios,San Martín,Ucayali
rondonia-mato-grosso|Mato Grosso and Rondônia|Madeira and Xingu|BRA:Mato Grosso,Rondônia
lower-amazon|Lower Amazon|Amazon|BRA:Pará,Amapá
maranhao-tocantins|Tocantins and Maranhão|Tocantins|BRA:Maranhão,Tocantins,Piauí
sertao|Northeast Sertão and Coast|São Francisco|BRA:Ceará,Rio Grande do Norte,Paraíba,Pernambuco,Alagoas,Sergipe
bahia|Bahia|São Francisco|BRA:Bahia
cerrado|Central Cerrado|Paranaíba and Paraguay|BRA:Goiás,Distrito Federal,Mato Grosso do Sul
minas-rio|Minas Gerais and the South-East Coast|São Francisco and Paraíba do Sul|BRA:Minas Gerais,Rio de Janeiro,Espírito Santo
sao-paulo|São Paulo|Tietê|BRA:São Paulo
southern-brazil|Southern Brazil|Uruguay and Iguaçu|BRA:Paraná,Santa Catarina,Rio Grande do Sul
gran-chaco|Gran Chaco and Paraguay|Paraguay and Bermejo|ARG:Chaco,Formosa,Santiago del Estero,Salta,Jujuy,Tucumán,Catamarca;PRY
uruguay-parana|Uruguay and Lower Paraná|Paraná and Uruguay|URY;ARG:Entre Ríos,Corrientes,Misiones,Santa Fe
pampas|Pampas and Río de la Plata|Río de la Plata|ARG:Buenos Aires,Ciudad de Buenos Aires,La Pampa
cuyo-cordoba|Córdoba and Cuyo|Desaguadero|ARG:Córdoba,Mendoza,San Juan,San Luis,La Rioja
patagonia|Patagonia and South Atlantic Isles|Negro and Chubut|ARG:*;FLK;CHL:Aisén del General Carlos Ibáñez del Campo,Magallanes y Antártica Chilena
atacama|Atacama|Loa|CHL:Antofagasta,Arica y Parinacota,Atacama,Tarapacá,Coquimbo
central-chile|Central Chile|Maipo and Biobío|CHL:*
'''

# Lines that cut a unit too large for one region, (longitude, latitude). They follow a river, a crest or a dry
# belt by eye, and are guesses. Between the points the line is roughened, so that no border is ruled.
CUTS = {
    'ontario': [(-78.6, 46.3), (-81, 46.25), (-84.9, 46.7)],
    'quebec': [(-80.2, 48.9), (-76, 49.1), (-72, 49.5), (-68, 50.4), (-64, 51.2), (-58, 52.1), (-56, 52.1)],
    'texas': [(-99.6, 35.4), (-99.3, 33.0), (-99.0, 31.0), (-100.4, 28.2)],
    'california': [(-122.5, 35.7), (-120.6, 35.1), (-119, 34.85), (-118, 35.5), (-116.2, 36.0), (-114, 36.2)],
    'yenisei': [(83, 59.4), (90, 59.2), (96, 59.6), (103, 59.0), (108, 59.0)],
    'jiangsu': [(117.4, 32.3), (118.6, 32.2), (119.2, 32.25), (120.0, 31.98), (120.8, 31.85), (122.4, 31.6)],
    'pearl': [(111.6, 21.0), (111.9, 22.4), (112.5, 23.4), (113.6, 23.9), (114.7, 23.6), (115.3, 22.2)],
    'sichuan': [(104.6, 34.6), (103.6, 32.3), (102.9, 31.0), (102.7, 30.0), (102.6, 28.9), (102.2, 27.4), (101.4, 25.7)],
    'xinjiang': [(79.0, 42.4), (82, 42.6), (85, 43.0), (88, 43.2), (90, 43.3), (93, 43.2), (97.5, 43.3)],
    'innermongolia': [(115.0, 46.4), (116.3, 44.2), (116.9, 42.9), (116.9, 41.2)],
    'pakpunjab': [(69.0, 31.9), (71.8, 31.2), (73.0, 30.9), (75.0, 30.6)],
    'upwest': [(80.9, 29.4), (80.1, 28.1), (79.9, 27.2), (79.3, 26.6), (78.4, 25.8)],
    'upeast': [(82.0, 28.6), (82.3, 27.2), (82.2, 26.4), (81.6, 25.6), (81.7, 24.4)],
    'ganga': [(83.0, 25.4), (84.0, 25.6), (85.1, 25.65), (86.5, 25.4), (87.1, 25.3), (87.7, 25.3), (88.9, 25.2)],
    'malwa': [(79.0, 27.2), (78.6, 25.6), (78.3, 24.6), (78.4, 23.2), (78.1, 22.4), (78.1, 21.0)],
    'ghats': [(73.4, 20.9), (73.65, 19.9), (73.6, 19.2), (73.4, 18.6), (73.65, 17.8), (73.9, 16.9), (74.2, 15.4)],
    'marathwada': [(75.9, 22.0), (75.8, 20.6), (75.0, 20.1), (74.9, 19.6), (75.4, 18.6), (75.8, 18.0), (76.2, 17.2)],
    'swan': [(112.0, -26.8), (119, -27.4), (130, -28.6)],
    'rift': [(40.4, 10.9), (39.2, 8.8), (38.7, 8.1), (38.3, 7.0), (38.0, 4.0)],
    'kenya': [(33.4, 1.8), (35.5, 1.3), (36.6, 1.0), (38.0, 0.7), (40.6, 0.3)],
}
# The part of a cut unit's people on each side. No source: rough shares from memory of the censuses.
SHARES = {
    'CAN:Ontario%ontario.N': .06, 'CAN:Québec%quebec.N': .03, 'USA:Texas%texas.W': .17, 'USA:California%california.N': .42,
    'RUS:Krasnoyarsk%yenisei.N': .07, 'CHN:Jiangsu%jiangsu.N': .55, 'CHN:Guangdong%pearl.S': .61, 'CHN:Sichuan%sichuan.W': .07,
    'CHN:Xinjiang%xinjiang.N': .47, 'CHN:Inner Mongol%innermongolia.E': .46, 'PAK:Punjab%pakpunjab.S': .40,
    'IND:Uttar Pradesh%upwest.W': .36, 'IND:Uttar Pradesh%upwest.E%upeast.W': .26, 'IND:Uttar Pradesh%upeast.E': .38, 'IND:Bihar%ganga.N': .63,
    'IND:Madhya Pradesh%malwa.W': .52, 'IND:Maharashtra%ghats.W': .27, 'IND:Maharashtra%ghats.E%marathwada.W': .37, 'IND:Maharashtra%marathwada.E': .36,
    'AUS:Western Australia%swan.N': .06, 'ETH:Oromiya%rift.W': .55, 'KEN:Rift Valley%kenya.N': .15, 'KEN:Eastern%kenya.N': .10,
}
# Millions, where Wikidata has none, or has the city of the same name and not the unit. No source: from memory of
# the censuses, so whatever leans on them is marked as a guess.
FIGURES = {
    'BGD': {'Rangpur': 15.8, 'Rajshahi': 18.5, 'Khulna': 15.7},
    'COD': {'Équateur': 8.5, 'Katanga': 12, 'Kasaï-Occidental': 6.5, 'Kasaï-Oriental': 7.5, 'Bandundu': 8.5},
    'MAR': {'Grand Casablanca': 4, 'Tanger - Tétouan': 3.2, 'Meknès - Tafilalet': 2.3, 'Souss - Massa - Draâ': 3.6, 'Taza - Al Hoceima - Taounate': 1.9, 'Doukkala - Abda': 2.1,
            'Fès - Boulemane': 1.8, 'Tadla - Azilal': 1.6, 'Guelmim - Es-Semara': .5, 'Laâyoune - Boujdour - Sakia El Hamra': .35},
    'GHA': {'Ashanti': 5.4, 'Northern': 2.9, 'Upper West': .8, 'Brong Ahafo': 2.7, 'Western': 2.9, 'Central': 2.4, 'Eastern': 2.9},
    'ITA': {'Napoli': 3.1, 'Turin': 2.3, 'Firenze': 1}, 'UZB': {'Sirdaryo': .85, 'Surkhandarya': 2.6}, 'SYR': {'UNDOF': .001},
}
# Nobody lives here all the year, or only a garrison or a station does. The Congress holds these with the high seas.
EMPTY = {'ATA', 'ATF', 'HMD', 'SGS', 'IOA', 'CLP', 'CSI', 'PGA', 'UMI', 'SCR', 'BJN', 'SER', 'SPI', 'BRI', 'ATC'}
EMPTY_UNITS = {('CHN', 'Paracel Islands'), ('NOR', 'Bouvet Island'), ('AUS', 'Macquarie Island'), ('NZL', 'Antipodes Islands'), ('NZL', 'Auckland Islands'),
               ('NZL', 'Campbell Islands'), ('NZL', 'Kermadec Islands'), ('NZL', 'The Snares'), ('NZL', 'Three Kings Islands')}

def people(folder):
    """Fetches the people of first-level units from Wikidata (CC0), every dated figure of each."""
    import urllib.parse, urllib.request
    units = json.load(open(f'{folder}/ne_10m_admin_1_states_provinces.json'))['features']
    ids = sorted({f['properties']['wikidataid'] for f in units if f['properties'].get('wikidataid')})
    out = {}
    for i in range(0, len(ids), 300):
        q = 'SELECT ?u ?p ?d WHERE { VALUES ?u {%s} ?u p:P1082 ?s. ?s ps:P1082 ?p; wikibase:rank ?r. FILTER(?r != wikibase:DeprecatedRank) OPTIONAL { ?s pq:P585 ?d } }' % ' '.join('wd:' + x for x in ids[i:i + 300])
        ask = urllib.request.Request('https://query.wikidata.org/sparql', data=urllib.parse.urlencode({'query': q}).encode(), headers={'Accept': 'application/sparql-results+json', 'User-Agent': 'higher-phase-map-bake/1.0'})
        for b in json.load(urllib.request.urlopen(ask, timeout=90))['results']['bindings']:
            out.setdefault(b['u']['value'].rsplit('/', 1)[1], {'p': []})['p'].append([b.get('d', {}).get('value', '')[:4], float(b['p']['value'])])
        time.sleep(1)
    json.dump(out, open(f'{folder}/wikidata_people.json', 'w'))

if len(sys.argv) > 2 and sys.argv[1] == '--people': people(sys.argv[2]); sys.exit()

import numpy as np, shapely, tifffile
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box, shape
from shapely.ops import unary_union

IN = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'render', 'planet')
RAD = math.pi / 180
CELL = 3            # degrees; src/render/planet/planet.ts knows the same number
ISLE = 0.004        # square degrees; a smaller island is dropped unless its unit has no larger one
SPECK = 0.03        # square degrees; a lone island smaller than this is drawn a little larger
EASE = 0.064        # degrees; how far an outline may be eased
load = lambda name: json.load(open(f'{IN}/{name}.json'))['features']
parts = lambda g: [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and not p.is_empty] if g.geom_type != 'GeometryCollection' else [q for p in g.geoms for q in parts(p)]
def km2(g): return sum(abs(p.area) * math.cos(p.centroid.y * RAD) * 111.32 ** 2 for p in parts(g))

# ---- units and the table
countries = {}
for f in load('ne_10m_admin_0_countries'):
    p = f['properties']; countries[p['ADM0_A3']] = {'people': max(0, p['POP_EST']) / 1e6, 'year': p['POP_YEAR'], 'shape': f['geometry'], 'name': p['NAME']}
figures = json.load(open(f'{IN}/wikidata_people.json'))
units = []
for f in load('ne_10m_admin_1_states_provinces'):
    p = f['properties']
    if p['adm0_a3'] in EMPTY or (p['adm0_a3'], p['name']) in EMPTY_UNITS: continue
    units.append({'c': p['adm0_a3'], 'name': p['name'] or '', 'group': p.get('region') or '', 'q': p.get('wikidataid'), 'shape': shapely.make_valid(shape(f['geometry']))})
for c, name in (('CNM', 'buffer zone'),):  # a country without units
    units.append({'c': c, 'name': name, 'group': '', 'q': None, 'shape': shapely.make_valid(shape(countries[c]['shape']))})
by_country = collections.defaultdict(list)
for u in units: by_country[u['c']].append(u)

def side(name, compass):
    """One side of a cut as a large polygon."""
    pts, rough = CUTS[name], np.random.default_rng(sum(map(ord, name)))
    for swing in (.16, .08, .04, .02):
        out = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            d = (b[0] - a[0], b[1] - a[1]); k = rough.uniform(-swing, swing)
            out += [((a[0] + b[0]) / 2 - d[1] * k, (a[1] + b[1]) / 2 + d[0] * k), b]
        pts = out
    # Beyond its ends the line runs straight on, so that the two sides leave nothing out.
    (x0, y0), (x1, y1) = pts[0], pts[-1]
    if compass in 'NS': k = 60 if x1 > x0 else -60; pts = [(x0 - k, y0)] + pts + [(x1 + k, y1)]
    else: k = 60 if y1 > y0 else -60; pts = [(x0, y0 - k)] + pts + [(x1, y1 + k)]
    way = {'N': (0, 40), 'S': (0, -40), 'E': (40, 0), 'W': (-40, 0)}[compass]
    return shapely.make_valid(Polygon(pts + [(pts[-1][0] + way[0], pts[-1][1] + way[1]), (pts[0][0] + way[0], pts[0][1] + way[1])]))

regions, taken, rest, missing = [], {}, [], []
def names_of(text):
    """Splits at commas, but a name of a unit may hold one."""
    text = text.replace('Southern Nations, Nationalities and Peoples', 'SNNP').replace('Rhondda, Cynon, Taff', 'RCT')
    return [{'SNNP': 'Southern Nations, Nationalities and Peoples'}.get(t, t) for t in text.split(',')]
for line in TABLE.strip().split('\n'):
    if line.startswith('#'): continue
    id_, name, basin, what = line.split('|')
    r = {'id': id_, 'name': name, 'basin': basin, 'pieces': []}; regions.append(r)
    for sel in what.split(';'):
        c, _, inner = sel.partition(':')
        assert by_country[c], sel
        if inner in ('', '*'): rest.append((r, c, inner)); continue
        for word in names_of(inner):
            name_, *cuts = word.split('%')
            if name_ == '*': rest.append((r, c, '*')); continue
            found = [u for u in by_country[c] if (u['group'] == name_[1:] if name_[0] == '@' else u['name'] == name_)]
            if not found: missing.append(f'{id_}: nothing is called {c}:{word}')
            for u in found:
                key = id(u)
                if not cuts and key in taken:
                    if taken[key] is not r and name_[0] != '@' and len(found) == 1: missing.append(f'{word} twice: {id_} and {taken[key]["id"]}')
                    continue
                shape_, share = u['shape'], 1
                for cut in cuts: shape_ = shape_.intersection(side(*cut.split('.')))
                if cuts:
                    full = f'{c}:{word}'
                    if full in SHARES: share = SHARES[full]
                    else: share = 1 - sum(v for k, v in SHARES.items() if k.startswith(f'{c}:{name_}%'))
                taken[key] = r; r['pieces'].append((u, shape_, share, bool(cuts)))
for u in units:  # both sides of every cut have to be somewhere
    own = [p for r in regions for p in r['pieces'] if p[0] is u]
    if own and own[0][3] and (abs(sum(p[2] for p in own) - 1) > .01 or sum(p[1].area for p in own) < u['shape'].area * .999): missing.append(f"{u['c']}:{u['name']} is cut, and a part of it is in no region")
assert not missing, '\n'.join(missing)
for r, c, _ in rest:
    for u in by_country[c]:
        if id(u) in taken or not u['name']: continue
        taken[id(u)] = r; r['pieces'].append((u, u['shape'], 1, False))
for u in units:  # small isles without a name go to the nearest region of the same country, or to any
    if id(u) in taken: continue
    r = min((r for r in regions if any(p[0]['c'] == u['c'] for p in r['pieces'])), key=lambda r: min(p[1].distance(u['shape']) for p in r['pieces'] if p[0]['c'] == u['c']), default=None)
    print('  left over:', u['c'], u['name'] or '(no name)', '->', r and r['id'])
    if r: r['pieces'].append((u, u['shape'], 1, False)); taken[id(u)] = r

# ---- people: the total of a country from Natural Earth, shared among its units as Wikidata has them
def figure(u):
    got = figures.get(u['q'] or '', {}).get('p', [])
    dated = [(abs(int(y) - 2019), v) for y, v in got if y.isdigit()]
    return min(dated)[1] / 1e6 if dated else max((v for _, v in got), default=0) / 1e6
for c, own in by_country.items():
    seen = collections.Counter(u['q'] for u in own if u['q'])
    for u in own: u['km2'] = km2(u['shape']); u['raw'] = figure(u) / max(1, seen[u['q']]) if u['q'] else 0
    known = [u for u in own if u['raw'] > 0 and u['name'] not in FIGURES.get(c, {})]
    for u in own:
        u['known'] = u in known
        if not u['known']: u['raw'] = FIGURES.get(c, {}).get(u['name'], 0 if u['name'] else 1e-6)
    dense = sum(u['raw'] for u in known) / max(1, sum(u['km2'] for u in known))
    want = countries[c]['people'] if c in countries else 0
    # Units without a figure share what the others leave of the country, by their size.
    blank = [u for u in own if not u['raw'] > 0]; left = max(0, want - sum(u['raw'] for u in own)); size = sum(u['km2'] for u in blank)
    for u in blank: u['raw'] = max((dense or 1) * u['km2'] * .2, left * u['km2'] / max(size, 1e-9))
    if blank and len({taken.get(id(u), {}).get('id') for u in own}) > 1: print(f'  {c}: no figure for', ', '.join(f"{u['name']} (given {u['raw']:.2f} m)" for u in blank))
    total = sum(u['raw'] for u in own)
    if known and want > 1 and not .8 < total / want < 1.25: print(f'  units of {c} add up to {total:.1f}, Natural Earth has {want:.1f}')
    for u in own: u['people'] = u['raw'] / total * want
for r in regions:
    ps = r['pieces']; r['people'] = sum(u['people'] * s for u, _, s, _ in ps)
    guessed = sum(u['people'] * s for u, _, s, cut in ps if cut or not u['known'])
    mine = collections.Counter(u['c'] for u, *_ in ps)
    whole = all(n == len(by_country[c]) for c, n in mine.items()) and not any(cut for *_, cut in ps)
    r['how'] = 'country' if whole else 'guess' if guessed > .1 * r['people'] else 'share'
    r['year'] = min(countries[c]['year'] for c in mine if c in countries and countries[c]['people'] > .5) if any(countries[c]['people'] > .5 for c in mine if c in countries) else 2019
print(f'{len(regions)} regions, {sum(r["people"] for r in regions):.0f} m people, countries {sum(c["people"] for c in countries.values()):.0f} m')

# ---- outlines
lakes = [shapely.make_valid(shape(f['geometry'])) for f in load('ne_10m_lakes')]
lakes = unary_union([l for l in lakes if km2(l) > 1800])
print('large lakes', len(parts(lakes)))
for r in regions:
    keep = []
    for u, g, _, _ in r['pieces']:
        ps = sorted(parts(g), key=lambda p: -p.area)
        keep += [p for i, p in enumerate(ps) if i == 0 or p.area > ISLE]
    g = shapely.make_valid(shapely.union_all([shapely.set_precision(p, 1e-4) for p in keep], grid_size=1e-4))
    r['shape'] = shapely.set_precision(shapely.difference(g, lakes, grid_size=1e-4), 1e-4)
tree = shapely.STRtree([r['shape'] for r in regions])
a, b = tree.query([r['shape'] for r in regions], predicate='overlaps')
for i, j in zip(a, b):  # where two units of the source overlap, the first in the table has it
    if i < j: regions[j]['shape'] = shapely.difference(regions[j]['shape'], regions[i]['shape'], grid_size=1e-4)
whole = [MultiPolygon(parts(r['shape'])) for r in regions]
whole = [MultiPolygon(parts(g)) for g in shapely.coverage_clean(whole, gap_width=.02)]
print('outline is whole:', shapely.coverage_is_valid(whole))
eased = shapely.coverage_simplify(whole, EASE)
for r, g in zip(regions, eased):
    ps = parts(g); out = []
    for p in ps:
        if p.area < SPECK:
            grown = p.buffer((math.sqrt(SPECK) - math.sqrt(p.area)) / 2 + .03, quad_segs=2).simplify(.02)
            near = tree.query(p, predicate='dwithin', distance=.3)
            if len([k for k in near if regions[k] is not r]) == 0 and all(q is p or q.distance(p) > .3 for q in ps): p = grown
        out.append(p)
    r['shape'] = MultiPolygon(out)

# ---- steps of a 65535th of the way round
def step(x, y): return (min(65535, max(0, round((x + 180) / 360 * 65535))), round((y + 90) / 180 * 65535))
def back(p): return (p[0] / 65535 * 360 - 180, p[1] / 65535 * 180 - 90)
def dense_ring(ring):
    """The ring in whole steps, with long runs cut to a degree in the same places from either side."""
    q = [step(x, y) for x, y in ring.coords]; out = []
    for a, b in zip(q, q[1:]):
        if a == b: continue
        lo, hi = min(a, b), max(a, b); n = max(1, math.ceil(math.hypot((a[0] - b[0]) / 182, (a[1] - b[1]) / 364)))
        mid = [(round(lo[0] + (hi[0] - lo[0]) * k / n), round(lo[1] + (hi[1] - lo[1]) * k / n)) for k in range(1, n)]
        out += [a] + (mid if a == lo else mid[::-1])
    return out
rings, owner = [], collections.defaultdict(list)
for i, r in enumerate(regions):
    polys = []
    for p in parts(r['shape']):
        p = shapely.geometry.polygon.orient(p, 1); own = [dense_ring(p.exterior)] + [dense_ring(h) for h in p.interiors]
        if len(own[0]) < 3: continue
        polys.append([q for q in own if len(q) > 2])
        for q in polys[-1]:
            rings.append((i, q))
            for a, b in zip(q, q[1:] + q[:1]): owner[(a, b)].append(i)
    r['polys'] = polys
print('edges with two owners on one side:', sum(len(v) > 1 for v in owner.values()))
SEA, LAKE, SEAM = 65535, 65534, 65533
shore = shapely.prepared.prep(lakes.buffer(.1))
# Water shut in by land is a lake, but for the seas whose straits are narrower than the outline can show.
INNER_SEAS = [Point(*c) for c in ((34, 43), (36.6, 46), (28.1, 40.75), (19.5, 58), (20, 62), (52, 27), (38, 20), (15, 43), (-76.3, 38), (133, 34.3))]
shut = []
for p in parts(shapely.union_all([r['shape'] for r in regions])):
    for h in p.interiors:
        g = Polygon(h)
        if not any(g.contains(c) for c in INNER_SEAS):
            shut.append(g)
            if g.area > .02 and not g.intersects(lakes): print(f'  a hole that is no lake: {g.area:.3f} square degrees at', [round(c, 1) for c in g.representative_point().coords[0]])
shut = shapely.prepared.prep(unary_union(shut).buffer(.02))
def beyond(a, b):
    o = owner.get((b, a))
    if o: return o[0]
    if a[0] == b[0] and a[0] in (0, 65535): return SEAM
    (x0, y0), (x1, y1) = back(a), back(b)
    m = Point((x0 + x1) / 2, (y0 + y1) / 2)
    return LAKE if shore.contains(m) or shut.contains(m) else SEA
arcs, length = [], collections.Counter()
for i, q in rings:
    e = [beyond(a, b) for a, b in zip(q, q[1:] + q[:1])]; n = len(q)
    start = next((k for k in range(n) if e[k] != e[k - 1]), 0); k = 0
    while k < n:
        other, run = e[(start + k) % n], [q[(start + k) % n]]
        while k < n and e[(start + k) % n] == other: k += 1; run.append(q[(start + k) % n])
        for a, b in zip(run, run[1:]):
            y = back(a)[1]; length[(i, other)] += math.hypot((a[0] - b[0]) / 65535 * 360 * math.cos(y * RAD), (a[1] - b[1]) / 65535 * 180) * 111
        if other != SEAM and (other >= SEAM or i < other): arcs.append((i, other, run))
for i, r in enumerate(regions):
    r['near'] = sorted({j for (k, j), l in length.items() if k == i and j < SEAM and l > 3})
    r['sea'] = length[(i, SEA)] > 5
for i, r in enumerate(regions):
    for j in r['near']:
        if i not in regions[j]['near']: regions[j]['near'].append(i); regions[j]['near'].sort()

# ---- faces: each region is cut at every third degree, so that small triangles follow the ball
grid = collections.defaultdict(list)
def face(i, g):
    x0, y0, x1, y1 = g.bounds
    for cx in range(int((x0 + 180) // CELL), int((x1 + 180 - 1e-9) // CELL) + 1):
        for cy in range(int((y0 + 90) // CELL), int((y1 + 90 - 1e-9) // CELL) + 1):
            b = box(cx * CELL - 180, cy * CELL - 90, cx * CELL - 177, cy * CELL - 87)
            for p in parts(g.intersection(b)):
                for t in shapely.constrained_delaunay_triangles(p).geoms:
                    q = [step(*c) for c in shapely.geometry.polygon.orient(t, 1).exterior.coords[:3]]
                    if (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) > 0: grid[cy * (360 // CELL) + cx].append((i, q))
for i, r in enumerate(regions):
    for p in r['polys']:
        g = shapely.make_valid(Polygon([back(c) for c in p[0]], [[back(c) for c in h] for h in p[1:]]))
        for one in parts(g): face(i, one)
NOBODY = 65535
ice = [shapely.make_valid(shape(f['geometry'])) for f in load('ne_50m_land')]
for g in ice:
    for p in parts(g):
        if p.bounds[3] < -60 and p.area > .5: face(NOBODY, shapely.make_valid(p.simplify(.1)))

pack = lambda a, kind: base64.b64encode(np.asarray(a, dtype=kind).tobytes()).decode()
# Corners are kept cell by cell and counted from the first of the cell, so that two bytes are enough for each.
vert, tri, small_tri, tcell, tfirst = [], [], [], [0], [0]
for c in range((360 // CELL) * (180 // CELL)):
    vat, first = {}, len(vert)
    for i, q in grid.get(c, []):
        for p in q:
            k = (i, p)
            if k not in vat: vat[k] = len(vert); vert.append((*p, i))
            tri.append(vat[k]); small_tri.append(vat[k] - first)
    tcell.append(len(tri) // 3); tfirst.append(len(vert))
rivers = []
for f in load('ne_50m_rivers_lake_centerlines'):
    if f['properties']['scalerank'] > 5: continue
    g = shape(f['geometry']).simplify(.03)
    for l in getattr(g, 'geoms', [g]):
        q = [step(*c[:2]) for c in l.coords]
        if l.length > .8: rivers.append(q)
doc = {'cell': CELL,
       'vertices': pack([v[:2] for v in vert], '<u2'), 'owners': pack([v[2] for v in vert], '<u2'), 'triangles': pack(small_tri, '<u2'), 'cells': pack(tcell, '<u4'), 'cellCorners': pack(tfirst, '<u4'),
       'arcSides': pack([(a, b) for a, b, _ in arcs], '<u2'), 'arcStarts': pack(np.cumsum([0] + [len(p) for *_, p in arcs]), '<u4'), 'arcPoints': pack([c for *_, p in arcs for c in p], '<u2'),
       'riverStarts': pack(np.cumsum([0] + [len(p) for p in rivers]), '<u4'), 'riverPoints': pack([c for p in rivers for c in p], '<u2')}
json.dump(doc, open(f'{OUT}/shapes.json', 'w'), separators=(',', ':'))
print(f'{len(vert)} corners, {len(tri) // 3} triangles, {len(arcs)} arcs of {sum(len(p) for *_, p in arcs)} points, {len(rivers)} rivers')

# ---- relief, a 30th of a degree to a point, and from it the terrain of each region
high = tifffile.imread(f'{IN}/etopo60.tif')
assert high.shape == (10800, 21600), high.shape
high = np.concatenate([high[k:k + 600].reshape(300, 2, 10800, 2).mean((1, 3)) for k in range(0, 10800, 600)]).astype('float32')
W, H = 4096, 2048
ground = np.maximum(high, 0)
lat = (90 - (np.arange(5400) + .5) / 30)[:, None]
small = lambda a: np.asarray(Image.fromarray(a).resize((W, H), Image.BOX))
soft = nd.gaussian_filter(ground, 1.1, output='float32')
dy = np.zeros_like(soft); dy[1:-1] = (soft[2:] - soft[:-2]) / 2
dx = (np.roll(soft, -1, 1) - np.roll(soft, 1, 1)) / 2; dx /= np.maximum(np.cos(lat * RAD), .12).astype('float32')
lit = small(np.tanh((dx + dy) / 300).astype('float32')) * .5 + .5
rough = small(np.hypot(dx, dy).astype('float32'))
del dx, dy, soft
level = small(high); del high, ground
# The source counts the watered plains of the Indus and the Sutlej to the desert.
WATERED = Polygon([(67, 24), (68.6, 24), (69.6, 27.2), (71.8, 28.7), (73.6, 29.4), (75.2, 29.1), (76.2, 28.2), (78, 28), (78, 33), (70, 33), (67, 28.5)])
dry = Image.new('L', (W, H)); d = ImageDraw.Draw(dry)
for f in load('ne_10m_geography_regions_polys'):
    if f['properties'].get('FEATURECLA') != 'Desert': continue
    for p in parts(shapely.make_valid(shape(f['geometry'])).difference(WATERED)): d.polygon([((x + 180) / 360 * W, (90 - y) / 180 * H) for x, y in p.exterior.coords], fill=255)
desert = np.asarray(dry, 'float32') / 255
blur = nd.gaussian_filter(desert, 9, mode=('nearest', 'wrap'))
tone = np.where(level >= 0, .5 + .5 * np.sqrt(np.clip(level / 6000, 0, 1)), .5 - .5 * np.sqrt(np.clip(-level / 6500, 0, 1)))
rgb = (np.stack([tone, lit, blur], -1) * 255 + .5).clip(0, 255).astype('uint8')
Image.fromarray(rgb, 'RGB').save(f'{OUT}/relief.webp', quality=66, method=6)

label = Image.new('I', (W, H), 0); d = ImageDraw.Draw(label)
for v in range(0, len(tri), 3):
    i = vert[tri[v]][2]
    if i != NOBODY: d.polygon([((vert[k][0] / 65535) * W, (1 - vert[k][1] / 65535) * H) for k in tri[v:v + 3]], fill=i + 1)
label = np.asarray(label)
weight = np.repeat(np.cos((90 - (np.arange(H) + .5) * 180 / H) * RAD)[:, None], W, 1)
where = np.arange(1, len(regions) + 1)
mean = lambda a: nd.sum(a * weight, label, where) / np.maximum(nd.sum(weight, label, where), 1e-9)
m_high, m_rough, m_dry = mean(np.maximum(level, 0)), mean(rough), mean(desert)
def terrain(i, r):
    y = abs(r['at'][1])
    if r['id'] == 'greenland': return 'ice'
    if m_dry[i] > .64: return 'desert'
    if y > 61: return 'cold'
    if m_high[i] > 3000: return 'high plateau'
    if m_rough[i] > 80: return 'mountain'
    if m_high[i] > 850: return 'plateau'
    if m_rough[i] > 32: return 'hill'
    return 'plain'

cities = []
for f in load('ne_10m_populated_places'):
    p = f['properties']
    if p['POP_MAX'] >= 1500000: cities.append((p['NAME'], round(f['geometry']['coordinates'][0], 2), round(f['geometry']['coordinates'][1], 2), round(p['POP_MAX'] / 1e6, 1)))
cities.sort(key=lambda c: -c[3])
json.dump(cities, open(f'{OUT}/cities.json', 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)

facts = []
for i, r in enumerate(regions):
    big = max(parts(r['shape']), key=km2); k = math.cos(big.centroid.y * RAD)
    # The middle of the widest place, as the eye sees it and not as degrees run.
    line = shapely.maximum_inscribed_circle(shapely.affinity.scale(big, k, 1, origin=(0, 0)), tolerance=.05)
    x, y = line.coords[0]; r['at'] = (round(x / k, 2), round(y, 2)); size = km2(r['shape'])
    m = r['people']
    facts.append({'id': r['id'], 'name': r['name'], 'centre': r['at'], 'room': round(line.length, 2), 'near': [regions[j]['id'] for j in r['near']], 'sea': r['sea'], 'basin': r['basin'],
                  'terrain': terrain(i, r), 'people': round(m, 1) if m >= .1 else round(m, 3), 'peopleFrom': r['how'], 'peopleYear': r['year'], 'km2': round(size / 1000) * 1000})
with open(f'{OUT}/regions.json', 'w', encoding='utf8') as o: o.write('[\n' + ',\n'.join(json.dumps(f, ensure_ascii=False, separators=(',', ':')) for f in facts) + '\n]\n')
for n in ('regions.json', 'shapes.json', 'cities.json', 'relief.webp'): print(n, os.path.getsize(f'{OUT}/{n}'))
for i, f in enumerate(facts): print('#', f['id'], f['terrain'], round(m_high[i]), round(m_rough[i]), round(m_dry[i], 2))
print(collections.Counter(f['terrain'] for f in facts), collections.Counter(f['peopleFrom'] for f in facts))
