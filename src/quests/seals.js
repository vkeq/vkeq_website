import * as THREE from 'three';
import { sfx } from '../audio.js';
import { haptic } from '../device.js';
import { t as T } from '../i18n.js';
import { KitBatch, palette } from '../kit.js';
import { LAYER, solid } from '../render.js';
import { SOCKETS, door } from '../rooms/rounddoor.js';
import { reaches } from '../stroke.js';
import { takeCoin } from '../ui.js';
import { among } from './index.js';

// The five golden seals: one in each room that is open from the start, hidden but fair. Whoever comes near hears one and sees it glint.
// When the hero brings them near the round door of the trophy hall they go into its sockets by themselves.

const HEAR = 3; // tiles from which one notices it
const QUIET = 10; // seconds between two chimes
const GLINT = 2.6; // and between two glints
const FLY = 0.7; // seconds from the hero to its socket
const ALL = SOCKETS.length;

/** `at`: its place. `lean`: how it lies (back, and turned), or it floats if there is none. `inside`: it is in the vase nearest to there, and comes out when that breaks. */
const PLACES = {
  entrance: { at: [19.22, 0.045, 15.22], lean: [-Math.PI / 2, Math.PI / 4] }, // half under the corner of the carpet
  treasury: { at: [22.35, 0.42, 11.05], inside: 'vase' },
  bio: { at: [8.35, 0.32, 15.06], lean: [-0.16, 0.1] }, // behind the books that did not fit in the shelf
  social: { at: [28.86, 0.24, 22.9], lean: [-0.3, Math.PI / 2] }, // on the wall, between a barrel and the crystals
  trophies: { at: [23.7, 0.5, 32.5] }, // in plain sight, before the door
};
export function createSeals({ scene, kit, hero, bursts, props, quests, calm }) {
  const over = quests.has('seals');
  const found = over ? Object.keys(PLACES) : among(Object.keys(PLACES), quests.kept('seals'));
  // what was found in another visit is already in the door, but the last one is put in before the eyes of who found it
  let seated = over ? ALL : Math.min(found.length, ALL - 1);
  for (let i = 0; i < seated; i++) door.seat(i);
  door.shut();
  if (over) door.open(true);
  else if (found.length) takeCoin(found.length, null, ALL, true, 'seal');

  const finger = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), new THREE.MeshBasicMaterial({ visible: false }));
  const shape = new KitBatch(kit).add('seal', 0, 0, 0, { scale: 0.62 }).build();
  const gold = solid({ map: palette(), palette: true });
  const golden = () => {
    const m = new THREE.Mesh(shape, gold);
    m.layers.set(LAYER.flat);
    scene.add(m);
    return m;
  };
  const seals = Object.entries(PLACES)
    .filter(([room]) => !found.includes(room))
    .map(([room, { at, lean, inside }]) => {
      const mesh = golden();
      const far = (b) => Math.hypot(b.x - at[0], b.z - at[2]);
      const vase = inside && props.breakables.filter((b) => b.kind === inside).sort((a, b) => far(a) - far(b))[0];
      const [x, z] = vase ? [vase.x, vase.z] : [at[0], at[2]];
      mesh.position.set(x, at[1], z);
      if (lean) mesh.rotation.set(...lean, 0, 'YXZ');
      mesh.add(finger.clone()); // it is small for a finger
      const s = { room, x, z, y: at[1], mesh, vase, floats: !lean, up: 1 };
      // `secret`: the map does not show it
      s.item = { id: 'seal-' + room, x, z, radius: 1.2, prompt: () => T('prompts.seal'), hit: mesh, secret: true, sound: 'seal', action: () => take(s) };
      mesh.visible = !vase;
      if (!vase) props.items.push(s.item);
      return s;
    });
  quests.on('strike', ({ x, z, facing }) => {
    for (const s of seals)
      if (s.vase && reaches({ x, z }, facing, s.x, s.z, 0.2)) {
        s.vase = null;
        s.up = 0; // it jumps out, towards who has freed it: where it was a new vase will stand
        const k = 0.6 / Math.hypot(x - s.x, z - s.z);
        const [dx, dz] = [(x - s.x) * k, (z - s.z) * k];
        for (const o of [s, s.item, s.mesh.position]) ((o.x += dx), (o.z += dz));
        s.mesh.visible = true;
        props.items.push(s.item);
      }
  });

  let camera = null;
  let glint = 0;
  let chime = 0;
  let rest = 0; // seconds until the next one may go to the door
  const flight = { mesh: golden(), k: 1, from: new THREE.Vector3(), to: new THREE.Vector3() };
  flight.mesh.visible = false;

  function take(s) {
    seals.splice(seals.indexOf(s), 1);
    props.items.splice(props.items.indexOf(s.item), 1);
    s.mesh.visible = false;
    found.push(s.room);
    quests.keep('seals', found);
    haptic(20);
    bursts.sparks(s.x, s.y + 0.1, s.z, ['#fffbe0', '#ffd25a', '#ffae3a'], 16, { force: 0.5, up: 0.8 });
    const p = s.mesh.position.clone().project(camera);
    takeCoin(found.length, { x: (p.x * 0.5 + 0.5) * window.innerWidth, y: (-p.y * 0.5 + 0.5) * window.innerHeight }, ALL, calm.matches, 'seal');
    rest = 1.1;
  }
  function seat() {
    const at = door.socket(seated);
    door.seat(seated++);
    sfx.seal(at);
    haptic(12);
    bursts.sparks(at.x, at.y, at.z, ['#fffbe0', '#ffd25a'], 10, { force: 0.5, up: 0.5, spread: 0.05 });
    rest = 0.12;
    if (seated < ALL) return;
    door.open(calm.matches);
    document.querySelector('#hud-seals').hidden = true;
  }

  return {
    update(seconds, dt, now) {
      ({ camera } = now);
      door.update(dt, hero);
      for (const s of seals) {
        if (s.room !== now.room) continue;
        if (s.floats && !calm.matches) {
          s.up = Math.min(1, s.up + dt * 1.8);
          s.mesh.rotation.y += dt * 1.4;
          s.mesh.position.y = s.y + Math.sin(seconds * 2.2) * 0.04 + Math.sin(s.up * Math.PI) * 0.7;
        }
        if (!now.playing || Math.hypot(hero.x - s.x, hero.z - s.z) > HEAR) continue;
        if (seconds > glint) {
          glint = seconds + GLINT;
          bursts.sparks(s.x, s.y + 0.12, s.z, ['#fffbe0', '#ffe48a'], 7, { force: 0.22, up: 0.55, spread: 0.08, long: 0.9 });
        }
        if (seconds > chime) {
          chime = seconds + QUIET;
          sfx['seal-near'](s);
        }
      }
      const { mesh, from, to } = flight;
      if (mesh.visible) {
        flight.k += dt / FLY;
        const k = Math.min(1, flight.k);
        mesh.position.lerpVectors(from, to, k * k * (3 - 2 * k)).y += Math.sin(k * Math.PI) * 0.7;
        mesh.rotation.y = -Math.PI / 2 + (1 - k) * 7;
        if (k === 1) {
          mesh.visible = false;
          seat();
        }
      } else if (seated < found.length && now.playing && (rest -= dt) < 0 && Math.hypot(hero.x - door.at.x, hero.z - door.at.z) < 2.6) {
        if (calm.matches) return seat();
        from.set(hero.x, 0.9, hero.z);
        to.copy(door.socket(seated));
        flight.k = 0;
        mesh.visible = true;
      }
    },
  };
}
