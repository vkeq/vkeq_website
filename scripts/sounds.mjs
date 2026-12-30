// Cuts the real recordings the game uses into public/sounds/<pack>.bin, read by src/audio.js.
// Every recording is free (CC0, or CC BY 3.0 with the credit in the Terms, src/legal.js). They are not in the repository:
// download each one from its page below into <dir>/<source>/<name of the file>, then
//
//   node scripts/sounds.mjs <dir> [pack ...]        (needs ffmpeg)
//
// A pack is the length of its index, the index as JSON, then one MP3 after the other. The index says for each name its takes,
// [bytes, loudness, seconds of the loop], where the loudness is that of the loudest 200 ms in dB: the game sets its levels from it.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

const CC0 = 'CC0 1.0';
const BY = 'CC BY 3.0';
// source: [title, author, licence, page]
const SOURCES = {
  'kenney-impact': ['Impact Sounds', 'Kenney', CC0, 'https://kenney.nl/assets/impact-sounds'],
  'kenney-rpg': ['RPG Audio', 'Kenney', CC0, 'https://kenney.nl/assets/rpg-audio'],
  coins: ['Coins Sound Effects Library', 'Little Robot Sound Factory', BY, 'https://opengameart.org/content/coins-sound-effects-library'],
  cracks: ['35 wooden cracks/hits/destructions', 'independent.nu, posted by qubodup', CC0, 'https://opengameart.org/content/35-wooden-crackshitsdestructions'],
  'wood-metal': ['100 CC0 metal and wood SFX', 'rubberduck', CC0, 'https://opengameart.org/content/100-cc0-metal-and-wood-sfx'],
  breaking: ['75 CC0 breaking / falling / hit sfx', 'rubberduck', CC0, 'https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx'],
  rpg: ['80 CC0 RPG SFX', 'rubberduck', CC0, 'https://opengameart.org/content/80-cc0-rpg-sfx'],
  hundred: ['100 CC0 SFX', 'rubberduck', CC0, 'https://opengameart.org/content/100-cc0-sfx'],
  slime: ['40 CC0 water / splash / slime SFX', 'rubberduck', CC0, 'https://opengameart.org/content/40-cc0-water-splash-slime-sfx'],
  'rpg-pack': ['RPG Sound Pack', 'artisticdude', CC0, 'https://opengameart.org/content/rpg-sound-pack'],
  accessory: ['Fantasy Accessory SFX Library', 'Vehicle', CC0, 'https://opengameart.org/content/fantasy-accessory-sfx-library'],
  tiny: ['Fantasy Sound Effects (Tinysized SFX)', 'Vehicle', CC0, 'https://opengameart.org/content/fantasy-sound-effects-tinysized-sfx'],
  flips: ['10 Book Page Flips', 'StarNinjas', CC0, 'https://opengameart.org/content/10-book-page-flips'],
  swords: ['20 Sword Sound Effects (Attacks and Clashes)', 'StarNinjas', CC0, 'https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes'],
  sack: ['Sack of Gold', 'Amarikah', CC0, 'https://opengameart.org/content/sack-of-gold'],
  weeds: ['Various Sound Effects', 'Spring Spring', CC0, 'https://opengameart.org/content/various-sound-effects-0'],
  rustles: ['20 Rustles of dry leaves', 'qubodup', CC0, 'https://opengameart.org/content/20-rustles-dry-leaves'],
  boulder: ['Moving Boulder', 'themightyglider', CC0, 'https://opengameart.org/content/moving-boulder'],
  mud: ['25 CC0 mud sfx', 'rubberduck', CC0, 'https://opengameart.org/content/25-cc0-mud-sfx'],
  pings: ['31 pings and metal filing sounds', 'bart', CC0, 'https://opengameart.org/content/31-pings-and-metal-filing-sounds'],
};
// the tapes of a school of cinema, all CC0: folder | title | page on archive.org
const TAPES = `
usc-fire | Red Library: Fire | Red_Library_Fire
usc-rocks | SSE Library: Rocks | SSE_Library_ROCKS
usc-water | SSE Library: Water | SSE_Library_WATER
usc-wind | SSE Library: Wind | SSE_Library_WIND
usc-wind-gold | Gold Tape 55-56: Wind | GOLD_TAPE_55_56_Weather-Wind
usc-water-gold | Gold Tape 53-54: Water | GOLD_TAPE_53_54_Water
usc-props-1 | Red Library: Foley Props 1 | Red_Library_Foley_Props_1
usc-props-3 | Red Library: Foley Props 3 | Red_Library_Foley_Props_3
usc-props-4 | Red Library: Foley Props 4 | Red_Library_Foley_Props_4
usc-steps | Red Library: Footsteps 2 | Red_Library_Footsteps_2
usc-air | Red Library: Air, Industry | Red_Library_Air_Industry
usc-swords | Red Library: Weapons, Swords | Red_Library_Weapons_Swords
usc-carts | Red Library: Carts | Red_Library_Carts
usc-fight | SSE Library: Fight | SSE_Library_FIGHT
usc-bells | SSE Library: Bells | SSE_Library_BELLS
usc-electric | Gold Tape 32: Electricity | GOLD_TAPE_32_Electricity
usc-flash | Gold Tape 39: Miscellaneous | GOLD_TAPE_39_Miscellaneous`;
for (const line of TAPES.trim().split('\n')) {
  const [folder, title, page] = line.split(' | ');
  SOURCES[folder] = [title, 'USC Cinema / Sunset Editorial Collection, tapes digitized by Craig Smith', CC0, `https://archive.org/details/${page}`];
}
// the single recordings of freesound.org: number | title | author | licence, when it is not CC0
const FREESOUND = `
1434 | 01SWORD06 | lostchocolatelab
65620 | Inhale_10115a.wav | otherthings
76887 | Medium bowl.wav | airtaxi
83241 | dungeondoorknock.wav | mlestn1
127167 | tibetan  ball.wav | Daphne_in_Wonderland
171070 | space pc1f122 clickhum | relwin
187143 | coins from oak table into wooden box.wav | jankisjes
188050 | Scrape 2. | AntumDeluge
194683 | BreakingVase03.wav | kingsrow
194684 | BreakingVase02.wav | kingsrow
194685 | BreakingVase01.wav | kingsrow
211447 | Drop Coins 1 | FlatHill
211454 | Drop Coins 2 | FlatHill
217767 | ratty squeaks.wav | Reitanna
232935 | Computer Hum.mp3 | bmusic92
249806 | Dripping Water.wav | spookymodem
253645 | Crickets.wav | chris_sciacca
255648 | Wine Glass Hit D6 | spectral9
255651 | Wine Glass Hit A5 | spectral9
255662 | Wine Glass Hit Eb5 | spectral9
256222 | Wine Glass Sustained Note Bb3 | spectral9
273883 | Windchime G3.wav | beskhu
273886 | Windchime C3 b.wav | beskhu
334672 | Intense Sizzling 4 | Yoyodaman234
338219 | Camera shutter analogue film SLR 1/4 02 | cabled_mess
369075 | VSH-02-fist-slam-concrete wall-long.wav | newagesoup
380885 | Water Dropping | morganpurkis
386116 | Anvil - Lokomo A 100 kg - Forging hot steel 1 time | ldezem
386119 | Anvil - Lokomo A 100 kg - Forging very hot steel 1 time | ldezem
386122 | Anvil - Lokomo A 100 kg - Forging extremely hot steel 1 time | ldezem
388518 | SlippersOnWoodenFloor.wav | singingmonk02
389523 | Singing Bowl_23042017 02 [RAW] | cabled_mess
389609 | Crows-Clean_mixdown.wav | 16coreyn
394657 | mourezebellsHPF1.wav | AGC66
394877 | Single Clean Light Sword Whoosh | deleted_user_6479820
395264 | Sword Movement Single 3 | deleted_user_6479820
395265 | Sword Movement Single 2 | deleted_user_6479820
395266 | Sword Movement Single 1 | deleted_user_6479820
395883 | flame in furnace.wav | jokallset
396423 | Glass Bell.WAV | Joedozer
398496 | wind chimes - single 04.wav | Anthousai
398897 | paper - crumple 02.wav | Anthousai
400866 | metallic thumps.wav | eardeer
403167 | Footstep_Tile.wav | FallujahQc | ${BY}
404298 | mechanical keyboard.wav | NicoTech
405112 | WoodType_1_Footstep_LeatherBoot.wav | monte32
405137 | Creak trickling into tiny forest cave (loopable) | Mjeno
405632 | footsteps - ice 03.wav | Anthousai
405633 | footsteps - ice 02.wav | Anthousai
405634 | footsteps - ice 01.wav | Anthousai
405753 | sizzle4-water-into-hot-pan.wav (also in FSD50K, https://doi.org/10.5281/zenodo.4060432) | davidh4976
410404 | Fire.000924_0418.wav | AlexanderChe
414260 | windingOldAlarmClock.wav | tenkism
415137 | singing bowl - single strike 4 | s-light
415438 | Harp Up Run 1.wav | luckylittleraven
417724 | 180207_1752 plate and bowl 2 (faster).wav (also in FSD50K, https://doi.org/10.5281/zenodo.4060432) | toiletrolltube
419741 | Water Echo.wav | eeriedescence
420220 | 37 - 11 Water drops - Short.WAV | 14FPanska_Nemec_Petr
422670 | Coin Drop 2.wav | Lynx_5969
422671 | Coin Drop 1.wav | Lynx_5969
422756 | Footsteps_Stone_2.wav | KieranKeegan
423332 | Clad Quarter 3 | greenvwbeetle
423333 | Clad Quarter 2 | greenvwbeetle
423336 | Clad Quarter 7 | greenvwbeetle
423337 | Clad Quarter 6 | greenvwbeetle
423338 | Clad Quarter 5 | greenvwbeetle
423648 | Mechanical Keyboard | greenvwbeetle
423491 | windchimes2.wav | swordofkings128
462579 | pulling out a sword or knife and putting it back | JoeDoe22`;
for (const line of FREESOUND.trim().split('\n')) {
  const [number, title, author, licence = CC0] = line.split('|').map((s) => s.trim());
  SOURCES[`freesound/${number}`] = [title, author, licence, `https://freesound.org/s/${number}/`];
}

