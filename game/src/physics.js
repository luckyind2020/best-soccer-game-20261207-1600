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
    this.lastTouch = null; // 'home' | 'away' — who touched it last (for the HUD)
    this.resting = true;
  }

  reset() {
    this.body.x = PITCH.x + PITCH.w / 2;
    this.body.y = PITCH.y + PITCH.h / 2;
    this.body.vx = 0; this.body.vy = 0;
    this.resting = true;
  }

  kick(dx, dy, power, teamKey) {
    const n = norm(dx, dy);
    this.body.vx = n.x * power;
    this.body.vy = n.y * power;
    this.lastTouch = teamKey;
    this.resting = false;
  }

  /** Step the ball one frame; returns 'home' | 'away' | null when a goal is scored. */
  step(dt) {
    const b = this.body;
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
    if (b.x - b.r < PITCH.x - PITCH.goalDepth && inMouth) return 'away';
    if (b.x + b.r > PITCH.x + PITCH.w + PITCH.goalDepth && inMouth) return 'home';
    // Behind the goal line but outside the mouth: bounce off the back wall.
    if (b.x - b.r < PITCH.x - PITCH.goalDepth) { b.x = PITCH.x - PITCH.goalDepth + b.r; b.vx = Math.abs(b.vx) * 0.55; }
    if (b.x + b.r > PITCH.x + PITCH.w + PITCH.goalDepth) { b.x = PITCH.x + PITCH.w + PITCH.goalDepth - b.r; b.vx = -Math.abs(b.vx) * 0.55; }
    // Touchlines (top/bottom of the pitch): bounce, arcade style — play never stops.
    if (b.y - b.r < PITCH.y) { b.y = PITCH.y + b.r; b.vy = Math.abs(b.vy) * 0.6; }
    if (b.y + b.r > PITCH.y + PITCH.h) { b.y = PITCH.y + PITCH.h - b.r; b.vy = -Math.abs(b.vy) * 0.6; }
    // Goal posts: small circles at the mouth corners, the ball pings off them.
    for (const px of [PITCH.x, PITCH.x + PITCH.w]) {
      for (const py of [cy - PITCH.goalHalf, cy + PITCH.goalHalf]) {
        const d = dist(b.x, b.y, px, py);
        if (d < b.r + 4 && d > 0.01) {
          const n = norm(b.x - px, b.y - py);
          const dot = b.vx * n.x + b.vy * n.y;
          if (dot < 0) { b.vx -= 2 * dot * n.x; b.vy -= 2 * dot * n.y; b.vx *= 0.7; b.vy *= 0.7; }
          b.x = px + n.x * (b.r + 4.5);
          b.y = py + n.y * (b.r + 4.5);
        }
      }
    }
    return null;
  }
}
