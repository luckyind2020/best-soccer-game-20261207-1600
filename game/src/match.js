// Stadium Strikers — the match: state machine, AI decisions, shooting/passing,
// tackles, goals, the clock, and the crowd's reaction. This is the game's brain.

import { MATCH_SECONDS, PITCH, TEAMS, TUNE, GOAL_FREEZE_MS, DIFFICULTY, CUP_ROUNDS } from './config.js';
import { Ball, clamp, dist, norm } from './physics.js';
import { buildSquads, attackGoalX, ownGoalX, distToGoal } from './ai.js';

export const PHASE = {
  TITLE: 'title', COUNTDOWN: 'countdown', PLAY: 'play',
  GOAL: 'goal', FULLTIME: 'fulltime', PAUSED: 'paused', SETPIECE: 'setpiece',
};

// Broadcast commentary ticker lines, rotated by match events.
const LINES = {
  kickoff: ['And we are under way in the Ember City derby!', 'The derby crackles into life under the floodlights.'],
  chance: ['What a chance that was!', 'The crowd rises — inches away!', 'So close! The away end holds its breath.'],
  post: ['OFF THE POST! The woodwork saves them!', 'Clang! It rattles the upright!'],
  tackle: ['Crunching challenge — the derby way!', 'Won back with a superb slide tackle!'],
  foul: ['The referee blows — free kick, no doubt about it.', 'Late and from behind. Free kick.'],
  corner: ['Corner kick — bodies pile into the box.', 'It is a corner. The big men come up.'],
  save: ['What a save! The keeper stands tall!', 'Parried away! Brilliant goalkeeping!'],
  through: ['Threaded through the lines — beautiful!', 'The through ball splits the defence!'],
  goal: ['GOAL! The derby explodes!', 'It is in! Scenes in the stands!'],
  fulltime: ['Full time in the Ember City derby.'],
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
    this.controlled = this.squads.home[5]; // Milo, the home striker, starts on the ball
    this.controlled.controlled = true;
    this.shotCharge = 0;
    this.shotCharging = false;
    this.passTarget = null;
    this.passArrowAt = 0;
    this.lastScorer = null;
    this.kickoffTeam = 'home';
    // v2: difficulty + cup mode, live stats, commentary, juice.
    this.difficulty = 'pro';
    this.cupMode = false;
    this.cupRound = 0;          // index into CUP_ROUNDS
    this.cupWon = false;
    this.stats = this.freshStats();
    this.commentary = 'Welcome to the Ember City derby.';
    this.commentaryAt = 0;
    this.shake = 0;             // screen-shake magnitude, decays
    this.slowmo = 0;            // seconds of goal slow-motion remaining
    this.momentum = 0;          // -1 (Northwind) .. +1 (Ember City), for the HUD bar
    this.setPiece = null;       // pending throw/corner/goalkick/freekick info
    this.lastTouchPlayer = null;
    this.assistPlayer = null;
    this.resetPositions();
  }

  freshStats() {
    return {
      shots: { home: 0, away: 0 }, onTarget: { home: 0, away: 0 },
      passes: { home: 0, away: 0 }, tackles: { home: 0, away: 0 },
      fouls: { home: 0, away: 0 }, corners: { home: 0, away: 0 },
      possession: { home: 0, away: 0 },
    };
  }

  get diff() { return DIFFICULTY[this.cupMode ? CUP_ROUNDS[this.cupRound].diff : this.difficulty]; }
  get modeLabel() {
    return this.cupMode ? `EMBER CUP · ${CUP_ROUNDS[this.cupRound].label}` : `DERBY · ${this.diff.label}`;
  }

  say(kind) {
    const pool = LINES[kind] || [];
    if (!pool.length) return;
    this.commentary = pool[(Math.random() * pool.length) | 0];
    this.commentaryAt = this.time;
  }

  allPlayers() { return [...this.squads.home, ...this.squads.away]; }

  resetPositions() {
    for (const p of this.allPlayers()) p.resetToAnchor();
    this.ball.reset();
    // Kickoff: the ball at the centre with the kickoff team's striker beside it.
    const kicker = this.kickoffTeam === 'home' ? this.squads.home[5] : this.squads.away[5];
    kicker.x = PITCH.x + PITCH.w / 2 + (this.kickoffTeam === 'home' ? -22 : 22);
    kicker.y = PITCH.y + PITCH.h / 2 + 12;
    this.ball.body.x = PITCH.x + PITCH.w / 2;
    this.ball.body.y = PITCH.y + PITCH.h / 2;
  }

  startMatch() {
    this.score = { home: 0, away: 0 };
    this.clock = MATCH_SECONDS;
    this.kickoffTeam = 'home';
    this.stats = this.freshStats();
    this.momentum = 0;
    this.cupWon = false;
    for (const p of this.allPlayers()) { p.goals = 0; p.stamina = TUNE.staminaMax; }
    this.resetPositions();
    this.setPhase(PHASE.COUNTDOWN);
    this.banner = this.cupMode ? CUP_ROUNDS[this.cupRound].label : 'KICK OFF!';
    this.bannerSmall = false;
    this.say('kickoff');
    this.sound.whistle('short');
  }

  /** Title-screen choices: 1/2/3 difficulty, C toggles Ember Cup mode. */
  menuKey(code) {
    if (this.phase !== PHASE.TITLE && this.phase !== PHASE.FULLTIME) return;
    if (code === 'Digit1') this.difficulty = 'amateur';
    else if (code === 'Digit2') this.difficulty = 'pro';
    else if (code === 'Digit3') this.difficulty = 'legend';
    else if (code === 'KeyC') { this.cupMode = !this.cupMode; this.cupRound = 0; }
    this.sound.click();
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
    if (this.ball.z > 26) return;             // lofted ball still in the air
    for (const p of this.allPlayers()) {
      if (p.kickCooldown > 0) continue;
      if (dist(p.x, p.y, b.x, b.y) < TUNE.playerRadius + TUNE.ballRadius + 2) {
        for (const q of this.allPlayers()) q.hasBall = false;
        p.hasBall = true;
        this.ball.lastTouch = p.team;
        this.lastTouchPlayer = p;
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
    this.ball.kick(gx - p.x, aimY - p.y, power, p.team, power01 > 0.85 ? 120 : 0);
    p.hasBall = false;
    p.kickCooldown = 0.5;
    this.stats.shots[p.team] += 1;
    if (Math.abs(aimY - cy) < PITCH.goalHalf) this.stats.onTarget[p.team] += 1;
    this.lastTouchPlayer = p;
    this.momentum = clamp(this.momentum + (p.team === 'home' ? 0.18 : -0.18), -1, 1);
    this.sound.kick(0.6 + 0.4 * power01);
  }

  /** Q: through ball — played into space ahead of the best forward runner. */
  throughBall(p) {
    let best = null, bestScore = -Infinity;
    for (const q of this.squads[p.team]) {
      if (q === p || q.role === 'GK') continue;
      const ahead = p.team === 'home' ? q.x - p.x : p.x - q.x;
      const score = ahead + (q.role === 'FW' ? 90 : 0) - Math.abs(q.y - p.y) * 0.35;
      if (score > bestScore) { bestScore = score; best = q; }
    }
    if (!best) return;
    const leadX = best.x + (p.team === 'home' ? 150 : -150);
    this.ball.kick(leadX - p.x, best.y - p.y, TUNE.throughPower, p.team);
    p.hasBall = false;
    p.kickCooldown = 0.35;
    this.assistPlayer = p;
    this.lastTouchPlayer = p;
    this.stats.passes[p.team] += 1;
    this.passTarget = best;
    this.passArrowAt = this.time;
    this.say('through');
    this.sound.kick(0.55);
  }

  /** E: lofted cross / switch of play to the far-side teammate. Ball flies. */
  lob(p) {
    let best = null, bestScore = -Infinity;
    for (const q of this.squads[p.team]) {
      if (q === p || q.role === 'GK') continue;
      const score = Math.abs(q.y - p.y) + (p.team === 'home' ? q.x - p.x : p.x - q.x) * 0.4;
      if (score > bestScore) { bestScore = score; best = q; }
    }
    if (!best) return;
    this.ball.kick(best.x - p.x, best.y - p.y, TUNE.lobPower, p.team, 330);
    p.hasBall = false;
    p.kickCooldown = 0.4;
    this.assistPlayer = p;
    this.lastTouchPlayer = p;
    this.stats.passes[p.team] += 1;
    this.passTarget = best;
    this.passArrowAt = this.time;
    this.sound.kick(0.65);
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
    this.assistPlayer = p;
    this.lastTouchPlayer = p;
    this.stats.passes[p.team] += 1;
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

  /** A defender within range steals a slow ball: tackle. Northwind's bite
   *  scales with difficulty; your AI teammates tackle at the base rate. */
  tryTackles(dt) {
    const carrier = this.ballCarrier();
    if (!carrier) return;
    const foes = carrier.team === 'home' ? this.squads.away : this.squads.home;
    for (const f of foes) {
      if (f.kickCooldown > 0 || f.controlled) continue;
      const range = TUNE.tackleRange * (f.team === 'away' ? this.diff.tackle : 1);
      if (dist(f.x, f.y, carrier.x, carrier.y) < range) {
        // The tackler pokes the ball loose; it pops free in a random direction.
        const a = Math.random() * Math.PI * 2;
        this.ball.kick(Math.cos(a), Math.sin(a), 240, f.team);
        carrier.hasBall = false;
        f.kickCooldown = 0.6;
        carrier.kickCooldown = 0.4;
        this.stats.tackles[f.team] += 1;
        this.lastTouchPlayer = f;
        this.sound.kick(0.35);
        if (f.team === 'home') this.switchControlTo(f);
        return;
      }
    }
  }

  /** F: your slide tackle — a lunge that wins the ball cleanly from the front,
   *  but a mistimed one from behind is a foul and a free kick against you. */
  slideTackle(p) {
    if (p.slideCd > 0) return;
    const carrier = this.ballCarrier();
    p.slideCd = TUNE.slideCooldown;
    p.slideT = 0.38;
    const dir = carrier && carrier.team !== p.team
      ? norm(carrier.x - p.x, carrier.y - p.y)
      : norm(p.vx || 1, p.vy);
    p.vx = dir.x * 460;
    p.vy = dir.y * 460;
    this.sound.tackle();
    if (!carrier || carrier.team === p.team) return;
    const d = dist(p.x, p.y, carrier.x, carrier.y);
    if (d > TUNE.slideRange + 26) return; // lunged at thin air
    const fromBehind = (carrier.x - p.x) * (carrier.team === 'home' ? 1 : -1) < -6;
    if (fromBehind && Math.random() < TUNE.foulChance) {
      this.stats.fouls[p.team] += 1;
      this.say('foul');
      this.startSetPiece({ type: 'freekick', team: carrier.team, x: carrier.x, y: carrier.y });
      return;
    }
    carrier.hasBall = false;
    carrier.kickCooldown = 0.55;
    p.hasBall = true;
    this.ball.lastTouch = p.team;
    this.lastTouchPlayer = p;
    this.stats.tackles[p.team] += 1;
    this.momentum = clamp(this.momentum + 0.12, -1, 1);
    this.say('tackle');
    this.excitement = Math.min(1, this.excitement + 0.35);
  }

  /** Throw-in / corner / goal-kick / free kick: brief pause, ball placed,
   *  nearest player of the awarded team takes it. Play restarts cleanly. */
  startSetPiece(out) {
    const cy = PITCH.y + PITCH.h / 2;
    let bx = PITCH.x + PITCH.w / 2, by = cy, label = '';
    if (out.type === 'throw') {
      bx = out.x; by = out.top ? PITCH.y + 16 : PITCH.y + PITCH.h - 16;
      label = `THROW-IN · ${TEAMS[out.team].short}`;
    } else if (out.type === 'corner') {
      bx = out.leftGoal ? PITCH.x + 18 : PITCH.x + PITCH.w - 18;
      by = out.y < cy ? PITCH.y + 18 : PITCH.y + PITCH.h - 18;
      label = `CORNER · ${TEAMS[out.team].short}`;
      this.stats.corners[out.team] += 1;
      this.say('corner');
    } else if (out.type === 'goalkick') {
      bx = out.leftGoal ? PITCH.x + 70 : PITCH.x + PITCH.w - 70;
      by = cy;
      label = `GOAL KICK · ${TEAMS[out.team].short}`;
    } else if (out.type === 'freekick') {
      bx = clamp(out.x, PITCH.x + 40, PITCH.x + PITCH.w - 40);
      by = clamp(out.y, PITCH.y + 40, PITCH.y + PITCH.h - 40);
      label = `FREE KICK · ${TEAMS[out.team].short}`;
    }
    for (const q of this.allPlayers()) q.hasBall = false;
    this.ball.body.x = bx; this.ball.body.y = by;
    this.ball.body.vx = 0; this.ball.body.vy = 0;
    this.ball.z = 0; this.ball.vz = 0;
    this.ball.lastTouch = out.team;
    // The taker jogs to the ball; everyone else resets toward shape.
    let taker = null, bestD = Infinity;
    for (const q of this.squads[out.team]) {
      if (q.role === 'GK' && out.type !== 'goalkick') continue;
      const d = dist(q.x, q.y, bx, by);
      if (d < bestD) { bestD = d; taker = q; }
    }
    if (taker) { taker.x = bx + (out.team === 'home' ? -20 : 20); taker.y = by; taker.hasBall = true; taker.kickCooldown = 0; this.lastTouchPlayer = taker; }
    this.setPiece = out;
    this.banner = label;
    this.bannerSmall = true;
    this.setPhase(PHASE.SETPIECE);
    this.sound.whistle('short');
  }

  onGoal(team) {
    this.score[team] += 1;
    this.lastScorer = team;
    const scorer = this.lastTouchPlayer && this.lastTouchPlayer.team === team ? this.lastTouchPlayer : null;
    if (scorer) scorer.goals += 1;
    this.scorerName = scorer ? `${scorer.name} #${scorer.num}` : TEAMS[team].name;
    this.banner = `GOAL! ${this.scorerName.toUpperCase()}`;
    this.bannerSmall = false;
    this.setPhase(PHASE.GOAL);
    this.excitement = 1;
    this.shake = team === 'home' ? 9 : 5;
    this.slowmo = 0.9;
    this.momentum = clamp(this.momentum + (team === 'home' ? 0.45 : -0.45), -1, 1);
    this.say('goal');
    if (team === 'home') this.sound.chant();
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
    this.say('fulltime');
    if (this.cupMode && home > away) {
      if (this.cupRound >= CUP_ROUNDS.length - 1) this.cupWon = true;
      else this.cupRound += 1; // next match is the next cup round
    } else if (this.cupMode && home <= away) {
      this.cupRound = 0; // knocked out: the cup run restarts
    }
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
    this.shake = Math.max(0, this.shake - dt * 26);
    this.momentum *= Math.pow(0.94, dt);

    if (this.phase === PHASE.TITLE) { this.idleDrift(dt); return; }
    if (this.phase === PHASE.SETPIECE) {
      this.idleDrift(dt);
      if (this.time - this.phaseAt > TUNE.setPiecePause) {
        this.banner = '';
        this.setPiece = null;
        this.setPhase(PHASE.PLAY);
      }
      return;
    }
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
    if (carrier) {
      this.stats.possession[carrier.team] += dt;
      this.momentum = clamp(this.momentum + (carrier.team === 'home' ? dt * 0.03 : -dt * 0.03), -1, 1);
    }
    this.updateControlled(dt, input, carrier);
    this.updateAI(dt, carrier);
    this.tryTackles(dt);
    this.resolvePossession();
    const goal = this.ball.step(dt);
    if (this.ball.postPing) { this.sound.post(); this.say('post'); this.shake = Math.max(this.shake, 3); }
    if (goal === 'home' || goal === 'away') { this.onGoal(goal); return; }
    if (goal === 'out' && this.ball.out) { this.startSetPiece(this.ball.out); return; }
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
    if (hasIt && input.throughPressed) this.throughBall(p);
    if (hasIt && input.lobPressed) this.lob(p);
    if (!hasIt && input.slidePressed) this.slideTackle(p);
    // Auto-switch control to the nearest player when we lose the ball.
    if (!carrier || carrier.team !== 'home') this.switchControl();
  }

  updateAI(dt, carrier) {
    const ball = this.ball.body;
    for (const p of this.allPlayers()) {
      // Northwind's pace scales with difficulty; your teammates stay constant.
      p.speed = p.baseSpeed * (p.team === 'away' ? (p.role === 'GK' ? this.diff.gk : this.diff.aiSpeed) : 1);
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
            const speed = Math.hypot(ball.vx, ball.vy);
            if (speed < 430 && this.ball.z < 20) {
              // Caught cleanly! Distribute quickly to a wide teammate.
              this.say('save');
              const wide = this.squads[myTeam].filter((q) => q.role !== 'GK')
                .sort((a, b) => Math.abs(b.y - cy) - Math.abs(a.y - cy))[0];
              this.ball.kick(wide.x - p.x, wide.y - p.y, 540, myTeam, 260);
              this.assistPlayer = p;
            } else {
              // Parry! Punch the ball upfield, away from goal.
              this.say('save');
              this.ball.kick((PITCH.x + PITCH.w / 2 - p.x) * 0.8, (Math.random() - 0.5) * 300, 460, myTeam);
            }
            this.lastTouchPlayer = p;
            p.kickCooldown = 0.8;
            this.sound.kick(0.7);
            this.excitement = Math.min(1, this.excitement + 0.3);
          }
        } else {
          p.steerToward(lineX, guardY, dt, 0.9);
        }
        continue;
      }

      if (isCarrier) {
        // Dribble toward goal, shoot when close, pass when pressed. Northwind
        // shoots earlier and threads through balls on higher difficulties;
        // both teams counter-attack at pace after a turnover.
        const dGoal = distToGoal(p, myTeam);
        const pressed = this.nearestOpponentDist(p) < 52;
        const shootRange = myTeam === 'away' ? 250 * this.diff.shoot : 250;
        if (dGoal < shootRange && Math.random() < dt * 2.2) {
          this.shoot(p, 0.55 + Math.random() * 0.45);
        } else if (pressed && Math.random() < dt * 1.4) {
          if (Math.random() < 0.3) this.throughBall(p);
          else this.pass(p, p.x + (myTeam === 'home' ? 260 : -260), ball.y + (Math.random() - 0.5) * 160);
        } else if (Math.random() < dt * 0.22 && dGoal > 420) {
          this.lob(p); // switch the play to the far wing
        } else {
          const gx = foeGoalX;
          const cy = PITCH.y + PITCH.h / 2;
          const laneY = clamp(ball.y + (cy - ball.y) * 0.12, PITCH.y + 30, PITCH.y + PITCH.h - 30);
          const counter = this.nearestOpponentDist(p) > 130 ? 1.12 : 0.95;
          p.steerToward(gx + (myTeam === 'home' ? -40 : 40), laneY, dt, counter);
        }
        continue;
      }

      // Off the ball: closest presses, second-closest cuts the passing lane /
      // marks goal-side, the rest hold shape or make support runs.
      const closest = this.nearestToBall(myTeam);
      const theirCarrier = carrier && carrier.team !== myTeam;
      const pressScale = myTeam === 'away' ? this.diff.press : 1;
      if (closest === p && (theirCarrier || !carrier)) {
        p.steerToward(ball.x, ball.y, dt, 1.0 * pressScale);
      } else if (theirCarrier && p.role !== 'FW') {
        // Mark the nearest opponent, standing goal-side of them.
        const foes = myTeam === 'home' ? this.squads.away : this.squads.home;
        let mark = null, markD = Infinity;
        for (const q of foes) {
          if (q.role === 'GK' || q === carrier) continue;
          const d = dist(p.x, p.y, q.x, q.y);
          if (d < markD) { markD = d; mark = q; }
        }
        if (mark && markD < 330) {
          const goalSide = myTeam === 'home' ? -34 : 34;
          p.steerToward(mark.x + goalSide, mark.y, dt, 0.88 * pressScale);
        } else {
          const a = p.anchorPoint(ball);
          p.steerToward(a.x, a.y, dt, 0.75);
        }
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
