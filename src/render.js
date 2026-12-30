import * as THREE from 'three';
import { W as MAP_W, H as MAP_H } from './map.js';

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

export const BAYER = 'float bayer(ivec2 p){ int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[(p.x&3)+(p.y&3)*4])+.5)/16.; }\n';

export const NOISE = `float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float puff(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }\n`;

// ------------------------------------------------------------------ 1. shapes
const SOLID_VERTEX = `
  uniform float drops[${SLOTS}];
  attribute vec4 pal;
  varying vec3 vFace, vAt, vTint; varying vec2 vUv; varying float vDeep, vDrop;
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
    vDrop = drops[int(pal.z * 255. + .5)];
    w.y -= vDrop;
    vec4 v = viewMatrix * w;
    vDeep = -v.z;
    vFace = mat3(viewMatrix) * (mat3(m) * objectNormal);
    vTint = vec3(1.);
    #ifdef USE_COLOR
      vTint *= color;
    #endif
    #ifdef USE_INSTANCING_COLOR
      vTint *= instanceColor;
    #endif
    #ifdef PALETTE
      vUv = pal.xy;
    #else
      vUv = uv;
    #endif
    gl_Position = projectionMatrix * v;
  }`;
const SOLID_FRAGMENT = `
  layout(location = 0) out highp vec4 gColour; // colour, then how much the thing is sunk (8 more if it is metal, 16 more if it is the hero) or -1 if it shines by itself
  layout(location = 1) out highp vec4 gShape; // the way it faces (2 numbers), then the distance split in two so that half floats are enough
  uniform vec3 paint; uniform sampler2D map; uniform float shine, grain, hero;
  varying vec3 vFace, vAt, vTint; varying vec2 vUv; varying float vDeep, vDrop;
  float hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  void main() {
    vec3 c = paint * vTint; float own = shine, metal = 0.;
    #ifdef PALETTE
      vec4 t = texture(map, vUv); c *= t.rgb; if (t.a < .4) { own = 1.; c *= t.a * 7.97; } else if (t.a < .9) metal = 8.;
    #elif defined(PICTURE)
      vec4 t = texture(map, vUv); if (t.a < .5) discard; c *= t.rgb;
    #endif
    vec3 n = normalize(vFace + 1e-5);
    if (!gl_FrontFacing) n = -n;
    if (grain > 0. && own <= 0.) { // pixels painted on the world, two sizes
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

/** A material for solid things. `paint` is a THREE.Color kept by reference: change it and the thing changes. `hero: 1` gives the line of moonlight. */
export function solid({ paint = new THREE.Color(1, 1, 1), map = null, palette = false, shine = 0, grain = 0, hero = 0, side = THREE.FrontSide, vertexColors = false } = {}) {
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    defines: palette ? { PALETTE: 1 } : map ? { PICTURE: 1 } : {},
    uniforms: { drops, paint: { value: paint }, map: { value: map }, shine: { value: shine }, grain: { value: grain }, hero: { value: hero } },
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
const pass = (fragmentShader, uniforms) =>
  new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])),
    depthTest: false,
    depthWrite: false,
    vertexShader: 'out vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'in vec2 u; layout(location = 0) out highp vec4 o;\n' + BAYER + fragmentShader,
  });

// ------------------------------------------------------------------ 2. light
const LIGHT = `
  uniform sampler2D tColour, tShape, tCells; uniform highp sampler2DShadow tMoon, tHero;
  uniform vec2 size, lens; uniform mat4 back, moonAt, heroAt; uniform vec3 moonWay, moon, above, below, haze; uniform int samples;
  uniform vec4 lampAt[${LIGHTS}]; uniform vec3 lamp[${LIGHTS}]; uniform vec4 ownAt; uniform vec3 own, heroSpot;
  const float BANDS = 4.34, DITHER = .16;

  vec3 faceOf(vec2 o) { vec3 n = vec3(o, 1. - abs(o.x) - abs(o.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.); return normalize(n); }
  vec3 placeOf(ivec2 p, float d) { return vec3(((vec2(p) + .5) / size * 2. - 1.) * lens * d, -d); }
  ${NOISE}  // The night: haze at the horizon, blue above, deep below, banks of cloud, and stars that stay still when the camera turns.
  // The camera looks down, so all of this happens in a band of about ten degrees around the horizon.
  vec3 night(ivec2 p) {
    vec3 d = normalize(mat3(back) * vec3((u * 2. - 1.) * lens, -1.));
    vec2 way = vec2(atan(d.z, d.x), asin(clamp(d.y, -1., 1.)));
    float t = bayer(p) * .9, up = floor(smoothstep(-.2, .1, d.y) * 9. + t) / 9., down = floor(smoothstep(-.16, -.6, d.y) * 9. + t) / 9.;
    vec3 c = haze * mix(mix(vec3(1.), vec3(.3, .55, .62), up), vec3(.32, .3, .42), down);
    float ring = abs(way.x) / 3.1416, bank = puff(vec2(way.x * 5., way.y * 26.)) * .6 + puff(vec2(way.x * 13. + 7., way.y * 60.)) * .4;
    bank = floor(clamp((bank - .5) * 3.4 * smoothstep(1., .9, ring) * smoothstep(-.34, -.12, d.y), 0., 1.) * 4. + t) / 4.; // the seam of the circle is hidden
    c = mix(c, haze * vec3(1.35, 1.2, 1.25), bank * .55);
    vec2 id = floor(way / .032); float k = h2(id + 3.7);
    if (k > .45) {
      vec2 a = (id + .2 + .6 * vec2(h2(id + 11.3), h2(id + 29.1))) * .032;
      vec3 v = vec3(cos(a.x) * cos(a.y), sin(a.y), sin(a.x) * cos(a.y)) * mat3(back);
      if (ivec2((v.xy / max(-v.z, 1e-3) / lens * .5 + .5) * size) == p) c += vec3(.8, .88, 1.) * (k - .45) * (k - .45) * 4. * (1. - bank);
    }
    return c;
  }
  float shade(highp sampler2DShadow map, mat4 m, vec3 at) {
    vec3 q = (m * vec4(at, 1.)).xyz;
    return any(greaterThan(abs(q - .5), vec3(.5))) ? 1. : texture(map, vec3(q.xy, q.z - .0008));
  }
  vec3 glint = vec3(0.), eye; float metal = 0.; // what metal sends back towards the camera
  vec3 shine(vec4 at, vec3 c, vec3 P, vec3 n) {
    vec3 d = at.xyz - P; float q = dot(d, d), r = sqrt(q + 1e-4), w = max(0., 1. - q * q / (at.w * at.w * at.w * at.w));
    c *= w * w / (q * .55 + r * .45 + .02);
    if (metal > 0.) { float k = max(dot(n, normalize(d / r + eye + 1e-4)), 0.); k *= k; k *= k; k *= k; glint += c * k * k; }
    return c * max(dot(n, d) / r, 0.);
  }
  void main() {
    ivec2 p = ivec2(gl_FragCoord.xy), last = ivec2(size) - 1;
    vec4 a = texelFetch(tColour, p, 0), s = texelFetch(tShape, p, 0);
    float deep = s.z + s.w;
    if (deep <= 0.) { o = vec4(night(p), 1.); return; }
    bool hero = a.a > 12.; if (hero) a.a -= 16.;
    vec3 n = faceOf(s.xy), P = placeOf(p, deep), c = a.rgb;
    float px = deep * lens.y * 2. / size.y; // size of a pixel at that distance

    // outlines: the edge of a thing is dark, a corner towards us is light, a corner away from us is dark
    float edge = 0., crease = 0., dent = 0.;
    ivec2 D[4] = ivec2[4](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1));
    for (int i = 0; i < 4; i++) {
      ivec2 q = clamp(p + D[i], ivec2(0), last); vec4 t = texelFetch(tShape, q, 0); float d = t.z + t.w; if (d <= 0.) d = 100.;
      vec3 Q = placeOf(q, d), m = faceOf(t.xy); float behind = dot(n, P - Q);
      if (behind > max(.08, px * 2.2) && d > deep) edge = 1.;
      else if (dot(n, m) < .72 && distance(P, Q) < px * 7. && i % 2 == 0) { if (dot(m, P - Q) + behind > 0.) crease = 1.; else dent = 1.; }
    }

    float gone = 0.; // how much of a thing is cut away
    if (a.a >= 0.) {
      float ao = 0.; const float R = .5;
      for (int i = 0; i < 32; i++) {
        if (i >= samples) break;
        float f = (float(i) + .5) / float(samples), w = float(i) * 2.4; ivec2 q = p + ivec2(vec2(cos(w), sin(w)) * sqrt(f) * R / px);
        if (q.x < 0 || q.y < 0 || q.x > last.x || q.y > last.y) continue;
        vec4 t = texelFetch(tShape, q, 0); vec3 v = placeOf(q, t.z + t.w) - P; float k = length(v) + 1e-3;
        ao += max(0., dot(v, n) / k - .12) * smoothstep(R * 1.8, R * .4, k);
      }
      ao = clamp(1. - ao / float(samples) * 2.1, 0., 1.);

      vec3 W = (back * vec4(P, 1.)).xyz, N = mat3(back) * n;
      eye = normalize(back[3].xyz - W); if (a.a > 6.) { metal = 1.; a.a -= 8.; }
      W.y += a.a; gone = smoothstep(.2, .8, a.a); // light falls as if nothing was sunk
      vec3 L = mix(below, above, N.y * .5 + .5);
      float sun = dot(N, moonWay);
      if (sun > 0.) { vec3 at = W + N * .03; float lit = min(shade(tMoon, moonAt, at), shade(tHero, heroAt, at)); L += moon * sun * lit; if (metal > 0.) glint += moon * lit * pow(max(dot(N, normalize(moonWay + eye + 1e-4)), 1e-3), 16.); }
      L += shine(ownAt, own, W, N) * (1. - gone) * (1. - smoothstep(2., 2.6, W.y)); // the lantern of the hero hangs on our side: near it a wall that is cut away, or the name over an arch, would be the lightest thing
      ivec2 cell = ivec2(floor(W.xz + .5)) + ${MARGIN};
      if (cell.x >= 0 && cell.y >= 0 && cell.x < ${CELLS[0]} && cell.y < ${CELLS[1]}) for (int k = 0; k < 2; k++) {
        vec4 ids = texelFetch(tCells, ivec2(cell.x, cell.y + k * ${CELLS[1]}), 0) * 255. + .5;
        for (int j = 0; j < 4; j++) { int i = int(ids[j]); if (i > 0) L += shine(lampAt[i - 1], lamp[i - 1], W, N); }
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
const BRIGHT = 'uniform sampler2D t; void main(){ vec3 c = texture(t, u).rgb; o = vec4(min(c * smoothstep(.85, 1.7, max(c.r, max(c.g, c.b))), 6.), 1.); }';
const BLUR = 'uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = vec3(0.); float s = 0.; for (int i = -6; i <= 6; i++) { float w = exp(-float(i * i) / 14.); c += texture(t, u + d * float(i)).rgb * w; s += w; } o = vec4(c / s, 1.); }';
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
const nearest = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.HalfFloatType };
const shadowMap = (size) => {
  const t = new THREE.WebGLRenderTarget(size, size, { depthTexture: new THREE.DepthTexture(size, size, THREE.UnsignedIntType) });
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
const toMap = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

export function createEngine(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.autoClear = false;
  renderer.info.autoReset = false;

  // light comes from the south-west, high up
  const moonWay = new THREE.Vector3(-16, 26, 14).normalize();
  const cells = new THREE.DataTexture(new Uint8Array(CELLS[0] * CELLS[1] * 2 * 4), CELLS[0], CELLS[1] * 2);
  const light = pass(LIGHT, {
    tColour: null, tShape: null, tCells: cells, tMoon: null, tHero: null,
    size: new THREE.Vector2(), lens: new THREE.Vector2(), back: new THREE.Matrix4(), moonAt: new THREE.Matrix4(), heroAt: new THREE.Matrix4(),
    moonWay, moon: new THREE.Color('#b4c0ff').multiplyScalar(0.46), above: new THREE.Color('#7f8cff').multiplyScalar(0.16), below: new THREE.Color('#4a2f78').multiplyScalar(0.16), haze: new THREE.Color(),
    samples: 16, lampAt: Array.from({ length: LIGHTS }, () => new THREE.Vector4(0, 0, 0, 1)), lamp: Array.from({ length: LIGHTS }, () => new THREE.Color(0, 0, 0)), ownAt: new THREE.Vector4(0, 0, 0, 1), own: new THREE.Color(0, 0, 0), heroSpot: heroSpot.value,
  });
  const u = light.uniforms;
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
    shapes = new THREE.WebGLRenderTarget(w, h, { ...nearest, count: 2, depthTexture });
    picture = new THREE.WebGLRenderTarget(w, h, { ...nearest, depthTexture });
    glows = [2, 4, 8].map((k) => [0, 1].map(() => new THREE.WebGLRenderTarget(Math.ceil(w / k), Math.ceil(h / k), { type: THREE.HalfFloatType, depthBuffer: false })));
  }
  function full(material, target) {
    quad.material = material;
    renderer.setRenderTarget(target);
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
    scene.overrideMaterial = null;
    scene.background = sky;
  }
  const corner = new THREE.Vector3();
  function recast(scene) {
    const middle = new THREE.Vector3(MAP_W / 2, 0, MAP_H / 2);
    stillCamera.position.copy(middle).addScaledVector(moonWay, 40);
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
          .filter(([k]) => k > 0.02)
          .sort((a, b) => b[0] - a[0])
          .slice(0, 8);
        best.forEach(([, i], k) => (cells.image.data[((z + (k > 3 ? CELLS[1] : 0)) * CELLS[0] + x) * 4 + (k % 4)] = i));
      }
    cells.needsUpdate = true;
    // three.js itself must not count them
    for (const l of lamps) l.visible = false;
  }

  let own = null;
  function render(scene, camera, hero) {
    renderer.info.reset();
    const sky = scene.background;
    scene.background = null;
    renderer.setClearColor(0, 0);

    heroSpot.value.set(hero.x, hero.y + 0.6, hero.z);
    movingCamera.position.copy(hero).addScaledVector(moonWay, 12);
    movingCamera.lookAt(hero);
    castShadows(scene, moving, movingCamera, u.heroAt.value);

    // 1
    camera.layers.enableAll();
    camera.layers.disable(LAYER.effect);
    renderer.setRenderTarget(shapes);
    renderer.clear();
    renderer.render(scene, camera);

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
    full(light, picture);

    // 3
    camera.layers.set(LAYER.effect);
    renderer.render(scene, camera);
    camera.layers.enableAll();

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

  return {
    renderer,
    stats,
    resize,
    render,
    look: { light: u, end: end.uniforms },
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
      render(scene, camera, hero);
      for (const o of culled) o.frustumCulled = true;
    },
    /** 'high' for computers and tablets, 'low' for phones and slow machines. */
    quality(level) {
      u.samples.value = level === 'high' ? 16 : 8;
    },
  };
}

/**
 * How many pixels of the screen make one of the game: always whole, so that they all look alike, and two at least, or it would not be
 * pixel art any more. The short side of the picture gets about 540 of them, on every screen.
 */
export const pixelSize = (w, h, density, coarser = 0) => Math.max(2, Math.round((Math.min(w, h) * density) / 540)) + coarser;

/**
 * Is this machine quick enough for pixels that fine? Asked once, on the first screen: while one plays the picture never changes.
 * `coarser` is how much to add to `pixelSize`. It counts how long most of the frames take, so a hiccup means nothing, and what does not
 * help (a battery saver, an old processor) is taken back.
 */
export function createTrial({ slow = 1 / 38, frames = 24, most = 2 } = {}) {
  let times = [];
  let before = 0;
  return {
    coarser: 0,
    over: false,
    /** Seconds since the last frame. Returns true when `coarser` has changed. */
    watch(dt) {
      if (this.over || times.push(dt) < frames) return false;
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
