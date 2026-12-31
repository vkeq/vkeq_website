import * as THREE from 'three';
import { W as MAP_W, H as MAP_H } from './map.js';
import { CLOTH, CRYSTAL, skins } from './skins.js';
import { SWAY, air, gusts } from './sway.js';

// How a picture is made. Everything happens on the small canvas (one canvas pixel = 2 to 4 pixels of the screen, see `pixelSize`):
// 1. shapes: every solid thing leaves its colour, which way it faces and how far it is
// 2. light: one pass over those pixels adds moon, torches, shadows, corner shade, steps of light and outlines
// 3. effects: flames, halos, sparks, portals, drawn on top and hidden by what stands in front of them
// 4. glow around bright things, then the final colours
// So a torch costs the same wherever it is, a new solid thing costs only its triangles, and nothing is ever recompiled.

// Which pass draws an object: object.layers.set(LAYER.x)
export const LAYER = {
  solid: 0, // still, casts a shadow that is drawn once
  effect: 1, // transparent or made of light
  mover: 2, // moves (hero, creatures): its shadow is drawn every frame
  flat: 3, // still, no shadow of its own: floors, carpets, glowing things
};

const SLOTS = 144;
const LIGHTS = 64;
const MARGIN = 8; // tiles around the map that can be lit too
const CELLS = [MAP_W + MARGIN * 2, MAP_H + MARGIN * 2];

// How much each slot is sunk, in tiles. A thing says its slot with the third number of `pal`; slot 0 never moves.
export const drops = { value: new Float32Array(SLOTS) };
export const time = { value: 0 };
export const speck = { value: 1 }; // how many pixels a spark is wide: the finer the picture, the more
export const heroSpot = { value: new THREE.Vector3() }; // the middle of the hero, for his shadow and for the lights that must not cover him

/** The pattern of dots 4 x 4, 0 to 1, without a list of numbers: a phone would copy it for every pixel. */
export const BAYER = 'float bayer(ivec2 p){ int d = p.x ^ p.y; return (float((d & 1) << 3 | (p.y & 1) << 2 | (d & 2) | (p.y & 2) >> 1) + .5) / 16.; }\n';

export const NOISE = `float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float puff(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }\n`;

// The lake outside the walls (cave.js): how high its surface is, in tiles over the floor, and what lights it, seen from above.
export const LEVEL = -0.9;
export const lake = { value: null };
/** How the water moves at w, `far` tiles from the eye: 0 to 1, mostly in the middle. Far away its waves are bigger, or they would be noise. */
export const RIPPLE = `float ripple(vec2 w, float far, float t) {
    w /= exp2(floor(log2(max(far * far * .0005, .3)) + .5));
    return puff(w + t * .11) * .58 + puff(w * 1.7 - t * vec2(.07, .1) + 9.) * .42;
  }\n`;

// ------------------------------------------------------------------ 1. shapes
const SOLID_VERTEX = `
  uniform float drops[${SLOTS}];
  uniform float time; ${SWAY}
  attribute vec4 pal; attribute vec3 skin;
  varying vec3 vFace, vAt, vTint; varying vec2 vUv, vSkin; varying float vDeep, vDrop, vMade; // vMade is not flat: iPhones would write the list of triangles anew for every drawing
  #include <skinning_pars_vertex>
  void main() {
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    mat4 m = modelMatrix;
    #ifdef USE_INSTANCING
      m = m * instanceMatrix;
    #endif
    vec4 w = m * vec4(transformed, 1.);
    vAt = w.xyz;
    vec4 blown = sway(w.xyz, pal.w);
    w.xyz += blown.xyz;
    vDrop = drops[int(pal.z * 255. + .5)];
    w.y -= vDrop;
    vec4 v = viewMatrix * w;
    vDeep = -v.z;
    vFace = mat3(viewMatrix) * (mat3(m) * objectNormal + vec3(0., blown.w, 0.));
    vTint = vec3(1.);
    #ifdef USE_COLOR
      vTint *= color;
    #endif
    #ifdef USE_INSTANCING_COLOR
      vTint *= instanceColor;
    #endif
    #ifdef PALETTE
      vUv = pal.xy;
      vMade = max(skin.z - 1., 0.); // a shape that says nothing says 0, or 1 if three.js has written its own there
      vSkin = skin.xy / 1024.;
      if (vMade == ${CRYSTAL}.) vSkin += normalize(vFace).xy * .09; // its inner planes turn with the camera
    #else
      vUv = uv; vMade = 0.; vSkin = vec2(0.);
    #endif
    gl_Position = projectionMatrix * v;
  }`;
