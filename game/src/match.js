// Stadium Strikers — the match: state machine, AI decisions, shooting/passing,
// tackles, goals, the clock, and the crowd's reaction. This is the game's brain.

import { MATCH_SECONDS, PITCH, TEAMS, TUNE, GOAL_FREEZE_MS } from './config.js';
import { Ball, clamp, dist, norm } from './physics.js';
import { buildSquads, attackGoalX, ownGoalX, distToGoal } from './ai.js';

export const PHASE = {
  TITLE: 'title', COUNTDOWN: 'countdown', PLAY: 'play',
  GOAL: 'goal', FULLTIME: 'fulltime', PAUSED: 'paused',
};

function burst(x, y, colours, n, speed) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.4 + Math.random() * 0.8);
    out.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60,
      c: colours[(Math.random() * colours.length) | 0],
      size: 4 + Math.random() * 5, life: 1.1 + Math.random() * 0.7, max: 1.8,
    });
  }
  return out;
}

export class Match {
  constructor(sound) {
    this.sound = sound;
    this.ball = new Ball();
    this.squads = buildSquads();
    this.score = { home: 0, away: 0 };
    this.clock = MATCH_SECONDS;
    this.phase = PHASE.TITLE;
    this.phaseAt = 0;
    this.time = 0;
    this.particles = [];
    this.excitement = 0;
    this.banner = '';
    this.bannerSmall = false;
    this.controlled = this.squads.home[4]; // Milo, the home striker, starts on the ball
    this.controlled.controlled = true;
    this.shotCharge = 0;
    this.shotCharging = false;
    this.passTarget = null;
    this.passArrowAt = 0;
    this.lastScorer = null;
    this.kickoffTeam = 'home';
    this.resetPositions();
  }

  allPlayers() { return [...this.squads.home, ...this.squads.away]; }

  resetPositions() {
    for (const p of this.allPlayers()) p.resetToAnchor();
    this.ball.reset();
    // Kickoff: the ball at the centre with the kickoff team's striker beside it.
    const kicker = this.kickoffTeam === 'home' ? this.squads.home[4] : this.squads.away[4];
    kicker.x = PITCH.x + PITCH.w / 2 + (this.kickoffTeam === 'home' ? -22 : 22);
    kicker.y = PITCH.y + PITCH.h / 2 + 12;
    this.ball.body.x = PITCH.x + PITCH.w / 2;
    this.ball.body.y = PITCH.y + PITCH.h / 2;
  }

  startMatch() {
    this.score = { home: 0, away: 0 };
    this.clock = MATCH_SECONDS;
    this.kickoffTeam = 'home';
    this.resetPositions();
    this.setPhase(PHASE.COUNTDOWN);
    this.banner = 'KICK OFF!';
    this.bannerSmall = false;
    this.sound.whistle('short');
  }

  setPhase(phase) {
    this.phase = phase;
    this.phaseAt = this.time;
  }

  pauseToggle() {
    if (this.phase === PHASE.PLAY) { this.setPhase(PHASE.PAUSED); this.banner = 'PAUSED'; this.bannerSmall = true; }
    else if (this.phase === PHASE.PAUSED) { this.setPhase(PHASE.PLAY); this.banner = ''; }
  }

  restart() { this.startMatch(); }

  switchControl() {
    // Control passes to the home outfield player nearest the ball.
    const ball = this.ball.body;
    let best = null, bestD = Infinity;
    for (const p of this.squads.home) {
      if (p.role === 'GK') continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best && best !== this.controlled) {
      this.controlled.controlled = false;
      this.controlled = best;
      this.controlled.controlled = true;
    }
  }

