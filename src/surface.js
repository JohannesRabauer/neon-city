// Oberflächen: errechnet beim Start kleine nahtlose Muster (Asphalt, Putz, Ziegel ...) und legt sie über die Farben der Stadt.
// Jede Farbe steht für ein Material; so bekommen auch Trümmer und Neubauten automatisch die passende Oberfläche.
import * as THREE from 'three';

// Reihenfolge = Ebene im Texturstapel. m: Meter je Kachel, a: Stärke, n: Tiefe der Struktur, l: Helligkeit, v: große Flecken, e: Spiegelung
export const KINDS = {
  none: { m: 1, a: 0, n: 0, l: 1, v: 0 }, asphalt: { m: 4, a: 1, n: .5, l: .96, v: .5 }, paving: { m: 3, a: 1, n: .6, l: .8, v: .35 }, slab: { m: 8, a: 1, n: .5, l: .95, v: .5 }, sand: { m: 5, a: 1, n: .7, l: .92, v: .3 }, grass: { m: 3, a: 1, n: .6, l: .92, v: .6 },
  plaster: { m: 4, a: 1, n: .45, l: .92, v: .22 }, panel: { m: 4, a: 1, n: .5, l: .92, v: .25 }, brick: { m: 2, a: 1, n: .7, l: .96, v: .3 }, roof: { m: 2, a: 1, n: .9, l: 1, v: .3 }, wood: { m: 2, a: 1, n: .6, l: 1, v: .2 }, rock: { m: 9, a: 1, n: 1, l: 1, v: .45 },
  leaf: { m: 1.8, a: 1, n: .9, l: 1, v: .2 }, snow: { m: 7, a: 1, n: .5, l: .9, v: .15 }, cloth: { m: .6, a: 1, n: .35, l: 1, v: 0 }, fine: { m: 2, a: 1, n: .25, l: 1, v: .08 },
  glass: { m: 2, a: .3, n: 0, l: 1, v: 0, e: 1 }, screen: { m: 2, a: .2, n: 0, l: 1, v: 0, e: 2 }, paint: { m: 2, a: .35, n: 0, l: 1, v: 0, e: 3 },
};
const NAMES = Object.keys(KINDS), LAYERS = 16, layer = n => Math.min(NAMES.indexOf(n), LAYERS - 1);
const COLORS = {
  asphalt: '565f86 68709c', slab: '646e98 5d6898 4a5582 3f4870 4b5482', paving: 'd8d3c8 e9edf7 f4f1ff d9d4ee e9c9dc b9e8e4 d8caa6 e9dcff', sand: 'ffdfae e7d3a0 fff0c9', grass: 'c3cf8f 7fe08a 8fd08a 57b868 6fdc7f 5fd08a',
  leaf: '35b86b 2fa67a 45c25e 5fd87c 4cd97b ff9ad5 2fc98a 25b07c 258a78 2f9c86 3aa35c 2f9c60 7fae62', snow: 'dde6f6 d9e6f7', roof: '9c7f70 ff6b5c', brick: 'd9c6b0 cdbfae c4c9c0 d8bfae c9c3cf', panel: 'eaf2ff ffe3f1 dff9f4 fff1d6 e9e2ff',
  rock: '57404f 8d8bb8 7f82b4 9290c4 8386bd 5c4454 4e3a4a 43313f 6b5162 4a3646 a3a1cf 7a7cad 6f74a8 b7a98a a99b7d c4b594 9d8f72 3a2a36 6d5263 7d6473 a09a86 8f8a78 7c7867 7a5a6a',
  plaster: 'ffffff ffb35c 6fe3c1 ff8fb1 8fb8ff ffe066 b79bff fff4e2 eaf4ff ffeef6 f4f7ff e4ecfa f3e4cf e6ecff fdf6ff f0f6ff ffd0b8 ffc2dc c9c6ff b5f2e6 fff0b8 dfe4ff',
  wood: 'b98a68 b98d62 7b5636 b98a5a a67a4c 8a5a3c c99b68 9a6a43 a97445 6b4a2e 7d5b45 8a6a50 7a5540 e3c9a4 d0ac7c', glass: '86d9f7 9be8ff 5fb4d8', none: 'ffd1a4 e0a070 a86b42 7a4a2c f5c08a',
};
const BY = new Map(); for (const [k, l] of Object.entries(COLORS)) for (const c of l.split(' ')) BY.set(parseInt(c, 16), k);
const LOOSE = { cloth: { plaster: 'cloth', glass: 'none' }, paint: { plaster: 'paint', glass: 'screen', wood: 'paint' } }, C = new THREE.Color();
// base: Grundmaterial einer Figur ('cloth') oder eines Fahrzeugs ('paint'), sonst Stadt
export function kindOf(hex, base = '') { const k = BY.get(hex); return base ? (k ? LOOSE[base][k] ?? (k === 'none' ? k : base) : base) : k ?? 'fine'; }
// K je Ecke: 0 = nach Farbe, sonst Materialnummer + 1 (+ 100 je fester Projektionsachse bei runden Formen)
export const code = (name, axis = 0) => (name ? NAMES.indexOf(name) + 1 : 0) + axis * 100;
export function kindsFor(c, base, K = []) {
  const n = c.length / 3, out = new Float32Array(n); let a = -1, b = -1, d = -1, k = 0;
  for (let i = 0, j = 0; i < n; i++, j += 3) { if (c[j] !== a || c[j + 1] !== b || c[j + 2] !== d) { a = c[j]; b = c[j + 1]; d = c[j + 2]; k = NAMES.indexOf(kindOf(C.setRGB(a, b, d).getHex(), base)); } const q = K[i] || 0, f = q % 100, x = q - f; out[i] = (f ? f - 1 : k) + x; }
  return out;
}

