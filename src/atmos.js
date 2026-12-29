// Himmel, Tageszeit, Meer, Regen, Funken, Luftverkehr und Leuchteffekte.
import { SEA, isLand } from './logic.js';
import * as THREE from 'three';
import { U as SKY } from './surface.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Geo, GLOW, NIGHT, SIGNS } from './models.js';

// Stunde, oben, Mitte, Horizont, Himmelslicht, Bodenlicht, Stärke, Sonne, Stärke, Nacht, Meer
const KEYS = [
  [0, 0x07061f, 0x1d0f4d, 0x7a1f8f, 0x8f86ff, 0x7a3a8a, 1.6, 0x9aa8ff, .75, 1, 0x120a3a], [4.8, 0x07061f, 0x1d0f4d, 0x7a1f8f, 0x8f86ff, 0x7a3a8a, 1.6, 0x9aa8ff, .75, 1, 0x120a3a],
  [6.3, 0x3a4fb8, 0xc77fd0, 0xffa8a0, 0xffd9f0, 0x9a7fb8, 1.6, 0xffb79a, 1.4, .35, 0x3a4f9a], [8.5, 0x2a7df0, 0x86cbff, 0xffcdea, 0xffffff, 0xc4c0e6, 2.05, 0xfff3dc, 1.8, 0, 0x16a8d8], [15, 0x2a7df0, 0x86cbff, 0xffcdea, 0xffffff, 0xc4c0e6, 2.05, 0xfff3dc, 1.8, 0, 0x16a8d8],
  [17, 0x4a4fd0, 0xff7fae, 0xffc46a, 0xffd9ee, 0xb88fc0, 1.7, 0xffa860, 2.1, .3, 0x3f62c0], [18.6, 0x32209a, 0xe03fa0, 0xff8a4a, 0xf0a8ff, 0xa8609a, 1.45, 0xff7a6a, 1.7, .7, 0x3a2a90], [19.8, 0x140d50, 0x8a1f96, 0xff4f86, 0xb890ff, 0x8a4090, 1.3, 0xd07ad0, 1, .95, 0x1e1258],
  [21, 0x07061f, 0x1d0f4d, 0x7a1f8f, 0x8f86ff, 0x7a3a8a, 1.6, 0x9aa8ff, .75, 1, 0x120a3a], [24, 0x07061f, 0x1d0f4d, 0x7a1f8f, 0x8f86ff, 0x7a3a8a, 1.6, 0x9aa8ff, .75, 1, 0x120a3a],
];
const A = new THREE.Color(), B = new THREE.Color();
// Stunden pro Sekunde: Sonnenuntergang und Nacht dauern länger als der Tag.
export const clockSpeed = h => (h >= 8 && h < 16 ? 8 / 150 : h >= 16 && h < 20 ? 4 / 260 : h >= 5 && h < 8 ? 3 / 55 : 9 / 320);
const N_PART = 1100, N_FLY = 90, N_RAIN = 420;

