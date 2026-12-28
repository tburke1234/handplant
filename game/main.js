// Handplant: glue between the park, the rider and whoever is playing.
import * as THREE from '../vendor/three.module.min.js';
import { buildScene } from './scene.js?v=4';
import { INK } from './geo.js?v=4';
import { Skater } from './skater.js?v=4';
import { Driver } from './driver.js?v=4';
import { Avatar } from './avatar.js?v=4';
import { Hud } from './hud.js?v=4';
import { Post } from './post.js?v=4';
import { Sound } from './audio.js?v=4';
import { Demo } from './demo.js?v=4';
import { SPAWN } from './park.js?v=4';
import { BOOK, TOTAL, flipFor, octant } from './tricks.js?v=4';

let coarse = matchMedia('(pointer: coarse)').matches;
const $ = id => document.getElementById(id), headset = /Quest|Pico|OculusBrowser|Wolvic/i.test(navigator.userAgent), still = location.hash.startsWith('#still');
const store = { get: k => { try { return localStorage.getItem('handplant.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('handplant.' + k, v); } catch { /* private window */ } } };
const damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt)), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), Q1 = new THREE.Quaternion();

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.54; renderer.shadowMap.enabled = true; renderer.shadowMap.type = headset ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor');
const scene = new THREE.Scene(), post = new Post(renderer); post.on = !headset && renderer.extensions.has('EXT_color_buffer_float') || !headset && renderer.extensions.has('EXT_color_buffer_half_float');
const [park, avatar] = await Promise.all([buildScene(scene, renderer, { shadow: headset ? 512 : coarse ? 768 : 1024, lite: headset }), Avatar.load(scene, { shells: headset ? 7 : coarse ? 8 : 12 })]);
const rig = new THREE.Group(), eye = new THREE.PerspectiveCamera(82, 1, 0.04, 700), cam = new THREE.PerspectiveCamera(54, 1, 0.05, 700); rig.add(eye); scene.add(rig); Avatar.seeAll(cam);
const skater = new Skater(), driver = new Driver(skater), hud = new Hud(scene, park.board), ducks = park.ducks(skater.ducks.length), demo = new Demo(skater, driver);
hud.float.position.z = -2.2; const talk = new THREE.Group(); talk.add(hud.float); rig.add(talk);

// a gentle tunnel that closes in at speed, for comfort in the headset
const vignette = new THREE.Mesh(new THREE.RingGeometry(0.1, 1.6, 48), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p;uniform float k;void main(){float r=length(p);gl_FragColor=vec4(.05,.04,.10,smoothstep(.36-.1*k,.54-.1*k,r)*k);}' }));
vignette.position.z = -0.3; vignette.renderOrder = 30; vignette.visible = false; eye.add(vignette);

// grind sparks and landing dust
const SP = 140, spark = { p: new Float32Array(SP * 3).fill(-99), c: new Float32Array(SP * 3), v: Array.from({ length: SP }, () => new THREE.Vector3()), life: new Float32Array(SP), i: 0 }, sparkGeo = new THREE.BufferGeometry(); sparkGeo.setAttribute('position', new THREE.BufferAttribute(spark.p, 3)); sparkGeo.setAttribute('color', new THREE.BufferAttribute(spark.c, 3));
const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ vertexColors: true, size: 0.03, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); sparks.frustumCulled = false; scene.add(sparks);
function doSparks(dt) {
  if (skater.grind && !skater.grind.stall) for (let k = 0; k < 3; k++) { const i = spark.i++ % SP; skater.pos.toArray(spark.p, i * 3); spark.p[i * 3 + 1] -= 0.1; spark.v[i].copy(skater.vel).multiplyScalar(0.4).add(tmp.set(Math.random() - 0.5, Math.random() * 1.3, Math.random() - 0.5).multiplyScalar(1.7)); spark.life[i] = 0.3 + Math.random() * 0.3; }
  for (let i = 0; i < SP; i++) if (spark.life[i] > 0) { const l = spark.life[i] -= dt; spark.v[i].y -= 8 * dt; for (let a = 0; a < 3; a++) spark.p[i * 3 + a] += spark.v[i].getComponent(a) * dt; const h = Math.max(0, l) * 9; spark.c.set([h * 2.6, h * 1.3, h * 0.35], i * 3); if (l <= 0) spark.p[i * 3 + 1] = -99; } sparkGeo.attributes.position.needsUpdate = sparkGeo.attributes.color.needsUpdate = true;
}

const tmp = new THREE.Vector3(), look = new THREE.Vector3(), headFwd = new THREE.Vector3();
let mode = 'menu', best = +store.get('best') || 0, sound = null, muted = store.get('mute') === '1', startT = 0;
const wake = () => { if (!sound) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { sound = new Sound(new C()); sound.out.gain.value = muted ? 0 : 0.9; } catch { return; } } sound.c.resume?.().catch(() => {}); };