const SOLID_FRAGMENT = `
  layout(location = 0) out highp vec4 gColour; // colour, then how much the thing is sunk (8 more if it is metal, 16 more if it is the hero) or -1 if it shines by itself
  layout(location = 1) out highp vec4 gShape; // the way it faces (2 numbers), then the distance split in two so that half floats are enough
  uniform vec3 paint; uniform sampler2D map; uniform mediump sampler2DArray skins; uniform float shine, grain, hero;
  varying vec3 vFace, vAt, vTint; varying vec2 vUv, vSkin; varying float vDeep, vDrop, vMade;
  float hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  void main() {
    vec3 c = paint * vTint; float own = shine, metal = 0., dent = 0.;
    #ifdef PALETTE
      vec4 t = texture(map, vUv); c *= t.rgb; if (t.a < .4) { own = 1.; c *= t.a * 7.97; } else if (t.a < .9) metal = 8.;
      vec2 skin = texture(skins, vec3(vSkin, vMade)).rg; // how light, how green
      c = mix(c * skin.r * 1.992, vec3(.12, .3, .1) * (c.r + c.g + c.b), skin.g);
      dent = metal * (skin.r - .5) * .1; // metal is not flat: its glints are small, and move from one dent to the next with the camera
    #elif defined(PICTURE)
      vec4 t = texture(map, vUv); if (t.a < .5) discard; c *= t.rgb;
      #ifdef WOVEN
        c *= texture(skins, vec3(vUv * vec2(textureSize(map, 0)) / 64., ${CLOTH}.)).r * 1.992; // a pixel of the picture is two threads
      #endif
    #endif
    vec3 n = normalize(vFace + 1e-5);
    if (!gl_FrontFacing) n = -n;
    if (metal > 0.) n = normalize(n + vec3(0., dent, 0.));
    if (grain > 0. && own <= 0. && vMade < .5) { // pixels painted on the world, two sizes
      vec3 cell = floor((vAt + .003) * 16.);
      float g = hash(cell) * .6 + hash(floor(cell / 3.) + 7.) * .4;
      c *= 1. + (floor(g * 4.) / 3. - .5) * grain;
    }
    gColour = vec4(min(c, 6.), own > 0. ? -1. : vDrop + metal + hero * 16.);
    n /= abs(n.x) + abs(n.y) + abs(n.z);
    vec2 o = n.z >= 0. ? n.xy : (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.);
    float near = floor(vDeep * 32.) / 32.;
    gShape = vec4(o, near, vDeep - near);
  }`;

/** A material for solid things. `paint` is a THREE.Color kept by reference: change it and the thing changes. `hero: 1` gives the line of moonlight, `woven` threads to a picture. */
export function solid({ paint = new THREE.Color(1, 1, 1), map = null, palette = false, woven = false, shine = 0, grain = 0, hero = 0, side = THREE.FrontSide, vertexColors = false } = {}) {
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    defines: palette ? { PALETTE: 1 } : map ? { PICTURE: 1, ...(woven && { WOVEN: 1 }) } : {},
    uniforms: { drops, time, air, gusts, paint: { value: paint }, map: { value: map }, skins: { value: palette || woven ? skins() : null }, shine: { value: shine }, grain: { value: grain }, hero: { value: hero } },
    vertexShader: SOLID_VERTEX,
    fragmentShader: SOLID_FRAGMENT,
    side,
    vertexColors,
  });
  m.color = paint; // as in three's own materials
  return m;
}

const adopted = new Map();
/** Turns one of three's materials into ours. Transparent ones stay as they are. */
export function adoptMaterial(m) {
  if (m.isShaderMaterial || m.transparent || !(m.isMeshLambertMaterial || m.isMeshBasicMaterial) || !m.visible) return m;
  if (!adopted.has(m)) {
    const shines = m.isMeshBasicMaterial || (m.emissiveIntensity >= 0.5 && m.emissive.getHex() > 0);
    const s = solid({ paint: m.isMeshBasicMaterial || !shines ? m.color : m.emissive.clone().multiplyScalar(m.emissiveIntensity * 1.6), map: m.map, shine: shines ? 1 : 0, grain: shines || m.map ? 0 : 0.12, side: m.side, vertexColors: m.vertexColors });
    s.userData.shines = shines;
    adopted.set(m, s);
  }
  return adopted.get(m);
}
/** Gives every object of the scene our materials and the right layer (call again after adding objects). */
export function adopt(root) {
  root.traverse((o) => {
    if (!o.material || o.layers.mask !== 1) return;
    const list = Array.isArray(o.material) ? o.material : [o.material];
    if (o.isSprite || o.isPoints || list.some((m) => m.transparent)) return o.layers.set(LAYER.effect);
    const ours = list.map(adoptMaterial);
    o.material = Array.isArray(o.material) ? ours : ours[0];
    if (ours.every((m) => m.userData.shines)) o.layers.set(LAYER.flat);
  });
}

// ------------------------------------------------------------------ full-screen passes
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
quad.frustumCulled = false;
const flatCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const whole = (fragmentShader) => 'in highp vec2 u; layout(location = 0) out highp vec4 o;\n' + BAYER + fragmentShader;
const pass = (fragmentShader, uniforms) =>
  new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])),
    depthTest: false,
    depthWrite: false,
    vertexShader: 'out vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: whole(fragmentShader),
  });

