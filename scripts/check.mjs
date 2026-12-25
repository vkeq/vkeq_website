// npm run check : what the browser may remember, and the two languages of the legal texts (no browser needed)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEGAL, PAGES } from '../src/legal.js';
import { createStore } from '../src/store.js';

// nothing is saved without a yes, except the answer
const box = (saved = {}) => ({ saved, getItem: (k) => saved[k] ?? null, setItem: (k, v) => (saved[k] = v), removeItem: (k) => delete saved[k] });
const b = box();
let store = createStore(() => b);
assert.equal(store.answer(), null);
store.set('vkeq-lang', 'it');
assert.equal(store.get('vkeq-lang'), 'it', 'remembered for this visit');
assert.deepEqual(b.saved, {}, 'nothing before the answer');
store.choose(true);
assert.deepEqual(b.saved, { 'vkeq-cookies': 'yes', 'vkeq-lang': 'it' });
store.set('vkeq-audio', '{}');
store = createStore(() => b); // the next visit
assert.deepEqual([store.answer(), store.get('vkeq-lang'), store.get('vkeq-audio')], ['yes', 'it', '{}']);
store.choose(false);
store.set('vkeq-lang', 'en');
assert.deepEqual(b.saved, { 'vkeq-cookies': 'no' }, 'a no cancels what was saved');
assert.equal(createStore(() => box({ 'vkeq-lang': 'it' })).get('vkeq-lang'), null, 'what an older version saved is not read without a yes');
const closed = createStore(() => {
  throw new Error('blocked');
});
closed.choose(true);
closed.set('vkeq-lang', 'it');
assert.equal(closed.get('vkeq-lang'), 'it', 'a browser that refuses does not break the game');

// both languages say the same things: same sections, same links, same number of paragraphs
const count = (text, tag) => text.split(`<${tag}`).length;
const linksIn = (text) => [...text.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
for (const page of PAGES) {
  const [en, it] = [LEGAL.en[page], LEGAL.it[page]];
  assert.ok(LEGAL.en.names[page] && LEGAL.it.names[page] && en && it, page);
  for (const tag of ['p', 'h3', 'li', 'b>', 'button']) assert.equal(count(en, tag), count(it, tag), `${page}: <${tag}`);
  assert.deepEqual(linksIn(en), linksIn(it), page);
  for (const url of linksIn(en)) assert.ok(/^(https:\/\/|mailto:)/.test(url) || PAGES.includes(url.slice(1)), url);
}

// the admin page can change the mailbox and the profiles: the legal texts must follow
const content = JSON.parse(readFileSync(new URL('../src/content.json', import.meta.url)));
const links = linksIn(PAGES.map((page) => LEGAL.en[page]).join(''));
assert.ok(links.includes(`mailto:${content.contactEmail}`), `legal.js does not have the mailbox of content.json: ${content.contactEmail}`);
for (const icon of ['discord', 'tiktok']) {
  const url = content.socials.find((s) => s.icon === icon)?.url;
  assert.ok(links.includes(url), `legal.js does not have the ${icon} link of content.json: ${url}`);
}

console.log('check ok');
