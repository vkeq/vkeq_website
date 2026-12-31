// The question about what the browser may remember and the legal sections, on the title screen and in MENU:
// nothing saved before the answer, yes / no / change of mind, keyboard, small screens, no requests to other hosts.
// Needs the dev server (npm run dev). Usage: node scripts/qa/legal.cjs [outDir] [desk,keys,phone,phoneL,narrow,tablet]
const { chromium, devices } = require('playwright');
const start = require('../start.cjs');
const OUT = process.argv[2] || 'qa-shots';
const ONLY = (process.argv[3] || '').split(',').filter(Boolean);
const URL = process.env.SITE_URL || 'http://localhost:5173/';
require('fs').mkdirSync(OUT, { recursive: true });
const D = {
  desk: { viewport: { width: 1280, height: 800 } },
  keys: { viewport: { width: 1000, height: 600 } },
  phone: devices['iPhone 13'],
  phoneL: devices['iPhone 13 landscape'],
  narrow: { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true },
  tablet: devices['iPad (gen 7)'],
};
let bad = 0;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  await Promise.all(Object.entries(D).filter(([name]) => !ONLY.length || ONLY.includes(name)).map(async ([name, dev]) => {
    const ctx = await b.newContext({ ...dev, deviceScaleFactor: 1 });
    const ok = (test, what) => (test ? 0 : (bad++, console.log(`${name} FAIL ${what}`)));
    const others = new Set();
    ctx.on('request', (r) => /^(data|blob):/.test(r.url()) || r.url().startsWith(URL) || others.add(r.url()));
    const open = async (url = URL) => {
      const p = await ctx.newPage();
      p.on('pageerror', (e) => ok(false, e.message));
      p.on('console', (m) => m.type() === 'error' && ok(false, m.text()));
      await p.goto(url);
      await p.waitForFunction(() => window.__dungeon, null, { timeout: 45000 });
      return p;
    };
    const press = (p, s) => (dev.hasTouch ? p.tap(s) : p.click(s));
    const saved = (p) => p.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort())));
    const started = (p) => p.evaluate(() => document.querySelector('#intro').classList.contains('gone'));
    const shot = (p, what) => p.screenshot({ path: `${OUT}/legal-${name}-${what}.png` });

    // the title screen: everything visible, nothing over anything else, nothing saved
    let p = await open();
    await shot(p, '1-ask');
    const layout = await p.evaluate(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect();
      const parts = ['#start', '#ask', '#legal', '#lang'].map((s) => [s, box(s)]);
      const wrong = [];
      for (const [s, r] of parts) if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) wrong.push(`${s} out of the screen`);
      for (const [s, r] of parts) for (const [z, q] of parts) if (s < z && r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom) wrong.push(`${s} over ${z}`);
      for (const e of document.querySelectorAll('#ask *, #legal *')) {
        const r = e.getBoundingClientRect(), q = e.closest('#ask, #legal').getBoundingClientRect();
        if (r.width && (r.left < q.left - 1 || r.right > q.right + 1)) wrong.push(`${e.id || e.className || e.tagName} out of its box`);
      }
      const small = [...document.querySelectorAll('#ask button, #ask a, #legal a')].filter((e) => e.getBoundingClientRect().height < (document.documentElement.dataset.input === 'touch' ? 32 : 24)).length;
      if (small) wrong.push(`${small} targets too small`);
      for (const e of document.querySelectorAll('#ask button, #ask a')) {
        const r = e.getBoundingClientRect();
        if (document.elementFromPoint(r.left + r.width / 2, r.bottom - 2) !== e) wrong.push(`a finger on the lower edge of ${e.id} presses something else`);
      }
      const [y, n] = ['#ask-yes', '#ask-no'].map((s) => box(s).width);
      if (Math.abs(y - n) > 1) wrong.push('the two answers do not weigh the same');
      return wrong;
    });
    ok(!layout.length, layout.join(', '));
    ok((await saved(p)) === '{}', 'something is saved before the answer');
    // larger letters than ours: the picture gives way to the strip
    const larger = await p.addStyleTag({ content: '#ask *, #legal * { font-size: 23px !important; }' });
    await p.waitForTimeout(500);
    const over = await p.evaluate(() => document.querySelector('#start').getBoundingClientRect().bottom - document.querySelector('.intro-foot').getBoundingClientRect().top);
    ok(over < 6, `with larger letters the question covers PRESS START (${over.toFixed()}px)`);
    await larger.evaluate((e) => e.remove());

    if (name === 'keys') {
      // keyboard only: Enter on the question answers it, Enter on the start button starts
      const at = () => p.evaluate(() => document.activeElement.id || document.activeElement.className || document.activeElement.textContent);
      ok((await at()) === 'start', 'the start button has the focus');
      await p.keyboard.press('Tab');
      ok((await at()) === 'ask-yes', `Tab goes to the question (${await at()})`);
      await p.keyboard.press('Tab');
      await p.keyboard.press('Tab');
      await p.keyboard.press('Enter');
      await p.waitForFunction(() => document.activeElement.matches('.panel-box'), null, { timeout: 3000 }).catch(() => 0);
      ok((await p.textContent('#panel-title')) === 'Cookies' && !(await started(p)), 'Enter on Details opens the section and does not start the game');
      ok((await at()).includes('panel-box'), `the panel has the focus (${await at()})`);
      for (let i = 0; i < 3; i++) await p.keyboard.press('Tab');
      await p.keyboard.press('Enter'); // close button, Privacy, Terms
      ok((await p.textContent('#panel-title')) === 'Terms' && (await at()) === 'Terms', `the tabs work and keep the focus (${await at()})`);
      await p.keyboard.press('Escape');
      ok((await at()) === 'ask-more' && !(await started(p)), 'Escape closes and gives the focus back');
      await p.keyboard.press('Shift+Tab');
      await p.keyboard.press('Enter');
      ok((await saved(p)) === '{"vkeq-cookies":"no"}' && !(await p.isVisible('#ask')) && !(await started(p)), 'Enter on Decline answers and does not start the game');
      // with the mouse on a flag, then Enter
      await p.click('#lang [data-lang="it"]');
      ok((await p.textContent('#legal')).includes('Termini') && !(await started(p)), 'the links follow the language');
      await p.keyboard.press('Enter');
      ok(await started(p), 'Enter starts the game, also after a click on a flag');
      return ctx.close();
    }

    // the question follows the language; a finger on it does not start the game
    await press(p, '#lang [data-lang="it"]');
    ok((await p.textContent('#ask')).includes('Accetta'), 'the question is in Italian');
    await press(p, '#ask-text');
    ok(!(await started(p)), 'touching the question starts the game');
    await press(p, '#ask-more');
    await p.waitForTimeout(400);
    ok((await p.textContent('#panel-title')) === 'Cookie' && (await p.textContent('#answer')).includes('Non hai ancora risposto'), 'Dettagli opens the section');
    ok((await saved(p)) === '{}', 'reading the details saves something');
    await shot(p, '2-cookies');

    // no, then the next visit
    await press(p, '#panel [data-answer="no"]');
    ok((await p.textContent('#answer')).includes('Hai rifiutato'), 'the no is shown');
    ok((await saved(p)) === '{"vkeq-cookies":"no"}', `a no saves only the answer (${await saved(p)})`);
    await press(p, '#panel-close');
    ok(!(await p.isVisible('#ask')) && !(await started(p)), 'the question is gone, the game waits');
    await shot(p, '3-answered');
    await p.close();
    p = await open();
    ok(!(await p.isVisible('#ask')) && (await p.getAttribute('html', 'lang')) === 'en', 'the next visit does not ask again and remembers nothing');

    // a change of mind, from the menu of the game
    await press(p, '#lang [data-lang="it"]');
    await start(p, { touch: dev.hasTouch });
    await press(p, '#btn-music');
    await press(p, '#btn-menu');
    await p.waitForTimeout(400);
    await shot(p, '4-menu');
    ok(await p.evaluate(() => document.querySelector('.menu').scrollWidth <= document.querySelector('.menu').clientWidth), 'the menu is wider than its panel');
    await press(p, '.menu [data-go="legal"]');
    for (const [page, title] of [['privacy', 'Privacy'], ['terms', 'Termini'], ['contacts', 'Contatti'], ['cookies', 'Cookie']]) {
      await press(p, `.tabs [href="#${page}"]`);
      const now = await p.evaluate(() => {
        const body = document.querySelector('#panel-body');
        const at = body.scrollTop;
        const end = body.getBoundingClientRect().left + body.clientWidth - parseFloat(getComputedStyle(body).paddingRight);
        const wide = [...body.querySelectorAll('*')].some((e) => e.getBoundingClientRect().right > end + 1);
        body.scrollTop = 1e6; // the next section must start from its top
        return { title: document.querySelector('#panel-title').textContent, at, wide, tab: document.querySelector('.tabs [aria-current]').textContent };
      });
      ok(now.title === title && now.tab === title && now.at === 0 && !now.wide, `${page}: ${JSON.stringify(now)}`);
      await p.evaluate(() => (document.querySelector('#panel-body').scrollTop = 0));
      if (page !== 'cookies') await shot(p, `5-${page}`);
      await p.evaluate(() => (document.querySelector('#panel-body').scrollTop = 300));
    }
    await press(p, '#panel [data-answer="yes"]');
    ok((await saved(p)) === '{"vkeq-audio":"{\\"music\\":false,\\"sfx\\":true}","vkeq-cookies":"yes","vkeq-lang":"it"}', `a yes saves what was chosen (${await saved(p)})`);
    await p.keyboard.press('Escape');
    ok(!(await p.isVisible('#panel')), 'Escape closes');
    await p.close();
    p = await open(URL + '#privacy');
    ok((await p.getAttribute('html', 'lang')) === 'it' && (await p.textContent('#panel-title')) === 'Privacy', 'the next visit is in Italian, and #privacy opens the section');
    await press(p, '#panel-close');
    ok(await p.evaluate(() => document.querySelector('#btn-music').classList.contains('off')), 'the music is still off');
    await p.close();

    // a browser that refuses to remember, and what an older version saved
    if (name === 'desk') {
      const c = await b.newContext(dev);
      await c.addInitScript(() => Object.defineProperty(window, 'localStorage', { get: () => { throw new Error('blocked'); } }));
      p = await c.newPage();
      p.on('pageerror', (e) => ok(false, 'blocked storage: ' + e.message));
      await p.goto(URL);
      await p.waitForFunction(() => window.__dungeon, null, { timeout: 45000 });
      await p.click('#ask-yes');
      ok(!(await p.isVisible('#ask')), 'blocked storage: the answer is taken');
      await p.keyboard.press('Enter');
      ok(await started(p), 'blocked storage: the game starts');
      await c.close();
      const old = await b.newContext(dev);
      await old.addInitScript(() => localStorage.setItem('vkeq-lang', 'it'));
      p = await old.newPage();
      await p.goto(URL);
      await p.waitForFunction(() => window.__dungeon, null, { timeout: 45000 });
      ok((await p.isVisible('#ask')) && (await p.getAttribute('html', 'lang')) === 'en', 'what an older version saved is not used without a yes');
      await old.close();
    }
    ok(!others.size, `requests to other hosts: ${[...others].join(' ')}`);
    ok(!(await ctx.cookies()).length, 'there are cookies');
    await ctx.close();
  }));
  await b.close();
  console.log(bad ? `${bad} problems` : 'legal ok');
  process.exit(bad ? 1 : 0);
})();