// ------------------------------------------------------------------ 2. light
// Where the corner shade looks around a pixel: a spiral, first every other place. If nothing is there the second half is not looked at.
const spiral = (n) => Array.from({ length: n }, (_, k) => (k < n / 2 ? k * 2 : k * 2 - n + 1)).map((i) => `vec2(${[Math.cos(i * 2.4), Math.sin(i * 2.4)].map((v) => (v * Math.sqrt((i + 0.5) / n)).toFixed(4))})`);
const LIGHT = (looks) => `
  const vec2 SPIRAL[${looks}] = vec2[${looks}](${spiral(looks)});
  uniform sampler2D tColour, tShape, tCells; uniform highp sampler2DShadow tMoon, tHero;
  uniform vec2 size, lens; uniform mat4 back, moonAt, heroAt; uniform vec3 moonWay, moon, above, below, haze;
  uniform vec4 lampAt[${LIGHTS}]; uniform vec3 lamp[${LIGHTS}]; uniform vec4 ownAt; uniform vec3 own, heroSpot;
  const float BANDS = 4.34, DITHER = .16;

  vec3 faceOf(vec2 o) { vec3 n = vec3(o, 1. - abs(o.x) - abs(o.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.); return normalize(n); }
  vec3 placeOf(ivec2 p, float d) { return vec3(((vec2(p) + .5) / size * 2. - 1.) * lens * d, -d); }
  ${NOISE}  // Outside the walls: a lake in the dark. No shape is drawn there, so this paints the water where the eye meets its surface, and over the horizon
  // the mist and the dark of the vault. tLake is the light that lies on the water and how near the shore is: see cave.js.
  ${RIPPLE}  uniform float time; uniform sampler2D tLake;
  vec3 night(ivec2 p) {
    vec3 d = mat3(back) * vec3((u * 2. - 1.) * lens, -1.), eye = back[3].xyz;
    float t = bayer(p) * .9, up = d.y / length(d.xz), far = (eye.y - (${LEVEL.toFixed(2)})) / max(-up, 1e-4);
    vec3 mist = haze * mix(vec3(1.05, 1.08, 1.), vec3(.2, .16, .3), floor(smoothstep(-.01, .3, up) * 9. + t) / 9.);
    if (up > -.012) { // over the horizon two more rows of pillars, so far that they are only a shade of the mist
      float b = atan(d.z, d.x) * 8.27606, a = b * .5; // 52 and 26 to a turn
      vec2 i = floor(vec2(a, b)), g = abs(vec2(a, b) - i - .32 - .36 * vec2(h2(i.xx + 5.), h2(i.yy + 9.))) - (.07 + .16 * vec2(h2(i.xx + 1.), h2(i.yy + 2.))) * (1. + .7 * exp(-max(up, 0.) * 40.) + up * 2.2);
      return mist * (g.x < 0. ? .74 : g.y < 0. && h2(i.yy) > .3 ? .87 : 1.);
    }
    vec2 w = eye.xz + normalize(d.xz) * far;
    vec4 l = texture(tLake, (w + 44.) / 128.); l.rgb *= l.rgb;
    float v = ripple(w, far, time), wave = step(.63 + t * .06, v);
    vec3 c = mix(vec3(.004, .017, .034), haze * vec3(.8, 1., .95), floor(smoothstep(10., 120., far) * 9. + t) / 9.);
    c += haze * vec3(.2, .62, .5) * wave * smoothstep(4., 60., far); // the waves catch the mist
    c += floor(l.rgb * 6. + t) / 6. * (.22 + 1.1 * wave);
    c = mix(c, vec3(.012, .075, .095), floor(l.a * 4. + t) / 4. * .6); // shallow water
    if (l.a > .93 + .03 * sin(time * .8 + w.x * 1.7 + w.y * 2.3) && l.a < .998) c = haze * vec3(1.6, 2.2, 1.7);
    if (far < 60.) { // a drop falls from the vault now and then, and makes a ring
      vec2 id = floor(w / 7.); float k = h2(id + 3.1), n = time * .09 + k * 9., f = fract(n), r = distance(w, (id + .3 + .4 * vec2(h2(id + floor(n)), k)) * 7.);
      if (abs(r - f * 1.9) < .03 + far * .0016 && f + t * .5 < .9) c += haze * vec3(1.2, 1.8, 1.4) * (1. - f);
    }
    return c;
  }
  float shade(highp sampler2DShadow map, mat4 m, vec3 at) {
    vec3 q = (m * vec4(at, 1.)).xyz;
    return any(greaterThan(abs(q - .5), vec3(.5))) ? 1. : texture(map, vec3(q.xy, q.z - .0008));
  }
  vec3 glint = vec3(0.), eye; float metal = 0.; // what metal sends back towards the camera
  vec3 shine(vec4 at, vec3 c, vec3 P, vec3 n) {
    vec3 d = at.xyz - P; float q = dot(d, d), w = q / (at.w * at.w); if (w >= 1.) return vec3(0.); // it does not get this far
    float r = sqrt(q + 1e-4); w = 1. - w * w; c *= w * w / (q * .55 + r * .45 + .02);
    if (metal > 0.) { float k = max(dot(n, normalize(d / r + eye + 1e-4)), 0.); k *= k; k *= k; k *= k; glint += c * k * k; }
    return c * max(dot(n, d) / r, 0.);
  }
  void main() {
    ivec2 p = ivec2(gl_FragCoord.xy), last = ivec2(size) - 1;
    vec4 a = texelFetch(tColour, p, 0), s = texelFetch(tShape, p, 0);
    float deep = s.z + s.w;
    if (deep <= 0.) { o = vec4(night(p), 1.); return; }
    bool hero = a.a > 15.; if (hero) a.a -= 16.;
    vec3 n = faceOf(s.xy), P = placeOf(p, deep), c = a.rgb;
    float px = deep * lens.y * 2. / size.y; // size of a pixel at that distance

    // outlines: the edge of a thing is dark, a corner towards us is light, a corner away from us is dark
    float edge = 0., crease = 0., dent = 0., far = max(.08, px * max(2.2, deep * .15)); // in the cave, far away, a side seen from the edge would be a dashed line
    for (int i = 0; i < 4; i++) {
      ivec2 q = p; q[i >> 1] += (i & 1) * 2 - 1; q = clamp(q, ivec2(0), last);
      vec4 t = texelFetch(tShape, q, 0); float d = t.z + t.w; if (d <= 0.) d = 100.;
      vec3 to = P - placeOf(q, d); float behind = dot(n, to);
      if (behind > far && d > deep) edge = 1.;
      else if ((i & 1) == 1 && dot(to, to) < px * px * 49.) { vec3 m = faceOf(t.xy); if (dot(n, m) < .72) { if (behind > dot(m, to)) crease = 1.; else dent = 1.; } }
    }

    float gone = 0.; // how much of a thing is cut away
    if (a.a >= 0.) {
      float ao = 0.; const float R = .5;
      for (int i = 0; i < ${looks}; i++) {
        if (i == ${looks / 2} && ao == 0.) break;
        ivec2 q = p + ivec2(SPIRAL[i] * R / px); if (q != clamp(q, ivec2(0), last)) continue;
        vec4 t = texelFetch(tShape, q, 0); vec3 v = placeOf(q, t.z + t.w) - P; float k = length(v) + 1e-3;
        ao += max(0., dot(v, n) / k - .12) * (1. - smoothstep(R * .4, R * 1.8, k));
      }
      ao = clamp(1. - ao * ${2.1 / looks}, 0., 1.);

      vec3 W = (back * vec4(P, 1.)).xyz, N = mat3(back) * n;
      eye = normalize(back[3].xyz - W); if (a.a > 7.) { metal = 1.; a.a -= 8.; } // the rock of the observatory sinks 6.5
     
      W.y += a.a; gone = smoothstep(.2, .8, a.a); // light falls as if nothing was sunk
      vec3 L = mix(below, above, N.y * .5 + .5);
      float sun = dot(N, moonWay);
      if (sun > 0.) { vec3 at = W + N * .03; float lit = shade(tMoon, moonAt, at); if (lit > 0.) lit = min(lit, shade(tHero, heroAt, at)); L += moon * sun * lit; if (metal > 0.) glint += moon * lit * pow(max(dot(N, normalize(moonWay + eye + 1e-4)), 1e-3), 16.); }
      L += shine(ownAt, own, W, N) * (1. - gone) * (1. - smoothstep(2., 2.6, W.y)); // the lantern of the hero hangs on our side: near it a wall that is cut away, or the name over an arch, would be the lightest thing
      ivec2 cell = ivec2(floor(W.xz + .5)) + ${MARGIN};
      if (cell.x >= 0 && cell.y >= 0 && cell.x < ${CELLS[0]} && cell.y < ${CELLS[1]}) for (int k = 0; k < 2; k++) {
        vec4 ids = texelFetch(tCells, ivec2(cell.x, cell.y + k * ${CELLS[1]}), 0) * 255. + .5; // the strongest first, then zeros
        for (int j = 0; j < 4; j++) { int i = int(ids[j]); if (i == 0) { k = 2; break; } L += shine(lampAt[i - 1], lamp[i - 1], W, N); }
      }
      if (!hero && W.y < .2) { vec2 v = W.xz - heroSpot.xz; L *= 1. - .3 * max(0., 1. - dot(v, v) * 5.); } // the soft shadow under his feet
      L = min(L, 8.);
      float m = max(L.r, max(L.g, L.b));
      L *= mix(ao, 1., clamp(m - 1.2, 0., .5)); // bright places keep their light in the corners
      m = max(max(L.r, max(L.g, L.b)), 1e-4);
      float b = max((floor(sqrt(min(m, 1.4 + m * .3)) * BANDS + (bayer(p) - .5) * DITHER) + .5) / BANDS, .04); // near a lamp things keep their own colour
      c *= L * b * b / m;
      c *= 1. + .45 * crease * smoothstep(.12, .6, m); c *= 1. - .38 * dent * (1. - crease);
      if (metal > 0.) { float k = max(glint.r, max(glint.g, glint.b)); c += (c + vec3(.1, .075, .03)) * floor(min(k * 1.2, 1.2) * 4. + bayer(p) * .7) / 4.; }
      if (hero && edge < .5) { // the hero has a line of moonlight inside his outline, on the side of the moon
        vec2 m = normalize((moonWay * mat3(back)).xy); float line = 0.;
        for (int i = 0; i < 2; i++) { ivec2 q = p; q[i] += m[i] > 0. ? 2 : -2; vec4 t = texelFetch(tShape, clamp(q, ivec2(0), last), 0); float d = t.z + t.w; if (d <= 0. || d > deep + .25) line = 1.; }
        c += vec3(.26, .32, .5) * line * clamp(dot(n.xy, m) * 1.4, 0., 1.);
      }
    } else c *= 1. + .3 * crease;
    // what is cut away is "not here": the dark of the night lies on it, and of its outline only a thin light is left
    c = mix(c, c * .22 + haze * vec3(.1, .08, .16), gone);
    c = mix(c, c * vec3(.2, .17, .3), edge * (1. - gone)); c += haze * edge * gone;
    c = mix(c, haze * vec3(.3, .4, .5), smoothstep(17., 38., deep) * (a.a < 0. ? .3 : .85));
    o = vec4(c, 1.);
  }`;