// ---------------------------------------------------------------- the trick book
const found = new Set((store.get('found') || '').split('|').filter(n => BOOK.some(g => g[1].includes(n))));
function book() { $('bookn').textContent = `${found.size} of ${TOTAL} landed`; $('list').innerHTML = BOOK.map(([g, names]) => `<section><h3>${g}</h3><ul>${names.map(n => `<li class="${found.has(n) ? 'got' : ''}">${n}</li>`).join('')}</ul></section>`).join(''); }
const openBook = on => { if (on) book(); $('book').hidden = !on; if (on) $('bookx').focus(); };
$('bookb').onclick = () => openBook(true); $('bookx').onclick = () => openBook(false);

// ---------------------------------------------------------------- learning by doing
const LESSON = {
  xr: ['Your hands stand on the board.\nReach one down beside it and push', 'Press A or X to jump,\nor hit the tail with your back hand', 'In the air, hold a trigger and flick,\nor tip the board over with your hands', 'Tip or twist the board\nwith your hands to turn', 'Press B or Y to get off,\nthen climb with your hands'],
  keys: ['Hold a mouse button and swing the mouse back to push', 'Press Space to jump', 'In the air, hold a mouse button and flick to flip the board', 'Look where you want to go', 'Press B to get off, then swing the mouse to run and climb'],
  touch: ['Push the left stick up to go', 'Hold Jump, then let go', 'In the air, swipe on Jump to flip the board', 'Steer with the left stick. Drag anywhere to look', 'Tap Get off to run and climb'],
};
let step = 0, pushes = 0, turnT = 0;
const lesson = () => mode === 'menu' ? '' : LESSON[mode === 'xr' ? 'xr' : coarse ? 'touch' : 'keys'][step] ?? '';
function learn(e, dt) {
  if (step === 0 && skater.hands.some(h => h.pushing > 0.14)) { pushes += dt * 3; if (pushes > 1) step = 1; }
  if (step === 1 && e.some(x => x.type === 'pop')) step = 2; else if (step === 2 && e.some(x => x.type === 'trick' && /flip|shove|Impossible/i.test(x.name))) step = 3;
  if (step === 3 && Math.abs(skater.steer) > 0.4 && skater.speed > 1) { turnT += dt; if (turnT > 0.6) step = 4; }
  if (step === 4 && skater.off && skater.offAge > 1) { { step = 5; say('You\u2019ve got it', `${TOTAL} tricks to land`, INK.mustard); } }
}
function say(big, small = '', tone) { hud.say(big, small, tone); if (mode !== 'xr') { $('big').textContent = big; $('small').textContent = small; $('shout').classList.remove('go'); void $('shout').offsetWidth; $('shout').classList.add('go'); } }

