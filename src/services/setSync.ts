export interface SetSyncEntry {
  tpci: string;
  ptcgIo?: string;
  tcgdexSeries?: string;
  tcgdexSet?: string;
  name: string;
  regulation?: string;
}

export const SET_SYNC_TABLE: SetSyncEntry[] = [
  // Mega Evolution / Recent
  { tpci: 'ASC', ptcgIo: 'me2pt5', tcgdexSeries: 'me', tcgdexSet: 'me02.5', name: 'Ascended Heroes', regulation: 'I' },
  { tpci: 'PFL', ptcgIo: 'me2', tcgdexSeries: 'me', tcgdexSet: 'me02', name: 'Phantasmal Flames', regulation: 'I' },
  { tpci: 'MEG', ptcgIo: 'me1', tcgdexSeries: 'me', tcgdexSet: 'me01', name: 'Mega Evolution', regulation: 'I' },

  // Scarlet & Violet
  { tpci: 'WHT', ptcgIo: 'sv10pt5w', tcgdexSeries: 'sv', tcgdexSet: 'sv10.5w', name: 'White Flare', regulation: 'I' },
  { tpci: 'BLK', ptcgIo: 'sv10pt5b', tcgdexSeries: 'sv', tcgdexSet: 'sv10.5b', name: 'Black Bolt', regulation: 'I' },
  { tpci: 'DRI', ptcgIo: 'sv10', tcgdexSeries: 'sv', tcgdexSet: 'sv10', name: 'Destined Rivals', regulation: 'I' },
  { tpci: 'JTG', ptcgIo: 'sv9', tcgdexSeries: 'sv', tcgdexSet: 'sv09', name: 'Journey Together', regulation: 'I' },
  { tpci: 'PRE', ptcgIo: 'sv8pt5', tcgdexSeries: 'sv', tcgdexSet: 'sv08.5', name: 'Prismatic Evolutions', regulation: 'H' },
  { tpci: 'SSP', ptcgIo: 'sv8', tcgdexSeries: 'sv', tcgdexSet: 'sv08', name: 'Surging Sparks', regulation: 'H' },
  { tpci: 'SCR', ptcgIo: 'sv7', tcgdexSeries: 'sv', tcgdexSet: 'sv07', name: 'Stellar Crown', regulation: 'H' },
  { tpci: 'SFA', ptcgIo: 'sv6pt5', tcgdexSeries: 'sv', tcgdexSet: 'sv06.5', name: 'Shrouded Fable', regulation: 'H' },
  { tpci: 'TWM', ptcgIo: 'sv6', tcgdexSeries: 'sv', tcgdexSet: 'sv06', name: 'Twilight Masquerade', regulation: 'H' },
  { tpci: 'TEF', ptcgIo: 'sv5', tcgdexSeries: 'sv', tcgdexSet: 'sv05', name: 'Temporal Forces', regulation: 'H' },
  { tpci: 'PAF', ptcgIo: 'sv4pt5', tcgdexSeries: 'sv', tcgdexSet: 'sv04.5', name: 'Paldean Fates', regulation: 'G' },
  { tpci: 'PAR', ptcgIo: 'sv4', tcgdexSeries: 'sv', tcgdexSet: 'sv04', name: 'Paradox Rift', regulation: 'G' },
  { tpci: 'MEW', ptcgIo: 'sv3pt5', tcgdexSeries: 'sv', tcgdexSet: 'sv03.5', name: '151', regulation: 'G' },
  { tpci: 'OBF', ptcgIo: 'sv3', tcgdexSeries: 'sv', tcgdexSet: 'sv03', name: 'Obsidian Flames', regulation: 'G' },
  { tpci: 'PAL', ptcgIo: 'sv2', tcgdexSeries: 'sv', tcgdexSet: 'sv02', name: 'Paldea Evolved', regulation: 'G' },
  { tpci: 'SVI', ptcgIo: 'sv1', tcgdexSeries: 'sv', tcgdexSet: 'sv01', name: 'Scarlet & Violet', regulation: 'G' },
  { tpci: 'SVE', ptcgIo: 'sve', tcgdexSeries: 'sv', tcgdexSet: 'sve', name: 'Scarlet & Violet Energies', regulation: 'G' },
  { tpci: 'SVP', ptcgIo: 'svp', tcgdexSeries: 'sv', tcgdexSet: 'svp', name: 'SV Black Star Promos', regulation: 'G' },

  // Sword & Shield
  { tpci: 'CRZ', ptcgIo: 'swsh12pt5', tcgdexSeries: 'swsh', tcgdexSet: 'swsh12.5', name: 'Crown Zenith', regulation: 'F' },
  { tpci: 'SIT', ptcgIo: 'swsh12', tcgdexSeries: 'swsh', tcgdexSet: 'swsh12', name: 'Silver Tempest', regulation: 'F' },
  { tpci: 'LOR', ptcgIo: 'swsh11', tcgdexSeries: 'swsh', tcgdexSet: 'swsh11', name: 'Lost Origin', regulation: 'F' },
  { tpci: 'PGO', ptcgIo: 'pgo', tcgdexSeries: 'swsh', tcgdexSet: 'swsh10.5', name: 'Pokémon GO', regulation: 'F' },
  { tpci: 'ASR', ptcgIo: 'swsh10', tcgdexSeries: 'swsh', tcgdexSet: 'swsh10', name: 'Astral Radiance', regulation: 'F' },
  { tpci: 'BRS', ptcgIo: 'swsh9', tcgdexSeries: 'swsh', tcgdexSet: 'swsh9', name: 'Brilliant Stars', regulation: 'F' },
  { tpci: 'FST', ptcgIo: 'swsh8', tcgdexSeries: 'swsh', tcgdexSet: 'swsh8', name: 'Fusion Strike', regulation: 'E' },
  { tpci: 'CEL', ptcgIo: 'cel25', tcgdexSeries: 'swsh', tcgdexSet: 'cel25', name: 'Celebrations', regulation: 'E' },
  { tpci: 'EVS', ptcgIo: 'swsh7', tcgdexSeries: 'swsh', tcgdexSet: 'swsh7', name: 'Evolving Skies', regulation: 'E' },
  { tpci: 'CRE', ptcgIo: 'swsh6', tcgdexSeries: 'swsh', tcgdexSet: 'swsh6', name: 'Chilling Reign', regulation: 'E' },
  { tpci: 'BST', ptcgIo: 'swsh5', tcgdexSeries: 'swsh', tcgdexSet: 'swsh5', name: 'Battle Styles', regulation: 'E' },
  { tpci: 'SHF', ptcgIo: 'swsh45', tcgdexSeries: 'swsh', tcgdexSet: 'swsh4.5', name: 'Shining Fates', regulation: 'D' },
  { tpci: 'VIV', ptcgIo: 'swsh4', tcgdexSeries: 'swsh', tcgdexSet: 'swsh4', name: 'Vivid Voltage', regulation: 'D' },
  { tpci: 'DAA', ptcgIo: 'swsh3', tcgdexSeries: 'swsh', tcgdexSet: 'swsh3', name: 'Darkness Ablaze', regulation: 'D' },
  { tpci: 'RCL', ptcgIo: 'swsh2', tcgdexSeries: 'swsh', tcgdexSet: 'swsh2', name: 'Rebel Clash', regulation: 'D' },
  { tpci: 'SSH', ptcgIo: 'swsh1', tcgdexSeries: 'swsh', tcgdexSet: 'swsh1', name: 'Sword & Shield', regulation: 'D' },

  // Classic / Base / Sun & Moon / XY
  { tpci: 'UNB', ptcgIo: 'sm10', tcgdexSeries: 'sm', tcgdexSet: 'sm10', name: 'Unbroken Bonds' },
  { tpci: 'EVO', ptcgIo: 'xy12', tcgdexSeries: 'xy', tcgdexSet: 'xy12', name: 'Evolutions' },
  { tpci: 'STS', ptcgIo: 'xy11', tcgdexSeries: 'xy', tcgdexSet: 'xy11', name: 'Steam Siege' },
  { tpci: 'FCO', ptcgIo: 'xy10', tcgdexSeries: 'xy', tcgdexSet: 'xy10', name: 'Fates Collide' },
  { tpci: 'BKP', ptcgIo: 'xy9', tcgdexSeries: 'xy', tcgdexSet: 'xy9', name: 'BREAKpoint' },
  { tpci: 'BKT', ptcgIo: 'xy8', tcgdexSeries: 'xy', tcgdexSet: 'xy8', name: 'BREAKthrough' },
  { tpci: 'AOR', ptcgIo: 'xy7', tcgdexSeries: 'xy', tcgdexSet: 'xy7', name: 'Ancient Origins' },
  { tpci: 'ROS', ptcgIo: 'xy6', tcgdexSeries: 'xy', tcgdexSet: 'xy6', name: 'Roaring Skies' },
  { tpci: 'PHF', ptcgIo: 'xy4', tcgdexSeries: 'xy', tcgdexSet: 'xy4', name: 'Phantom Forces' },
  { tpci: 'FFI', ptcgIo: 'xy3', tcgdexSeries: 'xy', tcgdexSet: 'xy3', name: 'Furious Fists' },
  { tpci: 'FLF', ptcgIo: 'xy2', tcgdexSeries: 'xy', tcgdexSet: 'xy2', name: 'Flashfire' },
  { tpci: 'XY', ptcgIo: 'xy1', tcgdexSeries: 'xy', tcgdexSet: 'xy1', name: 'XY' },
  { tpci: 'BS', ptcgIo: 'base1', tcgdexSeries: 'base', tcgdexSet: 'base1', name: 'Base Set' },
  { tpci: 'JU', ptcgIo: 'base2', tcgdexSeries: 'base', tcgdexSet: 'base2', name: 'Jungle' },
  { tpci: 'FO', ptcgIo: 'base3', tcgdexSeries: 'base', tcgdexSet: 'base3', name: 'Fossil' },
];

