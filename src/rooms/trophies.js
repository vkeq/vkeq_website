import { t as T } from '../i18n.js';
import { rug } from './decor.js';

// Trophy hall: x 15..25, z 28..37, south of the hall. One pedestal for each quest (quests/index.js).
export function buildTrophies(ctx) {
  rug(ctx, 19, 28, 21, 35, { inset: 0.4 });
  ctx.kit.add('column', 20, 0, 36.4);
  ctx.solid(20, 36.4, 0.4);
  ctx.item({ id: 'trophies', x: 20, z: 36.4, radius: 1.8, prompt: () => T('prompts.plaque'), hitBox: [20, 0.7, 36.4, 1, 1.4, 1], sound: 'board', action() {} });
}
