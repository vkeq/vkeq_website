import * as THREE from 'three';
import { KitBatch } from '../kit.js';
import { onWall } from '../cutaway.js';
import { t as T } from '../i18n.js';

// The forge: x 2..9, z 2..11, behind a wall of the treasury that sinks.
export function buildForge(ctx) {
  const { scene, world } = ctx;
  ctx.kit.add('box_large', 5.5, 0, 6.5);
  ctx.solid(5.5, 6.5, 0.4);
  ctx.item({ id: 'anvil', x: 5.5, z: 6.5, radius: 1.7, prompt: () => T('prompts.anvil'), hitBox: [5.5, 0.5, 6.5, 1, 1, 1], sound: 'anvil', action() {} });
  ctx.lamp('#ff7a30', 10, 7, 5.5, 1.6, 4);

  // the wall that hides it
  const side = world.cut.side('treasury', 'west');
  const [x, z] = onWall(side, 6.5, -0.25);
  const wall = new THREE.Group();
  world.put(new KitBatch(ctx.kit.kit).add('wall', x, 0, z, { turn: side.turn, slot: side.slot, strips: { 0: 30, 1: 31 } }), undefined, wall);
  scene.add(wall);
  ctx.updaters.push(() => (wall.visible = !world.hidden.forge.visible));
}
