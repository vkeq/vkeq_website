import { store } from '../store.js';

// The quests: which ones there are, what has been done, and a voice for everything that happens in the dungeon.
// Their names and hints are in i18n.js, their trophies in rooms/trophies.js. Nothing here draws, so scripts/check.mjs can test it.

/** `hidden`: nobody hears of it before it is done. */
export const QUESTS = [{ id: 'garden' }, { id: 'statues' }, { id: 'blade' }, { id: 'seals' }, { id: 'tape' }, { id: 'slime', hidden: true }, { id: 'crow', hidden: true }, { id: 'shadow', hidden: true }];
/** The ones a visitor may hear of: a hidden one only when it is done. */
export const listed = (quests) => QUESTS.filter((q) => !q.hidden || quests.has(q.id));
/** Which of these names were `kept`: for a list that comes from the browser, where anything may be. */
export const among = (names, kept) => names.filter((n) => Array.isArray(kept) && kept.includes(n));
const KEY = 'vkeq-quests';

export function createQuests(box = store) {
  let all = {};
  try {
    all = JSON.parse(box.get(KEY)) ?? {};
  } catch {}
  if (typeof all !== 'object') all = {};
  const known = (id) => QUESTS.some((q) => q.id === id);
  const done = new Set(Array.isArray(all.done) ? all.done.filter(known) : []);
  const ears = {};
  const save = () => box.set(KEY, JSON.stringify({ ...all, done: [...done] }));
  const quests = {
    /** Something happened. What one can hear: 'room' id, 'done' { id, at }, and whatever a quest adds. */
    tell: (what, more) => ears[what]?.forEach((f) => f(more)),
    on: (what, f) => (ears[what] ??= []).push(f),
    has: (id) => done.has(id),
    /** A quest is done, `at` this place. The second time nothing happens. */
    finish(id, at) {
      if (done.has(id)) return;
      done.add(id);
      save();
      quests.tell('done', { id, at });
    },
    /** What else is worth remembering, like the seals already found. Whoever reads it must expect anything: it comes from the browser. */
    kept: (key) => all[key],
    keep(key, value) {
      all[key] = value;
      save();
    },
  };
  return quests;
}
