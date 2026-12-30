// Handplant: glue between the park, the rider and whoever is playing.
import * as THREE from '../vendor/three.module.min.js';
import { buildScene } from './scene.js?v=27';
import { INK } from './geo.js?v=27';
import { Skater, ahead } from './skater.js?v=27';
import { Driver } from './driver.js?v=27';
import { Avatar } from './avatar.js?v=27';
import { Hud } from './hud.js?v=27';
import { Post } from './post.js?v=27';
import { SEA, WAVES, slice, level } from './wave.js?v=27';
import { Sound } from './audio.js?v=27';
import { Demo } from './demo.js?v=27';
import { Intro } from './intro.js?v=27';
import { Burn } from './burn.js?v=27';
import { Modes, GAMES } from './modes.js?v=27';
import { PIECES } from './build.js?v=27';
import { ARMS, KINDS, DRAW, paceOf } from './arms.js?v=27';
import { BLADE } from './weapons.js?v=27';
import { Stage } from './stage.js?v=27';
import { sdf } from './park.js?v=27';
import { SELF } from './avatar.js?v=27';
import { SPAWN } from './park.js?v=27';
import { BOOK, TOTAL, flipFor, octant } from './tricks.js?v=27';

let coarse = matchMedia('(pointer: coarse)').matches;
const $ = id => document.getElementById(id), headset = /Quest|Pico|OculusBrowser|Wolvic/i.test(navigator.userAgent), still = location.hash.startsWith('#still');
const store = { get: k => { try { return localStorage.getItem('handplant.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('handplant.' + k, v); } catch { /* private window */ } } };
const damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt)), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), Q1 = new THREE.Quaternion();

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.54; renderer.shadowMap.enabled = true; renderer.shadowMap.type = headset ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor');
const scene = new THREE.Scene(), post = new Post(renderer); post.on = !headset && renderer.extensions.has('EXT_color_buffer_float') || !headset && renderer.extensions.has('EXT_color_buffer_half_float');
const [park, avatar] = await Promise.all([buildScene(scene, renderer, { shadow: headset ? 512 : coarse ? 768 : 1024, lite: headset }), Avatar.load(scene)]);
const rig = new THREE.Group(), eye = new THREE.PerspectiveCamera(82, 1, 0.04, 700), cam = new THREE.PerspectiveCamera(54, 1, 0.05, 700); rig.add(eye); scene.add(rig); Avatar.seeAll(cam);
const skater = new Skater(), driver = new Driver(skater), hud = new Hud(scene, park.board), ducks = park.ducks(skater.ducks.length), demo = new Demo(skater, driver);
hud.float.position.set(0, -0.16, -2.2); const talk = new THREE.Group(); talk.add(hud.float); rig.add(talk);

const intro = /^#(still|quick)/.test(location.hash) ? null : new Intro(rig, eye, renderer);        // #quick goes straight in: the checks use it
// a gentle tunnel that closes in at speed, for comfort in the headset
const vignette = new THREE.Mesh(new THREE.RingGeometry(0.1, 1.6, 48), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p;uniform float k;void main(){float r=length(p);gl_FragColor=vec4(.05,.04,.10,smoothstep(.36-.1*k,.54-.1*k,r)*k);}' }));
vignette.position.z = -0.3; vignette.renderOrder = 30; vignette.visible = false; eye.add(vignette);

const burn = new Burn(scene, headset || coarse);
// ---------------------------------------------------------------- the games
const stage = new Stage(scene, talk, burn, avatar, headset), modes = new Modes(skater, { bots: headset ? 2 : 3, place: at => { skater.reset(at); driver.turnWant = 0; driver.pitch = Math.max(driver.pitch, -0.42); camFresh = true; if (mode === 'xr' && xr.ready) stand(true, at.yaw); } }); stage.extra.push(hud.root, ...ducks);
let pick = store.get('pick'), firing = false, aimT = 0, armed = 0; if (!GAMES[pick]) pick = 'free';
function choose(id) { pick = id; store.set('pick', id); for (const b of $('games').children) b.setAttribute('aria-checked', b.dataset.id === id); $('what').textContent = GAMES[id].what; }
for (const [id, k] of Object.entries(GAMES)) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.id = id; b.textContent = k.name; b.onclick = () => choose(id); $('games').append(b); }
try { modes.records = JSON.parse(store.get('records')) || {}; } catch { /* nothing saved yet */ }
// ---- the sandbox: build, bring riders, take a weapon, throw balls, bend the rules
for (const [k, b] of Object.entries(modes.builders)) try { b.load(JSON.parse(store.get(k === 'hill' ? 'build' : 'build.' + k))); } catch { /* nothing built yet */ }
if (modes.builders[store.get('where')]) modes.where = store.get('where');
const PLACES = { hill: ['the mountain', 'Mountain'], park: ['the park', 'Park'] }, nextPlace = () => { const k = Object.keys(PLACES); return k[(k.indexOf(modes.where) + 1) % k.length]; };
const THINGS = [
  ...Object.entries(PIECES).map(([id, k], i) => ({ id, key: String(i + 1), name: k.name, brief: () => k.brief })),
  { id: 'rider', key: '7', name: 'Add a rider', brief: () => modes.riders.length > modes.count ? 'Tap to send them away' : `${modes.riders.length - 1} with you now` },
  { id: 'ball', key: '8', name: 'Beach ball', brief: () => 'Throw one' },
  ...Object.entries(ARMS).map(([id, k], i) => ({ id, key: ['9', '0', 'V'][i], name: k.name, brief: () => modes.you.weapon === id ? 'Pick again to put it away' : k.brief, on: () => modes.you.weapon === id })),
  { id: 'moon', key: 'L', name: 'Moon gravity', brief: () => modes.moon ? 'On' : 'Jump really high', on: () => modes.moon },
  { id: 'fast', key: 'P', name: 'Super speed', brief: () => modes.fast ? 'On' : 'Go much faster', on: () => modes.fast },
  { id: 'where', key: 'N', name: () => `Go to ${PLACES[nextPlace()][0]}`, brief: () => 'Same toys, new place' },
  { id: 'undo', key: 'Z', name: 'Undo', brief: () => 'Take the last piece away' }, { id: 'clear', key: 'K', name: 'Clear', brief: () => 'Take everything away. Undo brings it back' },
], nameOf = t => typeof t.name === 'function' ? t.name() : t.name;
const TOOLS = { blast: Object.entries(ARMS).map(([id, k], i) => ({ id, key: String(i + 1), name: k.name, on: () => modes.you.weapon === id })), sandbox: THINGS };
const tell = (big, small, good = true) => { say(big, small, good ? undefined : '#f0553a'); hush = 1; sound?.event({ type: good ? 'gate' : 'hurt', power: good ? 0.5 : 0.2 }); if (good && mode === 'xr') for (const s of [-1, 1]) buzz(s, 0.5, 60); tools(); };
async function use(id) {
  if (ARMS[id]) return arm(id); if (modes.game !== 'sandbox') return; const b = modes.builder, keep = () => store.set(modes.where === 'hill' ? 'build' : 'build.' + modes.where, JSON.stringify(b.save()));
  if (PIECES[id]) { const r = b.ahead(id, skater); if (!r.piece) return tell('No room', r.why, false); stage.event({ type: 'built', piece: r.piece }, modes); keep(); return tell(PIECES[id].name, r.down ? `${r.down} m down the hill` : r.away ? `${r.away} m away` : r.side ? `Ahead, to your ${r.side > 0 ? 'right' : 'left'}` : 'Straight ahead'); }
  if (id === 'undo') { const did = { one: 'Taken away', back: 'All back again' }[b.undo()]; keep(); return tell(did || 'Nothing to undo', ''); }
  if (id === 'clear') { const n = modes.balls.list.length, did = b.clear() || n; modes.balls.clear(); keep(); return tell(did ? 'All cleared' : 'Nothing to clear', ''); }
  if (id === 'rider') { if (modes.riders.length > modes.count) { modes.leave(); return tell('Just you again', ''); } const n = modes.riders.length; await stage.ready(n); if (modes.game !== 'sandbox' || modes.riders.length !== n) return; const r = modes.join(); return r ? tell(r.name, 'Came to ride with you') : null; }
  if (id === 'ball') { look2.set(0, 0, -1).applyQuaternion(mode === 'xr' ? xr.head.q : eye.quaternion).applyAxisAngle(UP, skater.yaw); const v = skater.off ? skater.foot.v : skater.vel; tmp.copy(skater.headW).addScaledVector(look2.setY(mode === 'xr' ? 0 : look2.y).normalize(), mode === 'xr' && skater.off ? 0.85 : 0.9); tmp2.copy(v); if (mode === 'xr' && skater.off) { tmp.y -= 0.1; tmp2.y += 1.6; } else { tmp2.addScaledVector(look2, 9); tmp2.y += 2.2; } const o = modes.balls.add(tmp, tmp2); if (mode !== 'xr' || !skater.off) o.by = modes.you; return tell('Beach ball', mode === 'xr' && skater.off ? 'Grab it and throw it' : ''); }
  if (id === 'moon' || id === 'fast') { modes[id] = !modes[id]; modes.feel(); return tell(id === 'moon' ? 'Moon gravity' : 'Super speed', modes[id] ? 'On' : 'Off'); }
  if (id === 'where') { const n = modes.riders.length - 1, w = modes.you.weapon; modes.where = nextPlace(); store.set('where', modes.where); await begin('sandbox'); for (let i = 0; i < n; i++) modes.join(); if (w) modes.gear(modes.you, w); tools(); }
}
function arm(id) { const y = modes.you, free = modes.game === 'sandbox'; if (!free && (!y.weapon || y.weapon === id && mode !== 'xr')) return; if (free && y.weapon === id) { for (const r of modes.riders) modes.gear(r, null); driver.point = driver.blade = null; return tell('Hands free', 'And everyone makes peace'); } modes.gear(y, id); store.set('weapon', id); say(ARMS[id].name, ARMS[id].brief); hush = 1; sound?.event({ type: 'swing', power: 0.5 }); armed = 0; tools(); }
let shut = true;
function tools() {
  const L = TOOLS[modes.game] || [], box = $('build'), w = ARMS[modes.you.weapon], fold = coarse && L.length > 5; $('shootb').textContent = w ? w.act : 'Shoot'; document.body.dataset.armed = !!w; const made = L.map(t => { const b = document.createElement('button'); b.type = 'button'; b.className = 'pill'; b.dataset.b = t.id; b.innerHTML = `<i>${t.key}</i>${nameOf(t)}`; if (t.on?.()) b.classList.add('on'); b.addEventListener('pointerdown', e => { e.preventDefault(); if (mode === 'play') { if (fold) shut = true; use(t.id); if (fold) tools(); } }); return b; });
  if (fold) { const b = document.createElement('button'); b.type = 'button'; b.className = 'pill'; b.id = 'more'; b.textContent = shut ? 'Add things' : 'Close'; b.setAttribute('aria-expanded', !shut); b.addEventListener('pointerdown', e => { e.preventDefault(); shut = !shut; tools(); }); made.unshift(b); } box.classList.toggle('shut', fold && shut); box.classList.toggle('open', fold && !shut); box.replaceChildren(...made);
}
async function begin(id) { firing = false; await stage.place(id === 'sandbox' && modes.where !== 'hill' ? 'park' : id, park); if (/^(tag|blast|race|snow)$/.test(id)) await stage.ready(modes.count); shut = true; if (mode === 'menu') return; armed = 0; if (id === 'blast') modes.you.weapon = store.get('weapon') || 'gun'; modes.start(id); document.body.dataset.game = modes.game; tools(); slowT2 = 1.6; if (id === 'free') { skater.score = 0; if (step > 5) step = 9; } }
// your weapon on a screen: it goes to whatever is in the middle of the picture, with a little help
let letGo = false, slowT2 = 1.6, slow = 1;
function screenArm(dt) {
  const y = modes.you, kind = y.weapon; modes.lock = null; if (!kind || y.down || skater.tumble > 0) { driver.point = driver.blade = null; y.aim = null; y.draw = 0; return; }
  look2.set(0, 0, -1).applyQuaternion(eye.quaternion).applyAxisAngle(UP, skater.yaw); (driver.point ||= new THREE.Vector3()).copy(look2); eye.getWorldPosition(tmp2); let t = 0.5; for (let i = 0; i < 60 && t < 45; i++) { const d = sdf(tmp2.x + look2.x * t, tmp2.y + look2.y * t, tmp2.z + look2.z * t); if (d < 0.03) break; t += Math.max(d, 0.05); }
  modes.muzzle(y, tmp3); const pw = kind === 'bow' ? Math.max(y.draw, 0.35) : 1, aim = y.aim ||= new THREE.Vector3(), q = modes.pick(y, tmp2, look2, kind === 'sword' ? 0.7 : coarse ? 0.19 : 0.075), far = q ? q.s.pos.distanceTo(skater.pos) : 99; if (q && (kind !== 'sword' || far < 6)) modes.lock = q; tmp.copy(tmp2).addScaledVector(look2, Math.max(t, 3));
  if (kind === 'sword') aim.copy(look2); else if (q) modes.lead(y, q, tmp3, aim, pw); else modes.loft(y, tmp3, tmp, aim, pw); driver.blade = kind === 'sword' ? y : null; driver.fist = true; if (skater.hands[1].show.distanceTo(skater.headW) > 0.95) return;      // the arm is still on its way up
  if (kind === 'gun') { if (firing && modes.fire(y, tmp3.clone(), aim.clone())) kick = Math.max(kick, 0.25); }
  else if (kind === 'bow') { if (firing || letGo) { if (y.cool <= 0) y.draw = Math.min(1, y.draw + dt / DRAW); if (!firing && y.draw > 0.34) { letGo = false; if (modes.fire(y, tmp3.clone(), aim.clone(), y.draw)) kick = Math.max(kick, 0.2); } } else y.draw = 0; }
  else if (firing && modes.swing(y, q && far < 6 ? tmp.copy(q.s.headW).sub(skater.headW).normalize() : look2)) { kick = Math.max(kick, 0.15); if (q && far > 1.7 && far < 6) modes.leap(y, look2); }
}
function heard(o) {
  if (o.type === 'record') return store.set('records', JSON.stringify(modes.records)); if (o.type === 'say') { if (o.quiet && hud.fade > 0.5) return; say(o.big, o.small, o.tone || undefined); hush = 1.3; } else if (o.type === 'noise') { sound?.event({ type: o.name, power: o.power, big: o.big, pan: o.big ? earPan(o.x, o.z) : 0 }); if (o.name === 'crash') quake(o.power * Math.min(1, 0.2 + 0.32 * o.big), o.big); if (o.name === 'horn') quake(0.6, 3); if (o.name === 'spit') quake(0.7, 0.6); if (mode === 'xr' && /tag|hurt|gate|bump|hit|clang/.test(o.name)) for (const s of [-1, 1]) buzz(s, o.name === 'gate' ? 0.4 : o.name === 'hit' ? 0.6 : 0.9, o.name === 'hit' ? 45 : 90); if (o.name === 'hurt') kick = 1; } else if (o.type === 'far') sound?.event(o.e); else stage.event(o, modes);
}

let hush = 0; const UP = new THREE.Vector3(0, 1, 0), tmp2 = new THREE.Vector3(), tmp3 = new THREE.Vector3(), look2 = new THREE.Vector3(), tmp = new THREE.Vector3(), look = new THREE.Vector3(), headFwd = new THREE.Vector3();
let mode = 'menu', best = +store.get('best') || 0, sound = null, muted = false, startT = 0;
// Sound. An iPhone or iPad with its silent switch on plays a game only if the page says it is something to listen to. After a call, a lock or a
// screen recording the sound can be dead until the next touch, so every touch wakes it. alive: when it last made progress
let alive = 0, lastBeat = -1, retry = 0, hum = null; const OLD_APPLE = !navigator.audioSession && (/iP(hone|ad|od)/.test(navigator.userAgent) || /Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
const wake = () => {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* not every browser lets us */ }
  if (OLD_APPLE) { if (!hum) { const n = 4000, b = new DataView(new ArrayBuffer(44 + n)), S = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0))); S(0, 'RIFF'); b.setUint32(4, 36 + n, true); S(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); S(36, 'data'); b.setUint32(40, n, true); for (let i = 0; i < n; i++) b.setUint8(44 + i, 128); hum = document.createElement('audio'); hum.loop = true; hum.setAttribute('playsinline', ''); hum.src = URL.createObjectURL(new Blob([b.buffer], { type: 'audio/wav' })); } hum.play()?.catch?.(() => {}); }
  if (sound && (sound.c.state === 'closed' || mode !== 'menu' && performance.now() - alive > 1500 && (sound.c.state !== 'running' || sound.c.currentTime === lastBeat))) { try { sound.c.close()?.catch?.(() => {}); } catch { /* it was gone already */ } sound = null; }
  if (!sound) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { sound = new Sound(new C()); sound.out.gain.value = muted ? 0 : 0.9; alive = performance.now(); if (intro?.sound) intro.sound = sound; } catch (e) { console.warn('no sound', e); return; } }
  if (sound.c.state !== 'running') sound.c.resume?.()?.catch?.(() => {});
};
for (const k of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(k, () => { if (mode !== 'menu') wake(); }, { capture: true, passive: true });
const listen = () => { if (!sound) return; const c = sound.c, now = performance.now(); if (mode === 'menu' || c.state === 'running' && c.currentTime !== lastBeat) alive = now; lastBeat = c.currentTime; if (mode !== 'menu' && c.state !== 'running' && now > retry) { retry = now + 700; c.resume?.()?.catch?.(() => {}); } };

// ---------------------------------------------------------------- the trick book
const found = new Set((store.get('found') || '').split('|').filter(n => BOOK.some(g => g[1].includes(n))));
function book() { $('bookn').textContent = `${found.size} of ${TOTAL} landed`; $('list').innerHTML = BOOK.map(([g, names]) => `<section><h3>${g}</h3><ul>${names.map(n => `<li class="${found.has(n) ? 'got' : ''}">${n}</li>`).join('')}</ul></section>`).join(''); }
const openBook = on => { if (on) book(); $('book').hidden = !on; if (on) $('bookx').focus(); };
$('bookb').onclick = () => openBook(true); $('bookx').onclick = () => openBook(false);

// ---------------------------------------------------------------- learning by doing
const LESSON = {
  xr: ['Swing an arm back to push,\nor hold the left stick up', 'Press A to jump,\nor pull both hands up fast', 'In the air, flick a hand\nor the left stick to flip', 'You go where you look.\nLeft stick back brakes', '', 'Click the left stick\nto play the other games'],
  keys: ['Hold a mouse button and swing the mouse back to push', 'Press Space to jump', 'In the air, hold a mouse button and flick to flip the board', 'Look where you want to go', 'Press B to get off, then swing the mouse to run and climb', 'Press Esc to play the other games'],
  touch: ['Push the left stick up to go', 'Hold Jump, then let go', 'In the air, swipe on Jump to flip the board', 'Steer with the left stick. Drag anywhere to look', 'Tap Get off to run and climb', 'Tap Menu to play the other games'],
};
let step = 0, pushes = 0, turnT = 0;
const SHOOT = { gun: { xr: 'Point it and hold the trigger.\nX swaps weapon', keys: 'Hold the right mouse button to shoot. The mouse wheel swaps weapon', touch: 'Hold Shoot to fire where you look' }, bow: { xr: 'Hold a trigger, pull that hand back\nand let go. X swaps weapon', keys: 'Hold the right mouse button to draw, then let go', touch: 'Hold Draw, then let go' }, sword: { xr: 'Swing it at them. The trigger\nleaps at them. X swaps weapon', keys: 'Right mouse button swings, and leaps if they are close', touch: 'Tap Swing. It leaps if they are close' } };
const RIDE = { xr: 'Swing an arm back to push.\nYou go where you look', keys: 'Hold a mouse button and swing back to push. Look where you want to go', touch: 'Left stick: up to push, sideways to turn' }, OVER = { xr: 'A jumps. In the air, left stick back: backflip.\nLeft stick up: frontflip. All of you goes over', keys: 'Space jumps. In the air, arrow down is a backflip, arrow up a frontflip', touch: 'Jump, then swipe down on it for a backflip, up for a frontflip' }, MAKE = { xr: 'Click the left stick for riders, weapons,\nballs, jumps and more', keys: 'Press the keys on the left for jumps, riders, weapons and more', touch: 'Tap Add things for jumps, riders, weapons and more' };
const SURF = { paddle: { xr: 'Look at the beach. When a wave comes from behind,\npull the water back hard with both hands', keys: 'Look at the beach. When a wave comes from behind, hold a mouse button and swing back to paddle', touch: 'Face the beach. When a wave comes from behind, stick up to paddle' }, straight: { xr: 'You\u2019re going with it. Look along the wave to turn.\nA jumps', keys: 'You\u2019re going with it. Look along the wave to turn, or stay straight', touch: 'You\u2019re going with it. Stick turns you along the wave' }, ride: { xr: 'Look up the wave, then down it.\nStand still and the foam gets you. A jumps', keys: 'Look up the wave to climb, then down it. Space jumps', touch: 'Stick turns you up and down the wave' }, foam: { xr: 'Crouch: the board dives under the foam', keys: 'Hold Space to dive under the foam', touch: 'Hold jump to dive under the foam' }, swim: { xr: 'Swim with your arms.\nTouch the board to get back on', keys: 'Hold a mouse button and swing back to swim, Space dives. B gets you on the board', touch: 'Stick to swim, jump dives. The board button gets you on it' } };
const BEACH = { carry: { xr: 'Run fast at the wet sand, then press A\nto jump on your board. Or walk into the sea', keys: 'Hold a mouse button and swing back to run. Run fast at the wet sand, then press Space to jump on your board', touch: 'Stick to run. Run fast at the wet sand, then tap Jump to jump on your board' }, leap: { xr: 'Now! Press A,\nor throw your board down', keys: 'Now! Space to jump on', touch: 'Now! Tap Jump' }, skim: { xr: 'Push with your hands.\nStay where the sand is wet', keys: 'Hold a mouse button and swing back to push. Stay where the sand is wet', touch: 'Stick up to push. Stay where the sand is wet' }, wade: { xr: 'Turn to the beach.\nThe white water picks you up', keys: 'Turn to the beach. The white water picks you up', touch: 'Turn to the beach. The white water picks you up' }, stay: { xr: 'Stay there.\nThe white water picks you up', keys: 'Stay there. The white water picks you up', touch: 'Stay there. The white water picks you up' }, out: { xr: 'Paddle out with both hands.\nThen turn to the beach and wait for a wave', keys: 'Swing back to paddle out. Then look at the beach and wait for a wave', touch: 'Stick up to paddle out. Then face the beach and wait for a wave' }, deep: { xr: 'Swim with your arms.\nPress A to get on the board', keys: 'Hold a mouse button and swing back to swim. B gets you on the board', touch: 'Stick to swim. Tap Get on for the board' }, fetch: { xr: 'Squeeze to pick your board up,\nor press B to call it', keys: 'Walk to your board, or press B to call it', touch: 'Walk to your board, or tap Get on' }, along: { xr: 'Look along the wave to turn,\nor go straight in', keys: 'Look along the wave to turn, or go straight in', touch: 'Stick turns you along the wave, or go straight in' } };
// how loud the nearest breaking water is
const din = { r: 0, big: 1, pan: 0, tube: 0, far: 0 }, earPan = (x, z) => { const p = skater.headW, dx = x - p.x, dz = z - p.z, a = skater.yaw + (skater.gaze || 0); return (dx * Math.cos(a) - dz * Math.sin(a)) / (Math.hypot(dx, dz) + 3) * 0.8; };
const roar = dt => { const p = skater.off ? skater.headW : skater.pos, T = modes.tsu; let r = 0, big = din.big, pan = 0; for (const w of WAVES) { if (w.b < 0.5) continue; const k = slice(w, p.x), d = Math.hypot(p.z - w.z, Math.max(0, k.s + 2)), v = (1 - w.spent * 0.8) * Math.exp(-d / (7 + 7 * w.big)); if (v > r) { r = v; big = w.big; pan = earPan(Math.abs(k.s) > 60 ? p.x : p.x - w.m * Math.max(2, k.s + 6), w.z); } } din.r = r; din.big = damp(din.big, big, 3, dt); din.pan = damp(din.pan, pan, 5, dt); din.tube = damp(din.tube, modes.tube > 0 && !(modes.tubeOut > 0) ? 1 : 0, 5, dt); din.far = T?.w ? clamp(1 - T.to / 150, 0, 1) ** 2 : damp(din.far, 0, 1, dt); return din; };
// you feel the sea in your hands: the board running, the barrel shaking, a crash (the bigger, the longer) and a tsunami from far away
let shake = 0, shakeFor = 1, rumT = 0; const quake = (k, big) => { if (k > shake) { shake = k; shakeFor = 0.18 + 0.3 * big; } if (mode !== 'xr' && k > 0.45 && !still) kick = Math.max(kick, (k - 0.4) * 1.3); };
const rumble = dt => { shake *= Math.exp(-dt / shakeFor); if ((rumT -= dt) > 0 || !modes.sea) return; rumT = 0.09; const ride = modes.riding && !skater.off && skater.supported ? 0.03 + Math.min(0.16, skater.speed * 0.013) + Math.min(0.2, Math.abs(skater.turnV || 0) * 0.12) : 0, k = Math.max(shake, ride + din.tube * 0.26, din.far * 0.75, din.r * Math.min(0.6, 0.1 + 0.16 * din.big)); if (k > 0.035) for (const s of [-1, 1]) buzz(s, Math.min(1, k * (1 + din.pan * s * 0.45)), 95); };
const lesson = () => mode === 'menu' || !shut ? '' : mode === 'xr' && skater.off && !modes.sea && !modes.fell ? skater.tumble ? '' : 'Touch your board to get back on, or press B.\nSqueeze to grab and climb' : modes.on ? modes.you.weapon && armed < 3 ? SHOOT[modes.you.weapon][mode === 'xr' ? 'xr' : coarse ? 'touch' : 'keys'] : modes.game === 'sandbox' && !modes.builder.list.length && modes.riders.length < 2 && !modes.balls.list.length ? MAKE[mode === 'xr' ? 'xr' : coarse ? 'touch' : 'keys'] : modes.game === 'boogie' ? (k => k ? BEACH[k][mode === 'xr' ? 'xr' : coarse ? 'touch' : 'keys'] : '')(modes.lesson()) : modes.game === 'surf' ? (k => k ? SURF[k][mode === 'xr' ? 'xr' : coarse ? 'touch' : 'keys'] : '')(modes.waves > 4 ? '' : modes.lesson()) : modes.game === 'snow' && modes.you.far < 170 && !modes.you.done ? (modes.you.far < 30 ? RIDE : modes.you.far > 45 ? OVER : { xr: '', keys: '', touch: '' })[mode === 'xr' ? 'xr' : coarse ? 'touch' : 'keys'] : skater.off && !modes.fell && !skater.tumble ? coarse ? '' : 'Press B to call your board' : '' : LESSON[mode === 'xr' ? 'xr' : coarse ? 'touch' : 'keys'][step] ?? '';
function learn(e, dt) {
  if (modes.on) return; if (step === 5 && (turnT += dt) > 12) step = 6;
  if (step === 0 && (skater.hands.some(h => h.pushing > 0.14) || mode === 'xr' && skater.speed > 3)) { pushes += dt * 3; if (pushes > 1) step = 1; }
  if (step === 1 && e.some(x => x.type === 'pop')) step = 2; else if (step === 2 && e.some(x => x.type === 'trick' && /flip|shove|Impossible/i.test(x.name))) step = 3;
  if (step === 3 && Math.abs(skater.steer) > 0.4 && skater.speed > 1) { turnT += dt; if (turnT > 0.6) step = 4; }
  if (step === 4 && (mode === 'xr' || skater.off && skater.offAge > 1)) { { step = 5; turnT = 0; say('You\u2019ve got it', `${TOTAL} tricks to land`, INK.mustard); } }
}
function say(big, small = '', tone) { hud.say(big, small, tone); if (mode !== 'xr') { $('big').textContent = big; $('small').textContent = small; $('shout').classList.remove('go'); void $('shout').offsetWidth; $('shout').classList.add('go'); } }

function handle(events) {
  for (const e of events) {
    if (sound && mode !== 'menu') sound.event(e); if (e.type === 'churn') quake(Math.min(1, 0.4 + 0.25 * e.big), e.big * 1.6);
    if (mode === 'xr') { if (e.hand) buzz(e.hand.side, e.type === 'duck' ? 1 : 0.2 + (e.power || 0.5) * 0.6, e.type === 'slap' || e.type === 'tap' ? 30 : 80); else if (e.deck || /land|pop|bail|grind$/.test(e.type)) for (const s of [-1, 1]) buzz(s, 0.5 * (e.power || 1), 60); }
    if (mode === 'menu') continue;
    if (e.type === 'land' || e.type === 'pop') kick = Math.max(kick, (e.power || 0.5) * (e.type === 'land' ? 1 : 0.4));
    const busy = hush > 0 || modes.game === 'tag' || modes.game === 'blast';
    if (e.type === 'trick') { const c = skater.combo, isNew = !found.has(e.name) && BOOK.some(g => g[1].includes(e.name)); if (isNew) { found.add(e.name); store.set('found', [...found].join('|')); } if (!busy) say(e.label, c.names.length > 1 ? `${Math.round(c.pts)} × ${Math.min(12, c.names.length)}` : isNew ? `New trick, ${found.size} of ${TOTAL}` : `+${e.pts}`); }
    if (e.type === 'bank' && e.mult > 1 && !busy) say(`+${e.total.toLocaleString('en')}`, e.names.slice(-4).join(' + '), INK.mustard);
    if (e.type === 'bail' && !(busy || e.why === 'shot')) { const T = { wall: ['Slam', 'Walls win'], sideways: ['Slam', 'Land facing the way you roll'], drop: ['Slam', 'Too high to land flat'], climb: ['Climb it', 'Squeeze to hold on'] }[e.why] || ['Bail', 'Flip earlier, or go higher']; say(T[0], T[1], INK.coral); kick = 1; }
    if (e.type === 'duck' && e.left === 0) { const t = Math.round((performance.now() - startT) / 1000); setTimeout(() => say('Every duck', `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, INK.mustard), 900); setTimeout(freshDucks, 6000); }
  }
}
function freshDucks() { for (const k of skater.ducks) { k.hit = 0; k.pos.copy(k.home); } skater.duckCount = 0; startT = performance.now(); }

// ---------------------------------------------------------------- headset
const xr = { head: { p: new THREE.Vector3(), q: new THREE.Quaternion() }, wish: { aim: [0, 0] }, hands: [-1, 1].map(() => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), trigger: false, grip: false, stick: [0, 0], valid: false, pad: null })), settle: 0, arm: [0, 1].map(() => ({ dir: new THREE.Vector3(0, 0, -1), q: null, beam: null, arc: null, tip: null })), string: 1, armed: 1, pulling: false, list: null, turnArmed: true, flipArmed: true, tall: 0, btn: {} };
const palmTurn = [-1, 1].map(s => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), s * Math.PI / 2));
const buzz = (side, k, ms) => { const p = xr.hands[side < 0 ? 0 : 1].pad, a = p?.hapticActuators?.[0] || p?.vibrationActuator; try { a?.pulse ? a.pulse(Math.min(1, k), ms) : a?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: k, weakMagnitude: k }); } catch { /* no rumble */ } };
const GAME_IDS = Object.keys(GAMES), GAMES_ROW = { name: 'Other games', brief: 'Leave the sandbox' }, thingRows = () => [...THINGS.map(t => ({ name: nameOf(t), brief: t.brief(), on: !!t.on?.() })), GAMES_ROW], BUILD_IDS = [...THINGS.map(t => t.id), 'games'];
function readHeadset(frame, dt) {
  const space = renderer.xr.getReferenceSpace(), view = frame && space && frame.getViewerPose(space); if (!view) return null;
  const o = view.transform; xr.head.p.set(o.position.x, o.position.y, o.position.z); xr.head.q.set(o.orientation.x, o.orientation.y, o.orientation.z, o.orientation.w);
  for (const h of xr.hands) h.valid = false;
  for (const src of frame.session.inputSources) {
    const i = src.handedness === 'left' ? 0 : src.handedness === 'right' ? 1 : -1; if (i < 0) continue; const h = xr.hands[i];
    let pose = null; if (src.hand) { const j = src.hand.get('middle-finger-metacarpal') || src.hand.get('wrist'); pose = j && frame.getJointPose?.(j, space); } else if (src.gripSpace) pose = frame.getPose(src.gripSpace, space);
    if (!pose) continue; const p = pose.transform.position, q = pose.transform.orientation; h.p.set(p.x, p.y, p.z); h.q.set(q.x, q.y, q.z, q.w); h.valid = true; h.pad = src.gamepad; const ray = src.targetRaySpace && frame.getPose(src.targetRaySpace, space); (h.rayQ ||= new THREE.Quaternion()).copy(h.q); if (ray) { const o = ray.transform.orientation; h.rayQ.set(o.x, o.y, o.z, o.w); }
    if (src.hand) { // bare hands: pinch = trigger, curled fingers = grip
      h.q.multiply(palmTurn[i]); const at = n => { const j = src.hand.get(n), r = j && frame.getJointPose(j, space); return r?.transform.position; }, d = (a, b) => a && b ? Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) : 1;
      h.trigger = h.pull = d(at('thumb-tip'), at('index-finger-tip')) < 0.022; h.grip = d(at('ring-finger-tip'), at('wrist')) < 0.09; h.stick = [0, 0]; h.low = h.high = h.click = false;
    } else { const g = src.gamepad, b = g?.buttons || []; h.pull = (b[0]?.value || 0) > (h.pull ? 0.3 : 0.5); h.squeeze = (b[1]?.value || 0) > (h.squeeze ? 0.45 : 0.8); h.trigger = h.pull; h.grip = h.squeeze; const a = g?.axes || []; h.stick = a.length > 3 ? [a[2], a[3]] : [a[0] || 0, a[1] || 0]; h.low = !!b[4]?.pressed; h.high = !!b[5]?.pressed; h.click = !!b[3]?.pressed; }
  }
  const press = (k, on) => { const was = xr.btn[k]; xr.btn[k] = on; return on && !was; }, [L, R] = xr.hands;
  xr.settle += dt; if (xr.settle > 0.4 && !xr.ready) { xr.ready = true; stand(true); begin(pick); intro?.start(true, sound); }
  const board = press('high', L.high || R.high); const swap = press('swap', L.low && !!modes.you.weapon && xr.list == null); let jump = press('low', R.low || L.low && !modes.you.weapon); if (swap) arm(KINDS[(KINDS.indexOf(modes.you.weapon) + 1) % 3]); if (press('click', R.click)) { if (modes.on) modes.respawn(); else { skater.reset(); stand(true); } }
  // click the left stick for the list of games
  const pull = press('pull', L.trigger || R.trigger); if (press('list', L.click)) { if (xr.list == null) { xr.building = modes.game === 'sandbox'; xr.list = xr.building ? xr.piece || 0 : GAME_IDS.indexOf(modes.game); } else xr.list = null; if (step === 5) step = 6; } const ids = xr.building ? BUILD_IDS : GAME_IDS;
  aimHands(dt);
  if (xr.list != null) { // point at a line, or move with a stick
    xr.arm[0].beam = xr.arm[1].beam = null; if (L.pull) xr.point = 0; if (R.pull) xr.point = 1; const first = xr.point ?? 1; for (const i of [first, 1 - first]) { const w = xr.arm[i], h = xr.hands[i]; if (!h.valid || !w.q) continue; skater.toWorld(h.p, tmp3); const at = stage.touch(tmp3, w.dir); if (!at) continue; w.beam = { from: tmp3.clone(), to: at.p, hot: at.i != null, line: true }; if (at.i != null && at.i !== w.row) { w.row = at.i; if (at.i !== xr.list) { xr.list = at.i; buzz(h === L ? -1 : 1, 0.25, 18); } } break; }      // one hand points at a time
    const y = Math.abs(L.stick[1]) > Math.abs(R.stick[1]) ? L.stick[1] : R.stick[1]; if (Math.abs(y) < 0.35) xr.listArmed = true; else if (Math.abs(y) > 0.6 && xr.listArmed) { xr.listArmed = false; xr.list = (xr.list + Math.sign(y) + ids.length) % ids.length; buzz(-1, 0.3, 25); } if ((jump || pull) && xr.building) { const id = ids[xr.list]; L.spent = R.spent = true; if (id === 'games') { xr.building = false; xr.list = GAME_IDS.indexOf(modes.game); } else { xr.piece = xr.list; xr.list = null; use(id); } } else if (jump || pull) { const id = ids[xr.list]; choose(id); if (id === 'free' && !modes.on) { /* already skating */ } else { if (id === 'free') { modes.stop(); skater.reset(); stand(true); } begin(id); } xr.list = null; L.spent = R.spent = true; } jump = false; L.stick = R.stick = [0, 0]; L.trigger = R.trigger = false; }
  for (const h of xr.hands) if (h.spent) { if (h.pull) h.trigger = false; else h.spent = false; }      // the pull that picked a game does not also grab
  headsetBalls(dt); if (xr.list == null) headsetArms(dt); else if (modes.you.weapon) for (const h of xr.hands) h.trigger = false;
  // put the headset on late, or sat down? take the new height once it has held still
  xr.tall = Math.abs(xr.head.p.y - skater.eyeY) > 0.32 ? xr.tall + dt : 0; if (xr.tall > 2.5) { xr.tall = 0; stand(false); }
  // left stick: up rolls you, back brakes, and in the air it flips the board. Right stick: turn your view, or back for a manual. Where you look steers
  const w = xr.wish, [lx, ly] = L.stick, big = Math.hypot(lx, ly); w.flip = null; w.board = board || jump && skater.off && !!skater.carry && modes.game === 'boogie'; w.pop = jump && !skater.off ? 0.8 : 0; w.steer = 0; w.brake = skater.supported && !modes.sea && ly > 0.5 && Math.abs(lx) < 0.8; { const [rx, ry] = R.stick; w.aim = [0, skater.supported && Math.abs(ry) > 0.5 && Math.abs(ry) > Math.abs(rx) ? -ry : 0]; }
  if (board && !skater.off && !(modes.game === 'boogie' && skater.film < 0.7)) { buzz(-1, 0.3, 40); buzz(1, 0.3, 40); say('Stay on', 'Only a crash gets you off'); }
  { const g = clamp((-ly - 0.25) / 0.6, 0, 1); if (g && Math.abs(lx) < 0.92) skater.cruise(g, dt); }      // left stick up rolls you along, so your hands are free
  if (skater.supported) xr.flipArmed = big < 0.4; else if (big < 0.35) xr.flipArmed = true; else if (big > 0.75 && xr.flipArmed) { xr.flipArmed = false; w.flip = flipFor(lx, -ly); }
  const x = Math.abs(R.stick[0]) > Math.abs(R.stick[1]) ? R.stick[0] : 0, q = clamp((Math.abs(x) - 0.18) / 0.82, 0, 1), goal = -Math.sign(x) * q * q * 2.3; xr.turnV = damp(xr.turnV || 0, goal, goal ? 9 : 14, dt); if (Math.abs(xr.turnV) > 0.01) skater.turn(xr.turnV * dt);
  return xr;
}
// where each hand points, steadied: it holds still when you do and keeps up when you move
function aimHands(dt) { Q2.setFromAxisAngle(UP, skater.yaw); xr.hands.forEach((h, i) => { const w = xr.arm[i]; if (!h.valid) { w.q = null; return; } Q3.copy(Q2).multiply(h.rayQ || h.q); if (!w.q) w.q = Q3.clone(); w.q.slerp(Q3, 1 - Math.exp(-dt * (7 + w.q.angleTo(Q3) * 260))); w.dir.set(0, 0, -1).applyQuaternion(w.q); }); }
const march = (from, dir, most, out) => { let t = 0.1; for (let i = 0; i < 36 && t < most; i++) { out.copy(from).addScaledVector(dir, t); const d = sdf(out.x, out.y, out.z); if (d < 0.02) break; t += Math.max(d, 0.05); } return out.copy(from).addScaledVector(dir, Math.min(t, most)); };
// pick a ball up, carry it, throw it. A hand that moves fast knocks one away
function headsetBalls(dt) {
  xr.hands.forEach((h, i) => {
    const s = skater.hands[i], w = xr.arm[i]; if (!h.valid) { s.speedW = null; w.at = null; return; } skater.toWorld(h.p, tmp3); (s.speedW ||= new THREE.Vector3()); if (!w.at) { w.at = tmp3.clone(); s.speedW.set(0, 0, 0); } tmp.subVectors(tmp3, w.at).divideScalar(Math.max(dt, 0.004)); if (tmp.length() < 40) s.speedW.lerp(tmp, 1 - Math.exp(-dt * 28)); w.at.copy(tmp3); (w.best ||= new THREE.Vector3()).multiplyScalar(Math.exp(-dt * 7)); if (s.speedW.length() > w.best.length()) w.best.copy(s.speedW);      // the fastest you moved just now: people let go a little late
    const hold = h.pull || h.squeeze, was = w.took; w.took = hold; let b = modes.balls.list.find(b => b.held === i); if (!b && hold && !was && !s.on && xr.list == null && !h.spent) { b = modes.balls.near(tmp3); if (b) { b.held = i; buzz(s.side, 0.6, 40); (w.grab ||= new THREE.Vector3()).subVectors(b.p, tmp3).setLength(b.r + 0.05); (w.grabQ ||= new THREE.Quaternion()).copy(h.q).invert(); w.yaw = skater.yaw; } } if (!b) return;
    if (!hold) { b.held = null; b.by = modes.you; b.age = 0; b.v.copy(w.best).multiplyScalar(1.35); if (b.v.length() > 16) b.v.setLength(16); buzz(s.side, 0.4, 30); sound?.event({ type: 'swing', power: Math.min(1, b.v.length() / 14) }); return; }
    look.copy(w.grab).applyAxisAngle(UP, -w.yaw).applyQuaternion(Q1.copy(h.q).multiply(w.grabQ)).applyAxisAngle(UP, skater.yaw); b.p.copy(tmp3).add(look); b.v.copy(s.speedW); b.q.premultiply(Q1.setFromAxisAngle(UP, 0)); h.trigger = h.grip = false; w.busy = 0.1;
  }); for (const w of xr.arm) w.busy = (w.busy || 0) - dt;
}
// your real hands hold real weapons
function headsetArms(dt) {
  const y = modes.you, kind = y.weapon, ready = !!kind && !y.down && !(skater.tumble > 0), [L, R] = xr.hands; modes.lock = null; if (kind && kind !== 'bow' && !skater.off) for (const i of [0, 1]) { const h = xr.hands[i]; if (i !== xr.armed && h.valid && (h.pull || h.squeeze) && !xr.hands[1 - i].pull) { xr.armed = i; h.spent = true; h.trigger = false; buzz(i ? 1 : -1, 0.4, 30); } }      // riding, one hand holds it and the other stays on the board. Squeeze the other one to swap
  for (const i of [0, 1]) { const w = xr.arm[i], h = xr.hands[i], s = skater.hands[i]; s.free = ready && !skater.off && h.valid && (kind === 'bow' || i === xr.armed); w.kind = ready && h.valid && (skater.off ? !s.on : s.free) && !(w.busy > 0) ? kind : null; w.beam = w.arc = null; w.draw = 0; w.nocked = false; skater.hands[i].armed = !!w.kind; if (kind === 'sword' && h.valid) w.q = (w.q || new THREE.Quaternion()).setFromAxisAngle(UP, skater.yaw).multiply(h.q); }
  if (!kind) return; const pulls = xr.hands.map((h, i) => press2(i, h.trigger)); look2.set(0, 0, -1).applyQuaternion(xr.head.q).applyAxisAngle(UP, skater.yaw);
  if (ready && kind === 'gun') xr.hands.forEach((h, i) => {
    if (!h.valid) return; const w = xr.arm[i], s = skater.hands[i], dir = w.dir; if (!w.kind) return; const from = tmp3.copy(s.show).addScaledVector(dir, 0.24).addScaledVector(UP, 0.055), q = modes.pick(y, from, dir, 0.13); if (q) modes.lock = q;
    w.beam = { from: from.clone(), to: q ? tmp.copy(q.s.pos).lerp(q.s.headW, 0.6).clone() : march(from, dir, 40, tmp).clone(), hot: !!q, line: true };
    if (h.trigger) { if (q) modes.lead(y, q, from, tmp); else tmp.copy(dir); if (modes.fire(y, from.clone(), tmp.clone())) { armed++; buzz(s.side, 0.7, 45); const g = stage.arms.sets[i]; if (g) g.kick = 1; } }
  });
  else if (ready && kind === 'bow') {
    for (const i of [0, 1]) if (pulls[i] === 1 && !xr.pulling && xr.hands[i].valid) { xr.pulling = true; xr.string = i; xr.drawn = 0; xr.tick = 0; } const j = xr.string, S = xr.hands[j], H = xr.hands[1 - j], w = xr.arm[1 - j], hold = skater.hands[1 - j]; xr.arm[j].kind = null; skater.hands[j].armed = xr.pulling; if (!S.valid || !H.valid) { xr.pulling = false; return; }
    if (xr.pulling) { const far = clamp((S.p.distanceTo(H.p) - 0.17) / 0.4, 0, 1); xr.drawn = Math.min(far, xr.drawn + dt * 4.5); y.draw = xr.drawn; if (Math.abs(far - xr.tick) > 0.12) { xr.tick = far; buzz(skater.hands[j].side, 0.12 + far * 0.25, 14); }
      if (S.p.distanceTo(H.p) > 0.12) { tmp.subVectors(H.p, S.p).normalize().applyAxisAngle(UP, skater.yaw); const u = clamp(xr.drawn * 3, 0, 1); w.dir.lerp(tmp, u).normalize(); tmp2.set(0, 1, 0).applyQuaternion(w.q); if (Math.abs(tmp2.dot(w.dir)) > 0.95) tmp2.copy(UP); w.q.setFromRotationMatrix(M4.lookAt(ORIGIN, w.dir, tmp2)); } }      // aimed along both hands, like a real one
    const from = tmp3.copy(hold.show).addScaledVector(w.dir, 0.1), pw = Math.max(0.3, y.draw), q = xr.pulling ? modes.pick(y, from, w.dir, 0.15) : null; if (q) { modes.lock = q; modes.lead(y, q, from, look, pw); } else look.copy(w.dir); w.kind = 'bow'; w.draw = y.draw; w.nocked = true; if (xr.pulling && y.draw > 0.15) w.arc = { from: from.clone(), dir: look.clone(), v: paceOf('bow', pw), fall: ARMS.bow.fall };
    if (xr.pulling && !S.trigger) { xr.pulling = false; if (y.draw > 0.22 && modes.fire(y, from.clone(), look.clone(), y.draw)) { armed++; buzz(-1, 0.9, 55); buzz(1, 0.9, 55); } y.draw = 0; }
  } else if (ready) xr.hands.forEach((h, i) => {
    const w = xr.arm[i], s = skater.hands[i]; if (!h.valid) { w.tip = null; return; } tmp.set(0, 0, -BLADE).applyQuaternion(h.q).add(h.p); const v = w.tip ? tmp2.subVectors(tmp, w.tip).length() / Math.max(dt, 0.004) : 0; (w.tip ||= new THREE.Vector3()).copy(tmp); (w.a0 ||= new THREE.Vector3()).copy(w.a1 ||= s.show.clone()); (w.b0 ||= new THREE.Vector3()).copy(w.b1 ||= s.show.clone()); w.a1.copy(s.show); w.b1.set(0, 0, -BLADE - 0.3).applyQuaternion(w.q).add(s.show); w.v = v > 40 ? 0 : damp(w.v || 0, v, 30, dt); w.fast = w.kind ? clamp((w.v - 1.6) / 4, 0, 1) : 0;
    if (w.kind && w.v > 1.8) { y.guard = Math.max(y.guard, 0.08); if (w.v > 4 && !(w.whoosh > 0)) { w.whoosh = 0.28; armed += 0.5; sound?.event({ type: 'swing', power: clamp(w.v / 12, 0.3, 0.9) }); } tmp2.applyAxisAngle(UP, skater.yaw); tmp2.lengthSq() > 1e-6 ? tmp2.normalize() : tmp2.copy(look2); const n = Math.min(6, Math.ceil(v * dt / 0.22)) || 1; if (modes.armed) for (let k = 1; k <= n; k++) if (modes.slice(y, tmp.lerpVectors(w.a0, w.a1, k / n), look.lerpVectors(w.b0, w.b1, k / n), tmp2)) { buzz(s.side, 1, 90); break; } } w.whoosh = (w.whoosh || 0) - dt;
    const q = modes.pick(y, skater.headW, look2, 0.6); if (q && q.s.pos.distanceTo(skater.pos) < 7) modes.lock = q; if (pulls[i] === 1 && w.kind && modes.leap(y, look2)) { armed++; buzz(s.side, 0.6, 60); }
  });
  for (const h of xr.hands) h.trigger = false;
}
const press2 = (i, on) => { const was = xr.btn['t' + i]; xr.btn['t' + i] = on; return on && !was ? 1 : on ? 2 : 0; }, Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), M4 = new THREE.Matrix4(), ORIGIN = new THREE.Vector3();
function stand(face, yaw = SPAWN.yaw) { skater.calibrate(xr.head.p); if (face) { const f = ahead(xr.head.q, new THREE.Vector3()); skater.roomYaw = Math.atan2(-f.x, -f.z); skater.yaw = yaw - skater.roomYaw; } skater.placeRig(); }
async function enterVR() {
  wake(); $('vr').disabled = true;
  try {
    const session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['layers', 'hand-tracking', 'bounded-floor'] });
    session.addEventListener('end', () => { setMode('menu'); $('vr').disabled = false; }); renderer.xr.setFoveation(0.6);
    try { await renderer.xr.setSession(session); } catch (e) { // this browser says it has the newer layers screen but refuses it: use the classic one
      const L = window.XRWebGLBinding?.prototype; if (!L || !('createProjectionLayer' in L)) throw e; delete L.createProjectionLayer; await renderer.xr.setSession(session); }
    xr.settle = 0; xr.ready = false; setMode('xr'); intro?.cover();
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
  reset: on => { if (on) { driver.clear(); if (modes.on) modes.respawn(); else skater.reset(); camFresh = true; } }, shoot: on => { const was = firing; firing = on && !!modes.you.weapon; if (was && !on && modes.you.weapon === 'bow') letGo = modes.you.draw > 0 || letGo; if (on) armed++; }, off: on => { if (on) driver.one.board = true; },
};
const KEY = { Space: act.pop, KeyE: act.grab, KeyQ: act.loose, KeyF: act.hang, KeyG: act.body, KeyR: act.reset, KeyB: act.off, KeyC: act.off, KeyX: act.shoot, KeyM: on => on && mute(), KeyT: on => on && openBook($('book').hidden), ...Object.fromEntries('0123456789LPNZKV'.split('').map(n => [(n < 'A' ? 'Digit' : 'Key') + n, on => { const t = on && mode === 'play' && TOOLS[modes.game]?.find(t => t.key === n); if (t) use(t.id); }])), Escape: on => on && ($('book').hidden ? setMode('menu') : openBook(false)) }, HELD = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
addEventListener('keydown', e => {
  if (mode !== 'play') { if (e.code === 'Escape') openBook(false); return; } if (e.metaKey || e.ctrlKey || !(KEY[e.code] || HELD.has(e.code))) return; e.preventDefault(); if (e.repeat || keys.has(e.code)) return; keys.add(e.code); KEY[e.code]?.(true);
  if (e.code.startsWith('Arrow') && !skater.supported) { flick ??= { t: 0.045, d: [0, 0] }; const [i, v] = ARROW[e.code]; flick.d[i] = v; }       // wait a blink for a second arrow: diagonals are their own tricks
});
// ---------------------------------------------------------------- mouse: look about, and hold a button to use that hand
const view = $('view'), locked = () => document.pointerLockElement === view, lock = () => { try { view.requestPointerLock?.()?.catch?.(() => {}); } catch { /* not allowed here: dragging still works */ } };
view.addEventListener('pointerdown', e => {
  if (mode !== 'play') return; e.preventDefault(); if (e.pointerType !== 'mouse') { drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; return; }
  if (!locked()) lock(); if (e.button === 0) driver.hold(0, true); if (e.button === 2) modes.you.weapon ? act.shoot(true) : driver.hold(1, true);
});
addEventListener('mousedown', e => { if (mode === 'play' && locked() && e.buttons === 3) e.button && modes.you.weapon ? act.shoot(true) : driver.hold(e.button ? 1 : 0, true); });      // the second button of a pair
addEventListener('mouseup', e => { if (mode === 'play' && !coarse) { if (e.button === 0) driver.hold(0, false); if (e.button === 2) { act.shoot(false); driver.hold(1, false); } } });
addEventListener('wheel', e => { const w = modes.you.weapon; if (mode === 'play' && w && performance.now() - (act.wheelT || 0) > 180) { act.wheelT = performance.now(); arm(KINDS[(KINDS.indexOf(w) + (e.deltaY > 0 ? 1 : 2)) % 3]); } }, { passive: true });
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
const readStick = () => { { const k = clamp((Math.abs(stick.x) - 0.16) / 0.76, 0, 1); driver.steer = k * k * (1.7 - 0.7 * k) * Math.sign(stick.x); } driver.drive = stick.y > 0.35; driver.brake = stick.y < -0.55; driver.move = [stick.x, stick.y]; };
$('stick').addEventListener('pointermove', e => { if (e.pointerId === stick.id) moveStick(e); }); for (const k of ['pointerup', 'pointercancel']) $('stick').addEventListener(k, e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $('nub').style.transform = ''; readStick(); } });
const jump = $('jump'); jump.addEventListener('pointerdown', e => { e.preventDefault(); jump.setPointerCapture(e.pointerId); Object.assign(pad, { id: e.pointerId, x: e.clientX, y: e.clientY, used: false }); jump.classList.add('on'); if (skater.off || skater.supported) act.pop(true); });
jump.addEventListener('pointermove', e => { if (e.pointerId !== pad.id) return; const x = e.clientX - pad.x, y = pad.y - e.clientY; if (Math.hypot(x, y) > 26) { const l = Math.hypot(x, y); driver.aim = [x / l, y / l]; if (!skater.supported) { driver.flick(flipFor(x, y)); pad.used = true; } pad.x = e.clientX; pad.y = e.clientY; } });
for (const k of ['pointerup', 'pointercancel']) jump.addEventListener(k, e => { if (e.pointerId !== pad.id) return; pad.id = null; driver.aim = [0, 0]; jump.classList.remove('on'); if (driver.charge) act.pop(false); else if (!pad.used && !skater.supported && skater.flip) driver.flick(skater.flip.kind); });
for (const b of document.querySelectorAll('[data-act]')) { const f = act[b.dataset.act], hold = /grab|loose|hang|shoot/.test(b.dataset.act), d = () => coarse ? [Math.round(stick.x), Math.round(stick.y)] : [0, 0]; b.addEventListener('pointerdown', e => { e.preventDefault(); if (mode === 'play') { f(true, d()); b.classList.add('on'); } }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, () => { b.classList.remove('on'); if (mode === 'play' && hold) f(false); }); b.addEventListener('contextmenu', e => e.preventDefault()); }
function mute() { muted = !muted; if (mode === 'play') say(muted ? 'Sound off' : 'Sound on', coarse ? '' : 'M turns it on and off'); if (sound) sound.out.gain.value = muted ? 0 : 0.9; $('mute').textContent = muted ? 'Sound off' : 'Sound on'; } $('mute').onclick = mute; $('mute').textContent = muted ? 'Sound off' : 'Sound on';
$('play').onclick = () => { wake(); setMode('play'); intro?.start(false, sound); if (!coarse) lock(); }; $('vr').onclick = enterVR; $('quit').onclick = () => setMode('menu');
document.addEventListener('visibilitychange', () => { if (sound) document.hidden && mode !== 'xr' ? (sound.c.suspend(), hum?.pause()) : mode !== 'menu' && (alive = performance.now(), wake()); });

function setMode(m) {
  intro?.stop();
  mode = m; avatar.own = m === 'menu' ? 0 : 1; SELF.uOwn.value = m === 'xr' ? 0.2 : m === 'play' ? 0.2 : 0; if (m !== 'play' && document.pointerLockElement) document.exitPointerLock(); document.body.dataset.mode = m; keys.clear(); flick = null; driver.clear(); openBook(false); skater.tilt = m === 'xr' ? 0.25 : 0.22;
  if (m === 'menu') { skater.back = 0; demo.i = -1; demo.next(); if (sound) sound.c.suspend(); hum?.pause(); } else { if (sound) wake(); skater.score = 0; skater.autoTurn = m === 'play'; skater.back = m === 'play' ? 0.5 : 0; skater.reset(); if (m === 'play') { driver.input.head.p.set(0, 1.5, 0); skater.calibrate(driver.input.head.p); } freshDucks(); step = 0; pushes = 0; turnT = 0; }
  modes.stop(); document.body.dataset.game = 'free'; firing = false; xr.list = null; if (m === 'play') begin(pick);
  const inXR = m === 'xr'; vignette.visible = inXR; hud.float.visible = inXR; camFresh = true; cam.clearViewOffset(); size();
}
// ---------------------------------------------------------------- cameras
let camFresh = true, kick = 0;
// your own shoulders are left out this near to your eyes. Lying on a board they are close by
const nearest = () => skater.boogie && !skater.off && !skater.standing ? 0.13 : 0.2;
// your own eyes, wherever you are
function eyeCam(dt) {
  if (!driver.mouse) { drag.yaw *= drag.id == null || skater.off ? Math.exp(-dt * 4) : 1; driver.lookTo = [driver.pitch, drag.yaw]; }
  SELF.uOwn.value = damp(SELF.uOwn.value, skater.slide ? 0.4 : nearest(), 14, dt); const h = driver.input.head, tall = innerWidth < innerHeight, v = Math.min(skater.off ? 0 : skater.speed, 11); kick *= Math.exp(-dt * 7); eye.position.copy(h.p); eye.position.y -= kick * 0.045; eye.quaternion.slerp(Q1.copy(h.q), camFresh || driver.mouse ? 1 : 1 - Math.exp(-dt * 30)); if (kick > 0.01) eye.rotateZ(Math.sin(clock * 55) * kick * 0.012);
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
function pace(ms, dt) { if (mode === 'xr' || still || mode === 'xr' || document.hidden) return; frameMs = frameMs * 0.94 + Math.min(ms, 100) * 0.06; slowT = frameMs > 21 ? slowT + dt : 0; if (slowT > 1.6) { slowT = -1; if (ratio > 1) ratio = Math.max(1, ratio * 0.75); else if (post.on) post.on = false; else if (ratio > 0.6) ratio *= 0.8; size(); } }

let clock = 0;
export function tick(dt, frame) {
  listen();
  if (intro && intro.t >= 0) { const ref = frame && renderer.xr.getReferenceSpace(), v = ref && frame.getViewerPose(ref); if (v) { xr.head.p.copy(v.transform.position); xr.head.q.copy(v.transform.orientation); } if (intro.update(dt, xr.head)) { for (const h of xr.hands) h.spent = true; for (const k of ['low', 'high', 'swap', 'click', 'pull', 'list']) xr.btn[k] = true; return; } }      // the game waits for the logo
  { // in the headset, aiming in the air slows everything down for a moment
    const y = modes.you, want = mode === 'xr' && y.weapon && !skater.off && !skater.supported && skater.airT > 0.08 && slowT2 > 0 && (y.draw > 0.2 || xr.hands.some(h => h.pull)); if (want) slowT2 -= dt; else if (skater.supported) slowT2 = 1.6; slow = damp(slow, want ? 0.4 : 1, 12, dt); if (slow < 0.985) dt *= slow; }
  clock += dt;
  if (mode === 'menu') demo.update(dt); else if (mode === 'play') { readKeys(dt); skater.update(dt, driver.update(dt)); } else { const input = readHeadset(frame, dt); if (input) skater.update(dt, input); }
  if (mode === 'play') screenArm(dt); if (modes.on && mode !== 'menu') { modes.update(dt); for (const o of modes.out.splice(0)) heard(o); } hush -= dt; const events = skater.events.splice(0); handle(events); if (mode !== 'menu') learn(events, dt); if (skater.best > best) { best = skater.best; store.set('best', best); }
  avatar.update(skater, dt, park.follow(skater.pos, dt)); burn.snow = modes.snowy || modes.sea; burn.wet = modes.sea; for (const e of events) burn.event(e, skater); burn.update(skater, dt); if (mode === 'xr') { SELF.uOwn.value = damp(SELF.uOwn.value, nearest(), 6, dt); eye.position.copy(xr.head.p); eye.quaternion.copy(xr.head.q); } hud.board(skater, best, found.size, dt); hud.setTip(mode === 'xr' && xr.list == null ? lesson() : ''); hud.tick(dt);
  skater.ducks.forEach((k, i) => { const m = ducks[i]; m.position.copy(k.pos); if (!k.hit) m.position.y += Math.sin(clock * 2 + i) * 0.035; else { m.rotation.x += dt * k.vel.length() * 1.5; m.rotation.y += dt * 2; } if (m.visible) park.herd.live(m, dt, eye, k.hit, !k.hit); });
  rig.position.copy(skater.rig); rig.rotation.set(0, skater.yaw, 0); if (skater.whirl(Q1, tmp3)) { rig.quaternion.premultiply(Q1); rig.position.sub(tmp3).applyQuaternion(Q1).add(tmp3); } rig.updateMatrixWorld(true); stage.update(modes, dt, eye, park.probe, mode === 'xr' ? xr.arm : null); stage.board(modes, mode === 'xr' && xr.list == null); xr.building ? stage.picker(mode === 'xr' && xr.list != null, xr.list, 'Do anything', thingRows(), 'pick') : stage.picker(mode === 'xr' && xr.list != null, xr.list);
  if (mode === 'xr') {
    headFwd.set(0, 0, -1).applyQuaternion(xr.head.q); const a = Math.atan2(-headFwd.x, -headFwd.z), d = Math.atan2(Math.sin(a - talk.rotation.y), Math.cos(a - talk.rotation.y)); if (xr.list == null || Math.abs(d) > 0.7 || (xr.listT = (xr.listT || 0) + dt) < 0.4) talk.rotation.y += d * Math.min(1, dt * (xr.list == null ? 3 : 7)); if (xr.list == null) xr.listT = 0; talk.position.set(xr.head.p.x, xr.head.p.y - 0.12, xr.head.p.z); vignette.material.uniforms.k.value = damp(vignette.material.uniforms.k.value, Math.max(clamp((skater.speed - 3) / 5, 0, 1) * 0.8, clamp((Math.abs(xr.turnV || 0) + Math.abs(skater.turnV || 0) - 0.5) / 1.6, 0, 1) * 0.7, skater.tumble > 0 ? 1 : 0, skater.body ? 0.9 : 0), skater.body ? 9 : 4, dt);
  } else {
    if (mode === 'menu') demoCam(dt); else eyeCam(dt);
    if (mode === 'play') { const c = skater.combo, t = lesson(); text('score', skater.score.toLocaleString('en')); text('duckn', `${skater.duckCount} of ${skater.ducks.length} ducks`); text('found', `${found.size} of ${TOTAL} tricks`); text('combo', c.open ? `${Math.round(c.pts)} × ${Math.min(12, c.names.length)}` : ''); text('tip', t || (!coarse && !locked() && document.pointerLockElement !== undefined && step < 1 ? 'Click to use your hands' : '')); text('offb', skater.off ? 'Get on' : modes.game === 'boogie' ? 'Stand up' : 'Get off'); { const k = modes.you.weapon ? modes.lock ? 'hot' : 'on' : ''; if (seen.dot !== k) { seen.dot = k; $('dot').className = k; } $('dot').style.setProperty('--d', (modes.you.draw || 0).toFixed(2)); } if (modes.on) { text('clock', modes.clock); text('goal', modes.goal); const R = modes.rows(), k = R.map(r => r.name + r.val + r.hot).join('|'); if (seen.rows !== k) { seen.rows = k; $('rows').innerHTML = R.map(r => `<li class="${r.you ? 'you' : r.hot ? 'hot' : ''}"><span>${r.name}</span><span>${r.val}</span></li>`).join(''); } } if (document.body.dataset.foot !== String(skater.off)) document.body.dataset.foot = skater.off; }
  }
  if (burn.wet) roar(dt); if (mode === 'xr') rumble(dt);
  if (sound && mode !== 'menu') { sound.ride(skater, burn.snow, burn.wet ? din : null, burn.wet ? stage.sea?.under || 0 : 0); if (!muted) sound.groove(sound.c.currentTime + 0.25); }
}
const seen = {}, text = (id, t) => { if (seen[id] !== t) { seen[id] = t; $(id).textContent = t; } };
export const activeCamera = () => mode === 'menu' ? cam : eye;
export function draw() { const c = activeCamera(); if (renderer.xr.isPresenting) { renderer.render(scene, eye); return; }      // three.js has already picked the headset's own screen: never switch away from it here
  post.render(scene, c); }
let last = 0; const loop = (t, frame) => { const ms = last ? t - last : 16.7, dt = Math.min(0.05, ms / 1000); last = t; if (dt <= 0) return; tick(dt, frame); pace(ms, dt); draw(); };
export const game = { THREE, scene, renderer, rig, eye, cam, skater, driver, demo, avatar, hud, park, burn, modes, stage, intro, choose, begin, use, post, tick, draw, setMode, Avatar, xr, vignette, act, found, get mode() { return mode; }, get sound() { return sound; } };

// ---------------------------------------------------------------- start
Promise.all(['40px Shrikhand', '600 40px Outfit'].map(f => document.fonts?.load(f))).then(() => { hud.last = ''; hud.paint(); park.lettering(); avatar.board.repaint(); }).catch(() => {});
let can = false; try { can = !!(await navigator.xr?.isSessionSupported('immersive-vr')); } catch { can = false; }
document.body.classList.toggle('canvr', can);
note(can ? '' : window.self !== window.top ? 'This preview plays on the screen. VR needs the game opened from its own web address.' : headset ? 'This browser isn\u2019t offering VR. Update the headset, then reload.' : 'Got a headset? Open this same link in its browser to play in VR.');
choose(pick); document.body.dataset.input = coarse ? 'touch' : 'keys'; window.handplant = game; setMode('menu'); if (!still) renderer.setAnimationLoop(loop); document.body.classList.add('ready');