// One line for each name: how its takes are treated, then the takes. A take is [file, from, to, {…}], in seconds, or a list of such
// parts that sound together. In the braces, for a whole name or for one part:
//   lo, hi    nothing under or over this frequency               shelf     [f, dB] more (or less) of everything over f
//   speed     2 = twice as fast and one octave higher            rise      it comes in so many seconds
//   hold      [a, b]: let go between the seconds a and b         at, db    when and how loud a part is inside its take
//   on, tail  where a take begins and ends, dB under its peak    crest     the highest points, dB over the loudness
//   kbps      of the MP3                                         loop      seconds of a ring without a seam, made of each part
//   swells    [n, depth]: the ring comes and goes n times
const FEET = 'freesound/403167.wav';
const KEYS = 'freesound/404298.wav';
const PURSE = 'freesound/187143.wav';
const RAT = 'freesound/217767.wav';
const STEAM = 'usc-water/WATRStm_Large burst of steam_CS_USC.wav';
const TORCH = 'usc-fire/R27-33-Torch Pulled Back and Forth.wav';
const STONES = 'usc-rocks/ROCKCrsh_Heavy stone falling onto stone_CS_USC.wav';
const GLASS = 'freesound/256222.wav';
const WATER = 'usc-water/WATRFlow_large water flowing movement_CS_USC.wav';
const CLOTH = 'usc-props-3/R26-10-Shaking Heavy Cloth.flac';
const TARP = 'usc-props-3/R24-18-Tent or Tarp Whoosh.flac';
const DRAG = 'usc-props-3/R26-07-Large Wooden Object Dragged on Wood Floor.flac';
const SOLES = 'usc-steps/R10-38-Shoes Scraping on Hard Surface.flac';
const FIGHT = 'usc-fight/FGHTBf_Fight and body falls on stone_CS_USC.flac';
const LINKS = 'usc-props-4/R26-19-Foley Chains.flac';
const PLATE = 'freesound/417724.wav';
const PING = (n) => `pings/pings and scrapes - Marker #${n}.wav`;
const DROPS = 'usc-water-gold/G53-16-Water Drip.wav';
const TINKLE = 'freesound/396423.wav';
const BELL = 'usc-bells/BELLHand_Glass bell; medium size_CS_USC.flac';
const WINGS = 'usc-bells/BIRDMisc-WINGS_Bird wings flapping quickly; medium size_CS_USC.flac';
const BOWL = 'freesound/127167.wav';
const CROW = 'freesound/389609.wav';
const SLAB = 'freesound/188050.flac';
const ORE = 'usc-carts/R29-17-Huge Industrial Metal Ore Cart.flac';
const GRIT = 'usc-props-1/R10-52-Large Object Dragged on Ground.flac';
const BLADE = 'usc-swords/R26-31-Large Sword Whooshes.wav';
const KATANA = 'usc-swords/R26-29-Sword Whooshes.wav';
const BLAST = 'usc-air/R28-07-Big Blasts of Air.flac';
const LEATHER = 'usc-props-4/R26-20-Foley Saddle Leather and Chains.flac';
const chinks = (carpet, few) => [[`kenney-impact/footstep_carpet_00${carpet}.ogg`, 0, null, { db: -2 }], [`coins/Coins_Few_${few}.wav`, 0, 0.3, { at: 0.03, speed: 0.8 }]];
const PACKS = {
  // what the hero and the interface need everywhere
  hero: {
    'step-stone': [{ lo: 70, hi: 7000, crest: 18, kbps: 48 }, [FEET, 0.54, 0.96], [FEET, 1.89, 2.31], [FEET, 3.27, 3.69], [FEET, 5.18, 5.6], [FEET, 6.54, 6.96], [FEET, 8.83, 9.25], ['freesound/422756.wav', 0.02, 0.44]],
    swing: [{ on: -30, kbps: 80 }, ['freesound/395264.wav'], ['freesound/395265.wav'], ['freesound/395266.wav'], ['freesound/394877.wav']],
    ring: [{ lo: 2500, hi: 9000, hold: [0.3, 0.9] }, ['tiny/sword-clash-01.wav'], ['freesound/1434.flac']],
    clank: [{ hold: [0.1, 0.6], kbps: 80 }, [['swords/sword_clash.1.ogg'], ['breaking/bfh1_rock_hit_01.ogg']], [['swords/sword_clash.2.ogg'], ['breaking/bfh1_rock_falling_08.ogg']], [['swords/sword_clash.3.ogg'], ['breaking/bfh1_rock_hit_01.ogg', 0, null, { speed: 0.8 }]], [['tiny/sword-clash-04.wav'], ['breaking/bfh1_rock_falling_08.ogg', 0, null, { speed: 0.85 }]]],
    coin: [{ lo: 800, hi: 14000, kbps: 80 }, ['coins/Coins_Single_45.wav'], ['coins/Coins_Single_47.wav'], ['coins/Coins_Single_33.wav'], ['coins/Coins_Single_00.wav'], ['coins/Coins_Single_28.wav'], ['coins/Coins_Single_48.wav']],
    barrel: [{ on: -14, kbps: 64 }, [['cracks/crack05.flac', 0, null, { hold: [0.217, 0.496] }], ['cracks/impactwood03.flac', 0, null, { hold: [0.136, 0.372], at: 0.005, db: -1 }]], [['cracks/crack09.flac', 0, null, { hold: [0.217, 0.496] }], ['cracks/impactwood03.flac', 0, null, { hold: [0.136, 0.372], at: 0.005, db: -2 }]], [['cracks/crack07.flac', 0, null, { hold: [0.217, 0.496] }], ['cracks/impactwood02.flac', 0, null, { hold: [0.136, 0.372], at: 0.005, db: -1 }]]],
    crate: [{ on: -16, hold: [0.3, 0.6], kbps: 64 }, ['wood-metal/wood_breaking_01.ogg'], ['wood-metal/wood_breaking_02.ogg'], ['breaking/bfh1_wood_breaking_03.ogg'], ['cracks/crack04.flac']],
    vase: [{ kbps: 64 }, ['breaking/bfh1_breaking_02.ogg'], ['breaking/bfh1_breaking_03.ogg'], ['breaking/bfh1_rock_breaking_01.ogg']],
    urn: [{ hold: [0.45, 1], kbps: 72 }, ['freesound/194684.wav'], ['freesound/194683.wav', 0, 1.7], ['freesound/194685.wav']],
    'bits-wood': [{}, ['wood-metal/wood_falling_01.ogg'], ['wood-metal/wood_falling_05.ogg'], ['wood-metal/wood_falling_06.ogg'], ['breaking/bfh1_wood_falling_01.ogg']],
    'bits-clay': [{ kbps: 64 }, ['rpg/stones_04.ogg'], ['breaking/bfh1_glass_falling_03.ogg'], ['breaking/bfh1_rock_falling_03.ogg']],
    paper: [{ lo: 90, on: -24, hold: [0.4, 0.8], kbps: 64 }, ['freesound/398897.wav'], ['hundred/paper_03.ogg'], ['hundred/paper_04.ogg']],
    wood: [{ lo: 80, shelf: [500, 8] }, ['kenney-impact/impactWood_light_000.ogg'], ['kenney-impact/impactWood_light_001.ogg'], ['kenney-impact/impactWood_light_002.ogg'], ['kenney-impact/impactWood_light_003.ogg'], ['kenney-impact/impactWood_light_004.ogg']],
    shut: [{ lo: 60, on: -18, shelf: [500, 4] }, ['kenney-rpg/bookPlace1.ogg'], ['kenney-rpg/bookPlace2.ogg'], ['kenney-rpg/bookPlace3.ogg']],
    // two wooden blocks, both tuned to the A of the music
    block: [{}, ['hundred/wooden_01.ogg', 0, null, { speed: 1.149 }], ['wood-metal/wood_hit_07.ogg', 0, null, { speed: 0.786 }]],
    key: [{ lo: 90, on: -20 }, [KEYS, 0.51, 0.7], [KEYS, 1.52, 1.71], [KEYS, 2.62, 2.81], [KEYS, 5.23, 5.42], [KEYS, 7.9, 8.09], [KEYS, 11.19, 11.38]],
    // he rolls and brakes, and what he brushes against: cloth, a chain, a jar on its foot, a stool, coins
    roll: [{ lo: 70, shelf: [900, 5], rise: 0.05, hold: [0.3, 0.55] }, [FIGHT, 8.1, 8.7], [FIGHT, 4.22, 4.8], [FIGHT, 23.7, 24.3]],
    skid: [{ lo: 200, hold: [0.2, 0.42] }, [SOLES, 3.62, 3.95], [SOLES, 6.65, 7.1], [SOLES, 9.05, 9.5]],
    cloth: [{ lo: 90, rise: 0.08, hold: [0.3, 0.6], kbps: 48 }, [CLOTH, 2.04, 2.64], [CLOTH, 15.89, 16.4], [CLOTH, 16.57, 17.2], [CLOTH, 21.2, 21.8]],
    chain: [{ lo: 500, speed: 0.72, hold: [0.2, 0.5] }, [LINKS, 5.88, 6.26], [LINKS, 8.29, 8.72], [LINKS, 23.94, 24.4], [LINKS, 12.88, 13.3]],
    wobble: [{ lo: 120, speed: 0.5, hold: [0.05, 0.75], kbps: 48 }, ...[0.12, 1.1, 2.1, 3.2].map((from) => [PLATE, from, from + 0.4])],
    scrape: [{ lo: 70, hold: [0.3, 0.55] }, [DRAG, 87.05, 87.7], [DRAG, 89.75, 90.4], [DRAG, 75.95, 76.6], [DRAG, 98.42, 99.05]],
    scatter: [{ lo: 700, hi: 12000, speed: 0.72, hold: [0.4, 0.9], kbps: 64 }, ['freesound/422670.wav', 0, 0.8], ['freesound/422671.wav', 0, 0.8], ['freesound/211447.wav', 1.4, 2.1], ['freesound/211454.wav', 1.34, 2.1]],
  },
  // the hall, the torches of every room and the creatures
  entrance: {
    torch: [{ loop: 12.5, kbps: 64 }, [['usc-fire/R28-02-Large Fire Burning.wav', 0.4, 11.4], ['freesound/410404.wav', 0.6, 16.4, { lo: 500, db: -8 }]]],
    air: [{ loop: 15, kbps: 40 }, [['usc-wind/WIND_Steady wind_CS_USC.wav', 0.3, 16.3], ['usc-water-gold/G54-31-Water Lapping.wav', 20, 37, { lo: 120, hi: 900, db: -6 }]]], // and far away the water of the lake
    drip: [{ lo: 200, hold: [0.5, 1.1] }, ['freesound/249806.wav', 0.2, 1.5], ['freesound/249806.wav', 2.1, 3.3], ['freesound/380885.flac'], ['freesound/420220.wav', 0, 0.5]],
    squeak: [{ lo: 300 }, [RAT, 0.18, 0.68], [RAT, 2.7, 3.2], [RAT, 5.51, 6.01], [RAT, 9.21, 9.71], [RAT, 15.94, 16.32]],
    flap: [{ lo: 150, hold: [0.25, 0.45] }, [WINGS, 3.42, 3.88], [WINGS, 5.98, 6.45], [WINGS, 8.44, 8.9], [WINGS, 18.47, 18.95]],
    plop: [{ lo: 50 }, ['rpg-pack/slime4.wav'], ['rpg-pack/slime1.wav'], ['slime/slime_16.ogg'], ['slime/slime_04.ogg']],
    split: [{ lo: 60, hold: [0.35, 0.6] }, ['mud/mud_04.ogg'], ['mud/mud_09.ogg'], ['mud/mud_20.ogg']],
    join: [{ lo: 50 }, ['slime/slime_15.ogg'], ['rpg-pack/slime8.wav']],
    cask: [{ hold: [0.35, 0.65] }, ['freesound/83241.wav', 0.25, 1.2], ['freesound/83241.wav', 1.3]],
    slosh: [{ rise: 0.15, hold: [0.7, 1.2] }, ['usc-water-gold/G54-05-Varied Slosh.wav', 13.2, 14.6], ['usc-water-gold/G54-05-Varied Slosh.wav', 27, 28.4]],
    creak: [{ lo: 100 }, ['kenney-rpg/creak1.ogg'], ['kenney-rpg/creak2.ogg'], ['kenney-rpg/creak3.ogg']],
    thud: [{ shelf: [500, 4] }, ['wood-metal/wood_hit_08.ogg'], ['wood-metal/wood_hit_09.ogg']],
    bell: [{ speed: 0.5, hold: [1.2, 3.4] }, ['freesound/394657.wav', 1.1, 3.4]],
    steam: [{ hold: [0.05, 0.85], kbps: 64 }, [STEAM, 1, 2], [STEAM, 2.4, 3.4], [STEAM, 4, 5]],
    light: [{ hold: [0.5, 1], kbps: 64 }, [['tiny/match-light-01.wav'], [TORCH, 1.55, 2.6, { at: 0.08, db: 2 }]], [['tiny/match-light-01.wav', 0, null, { speed: 0.88 }], [TORCH, 3.8, 4.6, { at: 0.08, db: 2 }]]],
  },
  // the library
  bio: {
    hearth: [{ loop: 14, kbps: 56 }, [['usc-fire/R27-25-Large Fire Burning.wav', 6, 21], ['freesound/410404.wav', 0.6, 16.4, { lo: 200, db: -3 }]]],
    fan: [{ loop: 12, kbps: 40 }, ['freesound/232935.wav', 1, 14.5, { lo: 60 }]],
    'step-wood': [{ shelf: [450, 7], crest: 18 }, ['freesound/405112.wav', 0.1, 0.52], ['freesound/405112.wav', 1.11, 1.53], ['freesound/405112.wav', 2.16, 2.58], ['freesound/405112.wav', 4.35, 4.77], ['freesound/405112.wav', 6.47, 6.89], ['freesound/405112.wav', 8.75, 9.17]],
    'step-rug': [{ lo: 60, crest: 18 }, ['freesound/388518.wav', 0.08, 0.38], ['freesound/388518.wav', 0.86, 1.16], ['freesound/388518.wav', 1.84, 2.14], ['freesound/388518.wav', 3.46, 3.76], ['kenney-impact/footstep_carpet_000.ogg'], ['kenney-impact/footstep_carpet_001.ogg'], ['kenney-impact/footstep_carpet_003.ogg']],
    book: [{ lo: 60, kbps: 64 }, ['flips/book_flip.10.ogg'], ['flips/book_flip.5.ogg'], ['tiny/book-page-01.wav', 0, null, { hold: [0.6, 1] }]],
    page: [{ lo: 80, on: -20, kbps: 64 }, ['kenney-rpg/bookFlip2.ogg'], ['flips/book_flip.1.ogg'], ['flips/book_flip.6.ogg'], ['flips/book_flip.7.ogg'], ['tiny/book-page-02.wav']],
    shelf: [{ lo: 50 }, [['kenney-impact/impactWood_medium_002.ogg'], ['kenney-rpg/bookPlace3.ogg', 0, null, { at: 0.14, db: 3 }]], [['kenney-impact/impactWood_medium_000.ogg'], ['kenney-rpg/bookPlace1.ogg', 0, null, { at: 0.12, db: 3 }]], ['tiny/drawer-open-01.wav', 0, null, { hold: [0.5, 1] }]],
    typing: [{ lo: 120, hold: [0.9, 1.2], kbps: 64 }, ['freesound/423648.wav', 0, 1.2], ['freesound/423648.wav', 1.1, 2.3]],
    wake: [{ kbps: 64 }, [['hundred/switch_01.ogg'], ['freesound/171070.flac', 0, null, { at: 0.12 }], ['freesound/232935.wav', 1, 4.2, { rise: 1.2, hold: [1.6, 2.6], at: 0.3, db: -6 }]]],
    harp: [{ speed: 1.26, hold: [1.6, 3] }, ['freesound/415438.wav', 0, 4]],
  },
  treasury: {
    'step-gold': [{ lo: 60, crest: 18, kbps: 64 }, chinks(0, '04'), chinks(1, '09'), chinks(0, '14'), chinks(1, '19'), chinks(1, '27'), chinks(1, '33')],
    lock: [{ hold: [0.4, 0.55] }, ['accessory/keyhole-lockbox-unlock-01.wav'], ['accessory/keyhole-lockbox-unlock-04.wav']],
    lid: [{ speed: 1.12, lo: 90, hi: 8000, on: -24, hold: [0.75, 1.1] }, ['hundred/door_01.ogg'], ['hundred/door_02.ogg']],
    pour: [{ lo: 500, hi: 10000, on: -20, kbps: 72 }, ['sack/gold_sack.wav', 0, 2.5], [PURSE, 11.46, 12.7]],
    handful: [{ lo: 80, hi: 12000, on: -20, kbps: 72 }, ['accessory/coins-shake-01.wav', 0, null, { speed: 0.72 }], ['accessory/coins-shake-03.wav', 0, null, { speed: 0.72 }], ['coins/Coins_Few_41.wav', 0, null, { speed: 0.72 }], [PURSE, 3.2, 3.7], [PURSE, 7, 7.65]],
    bar: [{ hold: [0.3, 0.6] }, ['freesound/400866.wav', 0, 1.2], ['freesound/400866.wav', 3.4, 4.6]],
    pile: [{ lo: 150, kbps: 64 }, [PURSE, 4.05, 4.55], [PURSE, 5.84, 6.55], [PURSE, 9.01, 9.5], [PURSE, 10.46, 11.05], ['coins/Coins_Few_25.wav', 0, null, { speed: 0.72 }]],
    settle: [{ lo: 400, hold: [0.6, 1], kbps: 64 }, ['freesound/423332.wav'], ['freesound/423333.wav'], ['freesound/423336.wav'], ['freesound/423337.wav'], ['freesound/423338.wav']],
    chimes: [{ speed: 0.5, hold: [1.4, 2.6], kbps: 64 }, ['freesound/423491.wav', 1.1, 2.6], ['freesound/423491.wav', 4, 5.4]],
    // the hollow wall
    crack: [{ on: -24, kbps: 64 }, [['freesound/369075.wav', 0, 0.9], ['breaking/bfh1_rock_breaking_02.ogg', 0, null, { at: 0.02 }]], [['freesound/369075.wav', 0, 0.9, { speed: 0.9 }], ['breaking/bfh1_rock_breaking_03.ogg', 0, null, { at: 0.02 }]], [['freesound/369075.wav', 0, 0.9, { speed: 1.1 }], ['rpg/item_stone_01.ogg', 0, null, { at: 0.02 }]]],
    fall: [{ lo: 35, hold: [2.2, 3.4], kbps: 64 }, [['freesound/369075.wav', 0, 1.6], [STONES, 0.1, 1.2, { at: 0.12, db: 3 }], [STONES, 2.6, 3.5, { at: 0.42, db: 2 }], [STONES, 4.5, 5.5, { at: 0.75, db: 1 }], [STONES, 6.6, 7.55, { at: 1.2, db: -1 }], [STONES, 8.2, 9.3, { at: 1.75, db: -4 }]]],
    rubble: [{ lo: 50 }, ['breaking/bfh1_rock_falling_01.ogg'], ['breaking/bfh1_rock_falling_02.ogg'], ['breaking/bfh1_rock_falling_05.ogg'], ['breaking/bfh1_rock_falling_09.ogg']],
  },
  // the portal room
  social: {
    // a wine glass rubbed with a finger, slowed until it hums on the A and the D of the music (the highest one is for the speaker of a phone)
    hum: [{ loop: 16, kbps: 48 }, [[GLASS, 0, null, { speed: 0.47, lo: 40, hi: 900 }], [GLASS, 3, 20, { speed: 0.94, db: -5, hi: 1500 }], [GLASS, 2, 14, { speed: 0.627, db: -7, hi: 1500 }], [GLASS, 5, 19, { speed: 1.88, db: -9, hi: 3000 }]]],
    whirl: [{ loop: 15, swells: [6, 0.5], kbps: 48 }, [WATER, 0.5, 20, { lo: 90, hi: 3000, speed: 0.8 }]],
    // three wine glasses, all tuned to the same D
    glass: [{ tail: -55, hold: [1.2, 2.4], kbps: 64 }, ['freesound/255648.wav'], ['freesound/255651.wav', 0, null, { speed: 1.32 }], ['freesound/255662.wav', 0, null, { speed: 1.87 }]],
    // a small bowl over a deep one, on the D and on the A
    bowl: [{ hold: [1.6, 3.2] }, [['freesound/389523.wav', 0, 4, { speed: 0.757 }], ['freesound/415137.wav', 0, 4, { speed: 0.807, db: 2 }]], [['freesound/389523.wav', 0, 4, { speed: 0.567 }], ['freesound/415137.wav', 0, 4, { speed: 0.604, db: 2 }]]],
    'step-crystal': [{ lo: 70, crest: 18 }, ['freesound/405632.wav', 0.07, 0.47], ['freesound/405632.wav', 0.59, 0.99], ['freesound/405632.wav', 1.02, 1.38], ['freesound/405633.wav', 0, 0.39], ['freesound/405633.wav', 1.03, 1.18], ['freesound/405634.wav', 0, 0.5]],
    swell: [{ rise: 0.7, hold: [1, 2.2], kbps: 64 }, ...[1, 9].map((from) => [[GLASS, from, from + 3, { speed: 0.94 }], [GLASS, from + 3, from + 5, { speed: 0.627, db: -4 }], [WATER, from + 1, from + 4, { lo: 200, speed: 1.3, db: -2 }]])],
    gong: [{ speed: 0.436, hold: [1.4, 2.8] }, ['hundred/gong_01.ogg']],
  },
  // the secret garden
  shrine: {
    night: [{ loop: 18, kbps: 56 }, [['freesound/253645.wav', 0.3, 20.4, { lo: 1200 }], ['usc-wind-gold/G55-03-Wind in Trees.wav', 40, 59.5, { lo: 150, db: -2 }]]],
    brook: [{ loop: 14, kbps: 56 }, ['freesound/405137.wav', 1, 16.5, { lo: 150 }]],
    leaves: [{ lo: 200, kbps: 56 }, ['rustles/rustle13.flac'], ['rustles/rustle14.flac'], ['rustles/rustle01.flac']],
    chime: [{ hold: [1.4, 2.8] }, ['freesound/273883.wav', 0, 4], ['freesound/273886.wav', 0, 4], ['freesound/398496.wav', 0, 4, { speed: 1.208 }]],
    'step-grass': [{ lo: 60, crest: 18 }, ...[0, 1, 2, 3, 4].map((i) => [`kenney-impact/footstep_grass_00${i}.ogg`]), ['rustles/rustle10.flac', 0, null, { hold: [0.08, 0.3] }]],
    draw: [{ lo: 90, hold: [0.6, 1.4], kbps: 80 }, ['freesound/462579.flac', 16, 17.6], ['freesound/462579.flac', 6.4, 8]],
    sheathe: [{ lo: 60, kbps: 64 }, ['freesound/462579.flac', 3.8, 4.75]],
    mow: [{ lo: 150, hold: [0.15, 0.5], kbps: 64 }, ['weeds/rustling_of_the_weeds.wav'], ['rustles/rustle17.flac'], ['rustles/rustle18.flac'], ['rustles/rustle16.flac']],
    regrow: [{ lo: 200, speed: 0.8, rise: 0.25, on: -40, hold: [0.6, 1.4], kbps: 48 }, ['rustles/rustle19.flac'], ['rustles/rustle20.flac']],
  },
  // what the quests need, in whatever room
  quests: {
    // a tiny glass bell, and a larger one that holds its breath behind it: both on the D of the music, then on the A
    charm: [{ kbps: 64 }, [[TINKLE, 1.1, 1.55, { speed: 1.029, lo: 1500 }], [BELL, 8.7, 12.5, { speed: 1.463, rise: 0.3, hold: [0.8, 2] }]], [[TINKLE, 1.1, 1.55, { speed: 0.771, lo: 1200 }], [BELL, 8.7, 12.5, { speed: 1.096, rise: 0.3, hold: [0.8, 2] }]]],
    far: [{ lo: 1000, kbps: 48 }, ...[1.029, 0.771, 1.155].map((speed) => [TINKLE, 1.1, 1.55, { speed }])],
    // a bronze bowl struck three times, softly: D, A, D
    honour: [{ hold: [1.8, 3.4], kbps: 64 }, [[BOWL, 0.05, 2.5, { speed: 0.434 }], [BOWL, 0.05, 3, { speed: 0.651, at: 0.15, db: -1 }], [BOWL, 0.05, 4, { speed: 0.869, at: 0.32, db: -3 }]]],
    // stone on stone: a quarter of a turn on a base, down into the floor, a wheel that rolls in its groove and stops
    turned: [{ lo: 50, kbps: 64 }, [[SLAB, 0.12, 1.2, { speed: 0.8, rise: 0.12, hold: [0.85, 1.1] }], ['boulder/move_boulder.ogg', 0, null, { rise: 0.1, at: 0.15, db: -3 }], ['boulder/boulder_drop.ogg', 0, null, { hi: 5000, at: 0.93, db: 2 }]], [[SLAB, 0.12, 1.2, { speed: 0.72, rise: 0.12, hold: [0.9, 1.15] }], ['boulder/move_boulder.ogg', 0, null, { speed: 0.9, rise: 0.1, at: 0.15, db: -3 }], ['boulder/boulder_drop.ogg', 0, null, { hi: 5000, speed: 0.9, at: 0.96, db: 2 }]]],
    sunk: [{ lo: 40, kbps: 64 }, [[SLAB, 0.1, 1.22, { speed: 0.56, rise: 0.2, hold: [1.65, 2] }], [ORE, 10, 13, { speed: 0.7, rise: 0.2, hold: [1.7, 2.05] }], [GRIT, 6, 8, { speed: 0.8, rise: 0.3, hold: [1.6, 2], db: -6 }], [STONES, 4.5, 5.5, { at: 1.8, db: 5 }]]],
    wheel: [{ lo: 40, kbps: 64 }, [[ORE, 4, 8, { speed: 0.8, rise: 0.3, hold: [2.4, 2.65] }], [GRIT, 10, 13, { speed: 0.6, rise: 0.3, hold: [2.4, 2.6], db: -4 }], ['boulder/boulder_drop.ogg', 0, null, { hi: 5000, at: 0.02, db: -4 }], ['boulder/boulder_drop.ogg', 0, null, { hi: 5000, speed: 0.8, at: 2.52, db: 2 }], [STONES, 2.6, 3.5, { at: 2.53 }], ...[0.2, 0.85, 1.4, 1.95].map((at) => ['boulder/move_boulder.ogg', 0, null, { rise: 0.2, hold: [0.45, 0.65], at, db: -2 }])]],
    caw: [{ lo: 300, kbps: 64 }, [CROW, 1.89, 2.38], [CROW, 4.03, 4.53], [CROW, 3.24, 3.78]],
    beats: [{ lo: 60, speed: 0.6 }, [WINGS, 13.47, 13.96], [WINGS, 16.54, 17], [WINGS, 17.1, 17.6]],
    blob: [{ lo: 60, kbps: 64 }, [['mud/mud_18.ogg'], ['coins/Coins_Few_04.wav', 0, 0.3, { lo: 800, at: 0.06, db: -4 }]], [['mud/mud_08.ogg'], ['coins/Coins_Few_19.wav', 0, 0.3, { lo: 800, at: 0.06, db: -4 }]], [['mud/mud_11.ogg'], ['coins/Coins_Few_27.wav', 0, 0.3, { lo: 800, at: 0.06, db: -4 }]]],
    burst: [{ lo: 60, hold: [1.2, 2.5], kbps: 72 }, [['mud/mud_02.ogg'], ['freesound/422671.wav', 0, null, { speed: 0.72, lo: 500, at: 0.12, db: 1 }], ['freesound/422670.wav', 0, null, { speed: 0.66, lo: 500, at: 0.35, db: -1 }], ['usc-props-1/R15-81-Metal Clanking Coins.flac', 1.24, 1.95, { lo: 500, at: 0.25, db: -3 }]]],
    breath: [{ lo: 50, hi: 5000, tail: -40 }, ['freesound/65620.wav', 0.25, 1.2, { speed: 0.55 }], ['freesound/65620.wav', 0.25, 1.2, { speed: 0.48 }]],
    turn: [{ on: -36, hold: [0.45, 0.8], kbps: 80 }, ...[[5.8, 10.5], [9.8, 5.4], [17.7, 6.85]].map(([low, high]) => [[BLADE, low, low + 0.5, { speed: 0.55 }], [KATANA, high, high + 0.6, { speed: 0.7, lo: 600, at: 0.02, db: -4 }]])],
  },
  // the hall of trophies
  trophies: {
    velvet: [{ lo: 70, kbps: 64 }, [[TARP, 4.5, 5.42], [CLOTH, 29.65, 30.6, { at: 0.1, db: -4 }]], [[TARP, 12.85, 13.75], [CLOTH, 43.9, 44.8, { at: 0.1, db: -4 }]]],
    // a relay, the tube that takes the current, and its hum
    tube: [{ kbps: 64 }, [['freesound/338219.wav', 0, 0.3, { speed: 0.6 }], ['usc-flash/G39-17-Flashbulb.flac', 8.84, 9.7, { speed: 0.7, at: 0.14, db: 1 }], ['usc-electric/G32-17-Electrical Buzz.flac', 2, 5, { rise: 0.05, hold: [0.5, 1.7], at: 0.14, db: -3 }]]],
    bronze: [{ hold: [2, 4] }, ['freesound/76887.wav', 1, 6.5]],
  },
  forge: {
    furnace: [{ loop: 14, swells: [3, 0.35], kbps: 56 }, [['freesound/395883.wav', 0.5, 12.8], ['freesound/410404.wav', 0.6, 16.4, { lo: 700, db: -7 }]]],
    // iron that cools and ticks
    cooling: [{ lo: 500, hold: [0.2, 0.6], kbps: 48 }, [[PING(1)], [PING(4), 0, null, { at: 0.31, db: -5 }]], [[PING(2), 0, null, { speed: 1.12 }]], [[PING(3)], [PING(1), 0, null, { speed: 1.19, at: 0.14, db: -4 }], [PING(2), 0, null, { at: 0.52, db: -7 }]]],
    // one blow on extremely hot steel, one on very hot steel, one on hot steel: the last one is the brightest
    anvil: [{ tail: -55, hold: [0.8, 1.8], kbps: 72 }, ['freesound/386122.wav'], ['freesound/386119.wav'], ['freesound/386116.wav']],
    quench: [{ kbps: 64 }, ...[['405753.wav', 0.84, 4, 'splash_05', 'bubble_01'], ['334672.wav', 0.1, 3, 'splash_08', 'bubble_03']].map(([hiss, from, to, splash, bubble]) => [[`freesound/${hiss}`, from, to, { hold: [0.4, 2.3] }], [`slime/${splash}.ogg`, 0, null, { db: -2 }], [`slime/${bubble}.ogg`, 0, null, { at: 0.3, db: -7 }]])],
    bellows: [{ lo: 70, kbps: 48 }, ...[[0.35, 16.85], [6.9, 21.4], [20.6, 26.5]].map(([air, creak]) => [[BLAST, air, air + 1.5, { rise: 0.2, hold: [0.6, 1.2] }], [LEATHER, creak, creak + 0.8, { db: -8 }]])],
  },
  observatory: {
    shaft: [{ loop: 20, kbps: 40 }, ['usc-wind/WIND_Whistling wind; good rumble_CS_USC.wav', 36.5, 56.5, { speed: 0.9, lo: 90, hi: 3000 }]],
    deep: [{ speed: 0.8, hold: [0.6, 1.5] }, [DROPS, 8.62, 9.85, { lo: 700 }], [DROPS, 6.36, 7.4, { lo: 700 }], ['freesound/419741.wav', 0.5, 1.9, { lo: 200, hi: 3000 }], ['freesound/419741.wav', 5.48, 7, { lo: 200, hi: 3000 }]],
    brass: [{ lo: 200, kbps: 64 }, [['freesound/414260.wav', 0.28, 1.1, { speed: 0.7 }], ['freesound/338219.wav', 0.34, null, { speed: 0.7, at: 1.1, db: 2 }]], [['freesound/414260.wav', 3, 3.5, { speed: 0.7 }], ['freesound/414260.wav', 3.8, 4.35, { speed: 0.7, at: 0.8 }], ['freesound/338219.wav', 0.34, null, { speed: 0.7, at: 1.6, db: 2 }]]],
    // the breath of the shaft, and the glass bell so slow that it does not seem struck: D and A
    vault: [{ kbps: 56 }, [[BELL, 8.7, 13, { speed: 0.731, rise: 0.6, hold: [1.8, 3.8] }], [BELL, 8.7, 14, { speed: 1.096, rise: 0.8, hold: [1.6, 3.4], at: 0.3, db: -4 }], ['usc-wind/WIND_Whistling wind; good rumble_CS_USC.wav', 27, 30.5, { rise: 1.1, hold: [1.8, 3.4], db: -2 }]]],
  },
};

