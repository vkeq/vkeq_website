import * as THREE from 'three';
import { KitBatch } from '../kit.js';
import { onWall } from '../cutaway.js';
import { t as T } from '../i18n.js';

// The observatory: x 29..38, z 28..37, a shaft in the rock behind the round door of the trophy hall.
export function buildObservatory(ctx) {
  const { scene, world } = ctx;
  for (let x = 29.5; x < 38; x += 2) for (let z = 28.5; z < 37; z += 2) ctx.kit.add('floor_dirt_large', x, -0.05, z, { strips: { 0: 27, 5: 27 } });
  ctx.kit.add('column', 33.5, 0, 32.5);
  ctx.solid(33.5, 32.5, 0.4);
  ctx.item({ id: 'telescope', x: 33.5, z: 32.5, radius: 1.8, prompt: () => T('prompts.telescope'), hitBox: [33.5, 0.7, 32.5, 1, 1.4, 1], sound: 'telescope', action: () => ctx.actions.gaze() });
  ctx.lamp('#8fb8ff', 10, 8, 33.5, 2.4, 32.5);

  // the round door
  const side = world.cut.side('trophies', 'east');
  const [x, z] = onWall(side, 32.5, -0.25);
  const door = new THREE.Group();
  world.put(new KitBatch(ctx.kit.kit).add('wall', x, 0, z, { turn: side.turn, slot: side.slot, strips: { 0: 61, 1: 62 } }), undefined, door);
  scene.add(door);
  ctx.updaters.push(() => (door.visible = !world.hidden.observatory.visible));
}
