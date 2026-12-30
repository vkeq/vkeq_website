// What the browser remembers. Nothing is written before the visitor accepts, except the answer itself.
// The admin page keeps its own drafts (admin.js, adminkey.js): only vkeq uses it. No DOM here, so `npm run check` can test it.
const ANSWER = 'vkeq-cookies'; // 'yes' or 'no'
const KEYS = ['vkeq-lang', 'vkeq-audio', 'vkeq-quests'];

export function createStore(open) {
  const attempt = (f) => {
    try {
      return f(open()); // the browser can refuse even to give the storage
    } catch {
      return null;
    }
  };
  const now = {}; // for this visit
  let answer = attempt((box) => box.getItem(ANSWER));
  return {
    answer: () => answer,
    get: (key) => now[key] ?? (answer === 'yes' ? attempt((box) => box.getItem(key)) : null),
    set(key, value) {
      now[key] = value;
      if (answer === 'yes') attempt((box) => box.setItem(key, value));
    },
    choose(yes) {
      answer = yes ? 'yes' : 'no';
      attempt((box) => box.setItem(ANSWER, answer));
      for (const key of KEYS) attempt((box) => (yes ? key in now && box.setItem(key, now[key]) : box.removeItem(key)));
    },
  };
}

export const store = createStore(() => localStorage);