// ---------- sound as numbers: one channel, 44100 a second
const R = 44100;
const [dir, ...only] = process.argv.slice(2);
if (!dir) throw new Error('usage: node scripts/sounds.mjs <folder with the recordings> [pack ...]');
const recordings = {};
const read = (file) => {
  const b = (recordings[file] ??= execFileSync('ffmpeg', ['-v', 'error', '-i', `${dir}/${file}`, '-f', 'f32le', '-ac', '1', '-ar', R, '-'], { maxBuffer: 2 ** 30 }));
  return Float64Array.from(new Float32Array(b.buffer, b.byteOffset, b.length >> 2));
};
const gain = (db) => 10 ** (db / 20);
const top = (x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const clamp = (v) => Math.min(1, Math.max(0, v));

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) [re[i], re[j], im[i], im[j]] = [re[j], re[i], im[j], im[i]];
  }
  for (let size = 2; size <= n; size *= 2)
    for (let k = 0, half = size / 2; k < half; k++) {
      const [c, s] = [Math.cos((2 * Math.PI * k) / size), -Math.sin((2 * Math.PI * k) / size)];
      for (let a = k; a < n; a += size) {
        const b = a + half, r = re[b] * c - im[b] * s, i = re[b] * s + im[b] * c;
        [re[b], im[b]] = [re[a] - r, im[a] - i];
        re[a] += r;
        im[a] += i;
      }
    }
}
/** Every frequency of x times weight(f). Nothing moves in time. */
function shaped(x, weight) {
  const n = 2 ** Math.ceil(Math.log2(x.length + 8192));
  const re = new Float64Array(n), im = new Float64Array(n);
  re.set(x);
  fft(re, im);
  for (let k = 0; k < n; k++) {
    const w = weight((Math.min(k, n - k) * R) / n) / n;
    re[k] *= w;
    im[k] *= -w; // back in time with the same function: conjugate, transform again
  }
  fft(re, im);
  return re.slice(0, x.length);
}
/** Mean power of x over `seconds` around every point. */
function power(x, seconds) {
  const w = Math.round((seconds * R) / 2), sum = new Float64Array(x.length + 1);
  x.forEach((v, i) => (sum[i + 1] = sum[i] + v * v));
  return x.map((_, i) => (sum[Math.min(x.length, i + w)] - sum[Math.max(0, i - w)]) / (2 * w));
}
/** The loudest 200 ms, in dB, heard the way ears do: less of the lows, a little more of the highs. */
function loudness(x) {
  const y = shaped(x, (f) => (1 + 0.58 * clamp((f - 1000) / 1500)) / Math.sqrt(1 + (100 / Math.max(f, 1)) ** 4));
  return 10 * Math.log10(top(power(y, 0.2)) + 1e-12);
}
function faster(x, k) {
  return Float64Array.from({ length: Math.floor((x.length - 3) / k) }, (_, n) => {
    const i = Math.floor(n * k), t = n * k - i, [a, b, c, d] = [x[i - 1] ?? 0, x[i], x[i + 1], x[i + 2]];
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); // a curve through four points
  });
}