// ------------------------------------------------------------------ 4. glow and final colours
const BRIGHT = 'precision mediump float; uniform sampler2D t; void main(){ vec3 c = texture(t, u).rgb; o = vec4(min(c * smoothstep(.85, 1.7, max(c.r, max(c.g, c.b))), 6.), 1.); }';
// 13 pixels on a line with 7 reads: a read between two of them gives both
const bell = (i) => Math.exp((-i * i) / 14);
const BLUR = `precision mediump float; uniform sampler2D t; uniform highp vec2 d;
  void main() {
    vec3 c = texture(t, u).rgb; ${[1, 3, 5].map((i) => [bell(i) + bell(i + 1), i + bell(i + 1) / (bell(i) + bell(i + 1))]).map(([w, at]) => `c += (texture(t, u + d * ${at.toFixed(5)}).rgb + texture(t, u - d * ${at.toFixed(5)}).rgb) * ${w.toFixed(5)};`).join(' ')}
    o = vec4(c / ${(1 + 2 * [1, 2, 3, 4, 5, 6].reduce((s, i) => s + bell(i), 0)).toFixed(5)}, 1.);
  }`;
const END = `uniform sampler2D t, b1, b2, b3; uniform float fade;
  vec3 tone(vec3 x) { x *= 1.08; return clamp((x * (2.35 * x + .06)) / (x * (2.2 * x + .62) + .13), 0., 1.); }
  void main() {
    vec3 c = tone(max(texelFetch(t, ivec2(gl_FragCoord.xy), 0).rgb + (texture(b1, u).rgb * .5 + texture(b2, u).rgb * .8 + texture(b3, u).rgb * .9) * .38, 0.));
    c = pow(max(mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.12), 1e-4), vec3(1. / 2.2));
    vec2 v = u - .5; o = vec4(c * (1. - dot(v, v) * .42) * fade, 1.);
  }`;

