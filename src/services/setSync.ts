export interface SetSyncEntry {
  tpci: string;
  ptcgIo?: string;
  tcgdexSeries?: string;
  tcgdexSet?: string;
  /** Parent folder on assets.tcgdex.net when sub-set scans live inside the main set directory */
  tcgdexAssetSet?: string;
  name: string;
  regulation?: string;
}

export const SET_SYNC_TABLE: SetSyncEntry[] = [
  // Mega Evolution / Recent
  { tpci: 'DLR', ptcgIo: 'me6', tcgdexSeries: 'me', tcgdexSet: 'me06', name: 'Delta Reign', regulation: 'J' },
  { tpci: '30C', ptcgIo: '30th', tcgdexSeries: 'me', tcgdexSet: '30th', name: '30th Celebration', regulation: 'J' },
  { tpci: '', ptcgIo: '30th-c', tcgdexSeries: 'me', tcgdexSet: '30th-c', name: '30th Classic Collection', regulation: 'J' },
  { tpci: 'PBL', ptcgIo: 'me5', tcgdexSeries: 'me', tcgdexSet: 'me05', name: 'Pitch Black', regulation: 'J' },
  { tpci: 'CRI', ptcgIo: 'me4', tcgdexSeries: 'me', tcgdexSet: 'me04', name: 'Chaos Rising', regulation: 'J' },
  { tpci: 'POR', ptcgIo: 'me3', tcgdexSeries: 'me', tcgdexSet: 'me03', name: 'Perfect Order', regulation: 'I' },
  { tpci: 'ASC', ptcgIo: 'me2pt5', tcgdexSeries: 'me', tcgdexSet: 'me02.5', name: 'Ascended Heroes', regulation: 'I' },
  { tpci: 'PFL', ptcgIo: 'me2', tcgdexSeries: 'me', tcgdexSet: 'me02', name: 'Phantasmal Flames', regulation: 'I' },
  { tpci: 'MEG', ptcgIo: 'me1', tcgdexSeries: 'me', tcgdexSet: 'me01', name: 'Mega Evolution', regulation: 'I' },
  { tpci: 'MEE', ptcgIo: 'mee', tcgdexSeries: 'me', tcgdexSet: 'mee', name: 'Mega Evolution Energies', regulation: 'I' },
  { tpci: 'MEP', ptcgIo: 'mep', tcgdexSeries: 'me', tcgdexSet: 'mep', name: 'MEP Black Star Promos', regulation: 'I' },

  // Scarlet & Violet
  { tpci: 'WHT', ptcgIo: 'rsv10pt5', tcgdexSeries: 'sv', tcgdexSet: 'sv10.5w', name: 'White Flare', regulation: 'I' },
  { tpci: 'BLK', ptcgIo: 'zsv10pt5', tcgdexSeries: 'sv', tcgdexSet: 'sv10.5b', name: 'Black Bolt', regulation: 'I' },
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
  { tpci: '', ptcgIo: 'swsh12pt5gg', tcgdexSeries: 'swsh', tcgdexSet: 'swsh12.5gg', tcgdexAssetSet: 'swsh12.5', name: 'Crown Zenith Galarian Gallery', regulation: 'F' },
  { tpci: 'SIT', ptcgIo: 'swsh12', tcgdexSeries: 'swsh', tcgdexSet: 'swsh12', name: 'Silver Tempest', regulation: 'F' },
  { tpci: '', ptcgIo: 'swsh12tg', tcgdexSeries: 'swsh', tcgdexSet: 'swsh12tg', tcgdexAssetSet: 'swsh12', name: 'Silver Tempest Trainer Gallery', regulation: 'F' },
  { tpci: 'LOR', ptcgIo: 'swsh11', tcgdexSeries: 'swsh', tcgdexSet: 'swsh11', name: 'Lost Origin', regulation: 'F' },
  { tpci: '', ptcgIo: 'swsh11tg', tcgdexSeries: 'swsh', tcgdexSet: 'swsh11tg', tcgdexAssetSet: 'swsh11', name: 'Lost Origin Trainer Gallery', regulation: 'F' },
  { tpci: 'PGO', ptcgIo: 'pgo', tcgdexSeries: 'swsh', tcgdexSet: 'swsh10.5', name: 'Pokémon GO', regulation: 'F' },
  { tpci: 'ASR', ptcgIo: 'swsh10', tcgdexSeries: 'swsh', tcgdexSet: 'swsh10', name: 'Astral Radiance', regulation: 'F' },
  { tpci: '', ptcgIo: 'swsh10tg', tcgdexSeries: 'swsh', tcgdexSet: 'swsh10tg', tcgdexAssetSet: 'swsh10', name: 'Astral Radiance Trainer Gallery', regulation: 'F' },
  { tpci: 'BRS', ptcgIo: 'swsh9', tcgdexSeries: 'swsh', tcgdexSet: 'swsh9', name: 'Brilliant Stars', regulation: 'F' },
  { tpci: '', ptcgIo: 'swsh9tg', tcgdexSeries: 'swsh', tcgdexSet: 'swsh9tg', tcgdexAssetSet: 'swsh9', name: 'Brilliant Stars Trainer Gallery', regulation: 'F' },
  { tpci: 'FST', ptcgIo: 'swsh8', tcgdexSeries: 'swsh', tcgdexSet: 'swsh8', name: 'Fusion Strike', regulation: 'E' },
  { tpci: 'CEL', ptcgIo: 'cel25', tcgdexSeries: 'swsh', tcgdexSet: 'cel25', name: 'Celebrations', regulation: 'E' },
  { tpci: '', ptcgIo: 'cel25c', tcgdexSeries: 'swsh', tcgdexSet: 'cel25cc', name: 'Celebrations Classic Collection', regulation: 'E' },
  { tpci: 'EVS', ptcgIo: 'swsh7', tcgdexSeries: 'swsh', tcgdexSet: 'swsh7', name: 'Evolving Skies', regulation: 'E' },
  { tpci: 'CRE', ptcgIo: 'swsh6', tcgdexSeries: 'swsh', tcgdexSet: 'swsh6', name: 'Chilling Reign', regulation: 'E' },
  { tpci: 'BST', ptcgIo: 'swsh5', tcgdexSeries: 'swsh', tcgdexSet: 'swsh5', name: 'Battle Styles', regulation: 'E' },
  { tpci: 'SHF', ptcgIo: 'swsh45', tcgdexSeries: 'swsh', tcgdexSet: 'swsh4.5', name: 'Shining Fates', regulation: 'D' },
  { tpci: '', ptcgIo: 'swsh45sv', tcgdexSeries: 'swsh', tcgdexSet: 'swsh4.5sv', tcgdexAssetSet: 'swsh4.5', name: 'Shining Fates Shiny Vault', regulation: 'D' },
  { tpci: 'VIV', ptcgIo: 'swsh4', tcgdexSeries: 'swsh', tcgdexSet: 'swsh4', name: 'Vivid Voltage', regulation: 'D' },
  { tpci: 'DAA', ptcgIo: 'swsh3', tcgdexSeries: 'swsh', tcgdexSet: 'swsh3', name: 'Darkness Ablaze', regulation: 'D' },
  { tpci: 'RCL', ptcgIo: 'swsh2', tcgdexSeries: 'swsh', tcgdexSet: 'swsh2', name: 'Rebel Clash', regulation: 'D' },
  { tpci: 'SSH', ptcgIo: 'swsh1', tcgdexSeries: 'swsh', tcgdexSet: 'swsh1', name: 'Sword & Shield', regulation: 'D' },
  { tpci: '', ptcgIo: 'swshp', tcgdexSeries: 'swsh', tcgdexSet: 'swshp', name: 'SWSH Black Star Promos', regulation: 'D' },
  { tpci: '', ptcgIo: 'fut2020', tcgdexSeries: 'swsh', tcgdexSet: 'fut2020', name: 'Pokémon Futsal 2020' },

  // Sun & Moon
  { tpci: 'CEC', ptcgIo: 'sm12', tcgdexSeries: 'sm', tcgdexSet: 'sm12', name: 'Cosmic Eclipse' },
  { tpci: 'HIF', ptcgIo: 'sm115', tcgdexSeries: 'sm', tcgdexSet: 'sm115', name: 'Hidden Fates' },
  { tpci: '', ptcgIo: 'sma', tcgdexSeries: 'sm', tcgdexSet: 'sma', name: 'Hidden Fates Shiny Vault' },
  { tpci: 'UNM', ptcgIo: 'sm11', tcgdexSeries: 'sm', tcgdexSet: 'sm11', name: 'Unified Minds' },
  { tpci: 'UNB', ptcgIo: 'sm10', tcgdexSeries: 'sm', tcgdexSet: 'sm10', name: 'Unbroken Bonds' },
  { tpci: 'DET', ptcgIo: 'det1', tcgdexSeries: 'sm', tcgdexSet: 'det1', name: 'Detective Pikachu' },
  { tpci: 'TEU', ptcgIo: 'sm9', tcgdexSeries: 'sm', tcgdexSet: 'sm9', name: 'Team Up' },
  { tpci: 'LOT', ptcgIo: 'sm8', tcgdexSeries: 'sm', tcgdexSet: 'sm8', name: 'Lost Thunder' },
  { tpci: 'DRM', ptcgIo: 'sm75', tcgdexSeries: 'sm', tcgdexSet: 'sm7.5', name: 'Dragon Majesty' },
  { tpci: 'CES', ptcgIo: 'sm7', tcgdexSeries: 'sm', tcgdexSet: 'sm7', name: 'Celestial Storm' },
  { tpci: 'FLI', ptcgIo: 'sm6', tcgdexSeries: 'sm', tcgdexSet: 'sm6', name: 'Forbidden Light' },
  { tpci: 'UPR', ptcgIo: 'sm5', tcgdexSeries: 'sm', tcgdexSet: 'sm5', name: 'Ultra Prism' },
  { tpci: 'CIN', ptcgIo: 'sm4', tcgdexSeries: 'sm', tcgdexSet: 'sm4', name: 'Crimson Invasion' },
  { tpci: 'SLG', ptcgIo: 'sm35', tcgdexSeries: 'sm', tcgdexSet: 'sm3.5', name: 'Shining Legends' },
  { tpci: 'BUS', ptcgIo: 'sm3', tcgdexSeries: 'sm', tcgdexSet: 'sm3', name: 'Burning Shadows' },
  { tpci: 'GRI', ptcgIo: 'sm2', tcgdexSeries: 'sm', tcgdexSet: 'sm2', name: 'Guardians Rising' },
  { tpci: 'SUM', ptcgIo: 'sm1', tcgdexSeries: 'sm', tcgdexSet: 'sm1', name: 'Sun & Moon' },
  { tpci: 'SMP', ptcgIo: 'smp', tcgdexSeries: 'sm', tcgdexSet: 'smp', name: 'SM Black Star Promos' },

  // XY
  { tpci: 'EVO', ptcgIo: 'xy12', tcgdexSeries: 'xy', tcgdexSet: 'xy12', name: 'Evolutions' },
  { tpci: 'STS', ptcgIo: 'xy11', tcgdexSeries: 'xy', tcgdexSet: 'xy11', name: 'Steam Siege' },
  { tpci: 'FCO', ptcgIo: 'xy10', tcgdexSeries: 'xy', tcgdexSet: 'xy10', name: 'Fates Collide' },
  { tpci: 'GEN', ptcgIo: 'g1', tcgdexSeries: 'xy', tcgdexSet: 'g1', name: 'Generations' },
  { tpci: 'BKP', ptcgIo: 'xy9', tcgdexSeries: 'xy', tcgdexSet: 'xy9', name: 'BREAKpoint' },
  { tpci: 'BKT', ptcgIo: 'xy8', tcgdexSeries: 'xy', tcgdexSet: 'xy8', name: 'BREAKthrough' },
  { tpci: 'AOR', ptcgIo: 'xy7', tcgdexSeries: 'xy', tcgdexSet: 'xy7', name: 'Ancient Origins' },
  { tpci: 'ROS', ptcgIo: 'xy6', tcgdexSeries: 'xy', tcgdexSet: 'xy6', name: 'Roaring Skies' },
  { tpci: 'DCR', ptcgIo: 'dc1', tcgdexSeries: 'xy', tcgdexSet: 'dc1', name: 'Double Crisis' },
  { tpci: 'PRC', ptcgIo: 'xy5', tcgdexSeries: 'xy', tcgdexSet: 'xy5', name: 'Primal Clash' },
  { tpci: 'PHF', ptcgIo: 'xy4', tcgdexSeries: 'xy', tcgdexSet: 'xy4', name: 'Phantom Forces' },
  { tpci: 'FFI', ptcgIo: 'xy3', tcgdexSeries: 'xy', tcgdexSet: 'xy3', name: 'Furious Fists' },
  { tpci: 'FLF', ptcgIo: 'xy2', tcgdexSeries: 'xy', tcgdexSet: 'xy2', name: 'Flashfire' },
  { tpci: 'XY', ptcgIo: 'xy1', tcgdexSeries: 'xy', tcgdexSet: 'xy1', name: 'XY' },
  { tpci: 'KSS', ptcgIo: 'xy0', tcgdexSeries: 'xy', tcgdexSet: 'xy0', name: 'Kalos Starter Set' },
  { tpci: 'XYP', ptcgIo: 'xyp', tcgdexSeries: 'xy', tcgdexSet: 'xyp', name: 'XY Black Star Promos' },

  // Black & White
  { tpci: 'LTR', ptcgIo: 'bw11', tcgdexSeries: 'bw', tcgdexSet: 'bw11', name: 'Legendary Treasures' },
  { tpci: 'PLB', ptcgIo: 'bw10', tcgdexSeries: 'bw', tcgdexSet: 'bw10', name: 'Plasma Blast' },
  { tpci: 'PLF', ptcgIo: 'bw9', tcgdexSeries: 'bw', tcgdexSet: 'bw9', name: 'Plasma Freeze' },
  { tpci: 'PLS', ptcgIo: 'bw8', tcgdexSeries: 'bw', tcgdexSet: 'bw8', name: 'Plasma Storm' },
  { tpci: 'BCR', ptcgIo: 'bw7', tcgdexSeries: 'bw', tcgdexSet: 'bw7', name: 'Boundaries Crossed' },
  { tpci: 'DRV', ptcgIo: 'dv1', tcgdexSeries: 'bw', tcgdexSet: 'dv1', name: 'Dragon Vault' },
  { tpci: 'DRX', ptcgIo: 'bw6', tcgdexSeries: 'bw', tcgdexSet: 'bw6', name: 'Dragons Exalted' },
  { tpci: 'DEX', ptcgIo: 'bw5', tcgdexSeries: 'bw', tcgdexSet: 'bw5', name: 'Dark Explorers' },
  { tpci: 'NXD', ptcgIo: 'bw4', tcgdexSeries: 'bw', tcgdexSet: 'bw4', name: 'Next Destinies' },
  { tpci: 'NVI', ptcgIo: 'bw3', tcgdexSeries: 'bw', tcgdexSet: 'bw3', name: 'Noble Victories' },
  { tpci: 'EPO', ptcgIo: 'bw2', tcgdexSeries: 'bw', tcgdexSet: 'bw2', name: 'Emerging Powers' },
  { tpci: 'BLW', ptcgIo: 'bw1', tcgdexSeries: 'bw', tcgdexSet: 'bw1', name: 'Black & White' },
  { tpci: 'BWP', ptcgIo: 'bwp', tcgdexSeries: 'bw', tcgdexSet: 'bwp', name: 'BW Black Star Promos' },

  // HeartGold & SoulSilver / Call of Legends
  { tpci: 'CL', ptcgIo: 'col1', tcgdexSeries: 'hgss', tcgdexSet: 'col1', name: 'Call of Legends' },
  { tpci: 'TM', ptcgIo: 'hgss4', tcgdexSeries: 'hgss', tcgdexSet: 'hgss4', name: 'HS—Triumphant' },
  { tpci: 'UD', ptcgIo: 'hgss3', tcgdexSeries: 'hgss', tcgdexSet: 'hgss3', name: 'HS—Undaunted' },
  { tpci: 'UL', ptcgIo: 'hgss2', tcgdexSeries: 'hgss', tcgdexSet: 'hgss2', name: 'HS—Unleashed' },
  { tpci: 'HS', ptcgIo: 'hgss1', tcgdexSeries: 'hgss', tcgdexSet: 'hgss1', name: 'HeartGold & SoulSilver' },
  { tpci: 'HGSSP', ptcgIo: 'hgssp', tcgdexSeries: 'hgss', tcgdexSet: 'hgssp', name: 'HGSS Black Star Promos' },

  // Platinum & Diamond & Pearl
  { tpci: 'AR', ptcgIo: 'pl4', tcgdexSeries: 'pl', tcgdexSet: 'pl4', name: 'Platinum—Arceus' },
  { tpci: 'SV', ptcgIo: 'pl3', tcgdexSeries: 'pl', tcgdexSet: 'pl3', name: 'Platinum—Supreme Victors' },
  { tpci: 'RR', ptcgIo: 'pl2', tcgdexSeries: 'pl', tcgdexSet: 'pl2', name: 'Platinum—Rising Rivals' },
  { tpci: 'PL', ptcgIo: 'pl1', tcgdexSeries: 'pl', tcgdexSet: 'pl1', name: 'Platinum' },
  { tpci: 'SF', ptcgIo: 'dp7', tcgdexSeries: 'dp', tcgdexSet: 'dp7', name: 'Stormfront' },
  { tpci: 'LA', ptcgIo: 'dp6', tcgdexSeries: 'dp', tcgdexSet: 'dp6', name: 'Legends Awakened' },
  { tpci: 'MD', ptcgIo: 'dp5', tcgdexSeries: 'dp', tcgdexSet: 'dp5', name: 'Majestic Dawn' },
  { tpci: 'GE', ptcgIo: 'dp4', tcgdexSeries: 'dp', tcgdexSet: 'dp4', name: 'Great Encounters' },
  { tpci: 'SW', ptcgIo: 'dp3', tcgdexSeries: 'dp', tcgdexSet: 'dp3', name: 'Secret Wonders' },
  { tpci: 'MT', ptcgIo: 'dp2', tcgdexSeries: 'dp', tcgdexSet: 'dp2', name: 'Mysterious Treasures' },
  { tpci: 'DP', ptcgIo: 'dp1', tcgdexSeries: 'dp', tcgdexSet: 'dp1', name: 'Diamond & Pearl' },
  { tpci: 'DPP', ptcgIo: 'dpp', tcgdexSeries: 'dp', tcgdexSet: 'dpp', name: 'DP Black Star Promos' },
  { tpci: 'NP', ptcgIo: 'np', tcgdexSeries: 'pop', tcgdexSet: 'np', name: 'Nintendo Black Star Promos' },

  // EX Series
  { tpci: 'PK', ptcgIo: 'ex16', tcgdexSeries: 'ex', tcgdexSet: 'ex16', name: 'EX Power Keepers' },
  { tpci: 'DF', ptcgIo: 'ex15', tcgdexSeries: 'ex', tcgdexSet: 'ex15', name: 'EX Dragon Frontiers' },
  { tpci: 'CG', ptcgIo: 'ex14', tcgdexSeries: 'ex', tcgdexSet: 'ex14', name: 'EX Crystal Guardians' },
  { tpci: 'HP', ptcgIo: 'ex13', tcgdexSeries: 'ex', tcgdexSet: 'ex13', name: 'EX Holon Phantoms' },
  { tpci: 'LM', ptcgIo: 'ex12', tcgdexSeries: 'ex', tcgdexSet: 'ex12', name: 'EX Legend Maker' },
  { tpci: 'DS', ptcgIo: 'ex11', tcgdexSeries: 'ex', tcgdexSet: 'ex11', name: 'EX Delta Species' },
  { tpci: 'UF', ptcgIo: 'ex10', tcgdexSeries: 'ex', tcgdexSet: 'ex10', name: 'EX Unseen Forces' },
  { tpci: 'EM', ptcgIo: 'ex9', tcgdexSeries: 'ex', tcgdexSet: 'ex9', name: 'EX Emerald' },
  { tpci: 'DX', ptcgIo: 'ex8', tcgdexSeries: 'ex', tcgdexSet: 'ex8', name: 'EX Deoxys' },
  { tpci: 'TRR', ptcgIo: 'ex7', tcgdexSeries: 'ex', tcgdexSet: 'ex7', name: 'EX Team Rocket Returns' },
  { tpci: 'RG', ptcgIo: 'ex6', tcgdexSeries: 'ex', tcgdexSet: 'ex6', name: 'EX FireRed & LeafGreen' },
  { tpci: 'HL', ptcgIo: 'ex5', tcgdexSeries: 'ex', tcgdexSet: 'ex5', name: 'EX Hidden Legends' },
  { tpci: 'MA', ptcgIo: 'ex4', tcgdexSeries: 'ex', tcgdexSet: 'ex4', name: 'EX Team Magma vs Team Aqua' },
  { tpci: 'DR', ptcgIo: 'ex3', tcgdexSeries: 'ex', tcgdexSet: 'ex3', name: 'EX Dragon' },
  { tpci: 'SS', ptcgIo: 'ex2', tcgdexSeries: 'ex', tcgdexSet: 'ex2', name: 'EX Sandstorm' },
  { tpci: 'RS', ptcgIo: 'ex1', tcgdexSeries: 'ex', tcgdexSet: 'ex1', name: 'EX Ruby & Sapphire' },

  // e-Card / Neo / Gym / WOTC Base
  { tpci: 'SK', ptcgIo: 'ecard3', tcgdexSeries: 'ecard', tcgdexSet: 'ecard3', name: 'Skyridge' },
  { tpci: 'AQ', ptcgIo: 'ecard2', tcgdexSeries: 'ecard', tcgdexSet: 'ecard2', name: 'Aquapolis' },
  { tpci: 'EX', ptcgIo: 'ecard1', tcgdexSeries: 'ecard', tcgdexSet: 'ecard1', name: 'Expedition Base Set' },
  { tpci: 'LC', ptcgIo: 'base6', tcgdexSeries: 'base', tcgdexSet: 'base6', name: 'Legendary Collection' },
  { tpci: 'N4', ptcgIo: 'neo4', tcgdexSeries: 'neo', tcgdexSet: 'neo4', name: 'Neo Destiny' },
  { tpci: 'N3', ptcgIo: 'neo3', tcgdexSeries: 'neo', tcgdexSet: 'neo3', name: 'Neo Revelation' },
  { tpci: 'SI', ptcgIo: 'si1', tcgdexSeries: 'neo', tcgdexSet: 'si1', name: 'Southern Islands' },
  { tpci: 'N2', ptcgIo: 'neo2', tcgdexSeries: 'neo', tcgdexSet: 'neo2', name: 'Neo Discovery' },
  { tpci: 'N1', ptcgIo: 'neo1', tcgdexSeries: 'neo', tcgdexSet: 'neo1', name: 'Neo Genesis' },
  { tpci: 'G2', ptcgIo: 'gym2', tcgdexSeries: 'gym', tcgdexSet: 'gym2', name: 'Gym Challenge' },
  { tpci: 'G1', ptcgIo: 'gym1', tcgdexSeries: 'gym', tcgdexSet: 'gym1', name: 'Gym Heroes' },
  { tpci: 'TR', ptcgIo: 'base5', tcgdexSeries: 'base', tcgdexSet: 'base5', name: 'Team Rocket' },
  { tpci: 'B2', ptcgIo: 'base4', tcgdexSeries: 'base', tcgdexSet: 'base4', name: 'Base Set 2' },
  { tpci: 'FO', ptcgIo: 'base3', tcgdexSeries: 'base', tcgdexSet: 'base3', name: 'Fossil' },
  { tpci: 'JU', ptcgIo: 'base2', tcgdexSeries: 'base', tcgdexSet: 'base2', name: 'Jungle' },
  { tpci: 'BS', ptcgIo: 'base1', tcgdexSeries: 'base', tcgdexSet: 'base1', name: 'Base Set' },
  { tpci: 'PR', ptcgIo: 'basep', tcgdexSeries: 'base', tcgdexSet: 'basep', name: 'Wizards Black Star Promos' },

  // Special / McDonald's / Best of Game / Misc Promos (tpci: '' prevents wrong Limitless URL collisions)
  { tpci: '', ptcgIo: 'bp', tcgdexSeries: 'base', tcgdexSet: 'bog', name: 'Best of Game' },
  { tpci: '', ptcgIo: 'mcd11', tcgdexSeries: 'bw', tcgdexSet: '2011bw', name: "McDonald's Collection 2011" },
  { tpci: '', ptcgIo: 'mcd12', tcgdexSeries: 'bw', tcgdexSet: '2012bw', name: "McDonald's Collection 2012" },
  { tpci: '', ptcgIo: 'mcd14', tcgdexSeries: 'xy', tcgdexSet: '2014xy', name: "McDonald's Collection 2014" },
  { tpci: '', ptcgIo: 'mcd15', tcgdexSeries: 'xy', tcgdexSet: '2015xy', name: "McDonald's Collection 2015" },
  { tpci: '', ptcgIo: 'mcd16', tcgdexSeries: 'xy', tcgdexSet: '2016xy', name: "McDonald's Collection 2016" },
  { tpci: '', ptcgIo: 'mcd17', tcgdexSeries: 'sm', tcgdexSet: '2017sm', name: "McDonald's Collection 2017" },
  { tpci: '', ptcgIo: 'mcd18', tcgdexSeries: 'sm', tcgdexSet: '2018sm', name: "McDonald's Collection 2018" },
  { tpci: '', ptcgIo: 'mcd19', tcgdexSeries: 'sm', tcgdexSet: '2019sm', name: "McDonald's Collection 2019" },
  { tpci: '', ptcgIo: 'mcd21', tcgdexSeries: 'swsh', tcgdexSet: '2021swsh', name: "McDonald's Collection 2021" },
  { tpci: '', ptcgIo: 'mcd22', tcgdexSeries: 'swsh', tcgdexSet: '2022swsh', name: "McDonald's Collection 2022" },
  { tpci: '', ptcgIo: '2023sv', tcgdexSeries: 'sv', tcgdexSet: '2023sv', name: "McDonald's Collection 2023" },
  { tpci: '', ptcgIo: '2024sv', tcgdexSeries: 'sv', tcgdexSet: '2024sv', name: "McDonald's Collection 2024" },
];

