// Which region belongs to which seat of the Congress, and how a seat is printed.
// This is the only place that says so: move an id from one list to another, or
// make a new seat, and the map, its borders and its tests follow without a new
// bake. The ten seats are those of docs/CAMPAIGN.md; what each holds follows
// docs/research/03, section 3. Regions are planning regions, not states.
export const MARKS = ['rise', 'fall', 'upright', 'level', 'lattice', 'dots', 'waves', 'crosses', 'bricks', 'chevrons'] as const;
export type Mark = (typeof MARKS)[number];

export interface Seat {
  id: string;
  name: string;
  /** The ink its land is printed in, and the mark that tells it apart without colour. */
  ink: string;
  mark: Mark;
  regions: readonly string[];
}

export const SEATS: readonly Seat[] = [
  {
    id: 'north-america', name: 'North America', ink: '#7393a0', mark: 'rise',
    regions: [
      'alaska', 'british-columbia', 'canadian-prairies', 'mackenzie-arctic', 'greenland', 'hudson-shield',
      'southern-ontario', 'st-lawrence', 'atlantic-canada', 'hudson-new-england', 'pennsylvania-chesapeake',
      'appalachia-ohio', 'carolinas-georgia', 'florida', 'great-lakes-states', 'upper-mississippi', 'lower-mississippi',
      'northern-plains', 'southern-plains', 'east-texas', 'colorado-basin', 'columbia-basin', 'northern-california',
      'southern-california', 'hawaii',
    ],
  },
  {
    id: 'europe', name: 'Europe', ink: '#c3aa9b', mark: 'upright',
    regions: [
      'north-atlantic-isles', 'atlantic-isles', 'ireland', 'northern-britain', 'midlands-wales', 'thames-south',
      'fjord-norway', 'southern-scandinavia', 'finland-lapland', 'baltic-lands', 'low-countries', 'seine-channel',
      'atlantic-france', 'eastern-france', 'rhone-provence', 'north-german-plain', 'rhine-ruhr', 'elbe-lands',
      'upper-danube-germany', 'alps', 'bohemia-moravia', 'vistula-plain', 'silesia-lesser-poland', 'middle-danube',
      'lower-danube', 'sava-adriatic', 'morava-vardar', 'greece', 'po-valley', 'central-italy', 'southern-italy',
      'ebro-valencia', 'duero-tagus', 'andalusia', 'portugal',
    ],
  },
  {
    id: 'northern-eurasia', name: 'Northern Eurasia', ink: '#b0564a', mark: 'level',
    regions: [
      'white-sea-pechora', 'neva-ilmen', 'moscow-oka', 'upper-volga', 'central-black-earth', 'middle-volga', 'lower-volga',
      'don-kuban', 'north-caucasus', 'urals', 'lower-ob-taymyr', 'west-siberia', 'upper-yenisei', 'angara-baikal',
      'lena-yakutia', 'amur', 'bering-okhotsk', 'belarus', 'western-ukraine', 'middle-dnieper', 'donets-dnieper-bend',
      'black-sea-steppe', 'transcaucasia', 'caspian-kazakhstan', 'kazakh-steppe', 'zhetysu-syr-darya', 'karakum-khorezm',
      'zeravshan-tashkent', 'ferghana-pamir',
    ],
  },
  {
    id: 'china-mongolia', name: 'China and Mongolia', ink: '#d6a548', mark: 'lattice',
    regions: [
      'beijing-hebei', 'shanxi', 'shandong', 'henan', 'yangtze-delta', 'zhejiang', 'huai-plain', 'hubei', 'hunan',
      'jiangxi', 'fujian', 'taiwan', 'pearl-delta', 'guangdong-uplands', 'guangxi', 'hainan', 'guizhou', 'yunnan',
      'sichuan-basin', 'chongqing', 'kham', 'shaanxi', 'gansu-ningxia', 'qinghai', 'tibetan-plateau', 'dzungaria', 'tarim',
      'ordos-hetao', 'hulunbuir-xiliao', 'liaoning-jilin', 'heilongjiang', 'western-mongolia', 'eastern-mongolia',
    ],
  },
  {
    id: 'south-asia', name: 'South Asia', ink: '#6f9566', mark: 'dots',
    regions: [
      'helmand-hari', 'kabul-hindu-kush', 'balochistan', 'sindh', 'southern-punjab', 'upper-punjab-doabs', 'peshawar-swat',
      'jhelum-chenab', 'karakoram-ladakh', 'malwa-sutlej', 'western-himalaya', 'rajasthan', 'upper-doab', 'awadh',
      'purvanchal', 'north-bihar', 'south-bihar', 'chota-nagpur', 'west-bengal', 'nepal', 'brahmaputra-hills',
      'north-bengal', 'dhaka-padma', 'bengal-delta', 'meghna-chittagong', 'gujarat', 'malwa-plateau',
      'bundelkhand-baghelkhand', 'mahanadi', 'konkan', 'desh', 'vidarbha', 'telangana', 'andhra', 'karnataka', 'kerala',
      'tamil-nadu', 'sri-lanka',
    ],
  },
  {
    id: 'pacific-arc', name: 'Pacific Arc', ink: '#4f8d90', mark: 'waves',
    regions: [
      'tohoku-hokkaido', 'kanto', 'chubu', 'kansai-seto', 'kyushu-ryukyu', 'northern-korea', 'southern-korea', 'red-river',
      'central-vietnam', 'mekong-delta', 'middle-mekong', 'chao-phraya', 'cambodia', 'irrawaddy-delta', 'upper-myanmar',
      'malay-peninsula', 'borneo', 'sumatra', 'western-java', 'central-java', 'eastern-java-bali', 'sulawesi-timor',
      'luzon', 'visayas', 'mindanao', 'western-new-guinea', 'melanesia', 'northern-australia', 'south-west-australia',
      'queensland', 'murray-darling', 'lower-murray', 'new-zealand', 'polynesia', 'micronesia',
    ],
  },
  {
    id: 'west-asia-north-africa', name: 'West Asia and North Africa', ink: '#dcc288', mark: 'crosses',
    regions: [
      'atlantic-sahara', 'atlas-morocco', 'algerian-tell', 'algerian-sahara', 'tunisia', 'tripolitania-cyrenaica',
      'nile-delta', 'upper-egypt', 'egyptian-deserts', 'nubia-red-sea', 'gezira-khartoum', 'darfur-kordofan',
      'southern-levant', 'northern-levant', 'jazira-zab', 'cyprus', 'marmara', 'aegean-cilicia', 'central-anatolia',
      'eastern-anatolia', 'mesopotamia', 'hejaz-asir', 'najd', 'gulf-oman', 'yemen', 'caspian-aras', 'tehran-plateau',
      'zagros-khuzestan', 'fars-hormozgan', 'khorasan-sistan',
    ],
  },
  {
    id: 'west-central-africa', name: 'West and Central Africa', ink: '#97803f', mark: 'fall',
    regions: [
      'senegal-gambia', 'upper-guinea', 'ivory-coast', 'inner-niger-delta', 'western-sahel', 'upper-volta', 'ghana-south',
      'togo-benin', 'niger-valley-hausa', 'hausa-plains-west', 'kano-plains', 'borno-chad', 'nigerian-middle-belt',
      'lagos-yoruba-lands', 'niger-delta', 'southern-cameroon', 'chari-benue', 'central-sahara', 'ubangi-shari',
      'ogooue-sangha', 'lower-congo', 'congo-cuvette', 'tshopo-uele', 'kivu-maniema', 'kasai', 'katanga',
    ],
  },
  {
    id: 'eastern-southern-africa', name: 'Eastern and Southern Africa', ink: '#cb7f4c', mark: 'bricks',
    regions: [
      'eritrea-djibouti', 'blue-nile-highlands', 'western-ethiopia', 'omo-rift-lakes', 'eastern-ethiopia', 'somali-lands',
      'south-sudan', 'northern-kenya', 'southern-kenya', 'uganda', 'rwanda-burundi', 'victoria-tanganyika', 'swahili-coast',
      'northern-angola', 'angola-plateau', 'zambezi-copperbelt', 'malawi', 'northern-mozambique', 'lower-zambezi',
      'southern-mozambique', 'zimbabwe', 'kalahari-okavango', 'namib', 'highveld', 'orange-basin', 'natal', 'cape',
      'madagascar', 'indian-ocean-isles',
    ],
  },
  {
    id: 'latin-america-caribbean', name: 'Latin America and Caribbean', ink: '#a3ad67', mark: 'chevrons',
    regions: [
      'northern-mexico', 'bajio-jalisco', 'valley-of-mexico', 'southern-mexico', 'usumacinta-yucatan', 'central-america',
      'cuba-jamaica', 'hispaniola', 'lesser-antilles', 'magdalena-caribbean', 'colombian-andes', 'venezuelan-coast',
      'orinoco', 'guianas', 'ecuador', 'peru-coast', 'peru-andes', 'bolivia', 'western-amazon', 'rondonia-mato-grosso',
      'lower-amazon', 'maranhao-tocantins', 'sertao', 'bahia', 'cerrado', 'minas-rio', 'sao-paulo', 'southern-brazil',
      'gran-chaco', 'uruguay-parana', 'pampas', 'cuyo-cordoba', 'patagonia', 'atacama', 'central-chile',
    ],
  },
];