/** The light a thing must send for END to show exactly this colour: brands. Nearly white is as far as it goes without glowing. */
export function shown(color) {
  const c = color.clone();
  const grey = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
  for (const k of ['r', 'g', 'b']) {
    const y = Math.max(0, Math.min(0.8, grey + (c[k] - grey) / 1.12));
    const [a, b] = [2.35 - 2.2 * y, 0.06 - 0.62 * y];
    c[k] = (Math.sqrt(b * b + 0.52 * a * y) - b) / (2 * a) / 1.08;
  }
  return c;
}

// ------------------------------------------------------------------ the engine
const nearest = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
const shadowMap = (size) => {
  const t = new THREE.WebGLRenderTarget(size, size, { format: THREE.RedFormat, depthTexture: new THREE.DepthTexture(size, size, THREE.UnsignedIntType) });
  t.depthTexture.compareFunction = THREE.LessEqualCompare;
  t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.LinearFilter;
  return t;
};
const caster = new THREE.ShaderMaterial({
  vertexShader: `#include <skinning_pars_vertex>
  void main() {
    #include <skinbase_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    vec4 p = vec4(transformed, 1.);
    #ifdef USE_INSTANCING
      p = instanceMatrix * p;
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * p;
  }`,
  fragmentShader: 'void main() { gl_FragColor = vec4(1.); }',
  side: THREE.DoubleSide,
  colorWrite: false,
});
// one of each kind of thing that casts a shadow: compile() does not know of overrideMaterial, and each kind has its own program
const casters = new THREE.Group();
{
  const shape = new THREE.PlaneGeometry();
  const tinted = new THREE.InstancedMesh(shape, caster, 1);
  tinted.setColorAt(0, new THREE.Color());
  casters.add(new THREE.Mesh(shape, caster), new THREE.SkinnedMesh(shape, caster), new THREE.InstancedMesh(shape, caster, 1), tinted);
}
const FLAT = 1 << LAYER.flat;
const toMap = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
const blind = new THREE.Camera(); // it sees no lamp: three.js would make its programs for so many of them, and then again when they do not count
blind.layers.disableAll();

