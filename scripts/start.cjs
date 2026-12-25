// Enters the game from the first screen and waits for the notice board, which opens when the camera has arrived.
module.exports = async (p, { touch = false, leave = true } = {}) => {
  await p.waitForFunction(() => window.__dungeon, null, { timeout: 45000 });
  await (touch ? p.tap('#start') : p.keyboard.press('Enter'));
  // ready when it no longer moves: a finger faster than that would miss the button
  await p.waitForFunction(() => !document.querySelector('#panel').hidden && !document.querySelector('.panel-box').getAnimations().length, null, { timeout: 15000 });
  if (!leave) return;
  await (touch ? p.tap('#panel-close') : p.keyboard.press('Escape'));
  await p.waitForFunction(() => document.querySelector('#panel').hidden, null, { timeout: 5000 });
};