// ---------- from a recording to a take
function part([file, from, to, own], common) {
  const o = { ...common, ...own };
  let x = read(file);
  x = x.slice((from ?? 0) * R, to ? to * R : undefined);
  const [edge, more] = o.shelf ?? [1e9, 0];
  x = shaped(x, (f) => (1 + (gain(more) - 1) * clamp(f / edge - 0.5)) / Math.sqrt((1 + ((o.lo ?? 40) / Math.max(f, 0.01)) ** 8) * (1 + (f / (o.hi ?? 1e9)) ** 8)));
  return { x: o.speed ? faster(x, o.speed) : x, o };
}
/** From the first point worth hearing to the last. */
function trimmed(x, { on = -33, tail = -50, fade = 0.25 }) {
  const quick = power(x, 0.002), slow = power(x, 0.02), first = top(quick) * 10 ** (on / 10), last = top(slow) * 10 ** (tail / 10);
  const a = Math.max(0, quick.findIndex((p) => p > first) - 0.003 * R), b = Math.min(x.length, slow.findLastIndex((p) => p > last) + 0.03 * R);
  const y = x.slice(a, b), end = Math.min(fade * R, y.length * 0.3);
  return y.map((v, i) => v * clamp(i / (0.001 * R)) * (0.5 - 0.5 * Math.cos(Math.PI * clamp((y.length - i) / end))));
}
const enveloped = (x, { rise, hold }) => {
  const y = rise || hold ? x.map((v, i) => v * (rise ? 0.5 - 0.5 * Math.cos(Math.PI * clamp(i / R / rise)) : 1) * (hold ? clamp((hold[1] - i / R) / (hold[1] - hold[0])) ** 1.6 : 1)) : x;
  return hold ? y.slice(0, hold[1] * R) : y;
};
const levelled = (x, db) => { const k = gain(db - loudness(x)); return x.map((v) => v * k); };
const mixed = (list, length) => {
  const y = new Float64Array(length ?? Math.max(...list.map(({ x, at }) => x.length + Math.round(at * R))));
  for (const { x, at } of list) for (let i = 0; i < x.length; i++) y[(Math.round(at * R) + i) % y.length] += x[i];
  return y;
};
function hit(parts, common) {
  const x = mixed(parts.map((p) => {
    const { x, o } = part(p, common);
    return { x: levelled(enveloped(trimmed(x, o), o), p[3]?.db ?? 0), at: p[3]?.at ?? 0 };
  }));
  if (!common.crest) return x;
  const limit = gain(loudness(x) + common.crest), knee = limit / 2;
  return x.map((v) => (Math.abs(v) > knee ? Math.sign(v) * (knee + (limit - knee) * Math.tanh((Math.abs(v) - knee) / (limit - knee))) : v));
}
/** A ring of `loop` seconds: stretches of each part laid around it, each fading into the next, the last into the first. */
function ring(parts, common) {
  const n = Math.round(common.loop * R), cross = 0.6 * R;
  const y = mixed(parts.map((p) => {
    const { x } = part(p, common);
    const times = Math.ceil(n / (x.length - cross)), step = n / times, long = Math.floor(step + cross), spare = Math.max(0, x.length - long) / Math.max(1, times - 1);
    const pieces = Array.from({ length: times }, (_, k) => ({ at: (k * step) / R, x: x.slice(k * spare, k * spare + long).map((v, i) => v * Math.sin((Math.PI / 2) * clamp(Math.min(i, long - i) / cross))) }));
    return { x: levelled(mixed(pieces, n), p[3]?.db ?? 0), at: 0 };
  }), n);
  const [swells, depth] = common.swells ?? [1, 0];
  return y.map((v, i) => v * (1 - depth * (0.5 + 0.5 * Math.cos((2 * Math.PI * swells * i) / n))));
}