export function createEngine(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.autoClear = false;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // END makes the last colours. With anything else three.js wants every program twice, for a target and for the screen
  renderer.info.autoReset = false;
  renderer.setOpaqueSort((a, b) => (a.object.layers.mask === FLAT) - (b.object.layers.mask === FLAT) || a.material.id - b.material.id || a.materialVariant - b.materialVariant || a.z - b.z); // floors last: most of them are covered
  const gl = renderer.getContext();
  /** Phones carry a picture in and out of a small fast memory: these parts of the one that is being drawn are not worth it. */
  const forget = (...parts) => gl.invalidateFramebuffer(gl.FRAMEBUFFER, parts);
  // colours that can be brighter than white, in half the room where the card can do it
  const bright3 = renderer.extensions.has('EXT_color_buffer_float') ? { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type } : { type: THREE.HalfFloatType };

  // light comes from the south-west, high up
  const moonWay = new THREE.Vector3(-16, 26, 14).normalize();
  const cells = new THREE.DataTexture(new Uint8Array(CELLS[0] * CELLS[1] * 2 * 4), CELLS[0], CELLS[1] * 2);
  const light = pass(LIGHT(16), {
    tColour: null, tShape: null, tCells: cells, tMoon: null, tHero: null,
    size: new THREE.Vector2(), lens: new THREE.Vector2(), back: new THREE.Matrix4(), moonAt: new THREE.Matrix4(), heroAt: new THREE.Matrix4(),
    moonWay, moon: new THREE.Color('#b4c0ff').multiplyScalar(0.46), above: new THREE.Color('#7f8cff').multiplyScalar(0.16), below: new THREE.Color('#4a2f78').multiplyScalar(0.16), haze: new THREE.Color(),
    lampAt: Array.from({ length: LIGHTS }, () => new THREE.Vector4(0, 0, 0, 1)), lamp: Array.from({ length: LIGHTS }, () => new THREE.Color(0, 0, 0)), ownAt: new THREE.Vector4(0, 0, 0, 1), own: new THREE.Color(0, 0, 0), heroSpot: heroSpot.value,
  });
  const u = light.uniforms;
  Object.assign(u, { time, tLake: lake });
  const bright = pass(BRIGHT, { t: null });
  const blur = pass(BLUR, { t: null, d: new THREE.Vector2() });
  const end = pass(END, { t: null, b1: null, b2: null, b3: null, fade: 1 });

  let low = [1, 1];
  let shapes = null;
  let picture = null;
  let glows = [];
  const stats = { calls: 0, triangles: 0 };

  function resize(w, h) {
    if (low[0] === w && low[1] === h) return;
    low = [w, h];
    renderer.setSize(w, h, false);
    speck.value = Math.max(1, Math.round(Math.min(w, h) / 300));
    for (const t of [shapes, picture, ...glows.flat()]) t?.dispose();
    const depthTexture = new THREE.DepthTexture(w, h);
    shapes = new THREE.WebGLRenderTarget(w, h, { ...nearest, type: THREE.HalfFloatType, count: 2, depthTexture });
    picture = new THREE.WebGLRenderTarget(w, h, { ...nearest, ...bright3, depthTexture });
    glows = [2, 4, 8].map((k) => [0, 1].map(() => new THREE.WebGLRenderTarget(Math.ceil(w / k), Math.ceil(h / k), { ...bright3, depthBuffer: false })));
  }
  function full(material, target) {
    quad.material = material;
    renderer.setRenderTarget(target);
    if (target) forget(gl.COLOR_ATTACHMENT0); // what was there: every pixel is about to be painted
    renderer.render(quad, flatCamera);
  }

  // ---- shadows of the moon: one picture of the whole dungeon drawn once, a small one around the hero drawn every frame
  const still = shadowMap(2048);
  const moving = shadowMap(512);
  const stillCamera = new THREE.OrthographicCamera();
  const movingCamera = new THREE.OrthographicCamera(-3.2, 3.2, 3.2, -3.2, 1, 24);
  stillCamera.layers.set(LAYER.solid);
  movingCamera.layers.set(LAYER.mover);
  u.tMoon.value = still.depthTexture;
  u.tHero.value = moving.depthTexture;
  function castShadows(scene, target, camera, matrix) {
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    matrix.multiplyMatrices(toMap, camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    const sky = scene.background;
    scene.background = null;
    scene.overrideMaterial = caster;
    renderer.setClearColor(0, 0);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
    forget(gl.COLOR_ATTACHMENT0); // only the distance counts
    scene.overrideMaterial = null;
    scene.background = sky;
  }
  const corner = new THREE.Vector3();
  function recast(scene) {
    const middle = new THREE.Vector3(MAP_W / 2, 0, MAP_H / 2);
    stillCamera.position.copy(middle).addScaledVector(moonWay, 40);
    stillCamera.up.set(0, 0, 1); // the map lies along the edges of the picture: turned any other way half of the picture stays empty
    stillCamera.lookAt(middle);
    stillCamera.updateMatrixWorld();
    const box = new THREE.Box3();
    for (let i = 0; i < 8; i++) box.expandByPoint(corner.set(i & 1 ? MAP_W + 2 : -3, i & 2 ? 3.5 : 0, i & 4 ? MAP_H + 2 : -3).applyMatrix4(stillCamera.matrixWorldInverse));
    Object.assign(stillCamera, { left: box.min.x, right: box.max.x, bottom: box.min.y, top: box.max.y, near: -box.max.z - 1, far: -box.min.z + 1 });
    castShadows(scene, still, stillCamera, u.moonAt.value);
  }

  // ---- lamps: every PointLight of the scene is always on. Each tile knows the eight that matter there.
  let lamps = [];
  function placeLamps(scene, sees) {
    lamps = [];
    scene.updateMatrixWorld();
    scene.traverse((o) => o.isPointLight && !o.userData.own && lamps.push(o));
    if (lamps.length > LIGHTS) console.warn(`${lamps.length} lamps, only the first ${LIGHTS} shine: raise LIGHTS in src/render.js`);
    lamps.length = Math.min(lamps.length, LIGHTS);
    const at = lamps.map((l, i) => u.lampAt.value[i].set(...l.getWorldPosition(corner).toArray(), l.distance));
    for (let z = 0; z < CELLS[1]; z++)
      for (let x = 0; x < CELLS[0]; x++) {
        const best = lamps
          .map((l, i) => {
            const [tx, tz] = [x - MARGIN, z - MARGIN];
            if (Math.hypot(at[i].x - tx, at[i].z - tz) > l.distance + 1 || !sees(at[i], tx, tz)) return [0];
            const d = Math.hypot(Math.max(0, Math.abs(at[i].x - x + MARGIN) - 0.5), Math.max(0, Math.abs(at[i].z - z + MARGIN) - 0.5));
            return [d < l.distance ? ((l.userData.peak ?? l.intensity) * (1 - (d / l.distance) ** 4) ** 2) / (d * d * 0.55 + d * 0.45 + 0.3) : 0, i + 1];
          })
          .filter(([k]) => k > 0.06) // less than that is lost between two steps of light
          .sort((a, b) => b[0] - a[0])
          .slice(0, 8);
        best.forEach(([, i], k) => (cells.image.data[((z + (k > 3 ? CELLS[1] : 0)) * CELLS[0] + x) * 4 + (k % 4)] = i));
      }
    cells.needsUpdate = true;
    // three.js itself must not count them
    for (const l of lamps) l.visible = false;
  }

  function solids(scene, camera) {
    camera.layers.enableAll();
    camera.layers.disable(LAYER.effect);
    renderer.setRenderTarget(shapes);
    renderer.clear();
    renderer.render(scene, camera);
  }
  function effects(scene, camera) {
    camera.layers.set(LAYER.effect);
    renderer.render(scene, camera);
    camera.layers.enableAll();
  }

  let own = null;
  let turn = 0;
  const stood = new THREE.Vector3(NaN); // where the hero was when his shadow was drawn
  /** `twice`: only to see how long it takes (see createTrial). The heaviest room costs half as much again as the first screen, and so does one more light pass. */
  function render(scene, camera, hero, twice) {
    renderer.info.reset();
    const sky = scene.background;
    scene.background = null;
    renderer.setClearColor(0, 0);
    scene.updateMatrixWorld();
    scene.matrixWorldAutoUpdate = false; // once is enough for all the drawings of a picture

    heroSpot.value.set(hero.x, hero.y + 0.6, hero.z);
    // his shadow: always while he goes, one picture in two while he stands and breathes
    if (++turn % 2 || !stood.equals(hero)) {
      stood.copy(hero);
      movingCamera.position.copy(hero).addScaledVector(moonWay, 12);
      movingCamera.lookAt(hero);
      castShadows(scene, moving, movingCamera, u.heroAt.value);
    }

    // 1
    solids(scene, camera);

    // 2
    const k = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    [u.tColour.value, u.tShape.value] = shapes.textures;
    u.size.value.set(...low);
    u.lens.value.set(k * camera.aspect, k);
    u.back.value.copy(camera.matrixWorld);
    u.haze.value.copy(sky);
    lamps.forEach((l, i) => u.lamp.value[i].copy(l.color).multiplyScalar(l.intensity / Math.PI));
    if (own) {
      own.getWorldPosition(corner);
      u.ownAt.value.set(corner.x, corner.y, corner.z, own.distance);
      u.own.value.copy(own.color).multiplyScalar(own.intensity / Math.PI);
    }
    if (twice) full(light, null); // the last pass covers it
    full(light, picture);

    // 3
    effects(scene, camera);
    scene.matrixWorldAutoUpdate = true;
    forget(gl.DEPTH_ATTACHMENT);

    // 4
    bright.uniforms.t.value = picture.texture;
    full(bright, glows[0][0]);
    glows.forEach(([a, b], i) => {
      const { t, d } = blur.uniforms;
      t.value = (i ? glows[i - 1][0] : a).texture;
      d.value.set(1 / a.width, 0);
      full(blur, b);
      t.value = b.texture;
      d.value.set(0, 1 / a.height);
      full(blur, a);
    });
    end.uniforms.t.value = picture.texture;
    glows.forEach(([a], i) => (end.uniforms['b' + (i + 1)].value = a.texture));
    full(end, null);
    scene.background = sky;
    stats.calls = renderer.info.render.calls;
    stats.triangles = renderer.info.render.triangles;
  }

  // ---- the first time
  const drawn = new WeakSet(); // things, and programs, that the card has drawn once
  let sent = null; // tells when it has done the last ones
  /**
   * The first picture with a new kind of thing in it takes a card many times longer than the others, and the same card draws the title screen. So while the rooms are
   * made it gets a few things at a time, and the title goes on moving. Draws the next ones whose programs are made, if the last are done. Are there others?
   */
  function rehearse(scene, camera) {
    if (gl.isContextLost()) return false; // see prepare()
    if (sent && gl.getSyncParameter(sent, gl.SYNC_STATUS) === gl.UNSIGNALED) return true;
    const [now, fresh, all] = [new Set(), new Set(), []];
    const made = new Set(renderer.info.programs.filter((p) => p.isReady())); // each is asked once: in some browsers a question to the card takes time
    let more = false;
    scene.traverseVisible((o) => {
      if (!o.material || drawn.has(o)) return;
      const programs = [o.material].flat().flatMap((m) => [...(renderer.properties.get(m).programs?.values() ?? [])]).filter((p) => !drawn.has(p) && !fresh.has(p));
      if (!programs.every((p) => made.has(p)) || (programs.length && fresh.size > 5)) return (more = true);
      programs.forEach((p) => fresh.add(p));
      now.add(o);
    });
    if (!now.size) return more;
    scene.traverse((o) => {
      all.push([o, o.layers.mask, o.frustumCulled]);
      now.has(o) ? (o.frustumCulled = false) : (o.layers.mask = 0);
    });
    const sky = scene.background;
    scene.background = null;
    scene.matrixWorldAutoUpdate = renderer.sortObjects = false; // it does not matter where they are, and to sort them three.js would measure for good what is not finished yet
    solids(scene, camera);
    renderer.setRenderTarget(picture);
    effects(scene, camera);
    scene.matrixWorldAutoUpdate = renderer.sortObjects = true;
    scene.background = sky;
    for (const [o, mask, culled] of all) (o.layers.mask = mask), (o.frustumCulled = culled);
    for (const it of [...now, ...fresh]) drawn.add(it);
    sent = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    return true;
  }

  return {
    renderer,
    stats,
    resize,
    render,
    rehearse,
    look: { light: u, end: end.uniforms },
    /** Asks the card for the programs of all that is there by now: it makes them, more than one at a time, while we do something else. */
    prepare(scene) {
      adopt(scene);
      if (!gl.isContextLost()) renderer.compile(scene, blind); // a phone may have taken it away: then all is made again when it gives it back
    },
    /** Are they all made? Who draws with one that is not stops the whole page until it is. A card that cannot tell says yes. */
    ready: () => renderer.info.programs.every((program) => program.isReady()),
    /** Call once when everything is in its place. `sees(lamp, x, z)`: does the light of that lamp reach that tile? */
    settle(scene, sees) {
      adopt(scene);
      scene.traverse((o) => o.isPointLight && o.userData.own && ((own = o), (o.visible = false)));
      placeLamps(scene, sees);
      recast(scene);
    },
    /** Draws the still shadows again and nothing else: a barrel is broken, a wall has fallen. */
    recast,
    /** Draws everything once, also what is out of sight, so that nothing is prepared while the visitor plays. */
    warm(scene, camera, hero) {
      const culled = [];
      scene.traverse((o) => o.frustumCulled && ((o.frustumCulled = false), culled.push(o)));
      render(scene, camera, hero, true); // the second light too: the first picture of the trial would stop to prepare it
      renderer.clear(); // where the title has no picture the screen is over the game, and this one has all the secrets in it
      for (const o of culled) o.frustumCulled = true;
    },
    /** 'high' for computers and tablets, 'low' for phones and slow machines: how many places the corner shade looks at. */
    quality(level) {
      light.fragmentShader = whole(LIGHT(level === 'high' ? 16 : 8));
      light.needsUpdate = true;
      for (quad.material of [light, bright, blur, end]) renderer.compile(quad, flatCamera);
      renderer.compile(casters, flatCamera);
    },
  };
}

/**
 * How many pixels of the screen make one of the game: always whole, so that they all look alike, and two at least, or it would not be
 * pixel art any more. The short side of the picture gets about 540 of them, on every screen.
 */
export const pixelSize = (w, h, density, coarser = 0) => Math.max(2, Math.round((Math.min(w, h) * density) / 540)) + coarser;

/**
 * Is this machine quick enough for pixels that fine? Asked once, with the first pictures: behind the title, or, for who was in a hurry, while the
 * camera comes down and until the hero's first step. After that the picture never changes.
 * `coarser` is how much to add to `pixelSize`. It counts how long most of the frames take, so a hiccup means nothing, and what does not
 * help (a battery saver, an old processor) is taken back.
 */
export function createTrial({ frames = 24, most = 2 } = {}) {
  let times = [];
  let before = 0;
  return {
    coarser: 0,
    over: false,
    /** Seconds since the last frame, and how many are too many. Returns true when `coarser` has changed. */
    watch(dt, slow = 1 / 38) {
      if (this.over) return false;
      if (before && before < slow) return (this.over = true), this.coarser--, true; // the title opens in the middle of a try that is not worth it any more: nobody has seen it yet
      if (times.push(dt) < frames) return false;
      const middle = times.sort((a, b) => a - b)[frames >> 1];
      times = [];
      const helped = !before || middle < before * 0.88;
      this.over = !helped || middle < slow || this.coarser >= most;
      if (!helped) this.coarser--;
      else if (!this.over) this.coarser++;
      before = middle;
      return !helped || !this.over;
    },
  };
}
