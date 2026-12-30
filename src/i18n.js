// Language handling: English is the default, Italian is the only alternative.
import { store } from './store.js';

export const STRINGS = {
  en: {
    introSub: 'The trader’s dungeon',
    introStart: 'Enter the dungeon',
    introLoading: 'Lighting the torches…',
    introBroken: 'No connection: try again',
    introUnable: 'No 3D here: try another browser',
    introHint: 'WASD, arrows or click to move. Drag to look around. Space for the katana.',
    introHintTouch: 'Left thumb or a tap on the floor to move. Drag to look around.',
    hints: { walk: 'Drag to walk', board: 'Tap to read', strike: 'Strike' },
    menu: 'Menu',
    rooms: { entrance: 'Entrance Hall', treasury: 'Treasure Room', bio: 'Library', social: 'Portal Room', trophies: 'Trophy Hall', shrine: 'Secret Garden', forge: 'Blade Forge', observatory: 'Observatory' },
    labels: {
      welcome: 'Notice board',
      about: 'About me',
      performance: 'Performance',
      social: 'Socials',
    },
    prompts: {
      welcome: 'Read the notice board',
      bio: 'Read the book',
      chest: 'Open the chest',
      portal: 'Enter the portal',
      pc: 'Use the trading PC',
      books: 'Browse the books',
      gold: 'Inspect the gold',
      oil: 'Inspect the oil barrels',
      crates: 'Open the crates',
      sword: 'Take the golden katana',
      swordBack: 'Put the golden katana back',
      bible: 'Read the Bible',
      seal: 'Take the seal',
      bull: 'Turn the bull',
      bear: 'Turn the bear',
      anvil: 'Forge the katana',
      blow: 'Strike when it glows',
      telescope: 'Look at the sky',
      plaque: 'Read the plaque',
      quests: 'Open the book of quests',
      nest: 'Look in the nest',
    },
    welcomeTitle: 'Notice board',
    welcomeLead: (n) => `Welcome to <b>${n}</b>'s dungeon, traveller. Every room holds a piece of my trading world.`,
    welcomeRooms: { bio: 'who I am and how I trade', treasury: 'performance and P&L', social: 'socials and contacts' },
    controls: ['move', 'go there', 'interact', 'run', 'menu', 'look around', 'zoom', 'DRAG', 'WHEEL', 'katana', 'SPACE', 'roll (same key twice)'],
    controlsTouch: [
      'Drag from the bottom left to walk, a joystick comes under your thumb: all the way to run',
      'A quick flick of the thumb on the joystick is a roll',
      'Or tap the floor to walk there',
      'Drag anywhere else to look around, two fingers to zoom',
      'Tap an object, its prompt or the A button to interact',
      'The katana button breaks barrels, crates and vases, and puts out the torches',
      'Menu opens the map: pick a room to walk there',
    ],
    welcomeRumour: 'They say one wall of the Treasure Room sounds hollow. A katana could find out.',
    aboutTitle: 'About me',
    performanceTitle: 'Performance',
    payoutsTitle: 'Payouts',
    payoutsTotal: 'Total paid out',
    payoutsEmpty: 'The chest is still closed: the first payouts will appear here.',
    equityAria: 'Equity curve',
    another: 'Another one',
    verseTitle: 'The Bible',
    anotherVerse: 'Another verse',
    secretFound: 'A secret passage!',
    coins: 'Coins',
    seals: 'Golden seals',
    trophyWon: (name) => `Trophy: ${name}`,
    // its name, the hint on its plaque, and what one reads there once it is done. A hidden one has no hint: nobody hears of it before.
    quests: {
      garden: ['The hollow wall', 'One wall of the Treasure Room sounds hollow. A katana could find out.', 'Behind the wall there was a garden.'],
      statues: ['Bull and bear', 'They stare at whoever comes in. What if both of them looked at the market?', 'Both looked at the chart, and the way to the forge opened.'],
      blade: ['The forged blade', 'Three blows on the anvil, each one when the steel is at its brightest.', 'Three blows in time, and the blade is yours.'],
      seals: ['The five seals', 'Five small golden Vs, one in every room. They chime when somebody is near.', 'Five seals in five sockets, and the round door rolled away.'],
      tape: ['The tape reader', 'The PC in the Library asks who is in control. Five right answers in a row.', 'Five in a row: the tape has no secrets.'],
      slime: ['The golden slime', '', 'Cornered and struck, it burst into a rain of coins.'],
      crow: ['The crow', '', 'It only wanted to show the way.'],
      shadow: ['The shadow', '', 'Ten seconds still in the light, and it taught a new stroke.'],
    },
    questCount: (n, all) => `${n} of ${all} done`,
    allQuests: 'All the quests',
    questDone: 'Done',
    questToDo: 'To do',
    whirl: ['Hold the katana: spinning stroke', 'hold: spinning stroke', 'Hold Space: spinning stroke'],
    hoard: 'The heap of gold grows',
    strike: 'Katana stroke',
    interact: 'Interact',
    map: 'Map of the rooms',
    gameName: "vkeq's 3D dungeon",
    open: 'Open',
    portalTitle: 'Social portal',
    portalBody: 'The portal opens onto all my worlds. Choose where to go:',
    portalEmpty: 'The portal is quiet for now: no links yet.',
    contact: 'Contact',
    menuTitle: 'Menu',
    menuBody: 'Pick a room to walk there.',
    blades: { which: 'Which katana?', silver: 'Black and silver', red: 'Red hot', white: 'Moon white', green: 'Aqua green' },
    menuItems: { bio: 'About me', treasury: 'Performance', social: 'Socials', entrance: 'Notice board', trophies: 'Quests', shrine: 'Golden katana', forge: 'Anvil', observatory: 'Telescope', legal: 'Privacy and terms', admin: 'Admin' },
    close: 'Close',
    music: 'Music',
    effects: 'Sound effects',
    adminTitle: 'Admin access',
    adminBody: 'Enter the admin password to edit payouts, links and the rest of the site.',
    adminPassword: 'Password',
    adminEnter: 'Enter',
    adminChecking: 'Checking…',
    adminWrong: 'Wrong password.',
    adminNotSetup: 'The admin password has not been set yet. Open the admin page and log in with the GitHub token once to create it.',
    adminOpen: 'Open admin page',
    language: 'Language',
    legal: 'Legal',
    ask: 'Remember language, sound and trophies? No\u00a0cookies.',
    askYes: 'Accept',
    askNo: 'Decline',
    askMore: 'Details',
  },
  it: {
    introSub: 'Il dungeon del trader',
    introStart: 'Entra nel dungeon',
    introLoading: 'Accendo le torce…',
    introBroken: 'Connessione assente: riprova',
    introUnable: 'Niente 3D qui: prova un altro browser',
    introHint: 'WASD, frecce o click per muoverti. Trascina per girare la vista. Spazio per la katana.',
    introHintTouch: 'Pollice sinistro o un tocco sul pavimento per muoverti. Trascina per girare la vista.',
    hints: { walk: 'Trascina per camminare', board: 'Tocca per leggere', strike: 'Colpisci' },
    menu: 'Menu',
    rooms: { entrance: "Sala d'Ingresso", treasury: 'Sala del Tesoro', bio: 'Biblioteca', social: 'Sala dei Portali', trophies: 'Sala dei Trofei', shrine: 'Giardino segreto', forge: 'Fucina delle Lame', observatory: 'Osservatorio' },
    labels: {
      welcome: 'Bacheca',
      about: 'Chi sono',
      performance: 'Performance',
      social: 'Social',
    },
    prompts: {
      welcome: 'Leggi la bacheca',
      bio: 'Leggi il libro',
      chest: 'Apri il forziere',
      portal: 'Entra nel portale',
      pc: 'Usa il PC di trading',
      books: 'Sfoglia i libri',
      gold: "Esamina l'oro",
      oil: 'Esamina i barili di petrolio',
      crates: 'Apri le casse',
      sword: 'Prendi la katana d’oro',
      swordBack: 'Rimetti a posto la katana d’oro',
      bible: 'Leggi la Bibbia',
      seal: 'Prendi il sigillo',
      bull: 'Gira il toro',
      bear: "Gira l'orso",
      anvil: 'Forgia la katana',
      blow: 'Colpisci quando brilla',
      telescope: 'Guarda il cielo',
      plaque: 'Leggi la targa',
      quests: 'Apri il libro delle quest',
      nest: 'Guarda nel nido',
    },
    welcomeTitle: 'Bacheca',
    welcomeLead: (n) => `Ecco il dungeon di <b>${n}</b>, viandante. Ogni stanza custodisce un pezzo del mio mondo da trader.`,
    welcomeRooms: { bio: 'chi sono e come opero', treasury: 'performance e P&L', social: 'social e contatti' },
    controls: ['muoviti', 'vai lì', 'interagisci', 'corri', 'menu', 'gira la vista', 'zoom', 'TRASCINA', 'ROTELLA', 'katana', 'SPAZIO', 'capriola (stesso tasto due volte)'],
    controlsTouch: [
      'Trascina dal basso a sinistra per camminare, il joystick compare sotto il pollice: fino in fondo per correre',
      'Un colpetto veloce del pollice sul joystick fa fare una capriola',
      'Oppure tocca il pavimento per andare lì',
      'Trascina in un altro punto per girare la vista, con due dita fai lo zoom',
      'Tocca un oggetto, la sua scritta o il tasto A per interagire',
      'Il tasto con la katana rompe barili, casse e vasi, e spegne le torce',
      'Menu apre la mappa: scegli una stanza per andarci',
    ],
    welcomeRumour: 'Si dice che un muro della Sala del Tesoro suoni vuoto. Con una katana si può scoprire perché.',
    aboutTitle: 'Chi sono',
    performanceTitle: 'Performance',
    payoutsTitle: 'Payout',
    payoutsTotal: 'Totale ricevuto',
    payoutsEmpty: 'Il forziere è ancora chiuso: qui compariranno i primi payout.',
    equityAria: 'Curva di equity',
    another: 'Un altro',
    verseTitle: 'La Bibbia',
    anotherVerse: 'Un altro versetto',
    secretFound: 'Un passaggio segreto!',
    coins: 'Monete',
    seals: 'Sigilli d’oro',
    trophyWon: (name) => `Trofeo: ${name}`,
    quests: {
      garden: ['Il muro cavo', 'Un muro della Sala del Tesoro suona vuoto. Con una katana si può scoprire perché.', "Dietro il muro c'era un giardino."],
      statues: ['Toro e orso', 'Fissano chi entra. E se guardassero tutti e due il mercato?', 'Tutti e due hanno guardato il grafico, e si è aperta la via per la fucina.'],
      blade: ['La lama forgiata', "Tre colpi sull'incudine, ognuno quando l'acciaio brilla di più.", 'Tre colpi a tempo, e la lama è tua.'],
      seals: ['I cinque sigilli', 'Cinque piccole V d’oro, una per stanza. Suonano piano quando qualcuno è vicino.', 'Cinque sigilli al loro posto, e la porta rotonda è rotolata via.'],
      tape: ['Chi legge il nastro', 'Il PC della Biblioteca chiede chi ha il controllo. Cinque risposte giuste di fila.', 'Cinque di fila: il nastro non ha più segreti.'],
      slime: ["Lo slime d'oro", '', "Chiuso in un angolo e colpito, è scoppiato in una pioggia di monete."],
      crow: ['Il corvo', '', 'Voleva solo mostrare la strada.'],
      shadow: ["L'ombra", '', 'Dieci secondi senza muoversi nella luce, e ha insegnato un colpo nuovo.'],
    },
    questCount: (n, all) => `${n} su ${all} fatte`,
    allQuests: 'Tutte le quest',
    questDone: 'Fatta',
    questToDo: 'Da fare',
    whirl: ['Tieni premuta la katana: colpo rotante', 'tieni premuto: colpo rotante', 'Tieni premuto Spazio: colpo rotante'],
    hoard: 'Il mucchio d’oro cresce',
    strike: 'Colpo di katana',
    interact: 'Interagisci',
    map: 'Mappa delle stanze',
    gameName: 'Il dungeon 3D di vkeq',
    open: 'Apri',
    portalTitle: 'Portale dei social',
    portalBody: 'Il portale si apre su tutti i miei mondi. Scegli dove andare:',
    portalEmpty: 'Per ora il portale tace: ancora nessun link.',
    contact: 'Contatti',
    menuTitle: 'Menu',
    menuBody: 'Scegli una stanza per andarci.',
    blades: { which: 'Quale katana?', silver: 'Nera e argento', red: 'Rosso rovente', white: 'Bianco luna', green: 'Verde acqua' },
    menuItems: { bio: 'Chi sono', treasury: 'Performance', social: 'Social', entrance: 'Bacheca', trophies: 'Quest', shrine: 'Katana d’oro', forge: 'Incudine', observatory: 'Telescopio', legal: 'Privacy e termini', admin: 'Admin' },
    close: 'Chiudi',
    music: 'Musica',
    effects: 'Effetti sonori',
    adminTitle: 'Accesso admin',
    adminBody: 'Inserisci la password admin per modificare payout, link e il resto del sito.',
    adminPassword: 'Password',
    adminEnter: 'Entra',
    adminChecking: 'Controllo…',
    adminWrong: 'Password sbagliata.',
    adminNotSetup: "La password admin non è ancora stata impostata. Apri la pagina admin e accedi una volta con il token GitHub per crearla.",
    adminOpen: 'Apri la pagina admin',
    language: 'Lingua',
    legal: 'Note legali',
    ask: 'Ricordare lingua, audio e trofei? Nessun\u00a0cookie.',
    askYes: 'Accetta',
    askNo: 'Rifiuta',
    askMore: 'Dettagli',
  },
};

export const LANGS = ['en', 'it'];
let lang = 'en';
const saved = store.get('vkeq-lang');
if (LANGS.includes(saved)) lang = saved;
const url = new URLSearchParams(location.search).get('lang');
if (LANGS.includes(url)) lang = url;
document.documentElement.lang = lang;

const listeners = new Set();

export function getLang() {
  return lang;
}

export function setLang(l) {
  if (!LANGS.includes(l) || l === lang) return;
  lang = l;
  document.documentElement.lang = l;
  store.set('vkeq-lang', l);
  listeners.forEach((fn) => fn(l));
}

export function onLangChange(fn) {
  listeners.add(fn);
}

// UI string
export function t(key) {
  return key.split('.').reduce((o, k) => o?.[k], STRINGS[lang]) ?? key;
}

// Content field: either a plain value or { en, it }
export function tr(v) {
  if (v && typeof v === 'object' && !Array.isArray(v) && ('en' in v || 'it' in v)) return v[lang] ?? v.en ?? v.it;
  return v;
}

export function locale() {
  return lang === 'it' ? 'it-IT' : 'en-US';
}
