// Language handling: English is the default, Italian is the only alternative.
import { store } from './store.js';

const STRINGS = {
  en: {
    introSub: 'The trader’s dungeon',
    introStart: 'Enter the dungeon',
    introLoading: 'Lighting the torches…',
    introBroken: 'No connection: try again',
    introUnable: 'No 3D here: try another browser',
    introHint: 'WASD, arrows or click to move. Drag to look around. Space for the katana.',
    introHintTouch: 'Joystick or tap the floor to move. Drag to look around.',
    menu: 'Menu',
    rooms: { entrance: 'Entrance Hall', treasury: 'Treasure Room', bio: 'Library', social: 'Portal Room', shrine: 'Secret Garden' },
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
    },
    welcomeTitle: 'Notice board',
    welcomeLead: (n) => `Welcome to <b>${n}</b>'s dungeon, traveller.`,
    welcomeBody: 'Every room holds a piece of my trading world. Walk up to objects and interact: barrels, gold, books and the PC also hide market anecdotes.',
    welcomeRooms: [
      ['#e0a96d', '◀ Library', 'who I am and how I trade'],
      ['#f5c542', '▲ Treasure Room', 'performance and P&L'],
      ['#b48cff', '▶ Portal Room', 'socials and contacts'],
    ],
    controls: ['move', 'go there', 'interact', 'run', 'menu', 'look around', 'zoom', 'DRAG', 'WHEEL', 'katana', 'SPACE'],
    controlsTouch: [
      'Drag the joystick (bottom left) to walk, push it all the way to run',
      'Or tap the floor to walk there',
      'Drag anywhere else to look around, two fingers to zoom',
      'Tap an object, its prompt or the A button to interact',
      'The katana button breaks barrels, crates and vases',
      'Menu jumps straight to any room',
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
    menuBody: "Don't feel like exploring? Jump straight to it:",
    menuItems: { bio: 'About me', chest: 'Performance', portal: 'Socials', welcome: 'Notice board', sword: 'Secret Garden', legal: 'Privacy and terms' },
    menuHint: 'Tip: pick a button and your character walks you there.',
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
    ask: 'Can the game remember your language and sound? No cookies follow you.',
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
    introHintTouch: 'Joystick o un tocco sul pavimento per muoverti. Trascina per girare la vista.',
    menu: 'Menu',
    rooms: { entrance: "Sala d'Ingresso", treasury: 'Sala del Tesoro', bio: 'Biblioteca', social: 'Sala dei Portali', shrine: 'Giardino segreto' },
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
    },
    welcomeTitle: 'Bacheca',
    welcomeLead: (n) => `Ecco il dungeon di <b>${n}</b>, viandante.`,
    welcomeBody: 'Ogni stanza custodisce un pezzo del mio mondo da trader. Avvicinati agli oggetti e interagisci: barili, oro, libri e PC nascondono anche aneddoti sui mercati.',
    welcomeRooms: [
      ['#e0a96d', '◀ Biblioteca', 'chi sono e come opero'],
      ['#f5c542', '▲ Sala del Tesoro', 'performance e P&L'],
      ['#b48cff', '▶ Sala dei Portali', 'social e contatti'],
    ],
    controls: ['muoviti', 'vai lì', 'interagisci', 'corri', 'menu', 'gira la vista', 'zoom', 'TRASCINA', 'ROTELLA', 'katana', 'SPAZIO'],
    controlsTouch: [
      'Trascina il joystick (in basso a sinistra) per camminare, spingilo fino in fondo per correre',
      'Oppure tocca il pavimento per andare lì',
      'Trascina in un altro punto per girare la vista, con due dita fai lo zoom',
      'Tocca un oggetto, la sua scritta o il tasto A per interagire',
      'Il tasto con la katana rompe barili, casse e vasi',
      'Menu ti porta subito in ogni stanza',
    ],
    welcomeRumour: 'Si dice che un muro della Sala del Tesoro suoni vuoto. Con una katana si potrebbe scoprire.',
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
    menuBody: 'Non hai voglia di esplorare? Vai dritto al punto:',
    menuItems: { bio: 'Chi sono', chest: 'Performance', portal: 'Social', welcome: 'Bacheca', sword: 'Giardino segreto', legal: 'Privacy e termini' },
    menuHint: 'Suggerimento: scegli un pulsante e il tuo personaggio ti ci porta.',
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
    ask: 'Il gioco può ricordare la lingua e l’audio che scegli? Nessun cookie ti segue.',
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
