// Enters the game from the first screen and waits until the camera has arrived. There the notice board opens by itself,
// except on touch: there it stays shut and the first of the three hints appears. `leave: false` = with the board open. `key` = what opens the title.
module.exports = async (p, { touch = false, leave = true, key = 'Enter' } = {}) => {
  await p.waitForFunction(() => window.__dungeon, null, { timeout: 45000 });
  for (let n = 0, heard; !heard && n < 5; n++, heard = await p.evaluate(() => document.querySelector('#start').ariaBusy)) await (touch ? p.tap('#start') : p.keyboard.press(key)); // in the dark it only brings the lights
  if (touch) {
    await p.waitForFunction(() => !document.querySelector('#hint').hidden, null, { timeout: 15000 });
    if (leave) return;
    await p.evaluate(() => window.__dungeon.goTo('welcome'));
  }
  // ready when it no longer moves: a finger faster than that would miss the button
  await p.waitForFunction(() => !document.querySelector('#panel').hidden && !document.querySelector('.panel-box').getAnimations().length, null, { timeout: 15000 });
  if (!leave) return;
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => document.querySelector('#panel').hidden, null, { timeout: 5000 });
};