const LOOKUP_INDEX = new Map<string, SetSyncEntry>();
for (const entry of SET_SYNC_TABLE) {
  if (entry.tpci) LOOKUP_INDEX.set(entry.tpci.toLowerCase(), entry);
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

export function wrapPtcgIoProxy(url: string): string {
  if (!url) return url;
  if (url.startsWith('https://images.pokemontcg.io/')) {
    return `/api/tcg/image?url=${encodeURIComponent(url)}`;
  }
  return url;
}

export function proxiedPtcgIoUrl(
  setCode: string,
  setNumber: string | number,
  hires = true,
): string | null {
  const raw = ptcgIoUrl(setCode, setNumber, hires);
  return raw ? wrapPtcgIoProxy(raw) : null;
}

export function tcgplayerCdnUrls(productId: number): { large: string; small: string } {
  return {
    large: `https://tcgplayer-cdn.tcgplayer.com/product/${productId}_in_1000x1000.jpg`,
    small: `https://tcgplayer-cdn.tcgplayer.com/product/${productId}_in_400x400.jpg`,
  };
}

const POCKET_SET_RE = /^(?:[AB]\d+[a-z]?|P-[A-Z])$/i;

export function pocketLimitlessUrl(
  setCode: string,
  setNumber: string | number,
): string | null {
  const trimmed = setCode.trim();
  if (!POCKET_SET_RE.test(trimmed)) return null;
  const code = trimmed.toUpperCase().replace(/^([AB]\d+)([A-Z])$/, (_, p1, p2) => `${p1}${p2.toLowerCase()}`);
  const padNum = pad3Number(setNumber);
  return `https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/pocket/${code}/${code}_${padNum}_EN.webp`;
}

export function limitlessUrl(
  setCode: string,
  setNumber: string | number,
  lang: 'pt' | 'en' = 'en',
): string | null {
  const entry = findSet(setCode);
  // If set is mapped with empty tpci (e.g. sub-set like 30th-c, cel25cc, swsh4.5sv), never guess a parent set URL
  if (entry && !entry.tpci) return null;
  const tpci = (entry?.tpci || setCode).toUpperCase().trim();
  if (!tpci) return null;
  if (POCKET_SET_RE.test(tpci)) return null;
  const padNum = pad3Number(setNumber);
  const langSuffix = lang === 'pt' ? 'PT' : 'EN';
  return `https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/${tpci}/${tpci}_${padNum}_R_${langSuffix}.png`;
}

export function tcgdexUrl(
  setCode: string,
  setNumber: string | number,
  lang: 'pt' | 'en' = 'en',
): string | null {
  const entry = findSet(setCode);
  const assetSet = entry?.tcgdexAssetSet || entry?.tcgdexSet;
  if (!entry?.tcgdexSeries || !assetSet) return null;
  const padNum = pad3Number(setNumber);
  return `https://assets.tcgdex.net/${lang}/${entry.tcgdexSeries}/${assetSet}/${padNum}/high.webp`;
}

export function buildImageHierarchy(
  setCode: string,
  setNumber: string | number,
  lang: 'pt' | 'en' = 'en',
): string[] {
  const strippedNum = stripLeadingZeros(setNumber);
  const entry = findSet(setCode);
  const assetSet = entry?.tcgdexAssetSet || entry?.tcgdexSet;

  const directCandidates: Array<string | null> = [
    pocketLimitlessUrl(setCode, setNumber),
    lang === 'pt' ? limitlessUrl(setCode, setNumber, 'pt') : null,
    limitlessUrl(setCode, setNumber, 'en'),
    tcgdexUrl(setCode, setNumber, lang),
    tcgdexUrl(setCode, setNumber, lang === 'en' ? 'pt' : 'en'),
    // Older WOTC / EX sets on TCGdex assets use unpadded card numbers (e.g. /base/base1/4/high.webp)
    entry?.tcgdexSeries && assetSet
      ? `https://assets.tcgdex.net/en/${entry.tcgdexSeries}/${assetSet}/${strippedNum}/high.webp`
      : null,
  ];

  const validDirect = directCandidates.filter((u): u is string => Boolean(u));
  const urls: string[] = [];
  for (const url of validDirect) {
    urls.push(url);
    urls.push(`/api/tcg/image?url=${encodeURIComponent(url)}`);
  }

  // Speculative pokemontcg.io URLs MUST go through /api/tcg/image so 404 card-back PNGs trigger onError
  const ptcgHi = proxiedPtcgIoUrl(setCode, setNumber, true);
  const ptcgLo = proxiedPtcgIoUrl(setCode, setNumber, false);
  if (ptcgHi) urls.push(ptcgHi);
  if (ptcgLo) urls.push(ptcgLo);

  return Array.from(new Set(urls));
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
  'sve',
  'base1',
  'base2',
  'base3',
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
  'energia': 'Energy',
  'energia basica': 'Basic Energy',
  'energia de fogo': 'Basic Fire Energy',
  'energia de fogo basica': 'Basic Fire Energy',
  'energia de agua': 'Basic Water Energy',
  'energia de agua basica': 'Basic Water Energy',
  'energia de planta': 'Basic Grass Energy',
  'energia de planta basica': 'Basic Grass Energy',
  'energia de grama': 'Basic Grass Energy',
  'energia de grama basica': 'Basic Grass Energy',
  'energia de raios': 'Basic Lightning Energy',
  'energia de raios basica': 'Basic Lightning Energy',
  'energia eletrica': 'Basic Lightning Energy',
  'energia psiquica': 'Basic Psychic Energy',
  'energia psiquica basica': 'Basic Psychic Energy',
  'energia de luta': 'Basic Fighting Energy',
  'energia de luta basica': 'Basic Fighting Energy',
  'energia lutadora': 'Basic Fighting Energy',
  'energia de escuridao': 'Basic Darkness Energy',
  'energia de escuridao basica': 'Basic Darkness Energy',
  'energia noturna': 'Basic Darkness Energy',
  'energia de metal': 'Basic Metal Energy',
  'energia de metal basica': 'Basic Metal Energy',
  'energia de aco': 'Basic Metal Energy',
  'energia de fada': 'Fairy Energy',
  'energia dupla incolor': 'Double Colorless Energy',
  'energia incolor dupla': 'Double Colorless Energy',
  'energia dupla turbo': 'Double Turbo Energy',
  'energia jato': 'Jet Energy',
  'energia luminosa': 'Luminous Energy',
  'energia reversa': 'Reversal Energy',
  'energia terapeutica': 'Therapeutic Energy',
  'energia legado': 'Legacy Energy',
  'energia neo superior': 'Neo Upper Energy',
  'energia de prisma': 'Prism Energy',
  'energia nebulosa': 'Mist Energy',
  'energia enriquecedora': 'Enriching Energy',
};
