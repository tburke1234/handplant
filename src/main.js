// Handplant: glue between the park, the rider and whoever is playing.
import * as THREE from '../vendor/three.module.min.js';
import { buildScene, INK } from './scene.js';
import { Skater } from './skater.js';
import { Driver } from './driver.js';
import { Avatar } from './avatar.js';
import { Hud } from './hud.js';
import { Sound } from './audio.js';
import { Demo } from './demo.js';
import { SPAWN, sdf } from './park.js';

const $ = id => document.getElementById(id), coarse = matchMedia('(pointer: coarse)').matches, headset = /Quest|Pico|OculusBrowser|Wolvic/i.test(navigator.userAgent);
const store = { get: k => { try { return localStorage.getItem('handplant.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('handplant.' + k, v); } catch { /* private window */ } } };

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor');
const scene = new THREE.Scene(), park = buildScene(scene, { shadows: coarse ? 1536 : 3072 });
const rig = new THREE.Group(), eye = new THREE.PerspectiveCamera(78, 1, 0.04, 400), cam = new THREE.PerspectiveCamera(56, 1, 0.05, 400); rig.add(eye); scene.add(rig); Avatar.seeAll(cam);
const skater = new Skater(), driver = new Driver(skater), avatar = new Avatar(scene), hud = new Hud(scene, park.board), ducks = park.ducks(skater.ducks.length), demo = new Demo(skater, driver);
hud.float.position.z = -2.2; const talk = new THREE.Group(); talk.add(hud.float); rig.add(talk);

// a gentle tunnel that closes in at speed, for comfort in the headset
const vignette = new THREE.Mesh(new THREE.RingGeometry(0.1, 1.6, 48), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p;uniform float k;void main(){float r=length(p);gl_FragColor=vec4(.03,.12,.14,smoothstep(.34-.1*k,.5-.1*k,r)*k);}' }));
vignette.position.z = -0.3; vignette.renderOrder = 30; vignette.visible = false; eye.add(vignette);

// sparks for grinds
const SP = 90, spark = { p: new Float32Array(SP * 3).fill(-99), v: Array.from({ length: SP }, () => new THREE.Vector3()), life: new Float32Array(SP), i: 0 }; const sparkGeo = new THREE.BufferGeometry(); sparkGeo.setAttribute('position', new THREE.BufferAttribute(spark.p, 3)); const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: '#ffd98a', size: 0.035, transparent: true })); sparks.frustumCulled = false; scene.add(sparks);
function doSparks(dt) {
  if (skater.grind) for (let k = 0; k < 3; k++) { const i = spark.i++ % SP; skater.pos.toArray(spark.p, i * 3); spark.p[i * 3 + 1] -= 0.09; spark.v[i].copy(skater.vel).multiplyScalar(0.35).add(new THREE.Vector3(Math.random() - 0.5, Math.random() * 1.4, Math.random() - 0.5).multiplyScalar(1.6)); spark.life[i] = 0.35 + Math.random() * 0.25; }
  for (let i = 0; i < SP; i++) if (spark.life[i] > 0) { spark.life[i] -= dt; spark.v[i].y -= 7 * dt; for (let a = 0; a < 3; a++) spark.p[i * 3 + a] += spark.v[i].getComponent(a) * dt; if (spark.life[i] <= 0) spark.p[i * 3 + 1] = -99; } sparkGeo.attributes.position.needsUpdate = true;
}

let mode = 'menu', best = +store.get('best') || 0, sound = null, muted = store.get('mute') === '1', firstPerson = false, startT = 0, toastT = 0;
const wake = () => { if (!sound) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { sound = new Sound(new C()); sound.out.gain.value = muted ? 0 : 0.9; } catch { return; } } sound.c.resume?.().catch(() => {}); };

// ---------------------------------------------------------------- learning by doing
const LESSON = {
  xr: ['Touch the ground and\nsweep your hand back to push', 'Slam both hands\nstraight down to pop', 'In the air, hold a trigger\nand flick that hand to flip', 'Drag one hand on the ground\nto turn that way'],
  keys: ['Tap A and D to push with each hand', 'Space slams both hands down to pop', 'In the air, press an arrow key to flip', 'Hold A or D to drag that hand and turn'],
  touch: ['Tap the two hands to push', 'Tap Pop to slam both hands down', 'In the air, tap Flip', 'Hold one hand to drag it and turn'],
};
let step = 0, pushes = 0, dragT = 0;
const lesson = () => mode === 'menu' ? '' : LESSON[mode === 'xr' ? 'xr' : coarse ? 'touch' : 'keys'][step] ?? '';
function learn(e, dt) {
  if (step === 0 && skater.hands.some(h => h.pushing > 0.14)) { pushes += dt * 3; if (pushes > 1) step = 1; }
  if (e.some(x => x.type === 'pop') && step === 1) step = 2; if (step === 2 && e.some(x => x.type === 'trick' && /flip|shove/i.test(x.name))) step = 3;
  if (step === 3 && skater.speed > 1 && skater.hands.filter(h => h.touch && !h.pushing).length === 1) { dragT += dt; if (dragT > 0.8) { step = 4; say('You\u2019ve got it', 'Now find all 12 ducks', INK.mustard); } }
}
function say(big, small = '', tone) { hud.say(big, small, tone); if (mode !== 'xr') { $('big').textContent = big; $('small').textContent = small; $('shout').classList.remove('go'); void $('shout').offsetWidth; $('shout').classList.add('go'); } }

function handle(events) {
  for (const e of events) {
    if (sound && mode !== 'menu') sound.event(e);
    if (e.hand && mode === 'xr') buzz(e.hand.side, e.type === 'duck' ? 1 : 0.25 + (e.power || 0.5) * 0.6, e.type === 'slap' ? 35 : 80); else if (/land|pop|bail|grind$/.test(e.type) && mode === 'xr') for (const s of [-1, 1]) buzz(s, 0.5 * (e.power || 1), 60);
    if (mode === 'menu') continue;
    if (e.type === 'trick') { const c = skater.combo; say(e.name, c.names.length > 1 ? `${Math.round(c.pts)} × ${Math.min(10, c.names.length)}` : `+${e.pts}`); }
    if (e.type === 'bank' && e.mult > 1) say(`+${e.total.toLocaleString('en')}`, e.names.slice(-4).join(' + '), INK.mustard);
    if (e.type === 'bail') say('Bail', 'Land after the board comes round', INK.coral);
    if (e.type === 'duck' && e.left === 0) { const t = Math.round((performance.now() - startT) / 1000); setTimeout(() => say('All 12 ducks', `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, INK.mustard), 900); setTimeout(freshDucks, 6000); }
  }
}
function freshDucks() { for (const k of skater.ducks) { k.hit = 0; k.pos.copy(k.home); } skater.duckCount = 0; startT = performance.now(); }

// ---------------------------------------------------------------- headset
const xr = { head: { p: new THREE.Vector3(), q: new THREE.Quaternion() }, hands: [-1, 1].map(() => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), trigger: false, grip: false, stick: [0, 0], valid: false, pad: null })), settle: 0, turnArmed: true, tall: 0, btn: {} };
const palmTurn = [-1, 1].map(s => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), s * Math.PI / 2));
const buzz = (side, k, ms) => { const p = xr.hands[side < 0 ? 0 : 1].pad, a = p?.hapticActuators?.[0] || p?.vibrationActuator; try { a?.pulse ? a.pulse(Math.min(1, k), ms) : a?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: k, weakMagnitude: k }); } catch { /* no rumble */ } };
function readHeadset(frame, dt) {
  const space = renderer.xr.getReferenceSpace(), view = frame && space && frame.getViewerPose(space); if (!view) return null;
  const o = view.transform; xr.head.p.set(o.position.x, o.position.y, o.position.z); xr.head.q.set(o.orientation.x, o.orientation.y, o.orientation.z, o.orientation.w);
  for (const h of xr.hands) h.valid = false;
  for (const src of frame.session.inputSources) {
    const i = src.handedness === 'left' ? 0 : src.handedness === 'right' ? 1 : -1; if (i < 0) continue; const h = xr.hands[i];
    let pose = null; if (src.hand) { const j = src.hand.get('middle-finger-metacarpal') || src.hand.get('wrist'); pose = j && frame.getJointPose?.(j, space); } else if (src.gripSpace) pose = frame.getPose(src.gripSpace, space);
    if (!pose) continue; const p = pose.transform.position, q = pose.transform.orientation; h.p.set(p.x, p.y, p.z); h.q.set(q.x, q.y, q.z, q.w); h.valid = true; h.pad = src.gamepad;
    if (src.hand) { // bare hands: pinch = trigger, curled fingers = grip
      h.q.multiply(palmTurn[i]); const at = n => { const j = src.hand.get(n), r = j && frame.getJointPose(j, space); return r?.transform.position; }, d = (a, b) => a && b ? Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) : 1;
      h.trigger = d(at('thumb-tip'), at('index-finger-tip')) < 0.022; h.grip = d(at('ring-finger-tip'), at('wrist')) < 0.09; h.stick = [0, 0];
    } else { const g = src.gamepad, b = g?.buttons || []; h.trigger = (b[0]?.value || 0) > 0.5; h.grip = (b[1]?.value || 0) > 0.5; const a = g?.axes || []; h.stick = a.length > 3 ? [a[2], a[3]] : [a[0] || 0, a[1] || 0]; h.low = !!b[4]?.pressed; h.high = !!b[5]?.pressed; }
  }
  const press = (k, on) => { const was = xr.btn[k]; xr.btn[k] = on; return on && !was; }, [L, R] = xr.hands;
  xr.settle += dt; if (xr.settle > 0.4 && !xr.ready) { xr.ready = true; stand(true); }
  if (press('high', L.high || R.high)) stand(false); if (press('low', L.low || R.low)) { skater.reset(); stand(true); }
  // put the headset on late, or sat down? take the new height once it has held still
  xr.tall = Math.abs(xr.head.p.y - skater.eyeY) > 0.32 ? xr.tall + dt : 0; if (xr.tall > 2.5) { xr.tall = 0; stand(false); }
  const x = R.stick[0]; if (Math.abs(x) > 0.7 && xr.turnArmed) { xr.turnArmed = false; skater.turn(-Math.sign(x) * Math.PI / 6); } else if (Math.abs(x) < 0.3) xr.turnArmed = true;
  return xr;
}
function stand(face) { skater.calibrate(xr.head.p); if (face) { const f = new THREE.Vector3(0, 0, -1).applyQuaternion(xr.head.q); skater.yaw = SPAWN.yaw - Math.atan2(-f.x, -f.z); } skater.placeRig(); }
async function enterVR() {
  wake(); $('vr').disabled = true;
  try {
    const session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'bounded-floor'] });
    session.addEventListener('end', () => { setMode('menu'); $('vr').disabled = false; }); renderer.xr.setFoveation(1); await renderer.xr.setSession(session);
    try { const r = session.supportedFrameRates; if (r && session.updateTargetFrameRate) await session.updateTargetFrameRate([...r].filter(f => f <= 90).pop() || 72); } catch { /* keep the default */ }
    xr.settle = 0; xr.ready = false; setMode('xr');
  } catch (err) { $('vr').disabled = false; note(err?.name === 'SecurityError' || err?.name === 'NotAllowedError' ? 'The browser blocked VR on this page. Open the game in its own tab, then try again.' : 'VR didn\u2019t start. Check the headset is on and awake, then try again.'); }
}
const note = t => { $('note').textContent = t; };

// ---------------------------------------------------------------- keyboard and touch
const keys = new Set();
const hand = (i, on) => { if (mode !== 'play') return; if (on) driver.push(i); driver.h[i].hold = on; if (on && !skater.supported) skater.airSpin = i ? -1 : 1; if (!on) skater.airSpin = 0; };
const act = { pop: on => { if (on) driver.crouchTo = 0.2, act.t = performance.now(); else if (driver.crouchTo) { driver.crouchTo = 0; driver.pop(Math.min(1, 0.35 + (performance.now() - act.t) / 450)); } }, flip: () => driver.flick('kickflip'), shove: () => driver.flick('shove'), grab: on => driver.grab(1, on, 0.02), reset: () => { skater.reset(); driver.lookTo.set(0, 0, 0); }, view: () => { firstPerson = !firstPerson; } };
const KEY = { KeyA: on => hand(0, on), KeyD: on => hand(1, on), KeyW: on => { hand(0, on); hand(1, on); }, Space: act.pop, ArrowLeft: on => on && driver.flick('kickflip'), ArrowRight: on => on && driver.flick('heelflip'), ArrowUp: on => on && driver.flick('tre'), ArrowDown: on => on && driver.flick('shove'), KeyE: act.grab, KeyS: on => { driver.backTo = on ? 0.2 : 0; }, KeyQ: on => { driver.leanTo = on ? -0.2 : 0; }, KeyR: on => on && act.reset(), KeyC: on => on && act.view(), KeyM: on => on && mute(), Escape: on => on && setMode('menu') };
addEventListener('keydown', e => { if (mode !== 'play' || e.metaKey || e.ctrlKey || !KEY[e.code]) return; e.preventDefault(); if (!e.repeat && !keys.has(e.code)) { keys.add(e.code); KEY[e.code](true); } });
addEventListener('keyup', e => { if (keys.delete(e.code)) KEY[e.code](false); }); addEventListener('blur', () => { for (const k of keys) KEY[k](false); keys.clear(); });
for (const b of document.querySelectorAll('[data-hand]')) { const i = +b.dataset.hand, set = on => ev => { ev.preventDefault(); b.classList.toggle('on', on); if (on) b.setPointerCapture?.(ev.pointerId); hand(i, on); }; b.addEventListener('pointerdown', set(true)); for (const k of ['pointerup', 'pointercancel']) b.addEventListener(k, set(false)); b.addEventListener('contextmenu', e => e.preventDefault()); }
for (const b of document.querySelectorAll('[data-act]')) { const f = act[b.dataset.act]; b.addEventListener('pointerdown', e => { e.preventDefault(); if (mode === 'play') f(true); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, () => { if (mode === 'play' && /pop|grab/.test(b.dataset.act)) f(false); }); }
function mute() { muted = !muted; store.set('mute', muted ? '1' : '0'); if (sound) sound.out.gain.value = muted ? 0 : 0.9; $('mute').textContent = muted ? 'Sound off' : 'Sound on'; } $('mute').onclick = mute; $('mute').textContent = muted ? 'Sound off' : 'Sound on';
$('play').onclick = () => { wake(); setMode('play'); }; $('vr').onclick = enterVR; $('quit').onclick = () => setMode('menu');
document.addEventListener('visibilitychange', () => { if (sound) document.hidden && mode !== 'xr' ? sound.c.suspend() : mode !== 'menu' && sound.c.resume(); });

function setMode(m) {
  mode = m; document.body.dataset.mode = m; keys.clear(); for (const h of driver.h) Object.assign(h, { clip: null, hold: false, target: null, stiff: null, grab: false }); Object.assign(driver, { leanTo: 0, backTo: 0, crouchTo: 0 }); driver.lookTo.set(0, 0, 0); skater.airSpin = 0;
  if (m === 'menu') { demo.i = -1; demo.next(); if (sound) sound.c.suspend(); } else { skater.score = 0; skater.reset(); skater.autoTurn = m === 'play'; if (m === 'play') { driver.input.head.p.set(0, 1.5, 0); skater.calibrate(driver.input.head.p); } freshDucks(); step = 0; pushes = 0; dragT = 0; }
  const inXR = m === 'xr'; avatar.blob.visible = inXR; vignette.visible = inXR; for (const d of ducks) d.castShadow = !inXR; hud.float.visible = inXR; avatar.group.visible = true;
  renderer.shadowMap.autoUpdate = !inXR; if (inXR) { avatar.group.visible = false; renderer.shadowMap.needsUpdate = true; frozen = 2; }
  camFresh = true; cam.clearViewOffset(); size();
}
let frozen = 0, camFresh = true; const look = new THREE.Vector3(), want = new THREE.Vector3(), tmp = new THREE.Vector3(), headFwd = new THREE.Vector3();

function chaseCam(dt) {
  const c = Math.cos(skater.yaw), s = Math.sin(skater.yaw), wide = innerWidth < innerHeight ? 3.3 : 2.7; want.set(skater.pos.x + s * wide, skater.pos.y + 1.35, skater.pos.z + c * wide);
  tmp.copy(skater.pos).setY(skater.pos.y + 0.7); let k = 1; for (let i = 1; i <= 12; i++) { const t = i / 12, x = tmp.x + (want.x - tmp.x) * t, y = tmp.y + (want.y - tmp.y) * t, z = tmp.z + (want.z - tmp.z) * t; if (sdf(x, y, z) < 0.18) { k = Math.max(0.25, (i - 1) / 12); break; } }
  want.lerp(tmp, 1 - k); const e = camFresh ? 1 : 1 - Math.exp(-dt * 9); cam.position.lerp(want, e); tmp.set(skater.pos.x - s * 1.1, skater.pos.y + 0.42, skater.pos.z - c * 1.1); look.lerp(tmp, camFresh ? 1 : 1 - Math.exp(-dt * 13)); cam.lookAt(look); camFresh = false;
}
function demoCam(dt) {
  const d = demo.cam, e = demo.cut ? 1 : 1 - Math.exp(-dt * d.ease); demo.cut = false; cam.position.lerp(d.p, e); look.lerp(d.at, e); cam.lookAt(look);
  // slide the picture so the rider stands clear of the menu text
  if (!still) { const w = innerWidth, h = innerHeight; w > 900 ? cam.setViewOffset(w, h, -w * 0.2, h * 0.13, w, h) : cam.setViewOffset(w, h, 0, h * 0.27, w, h); }
  const f = demo.fov * (cam.aspect < 1 ? 1.35 : 1); if (cam.fov !== f) { cam.fov = f; cam.updateProjectionMatrix(); }
}
function size() { const w = innerWidth, h = innerHeight; if (renderer.xr.isPresenting) return; renderer.setSize(w, h, false); for (const c of [cam, eye]) { c.aspect = w / h; c.fov = c === eye ? 78 : w < h ? 68 : 56; c.updateProjectionMatrix(); } } addEventListener('resize', size); size();

let clock = 0; const still = location.hash === '#still';
export function tick(dt, frame) {
  clock += dt;
  if (mode === 'menu') demo.update(dt);
  else if (mode === 'play') { if (skater.supported) skater.airSpin = 0; skater.update(dt, driver.update(dt)); }
  else { const input = readHeadset(frame, dt); if (input) skater.update(dt, input); }
  const events = skater.events.splice(0); handle(events); if (mode !== 'menu') learn(events, dt);
  if (skater.best > best) { best = skater.best; store.set('best', best); }
  avatar.update(skater, dt); doSparks(dt); hud.board(skater, best); hud.setTip(mode === 'xr' ? lesson() : ''); hud.tick(dt);
  skater.ducks.forEach((k, i) => { const m = ducks[i]; m.position.copy(k.pos); if (!k.hit) { m.position.y += Math.sin(clock * 2 + i) * 0.03; m.rotation.set(0, clock * 0.7 + i, 0); } else { m.rotation.x += dt * k.vel.length() * 1.5; m.rotation.y += dt * 2; } });
  rig.position.copy(skater.rig); rig.rotation.y = skater.yaw;
  if (mode === 'xr') {
    headFwd.set(0, 0, -1).applyQuaternion(xr.head.q); const a = Math.atan2(-headFwd.x, -headFwd.z), d = Math.atan2(Math.sin(a - talk.rotation.y), Math.cos(a - talk.rotation.y)); talk.rotation.y += d * Math.min(1, dt * 3); talk.position.set(xr.head.p.x, xr.head.p.y - 0.12, xr.head.p.z);
    const k = Math.max(0, Math.min(1, (skater.speed - 3) / 5)) * 0.8; vignette.material.uniforms.k.value += (k - vignette.material.uniforms.k.value) * Math.min(1, dt * 4);
    if (frozen && --frozen === 0) avatar.group.visible = true;
  } else {
    eye.position.copy(driver.input.head.p); eye.quaternion.copy(driver.input.head.q); eye.rotateX(-0.3); if (mode === 'menu') demoCam(dt); else chaseCam(dt);
    if (mode === 'play') { const c = skater.combo, t = lesson(); $('score').textContent = skater.score.toLocaleString('en'); $('duckn').textContent = `${skater.duckCount} of 12 ducks`; $('combo').textContent = c.open ? `${Math.round(c.pts)} × ${Math.min(10, c.names.length)}` : ''; if ($('tip').textContent !== t) $('tip').textContent = t; }
  }
  if (sound && mode !== 'menu') { sound.ride(skater); if (!muted) sound.groove(sound.c.currentTime + 0.25); }
}
export const activeCamera = () => mode === 'xr' || (mode === 'play' && firstPerson) ? eye : cam;
let last = 0; const loop = (t, frame) => { const dt = Math.min(0.05, last ? (t - last) / 1000 : 1 / 60); last = t; if (dt <= 0) return; tick(dt, frame); renderer.render(scene, activeCamera()); };
export const game = { THREE, scene, renderer, rig, eye, cam, skater, driver, demo, avatar, hud, tick, setMode, Avatar, xr, vignette, get mode() { return mode; }, get sound() { return sound; } };

// ---------------------------------------------------------------- start
document.fonts?.load('40px Shrikhand').then(() => { hud.last = ''; hud.paint(); }).catch(() => {}); document.fonts?.load('600 40px Outfit').then(() => { hud.last = ''; }).catch(() => {});
(async () => {
  let can = false; try { can = !!(await navigator.xr?.isSessionSupported('immersive-vr')); } catch { can = false; }
  document.body.classList.toggle('canvr', can); const framed = window.self !== window.top;
  if (!can) note(framed ? 'This preview plays on the screen. VR needs the game opened from its own web address.' : headset ? 'This browser isn\u2019t offering VR. Update the headset, then reload.' : 'Got a headset? Open this same link in its browser to play in VR.');
})();
document.body.dataset.input = coarse ? 'touch' : 'keys'; window.handplant = game;
if (!still) renderer.setAnimationLoop(loop); document.body.classList.add('ready'); setMode('menu');
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ playing: mode === 'play', score: skater.score })); hot?.ready?.(d => { if (d?.playing) { setMode('play'); skater.score = d.score | 0; } });