const LOOKUP_INDEX = new Map<string, SetSyncEntry>();
for (const entry of SET_SYNC_TABLE) {
  LOOKUP_INDEX.set(entry.tpci.toLowerCase(), entry);
  if (entry.ptcgIo) LOOKUP_INDEX.set(entry.ptcgIo.toLowerCase(), entry);
  if (entry.tcgdexSet) LOOKUP_INDEX.set(entry.tcgdexSet.toLowerCase(), entry);
}

export function findSet(code: string): SetSyncEntry | undefined {
  if (!code) return undefined;
  return LOOKUP_INDEX.get(code.trim().toLowerCase());
}

export function stripLeadingZeros(num: string | number): string {
  const s = String(num).replace(/^#/, '').trim();
  const stripped = s.replace(/^0+(?=\d)/, '');
  return stripped || s;
}

export function pad3Number(num: string | number): string {
  const s = stripLeadingZeros(num);
  return /^\d+$/.test(s) ? s.padStart(3, '0') : s;
}

export function ptcgIoUrl(
  setCode: string,
  setNumber: string | number,
  hires = true,
): string | null {
  const entry = findSet(setCode);
  const ptcgSet = entry?.ptcgIo || setCode.toLowerCase().trim();
  if (!ptcgSet) return null;
  const num = stripLeadingZeros(setNumber);
  return `https://images.pokemontcg.io/${ptcgSet}/${num}${hires ? '_hires' : ''}.png`;
}

export function limitlessUrl(setCode: string, setNumber: string | number): string | null {
  const entry = findSet(setCode);
  const tpci = (entry?.tpci || setCode).toUpperCase().trim();
  if (!tpci) return null;
  const padNum = pad3Number(setNumber);
  return `https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/${tpci}/${tpci}_${padNum}_R_EN.png`;
}

export function tcgdexUrl(
  setCode: string,
  setNumber: string | number,
  lang: 'pt' | 'en' = 'en',
): string | null {
  const entry = findSet(setCode);
  if (!entry?.tcgdexSeries || !entry?.tcgdexSet) return null;
  const padNum = pad3Number(setNumber);
  return `https://assets.tcgdex.net/${lang}/${entry.tcgdexSeries}/${entry.tcgdexSet}/${padNum}/high.webp`;
}

export function buildImageHierarchy(
  setCode: string,
  setNumber: string | number,
  lang: 'pt' | 'en' = 'en',
): string[] {
  const urls: Array<string | null> = [
    ptcgIoUrl(setCode, setNumber, true),
    limitlessUrl(setCode, setNumber),
    tcgdexUrl(setCode, setNumber, lang),
    tcgdexUrl(setCode, setNumber, lang === 'en' ? 'pt' : 'en'),
    ptcgIoUrl(setCode, setNumber, false),
  ];

  const valid = urls.filter((u): u is string => Boolean(u));
  const withProxies: string[] = [];
  for (const url of valid) {
    withProxies.push(url);
    withProxies.push(`/api/tcg/image?url=${encodeURIComponent(url)}`);
  }
  return Array.from(new Set(withProxies));
}

export const PRIORITY_TCGDEX_SETS = [
  'sv03.5',
  'sv09',
  'sv08.5',
  'sv08',
  'sv07',
  'sv06.5',
  'sv06',
  'sv05',
  'sv04.5',
  'sv04',
  'sv03',
  'sv02',
  'sv01',
  'base1',
];

export const PT_BR_CARD_ALIASES: Record<string, string> = {
  'poffin de companheiro': 'Buddy-Buddy Poffin',
  'poffin de colega': 'Buddy-Buddy Poffin',
  'ultra bola': 'Ultra Ball',
  'bola ninho': 'Nest Ball',
  'doce raro': 'Rare Candy',
  'supervara': 'Super Rod',
  'pegador primordial': 'Prime Catcher',
  'pegador de revanche': 'Counter Catcher',
  'maca noturna': 'Night Stretcher',
  'recipiente terrestre': 'Earthen Vessel',
  'ordens da chefia': "Boss's Orders",
  'ordem da chefia': "Boss's Orders",
  'pesquisa de professores': "Professor's Research",
  'determinacao da lilian': "Lillie's Determination",
  'clefairy ex da lilian': "Lillie's Clefairy ex",
  'garchomp ex da cynthia': "Cynthia's Garchomp ex",
  'rotom ventilador': 'Fan Rotom',
  'torre interferente': 'Jamming Tower',
  'subterraneo da area zero': 'Area Zero Underdepths',
  'energia de fogo': 'Basic Fire Energy',
  'energia de fogo basica': 'Basic Fire Energy',
  'energia de agua': 'Basic Water Energy',
  'energia de agua basica': 'Basic Water Energy',
  'energia de planta': 'Basic Grass Energy',
  'energia de planta basica': 'Basic Grass Energy',
  'energia de raios': 'Basic Lightning Energy',
  'energia de raios basica': 'Basic Lightning Energy',
  'energia psiquica': 'Basic Psychic Energy',
  'energia psiquica basica': 'Basic Psychic Energy',
  'energia de luta': 'Basic Fighting Energy',
  'energia de luta basica': 'Basic Fighting Energy',
  'energia de escuridao': 'Basic Darkness Energy',
  'energia de escuridao basica': 'Basic Darkness Energy',
  'energia de prisma': 'Prism Energy',
  'energia nebulosa': 'Mist Energy',
  'energia enriquecedora': 'Enriching Energy',
};