function handle(events) {
  for (const e of events) {
    if (sound && mode !== 'menu') sound.event(e);
    if (mode === 'xr') { if (e.hand) buzz(e.hand.side, e.type === 'duck' ? 1 : 0.2 + (e.power || 0.5) * 0.6, e.type === 'slap' || e.type === 'tap' ? 30 : 80); else if (/land|pop|bail|grind$/.test(e.type)) for (const s of [-1, 1]) buzz(s, 0.5 * (e.power || 1), 60); }
    if (mode === 'menu') continue;
    if (e.type === 'land' || e.type === 'pop') kick = Math.max(kick, (e.power || 0.5) * (e.type === 'land' ? 1 : 0.4));
    if (e.type === 'trick') { const c = skater.combo, isNew = !found.has(e.name) && BOOK.some(g => g[1].includes(e.name)); if (isNew) { found.add(e.name); store.set('found', [...found].join('|')); } say(e.label, c.names.length > 1 ? `${Math.round(c.pts)} × ${Math.min(12, c.names.length)}` : isNew ? `New trick, ${found.size} of ${TOTAL}` : `+${e.pts}`); }
    if (e.type === 'bank' && e.mult > 1) say(`+${e.total.toLocaleString('en')}`, e.names.slice(-4).join(' + '), INK.mustard);
    if (e.type === 'bail') { const T = { wall: ['Slam', 'Walls win'], sideways: ['Slam', 'Land facing the way you roll'], drop: ['Slam', 'Too high to land flat'], edge: ['Slam', 'Level the board before you land'] }[e.why] || ['Bail', 'Flip earlier, or go higher']; say(T[0], T[1], INK.coral); kick = 1; }
    if (e.type === 'duck' && e.left === 0) { const t = Math.round((performance.now() - startT) / 1000); setTimeout(() => say('Every duck', `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, INK.mustard), 900); setTimeout(freshDucks, 6000); }
  }
}
function freshDucks() { for (const k of skater.ducks) { k.hit = 0; k.pos.copy(k.home); } skater.duckCount = 0; startT = performance.now(); }

// ---------------------------------------------------------------- headset
const xr = { head: { p: new THREE.Vector3(), q: new THREE.Quaternion() }, wish: { aim: [0, 0] }, hands: [-1, 1].map(() => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), trigger: false, grip: false, stick: [0, 0], valid: false, pad: null })), settle: 0, turnArmed: true, flipArmed: true, tall: 0, btn: {} };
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
      h.trigger = d(at('thumb-tip'), at('index-finger-tip')) < 0.022; h.grip = d(at('ring-finger-tip'), at('wrist')) < 0.09; h.stick = [0, 0]; h.low = h.high = h.click = false;
    } else { const g = src.gamepad, b = g?.buttons || []; h.trigger = (b[0]?.value || 0) > 0.5; h.grip = (b[1]?.value || 0) > 0.5; const a = g?.axes || []; h.stick = a.length > 3 ? [a[2], a[3]] : [a[0] || 0, a[1] || 0]; h.low = !!b[4]?.pressed; h.high = !!b[5]?.pressed; h.click = !!b[3]?.pressed; }
  }
  const press = (k, on) => { const was = xr.btn[k]; xr.btn[k] = on; return on && !was; }, [L, R] = xr.hands;
  xr.settle += dt; if (xr.settle > 0.4 && !xr.ready) { xr.ready = true; stand(true); }
  const board = press('high', L.high || R.high); const jump = press('low', L.low || R.low); if (press('click', L.click || R.click)) { skater.reset(); stand(true); }
  // put the headset on late, or sat down? take the new height once it has held still
  xr.tall = Math.abs(xr.head.p.y - skater.eyeY) > 0.32 ? xr.tall + dt : 0; if (xr.tall > 2.5) { xr.tall = 0; stand(false); }
  // left stick: steer and manual on the ground, flips in the air. Right stick: turn your view
  const w = xr.wish, [lx, ly] = L.stick, big = Math.hypot(lx, ly); w.flip = null; w.board = board; w.pop = jump && skater.supported ? 0.8 : 0; w.steer = skater.supported && Math.abs(lx) > 0.2 ? lx : 0; w.aim = [0, skater.supported && Math.abs(ly) > 0.5 ? -ly : 0];
  if (skater.supported) xr.flipArmed = big < 0.4; else if (big < 0.35) xr.flipArmed = true; else if (big > 0.75 && xr.flipArmed) { xr.flipArmed = false; w.flip = flipFor(lx, -ly); }
  const x = R.stick[0]; if (Math.abs(x) > 0.7 && xr.turnArmed) { xr.turnArmed = false; skater.turn(-Math.sign(x) * Math.PI / 6); } else if (Math.abs(x) < 0.3) xr.turnArmed = true;
  return xr;
}
function stand(face) { skater.calibrate(xr.head.p); if (face) { const f = new THREE.Vector3(0, 0, -1).applyQuaternion(xr.head.q); skater.roomYaw = Math.atan2(-f.x, -f.z); skater.yaw = SPAWN.yaw - skater.roomYaw; } skater.placeRig(); }
async function enterVR() {
  wake(); $('vr').disabled = true;
  try {
    const session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['layers', 'hand-tracking', 'bounded-floor'] });
    session.addEventListener('end', () => { setMode('menu'); $('vr').disabled = false; }); renderer.xr.setFoveation(0.6);
    try { await renderer.xr.setSession(session); } catch (e) { // this browser says it has the newer layers screen but refuses it: use the classic one
      const L = window.XRWebGLBinding?.prototype; if (!L || !('createProjectionLayer' in L)) throw e; delete L.createProjectionLayer; await renderer.xr.setSession(session); }
    xr.settle = 0; xr.ready = false; setMode('xr');
    try { const r = session.supportedFrameRates; if (r?.length && session.updateTargetFrameRate) session.updateTargetFrameRate([...r].includes(72) ? 72 : r[0])?.catch?.(() => {}); } catch { /* keep the default */ }      // never wait for this: some headsets answer only once frames flow
  } catch (err) { $('vr').disabled = false; note(err?.name === 'SecurityError' || err?.name === 'NotAllowedError' ? 'The browser blocked VR on this page. Open the game in its own tab, then try again.' : 'VR didn\u2019t start. Check the headset is on and awake, then try again.'); }
}
const note = t => { $('note').textContent = t; };

// ---------------------------------------------------------------- keyboard
const ARROW = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [1, 1], ArrowDown: [1, -1] }, keys = new Set(), down = k => keys.has(k) ? 1 : 0;
const GRAB_ROSE = ['Nosegrab', 'Rocket air', 'Stalefish', 'Truckdriver', 'Tailgrab', 'Madonna', 'Melon', 'Method']; let muteNext = false, flick = null;
const dirNow = () => { const x = down('ArrowRight') - down('ArrowLeft') || down('KeyD') - down('KeyA'), y = down('ArrowUp') - down('ArrowDown') || down('KeyW') - down('KeyS'); return [x, y]; };
const pickGrab = ([x, y]) => { if (x || y) return GRAB_ROSE[octant(x, y)]; muteNext = !muteNext; return muteNext ? 'Indy' : 'Mute'; }, pickLoose = ([x, y]) => y > 0 ? 'Superman' : y < 0 ? 'Airwalk' : x ? 'One-hander' : 'No-hander';
const act = {
  pop: on => { if (skater.off) { if (on) driver.one.hop = true; return; } if (on) { driver.charge = true; act.t = performance.now(); } else if (driver.charge) { driver.charge = false; driver.pop(0.3 + (performance.now() - act.t) / 420); } },
  grab: (on, d = dirNow()) => driver.grab(on ? pickGrab(d) : null), loose: (on, d = dirNow()) => { driver.letGo = on ? pickLoose(d) : null; }, hang: on => driver.hang(on), body: (on, d = dirNow()) => { if (on) driver.body(d[1] > 0 ? -1 : 1); },
  reset: on => { if (on) { skater.reset(); driver.clear(); camFresh = true; } }, off: on => { if (on) driver.one.board = true; },
};
const KEY = { Space: act.pop, KeyE: act.grab, KeyQ: act.loose, KeyF: act.hang, KeyG: act.body, KeyR: act.reset, KeyB: act.off, KeyC: act.off, KeyM: on => on && mute(), KeyT: on => on && openBook($('book').hidden), Escape: on => on && ($('book').hidden ? setMode('menu') : openBook(false)) }, HELD = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
addEventListener('keydown', e => {
  if (mode !== 'play') { if (e.code === 'Escape') openBook(false); return; } if (e.metaKey || e.ctrlKey || !(KEY[e.code] || HELD.has(e.code))) return; e.preventDefault(); if (e.repeat || keys.has(e.code)) return; keys.add(e.code); KEY[e.code]?.(true);
  if (e.code.startsWith('Arrow') && !skater.supported) { flick ??= { t: 0.045, d: [0, 0] }; const [i, v] = ARROW[e.code]; flick.d[i] = v; }       // wait a blink for a second arrow: diagonals are their own tricks
});
// ---------------------------------------------------------------- mouse: look about, and hold a button to use that hand
const view = $('view'), locked = () => document.pointerLockElement === view, lock = () => { try { view.requestPointerLock?.()?.catch?.(() => {}); } catch { /* not allowed here: dragging still works */ } };
view.addEventListener('pointerdown', e => {
  if (mode !== 'play') return; e.preventDefault(); if (e.pointerType !== 'mouse') { drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; return; }
  if (!locked()) lock(); if (e.button === 0) driver.hold(0, true); if (e.button === 2) driver.hold(1, true);
});
addEventListener('mousedown', e => { if (mode === 'play' && locked() && e.buttons === 3) driver.hold(e.button ? 1 : 0, true); });      // the second button of a pair
addEventListener('mouseup', e => { if (mode === 'play' && !coarse) { if (e.button === 0) driver.hold(0, false); if (e.button === 2) driver.hold(1, false); } });
addEventListener('mousemove', e => { if (mode === 'play' && !coarse && (locked() || e.target === view)) driver.mouseMove(clamp(e.movementX || 0, -300, 300), clamp(e.movementY || 0, -300, 300)); }); addEventListener('contextmenu', e => { if (mode === 'play') e.preventDefault(); });
document.addEventListener('pointerlockchange', () => { if (!locked()) for (const i of [0, 1]) if (driver.m[i].on) driver.hold(i, false); });
const drag = { id: null, x: 0, y: 0, yaw: 0 };      // a finger on the picture turns your head
view.addEventListener('pointermove', e => { if (e.pointerId !== drag.id) return; const x = (e.clientX - drag.x) * 0.0052, y = (e.clientY - drag.y) * 0.0046; drag.x = e.clientX; drag.y = e.clientY; driver.pitch = clamp(driver.pitch - y, -1.2, 1); if (skater.off && !skater.tumble) skater.yaw -= x; else drag.yaw = clamp(drag.yaw - x, -1.5, 1.5); });
for (const k of ['pointerup', 'pointercancel']) view.addEventListener(k, e => { if (e.pointerId === drag.id) drag.id = null; });
addEventListener('touchstart', () => { if (!coarse) { coarse = true; driver.mouse = false; document.body.dataset.input = 'touch'; } }, { passive: true, once: true });
addEventListener('keyup', e => { if (keys.delete(e.code)) KEY[e.code]?.(false); }); const letAll = () => { for (const k of keys) KEY[k]?.(false); keys.clear(); }; addEventListener('blur', letAll);
function readKeys(dt) {
  if (coarse && !keys.size) return; driver.mouse = true; driver.keySteer = down('KeyD') - down('KeyA'); driver.brake = !!down('KeyS') && skater.grounded; const a = [down('ArrowRight') - down('ArrowLeft'), down('ArrowUp') - down('ArrowDown')]; driver.aim = a;
  if (flick) { flick.t -= dt; if (flick.t <= 0 || (flick.d[0] && flick.d[1])) { driver.flick(flipFor(...flick.d)); flick = null; } }
}
// ---------------------------------------------------------------- touch: a stick on the left, one big jump pad on the right
const stick = { id: null, x: 0, y: 0 }, pad = { id: null };
$('stick').addEventListener('pointerdown', e => { e.preventDefault(); $('stick').setPointerCapture(e.pointerId); stick.id = e.pointerId; moveStick(e); });
const moveStick = e => { const r = $('stick').getBoundingClientRect(), R = r.width * 0.34; let x = (e.clientX - r.left - r.width / 2) / R, y = -(e.clientY - r.top - r.height / 2) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; $('nub').style.transform = `translate(${x * R}px,${-y * R}px)`; readStick(); };
const readStick = () => { driver.steer = Math.abs(stick.x) > 0.22 ? clamp((Math.abs(stick.x) - 0.22) / 0.6, 0, 1) * Math.sign(stick.x) : 0; driver.drive = stick.y > 0.35; driver.brake = stick.y < -0.55; driver.move = [stick.x, stick.y]; };
$('stick').addEventListener('pointermove', e => { if (e.pointerId === stick.id) moveStick(e); }); for (const k of ['pointerup', 'pointercancel']) $('stick').addEventListener(k, e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $('nub').style.transform = ''; readStick(); } });
const jump = $('jump'); jump.addEventListener('pointerdown', e => { e.preventDefault(); jump.setPointerCapture(e.pointerId); Object.assign(pad, { id: e.pointerId, x: e.clientX, y: e.clientY, used: false }); jump.classList.add('on'); if (skater.off || skater.supported) act.pop(true); });
jump.addEventListener('pointermove', e => { if (e.pointerId !== pad.id) return; const x = e.clientX - pad.x, y = pad.y - e.clientY; if (Math.hypot(x, y) > 26) { const l = Math.hypot(x, y); driver.aim = [x / l, y / l]; if (!skater.supported) { driver.flick(flipFor(x, y)); pad.used = true; } pad.x = e.clientX; pad.y = e.clientY; } });
for (const k of ['pointerup', 'pointercancel']) jump.addEventListener(k, e => { if (e.pointerId !== pad.id) return; pad.id = null; driver.aim = [0, 0]; jump.classList.remove('on'); if (driver.charge) act.pop(false); else if (!pad.used && !skater.supported && skater.flip) driver.flick(skater.flip.kind); });
for (const b of document.querySelectorAll('[data-act]')) { const f = act[b.dataset.act], hold = /grab|loose|hang/.test(b.dataset.act), d = () => coarse ? [Math.round(stick.x), Math.round(stick.y)] : [0, 0]; b.addEventListener('pointerdown', e => { e.preventDefault(); if (mode === 'play') { f(true, d()); b.classList.add('on'); } }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, () => { b.classList.remove('on'); if (mode === 'play' && hold) f(false); }); b.addEventListener('contextmenu', e => e.preventDefault()); }
function mute() { muted = !muted; store.set('mute', muted ? '1' : '0'); if (sound) sound.out.gain.value = muted ? 0 : 0.9; $('mute').textContent = muted ? 'Sound off' : 'Sound on'; } $('mute').onclick = mute; $('mute').textContent = muted ? 'Sound off' : 'Sound on';
$('play').onclick = () => { wake(); setMode('play'); if (!coarse) lock(); }; $('vr').onclick = enterVR; $('quit').onclick = () => setMode('menu');
document.addEventListener('visibilitychange', () => { if (sound) document.hidden && mode !== 'xr' ? sound.c.suspend() : mode !== 'menu' && sound.c.resume(); });

function setMode(m) {
  mode = m; avatar.own = m === 'menu' ? 0 : 1; if (m !== 'play' && document.pointerLockElement) document.exitPointerLock(); document.body.dataset.mode = m; keys.clear(); flick = null; driver.clear(); openBook(false); skater.tilt = m === 'xr' ? 0.25 : 0.22;
  if (m === 'menu') { skater.back = 0; demo.i = -1; demo.next(); if (sound) sound.c.suspend(); } else { skater.score = 0; skater.autoTurn = m === 'play'; skater.back = m === 'play' ? 0.5 : 0; skater.reset(); if (m === 'play') { driver.input.head.p.set(0, 1.5, 0); skater.calibrate(driver.input.head.p); } freshDucks(); step = 0; pushes = 0; turnT = 0; }
  const inXR = m === 'xr'; vignette.visible = inXR; hud.float.visible = inXR; camFresh = true; cam.clearViewOffset(); size();
}
// ---------------------------------------------------------------- cameras
let camFresh = true, kick = 0;
// your own eyes, wherever you are
function eyeCam(dt) {
  if (!driver.mouse) { drag.yaw *= drag.id == null || skater.off ? Math.exp(-dt * 4) : 1; driver.lookTo = [driver.pitch, drag.yaw]; }
  const h = driver.input.head, tall = innerWidth < innerHeight, v = Math.min(skater.off ? 0 : skater.speed, 11); kick *= Math.exp(-dt * 7); eye.position.copy(h.p); eye.position.y -= kick * 0.045; eye.quaternion.slerp(Q1.copy(h.q), camFresh || driver.mouse ? 1 : 1 - Math.exp(-dt * 30)); if (kick > 0.01) eye.rotateZ(Math.sin(clock * 55) * kick * 0.012);
  const f = (tall ? 90 : 80) + v * 0.7; eye.fov = camFresh ? f : damp(eye.fov, f, 4, dt); eye.updateProjectionMatrix(); camFresh = false;
}
function demoCam(dt) {
  const d = demo.cam, e = demo.cut ? 1 : 1 - Math.exp(-dt * d.ease); demo.cut = false; cam.position.lerp(d.p, e); look.lerp(d.at, e); cam.lookAt(look);
  if (!still) { const w = innerWidth, h = innerHeight; w > 900 ? cam.setViewOffset(w, h, -w * 0.25, h * 0.12, w, h) : cam.setViewOffset(w, h, 0, h * 0.25, w, h); }       // slide the picture so the rider stands clear of the menu text
  const f = demo.fov * (cam.aspect < 1 ? 1.35 : 1); if (cam.fov !== f) { cam.fov = f; cam.updateProjectionMatrix(); }
}
let ratio = Math.min(devicePixelRatio, coarse ? 1.5 : 2), slowT = 0, frameMs = 14;
function size() { const w = innerWidth, h = innerHeight; if (renderer.xr.isPresenting) return; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); post.size(w, h, ratio); for (const c of [cam, eye]) { c.aspect = w / h; c.updateProjectionMatrix(); } } addEventListener('resize', size); size();
// slow graphics chip? trade sharpness first, then glow, so it stays smooth
function pace(ms, dt) { if (mode === 'xr') { frameMs = frameMs * 0.97 + Math.min(ms, 60) * 0.03; slowT = frameMs > 16.5 ? slowT + dt : 0; if (slowT > 2 && avatar.shells !== 5) { avatar.shells = 5; avatar.setShells(5); } return; } if (still || mode === 'xr' || document.hidden) return; frameMs = frameMs * 0.94 + Math.min(ms, 100) * 0.06; slowT = frameMs > 21 ? slowT + dt : 0; if (slowT > 1.6) { slowT = -1; if (ratio > 1) ratio = Math.max(1, ratio * 0.75); else if (post.on) post.on = false; else if (ratio > 0.6) ratio *= 0.8; size(); } }

let clock = 0;
export function tick(dt, frame) {
  clock += dt;
  if (mode === 'menu') demo.update(dt); else if (mode === 'play') { readKeys(dt); skater.update(dt, driver.update(dt)); } else { const input = readHeadset(frame, dt); if (input) skater.update(dt, input); }
  const events = skater.events.splice(0); handle(events); if (mode !== 'menu') learn(events, dt); if (skater.best > best) { best = skater.best; store.set('best', best); }
  avatar.update(skater, dt, park.follow(skater.pos, dt)); doSparks(dt); hud.board(skater, best, found.size, dt); hud.setTip(mode === 'xr' ? lesson() : ''); hud.tick(dt);
  skater.ducks.forEach((k, i) => { const m = ducks[i]; m.position.copy(k.pos); if (!k.hit) { m.position.y += Math.sin(clock * 2 + i) * 0.035; m.rotation.set(0, clock * 0.7 + i, 0); } else { m.rotation.x += dt * k.vel.length() * 1.5; m.rotation.y += dt * 2; } });
  rig.position.copy(skater.rig); rig.rotation.y = skater.yaw;
  if (mode === 'xr') {
    headFwd.set(0, 0, -1).applyQuaternion(xr.head.q); const a = Math.atan2(-headFwd.x, -headFwd.z), d = Math.atan2(Math.sin(a - talk.rotation.y), Math.cos(a - talk.rotation.y)); talk.rotation.y += d * Math.min(1, dt * 3); talk.position.set(xr.head.p.x, xr.head.p.y - 0.12, xr.head.p.z); vignette.material.uniforms.k.value = damp(vignette.material.uniforms.k.value, Math.max(clamp((skater.speed - 3) / 5, 0, 1) * 0.8, skater.tumble > 0 ? 1 : 0), 4, dt);
  } else {
    if (mode === 'menu') demoCam(dt); else eyeCam(dt);
    if (mode === 'play') { const c = skater.combo, t = lesson(); text('score', skater.score.toLocaleString('en')); text('duckn', `${skater.duckCount} of ${skater.ducks.length} ducks`); text('found', `${found.size} of ${TOTAL} tricks`); text('combo', c.open ? `${Math.round(c.pts)} × ${Math.min(12, c.names.length)}` : ''); text('tip', t || (!coarse && !locked() && document.pointerLockElement !== undefined && step < 1 ? 'Click to use your hands' : '')); text('offb', skater.off ? 'Get on' : 'Get off'); if (document.body.dataset.foot !== String(skater.off)) document.body.dataset.foot = skater.off; }
  }
  if (sound && mode !== 'menu') { sound.ride(skater); if (!muted) sound.groove(sound.c.currentTime + 0.25); }
}
const seen = {}, text = (id, t) => { if (seen[id] !== t) { seen[id] = t; $(id).textContent = t; } };
export const activeCamera = () => mode === 'menu' ? cam : eye;
export function draw() { const c = activeCamera(); if (renderer.xr.isPresenting) { renderer.render(scene, eye); return; }      // three.js has already picked the headset's own screen: never switch away from it here
  post.render(scene, c); }
let last = 0; const loop = (t, frame) => { const ms = last ? t - last : 16.7, dt = Math.min(0.05, ms / 1000); last = t; if (dt <= 0) return; tick(dt, frame); draw(); pace(ms, dt); };
export const game = { THREE, scene, renderer, rig, eye, cam, skater, driver, demo, avatar, hud, park, post, tick, draw, setMode, Avatar, xr, vignette, act, found, get mode() { return mode; }, get sound() { return sound; } };

// ---------------------------------------------------------------- start
Promise.all(['40px Shrikhand', '600 40px Outfit'].map(f => document.fonts?.load(f))).then(() => { hud.last = ''; hud.paint(); park.lettering(); avatar.board.repaint(); }).catch(() => {});
let can = false; try { can = !!(await navigator.xr?.isSessionSupported('immersive-vr')); } catch { can = false; }
document.body.classList.toggle('canvr', can);
note(can ? '' : window.self !== window.top ? 'This preview plays on the screen. VR needs the game opened from its own web address.' : headset ? 'This browser isn\u2019t offering VR. Update the headset, then reload.' : 'Got a headset? Open this same link in its browser to play in VR.');
document.body.dataset.input = coarse ? 'touch' : 'keys'; window.handplant = game; setMode('menu'); if (!still) renderer.setAnimationLoop(loop); document.body.classList.add('ready');