// ---------- packs
const mp3 = (x, kbps) => execFileSync('ffmpeg', ['-v', 'error', '-f', 'f32le', '-ar', R, '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', `${kbps}k`, '-compression_level', '0', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], { input: Buffer.from(Float32Array.from(x).buffer), maxBuffer: 2 ** 26 });
mkdirSync('public/sounds', { recursive: true });
for (const [name, family] of Object.entries(PACKS)) {
  if (only.length && !only.includes(name)) continue;
  const index = {}, sounds = [];
  for (const [take, [common, ...list]] of Object.entries(family))
    index[take] = list.map((entry) => {
      const parts = typeof entry[0] === 'string' ? [entry] : entry;
      let x = common.loop ? ring(parts, common) : hit(parts, common);
      const db = loudness(x), k = gain(-1.5) / top(x);
      if (common.loop) x = Float64Array.from({ length: x.length + 0.2 * R }, (_, i) => x[(i + x.length - 0.1 * R) % x.length]); // a tenth of a second more on each side
      sounds.push(mp3(x.map((v) => v * k), common.kbps ?? 56));
      return [sounds.at(-1).length, +(db + 20 * Math.log10(k)).toFixed(1), ...(common.loop ? [common.loop] : [])];
    });
  const head = Buffer.from(JSON.stringify(index)), size = Buffer.alloc(4);
  size.writeUInt32LE(head.length);
  const pack = Buffer.concat([size, head, ...sounds]);
  writeFileSync(`public/sounds/${name}.bin`, pack);
  console.log(name, sounds.length, 'takes,', (pack.length / 1024).toFixed(0), 'KB:', Object.entries(index).map(([t, l]) => `${t} ${(l.reduce((s, [b]) => s + b, 0) / 1024).toFixed(0)}`).join(', '));
}

