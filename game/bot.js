// The other riders. Each one is a real rider on a real board, pushing with its own hands;
// all this does is decide where to go, when to push and when to show off.
import { Vector3 } from '../vendor/three.module.min.js';
import { Skater } from './skater.js?v=18';
import { Driver } from './driver.js?v=18';
import { Path, nearest, cx, cz } from './nav.js?v=18';
import { FLIPS } from './tricks.js?v=18';
import { midX, downAt, snowY } from './hill.js?v=18';
const { atan2, sin, cos, abs, max, min, hypot, random, sign } = Math, clamp = (v, a, b) => max(a, min(b, v)), wrap = a => atan2(sin(a), cos(a)), KINDS = Object.keys(FLIPS);
export class Bot {
  constructor(name) { this.name = name; this.s = new Skater(); this.s.autoTurn = true; this.d = new Driver(this.s); this.path = new Path(); this.goal = { x: 30, z: 18 }; this.aim = { x: 0, z: 0 }; this.pace = 5.5; this.show = 0; this.still = 0; this.downT = 0; this.trickT = 3 + random() * 4; this.mark = new Vector3(); this.markT = 0; this.point = null; this.you = false; }
  place(x, z, yaw, speed = 0, y = 0) { this.s.score = 0; this.s.reset({ x, y, z, yaw, speed }); this.d.clear(); this.still = this.markT = this.downT = 0; this.mark.copy(this.s.pos); this.s.events.length = 0; }
  // back onto open ground, facing the way it wants to go
  rescue() { const p = this.s.pos, i = nearest(p.x, p.z), x = cx(i), z = cz(i); this.path.aim(x, z, this.goal.x, this.goal.z, this.aim); const keep = this.s.score; this.place(x, z, atan2(-(this.aim.x - x), -(this.aim.z - z)), 1.5); this.s.score = keep; this.s.emit('blink'); }
  // down the mountain: follow the valley, a little way ahead, in your own lane
  downhill(dt) {
    const s = this.s, d = this.d, v = s.speed, z = s.pos.z - 4 - v * 0.55, dx = midX(z) + this.lane - s.pos.x, dz = z - s.pos.z, now = v > 0.6 ? atan2(-s.vel.x, -s.vel.z) : s.yaw, turn = wrap(atan2(-dx, -dz) - now); d.point = this.point; d.brake = false;
    if (s.off) { this.downT += dt; if (this.downT > 1.6) this.back(); return; } this.downT = 0; d.steer = s.supported ? clamp(-turn * 2.4, -1, 1) : 0; d.drive = v < 4 && !this.waiting;
    if (!s.supported && s.airT > 0.16 && !this.tricked) { this.tricked = true; if (random() < 0.55) d.flick(KINDS[Math.floor(random() * KINDS.length)]); } if (s.grounded) this.tricked = false;
    this.markT += dt; if (this.mark.distanceTo(s.pos) > 2) { this.mark.copy(s.pos); this.markT = 0; } if (this.markT > 2.5 && !this.waiting) this.back();
  }
  back() { const z = this.s.pos.z - 1, x = midX(z) + this.lane, keep = this.s.score; this.place(x, z, downAt(z), 5, snowY(x, z) + 0.03); this.s.score = keep; this.s.emit('blink'); }
  think(dt) {
    if (this.lane != null) return this.downhill(dt); const s = this.s, d = this.d; d.point = this.point;
    if (s.off) { d.move = [0, 0]; this.downT += dt; if (!s.tumble && this.downT > 1.5 && !s.recall) { d.one.board = true; this.downT = 0.8; } if (this.downT > 6) this.rescue(); return; }
    this.downT = 0; this.path.aim(s.pos.x, s.pos.z, this.goal.x, this.goal.z, this.aim);
    const dx = this.aim.x - s.pos.x, dz = this.aim.z - s.pos.z, far = hypot(dx, dz), v = s.speed, rolls = s.vel.dot(s.dir) < 0, back = this.halt = rolls && v > (this.halt ? 0.2 : 0.6);      // rolling backwards: stop first, then push
    const now = v > 0.6 ? atan2(-s.vel.x, -s.vel.z) : s.yaw, turn = wrap(atan2(-dx, -dz) - now);
    d.steer = s.supported ? clamp(-turn * 2.1, -1, 1) : 0; const sharp = abs(turn) > 0.9 && far > 0.6; d.brake = sharp && v > 4.2 || v > this.pace + 2.5; d.drive = !sharp && v < this.pace && far > 0.5 && !back || !back && v < 1.1 && abs(turn) < 0.6; if (back) { d.steer = 0; d.brake = true; }
    // a trick now and then, when the way ahead is clear
    this.trickT -= dt; if (this.show && this.trickT < 0 && s.grounded && v > 2.6 && far > 6 && abs(turn) < 0.25 && s.ground.y > 0.98) { d.pop(0.6 + random() * 0.4); this.flick = KINDS[Math.floor(random() * KINDS.length)]; this.twice = random() < 0.25 * this.show; this.trickT = (2.5 + random() * 5) / this.show; }
    if (this.flick && !s.supported && s.airT > 0.1) { d.flick(this.flick); this.flick = null; } if (this.twice && s.flip && s.flip.t > 0.12) { this.twice = false; d.flick(s.flip.kind); } if (s.grounded && s.popT > 0.3) this.flick = null;
    // going nowhere? hop back to open ground
    this.markT += dt; if (this.mark.distanceTo(s.pos) > 1.2) { this.mark.copy(s.pos); this.markT = 0; } if (this.markT > 2.4 && !this.waiting || s.pos.y < -0.5 && (this.still += dt) > 2.5) { this.still = 0; this.rescue(); } if (s.pos.y > -0.2) this.still = 0;
  }
  update(dt) { this.think(dt); this.s.update(dt, this.d.update(dt)); return this.s.events.splice(0); }
}