// --- Muster ---
const TAB = new Float32Array(4096); { let s = 7; for (let i = 0; i < 4096; i++) { s = (s * 16807) % 2147483647; TAB[i] = s / 2147483647; } }
const rnd = (x, y, s) => TAB[(x * 73 + y * 1259 + s * 397 + (x * y) * 31) & 4095];
const noise = (u, v, fx, fy, s) => { // nahtloses Rauschen 0..1
  const x = u * fx, y = v * fy, i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a *= a * (3 - 2 * a); b *= b * (3 - 2 * b); const i0 = i % fx, i1 = (i + 1) % fx, j0 = j % fy, j1 = (j + 1) % fy;
  const p = rnd(i0, j0, s), q = rnd(i0, j1, s); return (p + (rnd(i1, j0, s) - p) * a) * (1 - b) + (q + (rnd(i1, j1, s) - q) * a) * b;
};
const fbm = (u, v, f, n, s) => { let r = 0, a = .5, t = 0; for (let i = 0; i < n; i++) { r += noise(u, v, f, f, s + i) * a; t += a; a *= .5; f *= 2; } return r / t; };
const step = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const crack = (u, v, f, s, w) => { const n = Math.abs(fbm(u, v, f, 4, s) - .5); return (1 - step(0, w, n)) * step(.5, .62, fbm(u, v, 3, 2, s + 9)); };
// Raster mit Fugen: [Fuge 0..1, Zufall je Stein]
const cells = (u, v, nx, ny, gap, off, s) => { const y = v * ny, j = Math.floor(y), x = u * nx + (j % 2) * off, i = Math.floor(x), fx = x - i, fy = y - j, q = nx / ny, d = Math.min(Math.min(fx, 1 - fx) / q, fy, 1 - fy); return [1 - step(gap * .4, gap, d), rnd(((i % nx) + nx) % nx, j, s), fx, fy]; };
let P = 0; const out = [0, 0, 0], set = (a, h, t) => { out[0] = a; out[1] = h; out[2] = t; }; // Helligkeit um 1, Höhe, Farbstich
const PATTERN = {
  none: (u, v) => set(1 + (fbm(u, v, 3, 5, 1) - .5) * 1.5, 0, (fbm(u, v, 2, 3, 40) - .5) * 1.6),
  asphalt: (u, v) => { const g = rnd(P % 911, P % 677, 3), n = noise(u, v, 128, 128, 5), c = crack(u, v, 6, 60, .008), tar = step(.66, .68, fbm(u, v, 3, 3, 21)); set((1 + (g - .5) * .34 + (n - .5) * .34 + (g > .965 ? .4 : 0)) * (1 - c * .26) * (1 - tar * .13), g * .5 + n * .7 - c * .8, (n - .5) * .25); },
  paving: (u, v) => { const [j, r] = cells(u, v, 4, 4, .022, .5, 4), g = noise(u, v, 128, 128, 8), st = fbm(u, v, 5, 4, 12); set((1 + (r - .5) * .17 + (g - .5) * .13 + (st - .5) * .24) * (1 - j * .38), g * .25 - j * 2.2, (r - .5) * .4); },
  slab: (u, v) => { const [j, r] = cells(u, v, 2, 2, .009, 0, 6), g = noise(u, v, 170, 170, 8), st = fbm(u, v, 4, 5, 14), c = crack(u, v, 4, 71, .01); set((1 + (r - .5) * .12 + (g - .5) * .16 + (st - .5) * .4) * (1 - j * .4 - c * .25), g * .4 - j * 2 - c, (st - .5) * .3); },
  sand: (u, v) => { const w = fbm(u, v, 3, 3, 3), g = noise(u, v, 170, 170, 2), r = Math.sin((v * 13 + w * 3.4) * 6.2832) * .5 + .5, m = step(.35, .65, fbm(u, v, 2, 3, 30)); set(1 + (g - .5) * .2 + (r - .5) * .1 * m + (w - .5) * .14, g * .35 + r * 1.5 * m + w * 2, (w - .5) * .5); },
  grass: (u, v) => { const a = noise(u, v, 110, 38, 2), b = noise(u, v, 44, 120, 5), c = fbm(u, v, 7, 3, 8), t = Math.max(a, b); set(.72 + t * .42 + (c - .5) * .4 + (t > .93 ? .2 : 0), t * 1.6 + c * 2, (c - .5) * 1.5); },
  plaster: (u, v) => { const g = fbm(u, v, 64, 3, 3), s = fbm(u, v, 4, 4, 7), d = noise(u, v, 30, 2, 9) * noise(u, v, 9, 1, 11); set(1 + (g - .5) * .15 + (s - .5) * .2 - d * .12, g * 1.3 + s, (s - .5) * .35); },
  panel: (u, v) => { const [j, r] = cells(u, v, 2, 2, .012, 0, 5), g = fbm(u, v, 80, 2, 3), s = fbm(u, v, 5, 4, 17), d = noise(u, v, 36, 2, 9) * noise(u, v, 8, 1, 12), h = Math.hypot((u * 4) % 1 - .5, ((v * 4) % 1 - .5)) < .035 ? 1 : 0; set((1 + (r - .5) * .07 + (g - .5) * .1 + (s - .5) * .16 - d * .16) * (1 - j * .34 - h * .22), g * .5 - j * 2 - h * 2, (s - .5) * .3); },
  brick: (u, v) => { const [j, r] = cells(u, v, 6, 16, .1, .5, 7), g = noise(u, v, 100, 100, 6), s = fbm(u, v, 4, 3, 20); set(j > .5 ? 1.1 + (g - .5) * .1 : .97 + (r - .5) * .3 + (g - .5) * .2 + (s - .5) * .2, g * .5 - j * 2.4, j > .5 ? -.15 : .3 + (r - .5) * .7); },
  roof: (u, v) => { const [, r, x, y] = cells(u, v, 8, 7, .04, .5, 9), arc = Math.sin(x * Math.PI), g = noise(u, v, 80, 80, 3), lip = 1 - step(0, .16, y); set((.86 + arc * .2 + (r - .5) * .22 + (g - .5) * .14) * (1 - lip * .42), arc * 4 + (1 - y) * 3, (r - .5) * .5); },
  wood: (u, v) => { const n = 8, y = v * n, i = Math.floor(y), f = y - i, r = rnd(i, 3, 5), gap = 1 - step(.015, .05, Math.min(f, 1 - f)), end = 1 - step(.002, .006, Math.abs(((u + r) % 1) - .5)), g = noise((u + r) % 1, v, 5, 150, i + 2), w = fbm((u + r) % 1, v, 8, 3, 6); set((1 + (r - .5) * .24 + (g - .5) * .34 + (w - .5) * .16) * (1 - Math.max(gap, end) * .55), g - Math.max(gap, end) * 2.5, (r - .5) * .5); },
  rock: (u, v) => { const a = 1 - Math.abs(fbm(u, v, 4, 5, 3) - .5) * 2, b = fbm(u, v, 9, 4, 13), l = noise((u + 1) % 1, v, 3, 22, 8), g = noise(u, v, 160, 160, 4); set(.62 + a * .3 + (b - .5) * .55 + (l - .5) * .16 + (g - .5) * .16 + .08, a * 7 + b * 9 + l * 1.5 + g * .4, (b - .5) * .6); },
  leaf: (u, v) => { const a = fbm(u, v, 9, 3, 3), b = noise(u, v, 26, 26, 8), c = step(.35, .7, b); set(.68 + c * .36 + (a - .5) * .5 + .08, c * 3 + a * 3, (a - .5) * 1.2); },
  snow: (u, v) => { const a = fbm(u, v, 3, 5, 3), g = rnd(P % 911, P % 677, 5); set(1 + (a - .5) * .16 + (g - .5) * .05 + (g > .985 ? .12 : 0), a * 14, -(a - .5) * .7); },
  cloth: (u, v) => { const f = fbm(u, v, 4, 3, 3), w = Math.sin(u * 6.2832 * 30) * Math.sin(v * 6.2832 * 30); set(1 + w * .06 + (f - .5) * .34, w * .4 + f * 6, 0); },
  fine: (u, v) => { const g = noise(u, v, 90, 90, 3), s = fbm(u, v, 5, 4, 6), l = noise(u, v, 4, 170, 9); set(1 + (g - .5) * .09 + (s - .5) * .18 + (l > .93 ? .09 : 0), g * .4 + s, (s - .5) * .2); },
};
function stack(S) {
  const data = new Uint8Array(S * S * 4 * LAYERS), A = new Float32Array(S * S), H = new Float32Array(S * S), T = new Float32Array(S * S);
  for (let l = 0; l < LAYERS; l++) {
    const f = PATTERN[NAMES[l]], k = S / 512 * 1.1; let sum = 0; for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) { P = i * 7919 % 616999; f((x + .5) / S, (y + .5) / S); sum += A[i] = out[0]; H[i] = out[1]; T[i] = out[2]; }
    const g = S * S / sum; let o = l * S * S * 4;
    for (let y = 0, i = 0; y < S; y++) { const up = ((y + 1) % S) * S, dn = ((y + S - 1) % S) * S; for (let x = 0; x < S; x++, i++, o += 4) { const dx = (H[y * S + (x + S - 1) % S] - H[y * S + (x + 1) % S]) * k, dy = (H[dn + x] - H[up + x]) * k, n = Math.hypot(dx, dy, 1); data[o] = Math.min(255, Math.max(0, A[i] * g * 127.5)); data[o + 1] = 127.5 + dx / n * 127; data[o + 2] = 127.5 + dy / n * 127; data[o + 3] = Math.min(255, Math.max(0, 127.5 + T[i] * 127)); } }
  }
  return data;
}