const used = {};
JSON.stringify(PACKS, (_, v) => {
  const source = Object.keys(SOURCES).find((s) => typeof v === 'string' && (v.startsWith(s + '/') || v.startsWith(s + '.')));
  if (typeof v === 'string' && !source) throw new Error('nobody is credited for ' + v);
  if (source) (used[source] ??= new Set()).add(v.slice(v.lastIndexOf('/') + 1));
  return v;
});
const idle = Object.keys(SOURCES).filter((s) => !used[s]);
if (idle.length) throw new Error('sources that no take uses: ' + idle.join(', '));
const credit = ([source, files]) => {
  const [title, author, licence, page] = SOURCES[source];
  return `${title}, by ${author}, ${licence}\n  ${page}\n${source.startsWith('freesound') ? '' : `  ${[...files].sort().join(', ')}\n`}`;
};
writeFileSync('public/sounds/LICENSE.txt', `The packs in this folder hold real recordings by other people, cut, filtered and mixed by scripts/sounds.mjs.
CC0 1.0   https://creativecommons.org/publicdomain/zero/1.0/  free for any use, credit not mandatory: thank you all
CC BY 3.0 https://creativecommons.org/licenses/by/3.0/        free for any use with the credit; they were changed as said above

${Object.entries(used).map(credit).join('\n')}`);
const total = readdirSync('public/sounds').filter((f) => f.endsWith('.bin')).reduce((s, f) => s + readFileSync(`public/sounds/${f}`).length, 0);
console.log('all the packs:', (total / 1024).toFixed(0), 'KB');
