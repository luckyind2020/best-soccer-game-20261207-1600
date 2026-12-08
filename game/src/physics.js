// Stadium Strikers — ball and player physics: rolling, bouncing, kicking, goals.
// Pure movement math; the match owns the rules (goals, kickoff, fouls-free arcade play).

import { PITCH, TUNE } from './config.js';

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const norm = (x, y) => {
  const d = Math.hypot(x, y) || 1;
  return { x: x / d, y: y / d };
};

/** A body on the pitch: position, velocity, radius. */
export function makeBody(x, y, r) {
  return { x, y, vx: 0, vy: 0, r };
}

export class Ball {
  constructor() {
    this.body = makeBody(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, TUNE.ballRadius);
    this.spin = 0;      // visual spin angle, advanced by speed
    this.lastTouch = null; // 'home' | 'away' — who touched it last (throw/corner calls)
    this.resting = true;
    this.z = 0;         // height above the pitch for lofted balls (lobs, crosses)
    this.vz = 0;
    this.out = null;    // set by step(): {type:'throw'|'corner'|'goalkick', ...}
    this.postPing = false;
  }

  reset() {
    this.body.x = PITCH.x + PITCH.w / 2;
    this.body.y = PITCH.y + PITCH.h / 2;
    this.body.vx = 0; this.body.vy = 0;
    this.z = 0; this.vz = 0; this.out = null;
    this.resting = true;
  }

  kick(dx, dy, power, teamKey, loft = 0) {
    const n = norm(dx, dy);
    this.body.vx = n.x * power;
    this.body.vy = n.y * power;
    this.vz = loft;
    if (loft > 0) this.z = Math.max(this.z, 2);
    this.lastTouch = teamKey;
    this.resting = false;
  }

  /** Step the ball one frame; returns 'home' | 'away' for a goal, 'out' for a
   *  throw-in/corner/goal-kick (details in this.out), else null. */
  step(dt) {
    const b = this.body;
    this.out = null;
    this.postPing = false;
    // Lofted balls rise and fall; while airborne they can't be trapped.
    if (this.z > 0 || this.vz > 0) {
      this.z += this.vz * dt;
      this.vz -= 900 * dt;
      if (this.z <= 0) { this.z = 0; this.vz = 0; b.vx *= 0.82; b.vy *= 0.82; }
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const f = Math.pow(TUNE.friction, dt * 60);
    b.vx *= f; b.vy *= f;
    if (Math.hypot(b.vx, b.vy) < TUNE.ballStop) { b.vx = 0; b.vy = 0; this.resting = true; }
    this.spin += Math.hypot(b.vx, b.vy) * dt * 0.02;

    const cy = PITCH.y + PITCH.h / 2;
    const inMouth = Math.abs(b.y - cy) < PITCH.goalHalf - b.r * 0.4;
    // Goal mouths: the ball crossing the line inside the mouth is a goal.
    // Home (Ember City) defends the left goal and attacks right, so a ball over
    // the left line scores for away, and a ball over the right line scores for home.
    if (b.x - b.r < PITCH.x - PITCH.goalDepth && inMouth && this.z < 46) return 'away';
    if (b.x + b.r > PITCH.x + PITCH.w + PITCH.goalDepth && inMouth && this.z < 46) return 'home';
    // Behind a goal line outside the mouth (or over the bar): corner if a
    // defender touched it last, goal-kick if an attacker did.
    if (b.x < PITCH.x - 4 || b.x > PITCH.x + PITCH.w + 4) {
      const leftGoal = b.x < PITCH.x;
      const defending = leftGoal ? 'home' : 'away';
      const attacking = leftGoal ? 'away' : 'home';
      this.out = this.lastTouch === defending
        ? { type: 'corner', team: attacking, leftGoal, y: b.y }
        : { type: 'goalkick', team: defending, leftGoal, y: b.y };
      return 'out';
    }
    // Over a touchline: throw-in to the team that didn't touch it last.
    if (b.y < PITCH.y - 4 || b.y > PITCH.y + PITCH.h + 4) {
      this.out = {
        type: 'throw',
        team: this.lastTouch === 'home' ? 'away' : 'home',
        x: clamp(b.x, PITCH.x + 30, PITCH.x + PITCH.w - 30),
        top: b.y < PITCH.y,
      };
      return 'out';
    }
    // Goal posts: small circles at the mouth corners, the ball pings off them.
    for (const px of [PITCH.x, PITCH.x + PITCH.w]) {
      for (const py of [cy - PITCH.goalHalf, cy + PITCH.goalHalf]) {
        const d = dist(b.x, b.y, px, py);
        if (d < b.r + 4 && d > 0.01) {
          const n = norm(b.x - px, b.y - py);
          const dot = b.vx * n.x + b.vy * n.y;
          if (dot < 0) { b.vx -= 2 * dot * n.x; b.vy -= 2 * dot * n.y; b.vx *= 0.7; b.vy *= 0.7; this.postPing = true; }
          b.x = px + n.x * (b.r + 4.5);
          b.y = py + n.y * (b.r + 4.5);
        }
      }
    }
    return null;
  }
}
