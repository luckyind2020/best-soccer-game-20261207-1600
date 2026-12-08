// Stadium Strikers — players and their brains: formations, pressing, shooting, goalkeeping.
// The controlled player is steered by input; everyone else runs these steering rules.

import { PITCH, TEAMS, TUNE } from './config.js';
import { clamp, dist, norm } from './physics.js';

export class Player {
  constructor(team, def) {
    this.team = team;           // 'home' | 'away'
    this.num = def.num;
    this.name = def.name;
    this.role = def.role;       // GK | DF | MF | FW
    this.homeFx = def.home[0];  // formation anchor, fraction across the pitch
    this.homeFy = def.home[1];
    this.skin = def.skin || '#f2c79b';
    this.hair = def.hair || '#222222';
    this.slideT = 0;      // >0 while lunging in a slide tackle (drawn stretched)
    this.slideCd = 0;     // slide-tackle cooldown
    this.goals = 0;       // personal tally for the scorer graphic
    this.x = 0; this.y = 0;
    this.vx = 0; this.vy = 0;
    this.baseSpeed = this.role === 'GK' ? TUNE.gkSpeed : TUNE.aiSpeed;
    this.speed = this.baseSpeed;
    this.stamina = TUNE.staminaMax;
    this.hasBall = false;
    this.controlled = false;
    this.kickCooldown = 0;
    this.decisionAt = 0;
    this.target = { x: 0, y: 0 };
    this.resetToAnchor();
  }

  resetToAnchor() {
    // Formation anchors are absolute pitch fractions (home defends left, away right),
    // so both teams use their homeFx directly — no mirroring.
    this.x = PITCH.x + PITCH.w * this.homeFx;
    this.y = PITCH.y + PITCH.h * this.homeFy;
    this.vx = 0; this.vy = 0;
    this.hasBall = false;
    this.kickCooldown = 0;
    this.slideT = 0;
  }

  anchorPoint(ball) {
    // Formation spot drifts toward the ball so the shape stays compact.
    // Anchors are absolute pitch fractions, identical for both teams.
    const pull = this.role === 'DF' ? 0.13 : 0.19;
    const ax = PITCH.x + PITCH.w * this.homeFx + (ball.x - (PITCH.x + PITCH.w / 2)) * pull * (this.role === 'FW' ? 1.4 : 1);
    const ay = PITCH.y + PITCH.h * this.homeFy + (ball.y - (PITCH.y + PITCH.h / 2)) * pull * 0.8;
    return { x: clamp(ax, PITCH.x + 14, PITCH.x + PITCH.w - 14), y: clamp(ay, PITCH.y + 14, PITCH.y + PITCH.h - 14) };
  }

  /** Move toward a point at top speed; returns the velocity used (for animation). */
  steerToward(tx, ty, dt, speedScale = 1) {
    const d = dist(this.x, this.y, tx, ty);
    if (d < 4) { this.vx *= 0.8; this.vy *= 0.8; return; }
    const n = norm(tx - this.x, ty - this.y);
    const target = this.speed * speedScale;
    this.vx += (n.x * target - this.vx) * Math.min(1, dt * 8);
    this.vy += (n.y * target - this.vy) * Math.min(1, dt * 8);
  }

  step(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.x = clamp(this.x, PITCH.x - PITCH.goalDepth + 6, PITCH.x + PITCH.w + PITCH.goalDepth - 6);
    this.y = clamp(this.y, PITCH.y + 8, PITCH.y + PITCH.h - 8);
    if (this.kickCooldown > 0) this.kickCooldown -= dt;
    if (this.slideT > 0) this.slideT -= dt;
    if (this.slideCd > 0) this.slideCd -= dt;
  }
}

/** Build both squads from the team definitions. */
export function buildSquads() {
  const mk = (key) => TEAMS[key].players.map((def) => new Player(key, def));
  return { home: mk('home'), away: mk('away') };
}

/** The goal the given team attacks: home attacks right, away attacks left. */
export function attackGoalX(team) {
  return team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
}

export function ownGoalX(team) {
  return team === 'home' ? PITCH.x : PITCH.x + PITCH.w;
}

/** Distance from a player to the goal they attack (for shoot/pass decisions). */
export function distToGoal(p, team) {
  const gx = attackGoalX(team);
  return dist(p.x, p.y, gx, PITCH.y + PITCH.h / 2);
}