  nearestToBall(team) {
    const ball = this.ball.body;
    let best = null, bestD = Infinity;
    for (const p of this.squads[team]) {
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  /** Whoever is closest to a loose ball claims it when they touch it. */
  resolvePossession() {
    const b = this.ball.body;
    if (Math.hypot(b.vx, b.vy) > 330) return; // a flying ball can't be trapped yet
    for (const p of this.allPlayers()) {
      if (p.kickCooldown > 0) continue;
      if (dist(p.x, p.y, b.x, b.y) < TUNE.playerRadius + TUNE.ballRadius + 2) {
        for (const q of this.allPlayers()) q.hasBall = false;
        p.hasBall = true;
        this.ball.lastTouch = p.team;
        b.vx = 0; b.vy = 0;
        if (p.team === 'home') this.switchControlTo(p);
        return;
      }
    }
  }

  switchControlTo(p) {
    if (p.role === 'GK') return;
    if (this.controlled !== p) {
      this.controlled.controlled = false;
      this.controlled = p;
      this.controlled.controlled = true;
    }
  }

  ballCarrier() {
    return this.allPlayers().find((p) => p.hasBall) || null;
  }

  /** Player shoots: aim at the far goal, power from the charge (or AI's choice). */
  shoot(p, power01) {
    const gx = attackGoalX(p.team);
    const cy = PITCH.y + PITCH.h / 2;
    // Aim at a corner with a little error; stronger shots are wilder.
    const aimY = cy + (Math.random() < 0.5 ? -1 : 1) * (PITCH.goalHalf - 14) * (0.55 + Math.random() * 0.45);
    const power = TUNE.shotPower * (0.55 + 0.45 * power01);
    this.ball.kick(gx - p.x, aimY - p.y, power, p.team);
    p.hasBall = false;
    p.kickCooldown = 0.5;
    this.sound.kick(0.6 + 0.4 * power01);
  }

  /** Pass to the best teammate in the direction of (tx, ty) — click point or best lane. */
  pass(p, tx, ty) {
    let best = null, bestScore = -Infinity;
    for (const q of this.squads[p.team]) {
      if (q === p || q.role === 'GK') continue;
      const dx = q.x - p.x, dy = q.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 30) continue;
      // Score: alignment with the requested direction + forward progress + openness.
      const n = norm(dx, dy);
      const want = norm(tx - p.x, ty - p.y);
      const align = n.x * want.x + n.y * want.y;
      const forward = p.team === 'home' ? n.x : -n.x;
      const openness = Math.min(120, this.nearestOpponentDist(q)) / 120;
      const score = align * 1.6 + forward * 0.7 + openness * 0.8 - d / 900;
      if (score > bestScore) { bestScore = score; best = q; }
    }
    if (!best) return;
    const lead = 0.28; // lead the receiver slightly
    this.ball.kick(best.x + best.vx * lead - p.x, best.y + best.vy * lead - p.y, TUNE.kickPower, p.team);
    p.hasBall = false;
    p.kickCooldown = 0.35;
    this.passTarget = best;
    this.passArrowAt = this.time;
    this.sound.kick(0.5);
  }

  nearestOpponentDist(p) {
    const foe = p.team === 'home' ? this.squads.away : this.squads.home;
    let d = Infinity;
    for (const q of foe) d = Math.min(d, dist(p.x, p.y, q.x, q.y));
    return d;
  }

  /** A defender within range steals a slow ball: tackle. */
  tryTackles(dt) {
    const carrier = this.ballCarrier();
    if (!carrier) return;
    const foes = carrier.team === 'home' ? this.squads.away : this.squads.home;
    for (const f of foes) {
      if (f.kickCooldown > 0) continue;
      if (dist(f.x, f.y, carrier.x, carrier.y) < TUNE.tackleRange) {
        // The tackler pokes the ball loose; it pops free in a random direction.
        const a = Math.random() * Math.PI * 2;
        this.ball.kick(Math.cos(a), Math.sin(a), 240, f.team);
        carrier.hasBall = false;
        f.kickCooldown = 0.6;
        carrier.kickCooldown = 0.4;
        this.sound.kick(0.35);
        if (f.team === 'home') this.switchControlTo(f);
        return;
      }
    }
  }

  onGoal(team) {
    this.score[team] += 1;
    this.lastScorer = team;
    const scorerName = TEAMS[team].name;
    this.banner = `GOAL! ${scorerName.toUpperCase()}`;
    this.bannerSmall = false;
    this.setPhase(PHASE.GOAL);
    this.excitement = 1;
    const gx = team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
    this.particles.push(...burst(gx, PITCH.y + PITCH.h / 2, ['#ffd23e', '#ff5a3c', '#ffffff', '#7CFC9A'], 130, 320));
    this.particles.push(...burst(PITCH.x + PITCH.w / 2, PITCH.y + 40, ['#ffd23e', '#ffffff', '#ff8fd1'], 60, 220));
    this.sound.goalHorn();
    this.sound.cheer(true);
    this.sound.whistle('short');
    this.kickoffTeam = team === 'home' ? 'away' : 'home';
  }

  endMatch() {
    this.setPhase(PHASE.FULLTIME);
    // No HTML banner here: the full-time screen drawn on the canvas already shows
    // FULL TIME, the score and the verdict — a banner on top would overlap it.
    this.banner = '';
    this.bannerSmall = false;
    const { home, away } = this.score;
    this.sound.whistle('fulltime');
    this.sound.cheer(home > away);
    if (home > away) {
      this.particles.push(...burst(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, ['#ffd23e', '#ff5a3c', '#ffffff'], 160, 340));
    }
  }

  update(dt, input) {
    this.time += dt;
    // Particles always animate, even on the title screen.
    for (const pt of this.particles) {
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 260 * dt; pt.life -= dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    this.excitement = Math.max(0, this.excitement - dt * 0.25);

    if (this.phase === PHASE.TITLE) { this.idleDrift(dt); return; }
    if (this.phase === PHASE.PAUSED) return;
    if (this.phase === PHASE.FULLTIME) { this.idleDrift(dt); return; }
    if (this.phase === PHASE.COUNTDOWN) {
      if (this.time - this.phaseAt > 1.4) { this.setPhase(PHASE.PLAY); this.banner = ''; }
      this.idleDrift(dt);
      return;
    }
    if (this.phase === PHASE.GOAL) {
      this.ball.step(dt * 0.25);
      if (this.time - this.phaseAt > GOAL_FREEZE_MS / 1000) {
        this.resetPositions();
        this.banner = '';
        this.setPhase(PHASE.COUNTDOWN);
        this.banner = 'KICK OFF!';
      }
      return;
    }

    // PLAY
    this.clock = Math.max(0, this.clock - dt);
    if (this.clock <= 0) { this.endMatch(); return; }

    const carrier = this.ballCarrier();
    this.updateControlled(dt, input, carrier);
    this.updateAI(dt, carrier);
    this.tryTackles(dt);
    this.resolvePossession();
    const goal = this.ball.step(dt);
    if (goal) { this.onGoal(goal); return; }
    // The ball sticks to its carrier's feet while dribbled.
    const c2 = this.ballCarrier();
    if (c2) {
      const n = norm(c2.vx, c2.vy);
      const moving = Math.hypot(c2.vx, c2.vy) > 20;
      this.ball.body.x = c2.x + (moving ? n.x : (c2.team === 'home' ? 1 : -1)) * (TUNE.playerRadius + 6);
      this.ball.body.y = c2.y + (moving ? n.y : 0) * (TUNE.playerRadius + 6);
      this.ball.body.vx = 0; this.ball.body.vy = 0;
    }
    for (const p of this.allPlayers()) p.step(dt);
    if (this.passTarget && this.time - this.passArrowAt > 0.7) this.passTarget = null;
  }

  /** Title/full-time background: players jog gently to their anchors. */
  idleDrift(dt) {
    for (const p of this.allPlayers()) {
      const a = p.anchorPoint(this.ball.body);
      p.steerToward(a.x, a.y, dt, 0.25);
      p.step(dt);
    }
  }

  updateControlled(dt, input, carrier) {
    const p = this.controlled;
    const mv = input.moveVector();
    const sprinting = input.sprint && p.stamina > 1 && (mv.x !== 0 || mv.y !== 0);
    if (sprinting) p.stamina = Math.max(0, p.stamina - TUNE.staminaDrain * dt);
    else p.stamina = Math.min(TUNE.staminaMax, p.stamina + TUNE.staminaRegen * dt);
    const speed = sprinting ? TUNE.sprintSpeed : TUNE.walkSpeed;
    const tx = p.x + mv.x * 60, ty = p.y + mv.y * 60;
    if (mv.x !== 0 || mv.y !== 0) p.steerToward(tx, ty, dt, speed / TUNE.aiSpeed);
    else { p.vx *= 0.82; p.vy *= 0.82; }

    const hasIt = carrier === p;
    // Shooting: hold Space to charge, release to shoot. Mouse click / X passes.
    if (hasIt && input.shootHeld && !this.shotCharging) {
      this.shotCharging = true;
      this.shotCharge = 0;
    }
    if (this.shotCharging) {
      this.shotCharge = Math.min(1, this.shotCharge + dt / TUNE.shotChargeTime);
      if (!input.shootHeld) {
        this.shoot(p, this.shotCharge);
        this.shotCharging = false;
        this.shotCharge = 0;
      }
    }
    if (hasIt && input.passPressed) {
      // Click: pass toward the click; X: pass upfield to the best lane.
      if (input.mouse.clickedAt > 0 && performance.now() - input.mouse.clickedAt < 400) {
        this.pass(p, input.mouse.x, input.mouse.y);
      } else {
        this.pass(p, p.x + (p.team === 'home' ? 300 : -300), p.y);
      }
      input.consumeClick();
    }
    // Auto-switch control to the nearest player when we lose the ball.
    if (!carrier || carrier.team !== 'home') this.switchControl();
  }

  updateAI(dt, carrier) {
    const ball = this.ball.body;
    for (const p of this.allPlayers()) {
      if (p.controlled) continue;
      const myTeam = p.team;
      const isCarrier = carrier === p;
      const foeGoalX = attackGoalX(myTeam);
      const myGoalX = ownGoalX(myTeam);

      if (p.role === 'GK') {
        // Stay on the line, shuffle with the ball, dive out for close shots.
        const lineX = myTeam === 'home' ? PITCH.x + 26 : PITCH.x + PITCH.w - 26;
        const cy = PITCH.y + PITCH.h / 2;
        const guardY = clamp(cy + (ball.y - cy) * 0.42, cy - PITCH.goalHalf - 12, cy + PITCH.goalHalf + 12);
        const ballNear = dist(ball.x, ball.y, myGoalX, cy) < 210 && Math.hypot(ball.vx, ball.vy) > 120;
        if (ballNear && p.kickCooldown <= 0) {
          p.steerToward(ball.x, ball.y, dt, 1.15);
          if (dist(p.x, p.y, ball.x, ball.y) < TUNE.playerRadius + TUNE.ballRadius + 6) {
            // Parry! Punch the ball upfield, away from goal.
            this.ball.kick((PITCH.x + PITCH.w / 2 - p.x) * 0.8, (Math.random() - 0.5) * 300, 460, myTeam);
            p.kickCooldown = 0.8;
            this.sound.kick(0.7);
          }
        } else {
          p.steerToward(lineX, guardY, dt, 0.9);
        }
        continue;
      }

      if (isCarrier) {
        // Dribble toward goal, shoot when close, pass when pressed.
        const dGoal = distToGoal(p, myTeam);
        const pressed = this.nearestOpponentDist(p) < 52;
        if (dGoal < 250 && Math.random() < dt * 2.2) {
          this.shoot(p, 0.55 + Math.random() * 0.45);
        } else if (pressed && Math.random() < dt * 1.4) {
          this.pass(p, p.x + (myTeam === 'home' ? 260 : -260), ball.y + (Math.random() - 0.5) * 160);
        } else {
          const gx = foeGoalX;
          const cy = PITCH.y + PITCH.h / 2;
          const laneY = clamp(ball.y + (cy - ball.y) * 0.12, PITCH.y + 30, PITCH.y + PITCH.h - 30);
          p.steerToward(gx + (myTeam === 'home' ? -40 : 40), laneY, dt, 0.95);
        }
        continue;
      }

      // Off the ball: chase it if I'm the closest, otherwise hold shape / make a run.
      const closest = this.nearestToBall(myTeam);
      const theirCarrier = carrier && carrier.team !== myTeam;
      if (closest === p && (theirCarrier || !carrier)) {
        p.steerToward(ball.x, ball.y, dt, 1.0);
      } else if (carrier && carrier.team === myTeam) {
        // Support run: push upfield into space when a teammate has it.
        const a = p.anchorPoint(ball);
        const push = myTeam === 'home' ? 60 : -60;
        p.steerToward(a.x + push, a.y, dt, 0.8);
      } else {
        const a = p.anchorPoint(ball);
        p.steerToward(a.x, a.y, dt, 0.75);
      }
    }
  }

}