// --- Material ---
export const U = { det: { value: null }, skyHi: { value: new THREE.Color(0x4f9bff) }, skyLo: { value: new THREE.Color(0xffc6e4) } };
export function loadSurfaces(small, aniso = 1) {
  const S = small ? 256 : 512, t = new THREE.DataArrayTexture(stack(S), S, S, LAYERS); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(small ? 2 : 8, aniso); t.needsUpdate = true; U.det.value = t;
}
const num = v => v.toFixed(4), arr = (t, f) => `${t}[${NAMES.length}](${NAMES.map(n => f(KINDS[n], n)).join(',')})`;
const VERT = `attribute float kind; flat varying vec4 sA; flat varying vec3 sB; varying vec3 sP; varying vec2 sQ; varying vec3 sT; varying vec3 sU;
const vec4 KA[${NAMES.length}]=${arr('vec4', k => `vec4(${num(1 / k.m)},${num(k.a)},${num(k.n)},${num(k.l)})`)};
const vec3 KB[${NAMES.length}]=${arr('vec3', (k, n) => `vec3(${num(k.v)},${num(k.e ?? 0)},${num(layer(n))})`)};
`;
const FRAG = `uniform highp sampler2DArray det; uniform vec3 skyHi,skyLo; flat varying vec4 sA; flat varying vec3 sB; varying vec3 sP; varying vec2 sQ; varying vec3 sT; varying vec3 sU;
float sH(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
`;
// Sparsame Fassung für Handys: Licht je Ecke statt je Bildpunkt, höchstens ein Texturzugriff, keine Schatten
const VLITE = `#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
uniform vec3 ambientLightColor;
#if NUM_HEMI_LIGHTS > 0
  struct HemisphereLight { vec3 direction; vec3 skyColor; vec3 groundColor; }; uniform HemisphereLight hemisphereLights[NUM_HEMI_LIGHTS];
#endif
#if NUM_DIR_LIGHTS > 0
  struct DirectionalLight { vec3 direction; vec3 color; }; uniform DirectionalLight directionalLights[NUM_DIR_LIGHTS];
#endif
uniform vec3 skyHi,skyLo; attribute float kind; flat varying vec4 lK; varying vec2 lQ; varying vec4 lS;
` + VERT.slice(VERT.indexOf('const vec4 KA')) + `void main(){
  #include <color_vertex>
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <project_vertex>
  #include <fog_vertex>
  int kc=int(kind+.5), ka=kc/100, kd=kc-ka*100; vec4 A=KA[kd]; vec3 B=KB[kd]; vec3 sn=normal; float sl=ka>0?1.:sqrt(max(.09,1.-sn.y*sn.y)), ao=1.;
  if(ka==2||(ka==0&&abs(sn.y)>.95)) lQ=position.xz; else { lQ=ka==1||(ka==0&&abs(sn.x)>abs(sn.z))?vec2(position.z,position.y/sl):vec2(position.x,position.y/sl); if(B.y<.5&&A.z>.4) ao=mix(.84,1.,smoothstep(-.1,1.1,position.y)); }
  vec3 n=normalize(transformedNormal), L=ambientLightColor;
  #if NUM_HEMI_LIGHTS > 0
    L+=mix(hemisphereLights[0].groundColor,hemisphereLights[0].skyColor,.5+.5*dot(n,hemisphereLights[0].direction));
  #endif
  #if NUM_DIR_LIGHTS > 0
    L+=max(dot(n,directionalLights[0].direction),0.)*directionalLights[0].color;
  #endif
  vColor.rgb*=L*RECIPROCAL_PI*A.w*ao; lK=vec4(A.x,A.y,B.z,B.y); lS=vec4(0.);
  if(B.y>.5){ vec3 v=normalize(-mvPosition.xyz), r=inverseTransformDirection(reflect(-v,n),viewMatrix); float f=pow(1.-clamp(dot(v,n),0.,1.),3.); lS=vec4(mix(skyLo,skyHi,smoothstep(0.,.55,r.y)),B.y<2.5?.3+.45*f:.07+.4*f); if(B.y>1.5&&B.y<2.5) vColor.rgb*=.45; }
}`;
const FLITE = `#include <common>
#include <color_pars_fragment>
#include <fog_pars_fragment>
uniform highp sampler2DArray det; flat varying vec4 lK; varying vec2 lQ; varying vec4 lS;
void main(){ vec3 c=vColor.rgb;
  #if LITE == 1
    vec4 x=texture(det,vec3(lQ*lK.x,lK.z)); float w=(x.a*2.-1.)*lK.y; c*=(1.+(x.r*2.-1.)*lK.y)*vec3(1.+w*.13,1.,1.-w*.15);
  #endif
  if(lK.w>.5){ if(lK.w<1.5){ vec2 s=vec2(lQ.x/1.25,floor(lQ.y/4.)); float h=fract(sin(dot(floor(s)+.5,vec2(12.9898,78.233)))*43758.5453); c*=.5+.45*h; c=mix(c,lS.rgb,lS.a); float d=fwidth(s.x); c*=1.-.4*smoothstep(.47-d,.47,abs(fract(s.x)-.5))*(1.-smoothstep(.1,.5,d)); } else c=mix(c,lS.rgb,lS.a); }
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
const MATS = []; let LITE = 0;
// 0 volle Oberflächen, 1 sparsam mit Textur, 2 sparsam ohne
export function setLite(n) { if (n === LITE) return; LITE = n; for (const m of MATS) m.needsUpdate = true; }
export function surface(mat) {
  MATS.push(mat); mat.customProgramCacheKey = () => `surface${LITE}`;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    if (LITE) { s.vertexShader = VLITE; s.fragmentShader = `#define LITE ${LITE}\n${FLITE}`; return; }
    s.vertexShader = VERT + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      int kc=int(kind+.5), ka=kc/100, kd=kc-ka*100; sA=KA[kd]; sB=KB[kd]; sP=position; vec3 sn=normal; float sl=ka>0?1.:sqrt(max(.09,1.-sn.y*sn.y)); vec3 st,su;
      if(ka==2||(ka==0&&abs(sn.y)>.95)){ sQ=position.xz; st=vec3(1.,0.,0.); su=vec3(0.,0.,1.); sP.y=9.; }
      else if(ka==1||(ka==0&&abs(sn.x)>abs(sn.z))){ sQ=vec2(position.z,position.y/sl); st=vec3(0.,0.,1.); su=vec3(-sn.x*sn.y,1.-sn.y*sn.y,-sn.z*sn.y); }
      else { sQ=vec2(position.x,position.y/sl); st=vec3(1.,0.,0.); su=vec3(-sn.x*sn.y,1.-sn.y*sn.y,-sn.z*sn.y); }
      sT=normalMatrix*st; sU=normalMatrix*su;`);
    s.fragmentShader = FRAG + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec4 sx=texture(det,vec3(sQ*sA.x,sB.z)), sm=texture(det,vec3(sQ*.021,0.)); float sG=1.+(sm.r*2.-1.)*sB.x; sG*=1.+(sx.r*2.-1.)*sA.y;
      float sW=(sx.a*2.-1.)*sA.y+(sm.a*2.-1.)*sB.x*.6; diffuseColor.rgb*=sA.w*sG*vec3(1.+sW*.13,1.,1.-sW*.15);
      if(sB.y<.5&&sA.z>.4) diffuseColor.rgb*=mix(.74,1.,smoothstep(-.1,1.1,sP.y));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal=normalize(normal+(normalize(sT)*(sx.g*2.-1.)+normalize(sU)*(sx.b*2.-1.))*sA.z);`)
      .replace('#include <opaque_fragment>', `if(sB.y>.5){
        vec3 sv=normalize(vViewPosition), sr=inverseTransformDirection(reflect(-sv,normal),viewMatrix); float sf=pow(1.-clamp(dot(sv,normal),0.,1.),3.), az=atan(sr.x,sr.z)*9.;
        float sk=.04+.17*sH(vec2(floor(az),3.))+.05*sH(vec2(floor(az*2.7),8.)); vec3 se=mix(skyLo,skyHi,smoothstep(0.,.55,sr.y)); se=mix(skyHi*.3+skyLo*.1,se,smoothstep(sk-.012,sk+.012,sr.y));
        if(sB.y<1.5){ vec2 sc=vec2(sQ.x/1.25,floor(sQ.y/4.)); float sh=sH(floor(sc)+.5), fx=abs(fract(sc.x)-.5), fd=fwidth(sc.x), fy=fract(sQ.y/4.-.75)*4.; float bl=step(.62,sh)*smoothstep(-.02,.02,fy-(.3+sh*1.1));
          outgoingLight*=mix(.42+.3*sh,.95,bl*.6); outgoingLight=mix(outgoingLight,se,.3+.55*sf); outgoingLight*=1.-.45*smoothstep(.5-.03-fd,.5-.03,fx)*(1.-smoothstep(.1,.5,fd)); }
        else if(sB.y<2.5) outgoingLight=mix(outgoingLight*.4,se,.35+.55*sf); else outgoingLight=mix(outgoingLight,se,.07+.5*sf); }
      #include <opaque_fragment>`);
  };
  return mat;
}