export class Atmos {
  constructor(g, small) {
    this.g = g; this.t = 0; this.night = 0; this.rain = 0; this.rainOn = false; this.rainT = 200; this.shake = 0;
    const s = g.scene; this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); s.add(this.hemi); s.fog = new THREE.Fog(0xffffff, 90, 720); s.background = null;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(800, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, .2, 1) }, t: { value: 0 }, night: { value: 0 }, disc: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 top,mid,hor,sun; uniform float t,night,disc;
        float h2(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
        void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(hor,mid,smoothstep(0.,.22,y)); c=mix(c,top,smoothstep(.16,.62,y));
          float a=acos(clamp(dot(v,normalize(sun)),-1.,1.)); float r=.17; float yy=(v.y-normalize(sun).y)/r;
          float stripe=yy<.25?step(.42-.32*yy, fract((yy*yy*.6-yy)*4.5)):1.; float on=smoothstep(r,r-.006,a)*stripe*step(-.004,v.y);
          vec3 sc=mix(vec3(1.,.12,.52),vec3(1.,.86,.28),clamp(yy*.5+.5,0.,1.)); c=mix(c,sc*1.25,on*disc); c+=vec3(1.,.3,.5)*disc*.38*exp(-a*3.6);
          vec2 g=vec2(atan(v.x,v.z)*42.,v.y*46.); vec2 id=floor(g); float n=h2(id); vec2 f=fract(g)-.5-vec2(h2(id+3.)-.5,h2(id+7.)-.5)*.7;
          c+=night*step(.86,n)*smoothstep(.11,.0,length(f))*(.6+.4*sin(t*2.+n*60.))*smoothstep(.04,.25,v.y);
          float w=sin(v.x*5.+t*.12)*.06+sin(v.z*8.-t*.09)*.04; float au=smoothstep(.12,0.,abs(v.y-.42-w))*night; c+=au*mix(vec3(.05,.6,.5),vec3(.5,.1,.7),sin(v.x*3.+t*.2)*.5+.5)*.34;
          vec3 m=normalize(vec3(-.5,.55,-.7)); float ma=acos(clamp(dot(v,m),-1.,1.)); c=mix(c,vec3(.95,.9,1.),smoothstep(.052,.049,ma)*night); c+=night*vec3(.4,.35,.6)*exp(-ma*9.)*.4;
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }` }));
    this.sky.frustumCulled = false; this.sky.renderOrder = -10; s.add(this.sky);
    const w = new THREE.PlaneGeometry(2600, 2600, 1, 1); w.rotateX(-Math.PI / 2);
    this.sea = new THREE.Mesh(w, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { vf: { value: 720 }, deep: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() }, t: { value: 0 }, disc: { value: 0 }, night: { value: 0 } },
      vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: `varying vec3 w; uniform vec3 deep,hor,mid,sun; uniform float t,disc,night,vf;
        float wave(vec2 p){ return sin(p.x*.32+t*.9+sin(p.y*.21))*.5+sin(p.y*.55-t*1.1+sin(p.x*.17)*2.)*.5; }
        void main(){ vec3 e=cameraPosition-w; float L=length(e.xz); vec3 v=e/length(e); float n=wave(w.xz)+.5*wave(w.zx*2.3+7.); float fr=pow(1.-clamp(v.y,0.,1.),4.);
          vec3 c=mix(deep,mix(hor,mid,.35),clamp(fr*.85+n*.035,0.,1.)); float near=1.-smoothstep(60.,260.,L);
          float rip=wave(w.xz*1.7+vec2(3.,t*.4))+.6*wave(w.zx*3.9-5.); float foam=smoothstep(.95,1.5,rip)*smoothstep(.1,.9,n)*(1.-smoothstep(40.,190.,L)); c+=foam*vec3(.2,.27,.3)*(1.-night*.5);
          vec2 q=normalize(-e.xz), sd=normalize(sun.xz); float al=max(dot(q,sd),0.); float st=pow(al,90.)+.35*pow(al,24.); c+=disc*st*(.55+.45*sin(w.z*.9+n*3.+t*1.5))*vec3(1.,.5,.35);
          float ne=night*near*.0+night*pow(max(sin(w.x*.045+n*.25),0.),18.)*.35*(1.-smoothstep(120.,420.,L)); c+=ne*mix(vec3(1.,.1,.6),vec3(0.,.8,1.),step(0.,sin(w.x*.0225)));
          c=mix(c,hor,smoothstep(vf*.36,vf*1.05,L)); gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }` })); this.sea.position.set(0, -.9, 100); s.add(this.sea);
    // Funken, Explosionen, Feuerwerk
    this.pp = new Float32Array(N_PART * 3).fill(-999); this.pc = new Float32Array(N_PART * 3); this.pv = Array.from({ length: N_PART }, () => ({ x: 0, y: 0, z: 0, l: 0, m: 1, g: 9, c: [1, 1, 1] })); this.pi = 0;
    const pg = this.pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(this.pp, 3)); pg.setAttribute('color', new THREE.BufferAttribute(this.pc, 3));
    const pts = this.pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: .34, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); pts.frustumCulled = false; s.add(pts);
    const rg = this.rg = new THREE.BufferGeometry(); this.rp = new Float32Array(N_RAIN * 6); this.rs = Array.from({ length: N_RAIN }, () => [(Math.random() - .5) * 44, Math.random() * 24, (Math.random() - .5) * 44]); rg.setAttribute('position', new THREE.BufferAttribute(this.rp, 3));
    this.rainMesh = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xb8d8ff, transparent: true, opacity: .4, depthWrite: false })); this.rainMesh.frustumCulled = false; this.rainMesh.visible = false; s.add(this.rainMesh);
    // Luftverkehr zwischen den Türmen
    const n = this.nFly = small ? 40 : N_FLY; this.fly = new THREE.InstancedMesh(new Geo().hull(0, [[2, 0, .55], [1.1, .3, .8], [.3, .72, .6], [-.9, .74, .6], [-2, .35, .7], [-1.9, -.2, .75], [1.7, -.22, .65]], 0xffffff).build(), new THREE.MeshLambertMaterial(), n); this.flyL = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, .25, 4.3), new THREE.MeshBasicMaterial(), n); this.fly.frustumCulled = this.flyL.frustumCulled = false;
    this.lanes = Array.from({ length: n }, (_, i) => { const ax = i % 2, k = Math.floor(Math.random() * (ax ? 10 : 6)), dir = i % 4 < 2 ? 1 : -1; this.fly.setColorAt(i, A.set([0xffffff, 0x9b5cff, 0xff5ca8, 0x37c8ff][i % 4])); this.flyL.setColorAt(i, A.set(dir > 0 ? 0x19f0ff : 0xff2f8f)); return { ax, dir, c: (ax ? (k - 4.5) : (k - 2.5)) * 50 + dir * 4, y: 34 + (i % 5) * 9, p: Math.random() * 700 - 350, s: 16 + Math.random() * 14 }; }); s.add(this.fly, this.flyL);
    this.composer = null;
  }
  setQuality(q) {
    const g = this.g, r = g.renderer; this.composer?.dispose(); this.composer = null; r.shadowMap.enabled = q > 0; g.sun.castShadow = q > 0;
    if (q > 1) { const z = r.getDrawingBufferSize(new THREE.Vector2()), t = new THREE.WebGLRenderTarget(z.x, z.y, { type: THREE.HalfFloatType, samples: 4 }); const c = new EffectComposer(r, t); c.addPass(new RenderPass(g.scene, g.camera)); this.bloom = new UnrealBloomPass(new THREE.Vector2(z.x / 2, z.y / 2), .5, .55, 1); c.addPass(this.bloom); c.addPass(new OutputPass()); this.composer = c; }
    this.resize();
  }
  resize() { if (!this.composer) return; const r = this.g.renderer; this.composer.setPixelRatio(r.getPixelRatio()); this.composer.setSize(innerWidth, innerHeight); }
  render() { if (this.composer) this.composer.render(); else this.g.renderer.render(this.g.scene, this.g.camera); }
  spark(x, y, z, n, color, sp = 6, life = .7, grav = 9) {
    A.set(color); for (let i = 0; i < n; i++) { const k = this.pi = (this.pi + 1) % N_PART, v = this.pv[k], a = Math.random() * 6.28, e = Math.random() * 2 - .7, q = sp * (.35 + Math.random() * .65), c = Math.sqrt(Math.max(0, 1 - e * e * .5)); v.x = Math.cos(a) * c * q; v.y = e * q; v.z = Math.sin(a) * c * q; v.m = v.l = life * (.5 + Math.random() * .6); v.g = grav; v.f = y < -20 ? -39.94 : y >= -.2 ? .06 : y > -1.3 ? -.86 : -6.9; v.c[0] = A.r * 2; v.c[1] = A.g * 2; v.c[2] = A.b * 2; this.pp[k * 3] = x; this.pp[k * 3 + 1] = y; this.pp[k * 3 + 2] = z; }
  }
  firework(x, z, y = 45) { const c = [0xff3df2, 0x19f0ff, 0xffd84d, 0x37ff9f, 0xff5c3a]; this.spark(x, y + Math.random() * 14, z, 90, c[Math.floor(Math.random() * 5)], 17, 1.7, 7); }
  update(dt) {
    const g = this.g, me = g.me, cam = g.camera.position; this.t += dt; me.tod = (me.tod + clockSpeed(me.tod) * dt) % 24; const h = me.tod; let i = 0; while (h >= KEYS[i + 1][0]) i++; const a = KEYS[i], b = KEYS[i + 1], f = (h - a[0]) / (b[0] - a[0]), mix = (k, o) => o.set(a[k]).lerp(B.set(b[k]), f), num = k => a[k] + (b[k] - a[k]) * f, U = this.sky.material.uniforms, W = this.sea.material.uniforms;
    if ((this.rainT -= dt) < 0) { this.rainOn = !this.rainOn; this.rainT = this.rainOn ? 50 + Math.random() * 40 : 260 + Math.random() * 240; } this.rain += ((this.rainOn ? 1 : 0) - this.rain) * Math.min(1, dt * .4);
    mix(1, U.top.value); SKY.skyHi.value.copy(U.top.value).lerp(U.mid.value, .5); SKY.skyLo.value.copy(U.hor.value); mix(2, U.mid.value); mix(3, U.hor.value); g.scene.fog.color.copy(U.hor.value).lerp(U.mid.value, .35); W.hor.value.copy(U.hor.value); W.mid.value.copy(U.mid.value); mix(10, W.deep.value); mix(4, this.hemi.color); mix(5, this.hemi.groundColor); this.hemi.intensity = num(6); mix(7, g.sun.color); g.sun.intensity = num(8) * (1 - this.rain * .35);
    const n = this.night = num(9), disc = h > 15.6 && h < 20.6 ? Math.min(1, (h - 15.6) / 1.2, (20.6 - h) / .7) : h > 5 && h < 8 ? 0 : 0, sy = .42 - (h - 15.6) * .098; U.sun.value.set(-.22, sy, 1); W.sun.value.set(-.22, 0, 1); U.disc.value = W.disc.value = disc; U.t.value = W.t.value = this.t; U.night.value = W.night.value = n;
    this.sky.position.copy(cam); this.sea.position.x = cam.x; this.sea.position.z = cam.z; const F = this.view ?? 720; W.vf.value = F; g.scene.fog.near = Math.min(90, F * .32) * (1 - this.rain * .55); g.scene.fog.far = F * (1 - this.rain * .45);
    // Unter Wasser: blaugrüner Nebel, kein Himmel, dafür der Meeresgrund
    const under = this.under = g.playing && cam.y < SEA && !isLand(cam.x, cam.z), w = g.world; this.sky.visible = !under; if (under) { g.scene.fog.near = 3; g.scene.fog.far = 46; g.scene.fog.color.setRGB(.03, .34 - this.night * .2, .44 - this.night * .2); g.scene.background = g.scene.fog.color; } else g.scene.background = null; w.reef.visible = under || !!g.swim; w.bed.position.x = cam.x; w.bed.position.z = cam.z; document.body.classList.toggle('under', under);
    this.sunOff = h > 15.5 && h < 20.5 ? [-22, 58, 72] : [45, 85, 40];
    const hot = this.composer ? 1 + n * 1.15 : 1; GLOW.color.setScalar(hot); this.flyL.material.color.setScalar(hot); NIGHT.opacity = Math.min(1, n * (.85 + this.rain * .25)); NIGHT.visible = n > .02; const fl = Math.sin(this.t * 23) * Math.sin(this.t * 3.1) > .93 ? .55 : 1; SIGNS.forEach((m, k) => m.color.setScalar((this.composer ? .95 + n * .2 : 1) * (k % 5 === 2 ? fl : 1))); if (this.bloom) this.bloom.strength = .1 + n * .5;
    // Partikel
    for (let k = 0; k < N_PART; k++) { const v = this.pv[k]; if (v.l <= 0) continue; v.l -= dt; const q = k * 3; if (v.l <= 0) { this.pp[q + 1] = -999; continue; } v.y -= v.g * dt; this.pp[q] += v.x * dt; this.pp[q + 1] = Math.max(v.f, this.pp[q + 1] + v.y * dt); this.pp[q + 2] += v.z * dt; const z = v.l / v.m; this.pc[q] = v.c[0] * z; this.pc[q + 1] = v.c[1] * z; this.pc[q + 2] = v.c[2] * z; }
    this.pg.attributes.position.needsUpdate = this.pg.attributes.color.needsUpdate = true;
    this.rainMesh.visible = this.rain > .05 && !g.inside; if (this.rainMesh.visible) { this.rainMesh.material.opacity = .42 * this.rain; this.rs.forEach((r, k) => { r[1] -= 34 * dt; if (r[1] < -2) r[1] += 24; const q = k * 6, x = cam.x + r[0], y = cam.y - 9 + r[1], z = cam.z + r[2]; this.rp[q] = x; this.rp[q + 1] = y; this.rp[q + 2] = z; this.rp[q + 3] = x + .06; this.rp[q + 4] = y + .9; this.rp[q + 5] = z; }); this.rg.attributes.position.needsUpdate = true; }
    const m = this.m4 ??= new THREE.Matrix4(); this.lanes.forEach((l, k) => { l.p += l.dir * l.s * dt; if (Math.abs(l.p) > 360) l.p = -360 * l.dir; m.makeRotationY(l.ax ? (l.dir > 0 ? 0 : Math.PI) : l.dir * Math.PI / 2); m.setPosition(l.ax ? l.c : l.p, l.y, l.ax ? l.p : l.c); this.fly.setMatrixAt(k, m); this.flyL.setMatrixAt(k, m); }); this.fly.instanceMatrix.needsUpdate = this.flyL.instanceMatrix.needsUpdate = true;
    if (n > .6 && (this.fw = (this.fw ?? 20) - dt) < 0) { this.fwn = (this.fwn || 0) + 1; this.fw = this.fwn % 7 ? .7 : 45 + Math.random() * 60; this.firework(75 + Math.random() * 60 - 30, 300 + Math.random() * 20 - 40, 42); }
    this.shake = Math.max(0, this.shake - dt * 2.4);
  }
}
