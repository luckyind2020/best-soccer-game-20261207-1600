// Stadium Strikers — everything drawn: stands and crowd, the striped pitch, goals,
// players with kits and numbers, the ball, confetti, and the title / pause / full-time screens.

import { PITCH, TEAMS, TUNE, VIEW } from './config.js';

const STRIPES = 12;

/** Pre-generated crowd: fixed seats with shirt colours and a jump phase each. */
export function makeCrowd(count = 900) {
  const fans = [];
  const palette = ['#ff5a3c', '#2f7bff', '#ffd23e', '#ffffff', '#7CFC9A', '#ff8fd1', '#9fd0ff', '#ffb347'];
  for (let i = 0; i < count; i++) {
    const top = Math.random() < 0.5;
    fans.push({
      x: 20 + Math.random() * (VIEW.w - 40),
      y: top ? 8 + Math.random() * 44 : VIEW.h - 56 + Math.random() * 44,
      c: palette[(Math.random() * palette.length) | 0],
      ph: Math.random() * Math.PI * 2,
      r: 2.2 + Math.random() * 1.8,
    });
  }
  return fans;
}

export function drawStands(ctx, fans, excitement, time) {
  // Stand banks: dark tiers with rows of fans who bounce when excitement is high.
  for (const band of [{ y: 0, h: 62 }, { y: VIEW.h - 62, h: 62 }]) {
    const g = ctx.createLinearGradient(0, band.y, 0, band.y + band.h);
    g.addColorStop(0, '#22303f');
    g.addColorStop(1, '#141d27');
    ctx.fillStyle = g;
    ctx.fillRect(0, band.y, VIEW.w, band.h);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let r = 1; r < 4; r++) ctx.fillRect(0, band.y + r * 15, VIEW.w, 1);
  }
  for (const f of fans) {
    const jump = excitement > 0 ? Math.abs(Math.sin(time * 9 + f.ph)) * 7 * excitement : 0;
    ctx.fillStyle = f.c;
    ctx.beginPath();
    ctx.arc(f.x, f.y - jump, f.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Floodlight glow in the corners.
  ctx.fillStyle = 'rgba(255,255,220,0.10)';
  ctx.beginPath(); ctx.ellipse(70, 20, 90, 26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(VIEW.w - 70, 20, 90, 26, 0, 0, Math.PI * 2); ctx.fill();
  // Floodlight cones washing down onto the pitch.
  for (const fx of [70, VIEW.w - 70]) {
    const cone = ctx.createLinearGradient(fx, 0, VIEW.w / 2, VIEW.h);
    cone.addColorStop(0, 'rgba(255,252,210,0.13)');
    cone.addColorStop(1, 'rgba(255,252,210,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(fx - 26, 0); ctx.lineTo(fx + 26, 0);
    ctx.lineTo(VIEW.w / 2 + (fx < VIEW.w / 2 ? 260 : -260), VIEW.h);
    ctx.lineTo(VIEW.w / 2 + (fx < VIEW.w / 2 ? -80 : 80), VIEW.h);
    ctx.closePath(); ctx.fill();
  }
  drawAdBoards(ctx, time);
}

const ADS = ['EMBER CUP', 'DERBY DAY', 'NORTHWIND AIR', 'STRIKERS', 'EMBER CITY FC', 'FLOODLIGHTS'];
/** LED advertising hoardings between the stands and the pitch, scrolling slowly. */
export function drawAdBoards(ctx, time) {
  for (const y of [62, VIEW.h - 88]) {
    ctx.fillStyle = '#0d2136';
    ctx.fillRect(0, y, VIEW.w, 26);
    ctx.font = '900 16px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = 214;
    const off = -((time * 26) % w);
    for (let x = off - w; x < VIEW.w + w; x += w) {
      const i = Math.abs(Math.round((x - off) / w)) % ADS.length;
      ctx.fillStyle = i % 2 ? '#ffd23e' : '#9fd0ff';
      ctx.fillText(ADS[i], x + w / 2, y + 14);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(x, y + 3, 2, 20);
    }
  }
}

export function drawPitch(ctx) {
  // Mowed stripes.
  const sw = PITCH.w / STRIPES;
  for (let i = 0; i < STRIPES; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#35a24e' : '#2e9445';
    ctx.fillRect(PITCH.x + i * sw, PITCH.y, sw + 1, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = PITCH.lineWidth;
  const { x, y, w, h } = PITCH;
  const cx = x + w / 2, cy = y + h / 2;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx, y + h); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 74, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
  // Penalty boxes, six-yard boxes and corner arcs, both ends.
  for (const s of [1, -1]) {
    const bx = s === 1 ? x : x + w;
    const dir = s === 1 ? 1 : -1;
    ctx.strokeRect(s === 1 ? x : x + w - 150, cy - 130, 150, 260);
    ctx.strokeRect(s === 1 ? x : x + w - 62, cy - 78, 62, 156);
    ctx.beginPath(); ctx.arc(s === 1 ? x + 104 : x + w - 104, cy, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s === 1 ? x + 150 : x + w - 150, cy, 58, s === 1 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, s === 1 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2); ctx.stroke();
  }
  for (const [cxp, cyp] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
    ctx.beginPath(); ctx.arc(cxp, cyp, 12, 0, Math.PI * 2); ctx.stroke();
  }
}

export function drawGoals(ctx) {
  const cy = PITCH.y + PITCH.h / 2;
  const gh = PITCH.goalHalf;
  for (const s of [0, 1]) {
    const gx = s === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = s === 0 ? -1 : 1;
    // Net: translucent white mesh behind the line.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(s === 0 ? gx - PITCH.goalDepth : gx, cy - gh, PITCH.goalDepth, gh * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(gx + dir * (i * PITCH.goalDepth / 4), cy - gh); ctx.lineTo(gx + dir * (i * PITCH.goalDepth / 4), cy + gh); ctx.stroke();
    }
    for (let i = 1; i < 6; i++) {
      ctx.beginPath(); ctx.moveTo(s === 0 ? gx - PITCH.goalDepth : gx, cy - gh + i * (gh * 2 / 6)); ctx.lineTo(s === 0 ? gx : gx + PITCH.goalDepth, cy - gh + i * (gh * 2 / 6)); ctx.stroke();
    }
    // Posts and crossbar: thick white, so the mouth reads at a glance.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(gx, cy - gh); ctx.lineTo(gx, cy + gh); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(gx, cy - gh); ctx.lineTo(gx + dir * PITCH.goalDepth, cy - gh); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(gx, cy + gh); ctx.lineTo(gx + dir * PITCH.goalDepth, cy + gh); ctx.stroke();
  }
}

export function drawPlayer(ctx, p, time) {
  const team = TEAMS[p.team];
  const speed = Math.hypot(p.vx, p.vy);
  const running = speed > 30;
  const bob = running ? Math.sin(time * 14 + p.num * 1.7) * 1.5 : 0;
  const facing = speed > 12 ? Math.atan2(p.vy, p.vx) : (p.team === 'home' ? 0 : Math.PI);
  const sliding = p.slideT > 0;
  // Shadow (stretches out during a slide tackle).
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + TUNE.playerRadius - 2, sliding ? 22 : 13, 5, sliding ? facing : 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs: two boots pumping opposite each other while running, stretched in a slide.
  const stride = running ? Math.sin(time * 15 + p.num * 1.7) * 7 : 0;
  ctx.strokeStyle = team.socks;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  for (const s of [1, -1]) {
    const hipX = p.x + Math.cos(facing + Math.PI / 2) * 5 * s;
    const hipY = p.y + Math.sin(facing + Math.PI / 2) * 5 * s + 6;
    const reach = sliding ? 20 : 11 + stride * s;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(hipX + Math.cos(facing) * reach, hipY + Math.sin(facing) * reach * 0.55 + 4);
    ctx.stroke();
  }
  // Body: striped kit circle with trim ring and shirt number.
  ctx.save();
  ctx.beginPath(); ctx.arc(p.x, p.y + bob * 0.3, TUNE.playerRadius, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = team.kit;
  ctx.fillRect(p.x - TUNE.playerRadius, p.y - TUNE.playerRadius, TUNE.playerRadius * 2, TUNE.playerRadius * 2);
  ctx.fillStyle = p.team === 'home' ? 'rgba(255,210,62,0.85)' : 'rgba(255,255,255,0.8)';
  for (let i = -1; i <= 1; i++) ctx.fillRect(p.x + i * 10 - 2.5, p.y - TUNE.playerRadius, 5, TUNE.playerRadius * 2);
  // Arms swinging at the sides.
  ctx.strokeStyle = p.skin;
  ctx.lineWidth = 4;
  for (const s of [1, -1]) {
    const swing = running ? Math.sin(time * 15 + p.num * 1.7) * 5 * -s : 0;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(facing + Math.PI / 2) * 13 * s, p.y + Math.sin(facing + Math.PI / 2) * 13 * s);
    ctx.lineTo(p.x + Math.cos(facing + Math.PI / 2) * 17 * s + Math.cos(facing) * swing,
               p.y + Math.sin(facing + Math.PI / 2) * 17 * s + 6);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(p.x, p.y + bob * 0.3, TUNE.playerRadius, 0, Math.PI * 2); ctx.stroke();
  // Head: skin circle with hair cap, offset toward facing.
  const hx = p.x + Math.cos(facing) * 3, hy = p.y + bob * 0.3 - 4 + Math.sin(facing) * 2;
  ctx.fillStyle = p.skin;
  ctx.beginPath(); ctx.arc(hx, hy, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = p.hair;
  ctx.beginPath(); ctx.arc(hx, hy - 1.5, 6.5, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + bob * 0.3 + 8);
  // Name tag under the player.
  ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText(p.name, p.x, p.y + TUNE.playerRadius + 11);
  // Controlled-player ring + direction tick, so you always find your man.
  if (p.controlled) {
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, TUNE.playerRadius + 6 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.moveTo(p.x, p.y - TUNE.playerRadius - 14); ctx.lineTo(p.x - 6, p.y - TUNE.playerRadius - 24); ctx.lineTo(p.x + 6, p.y - TUNE.playerRadius - 24); ctx.closePath(); ctx.fill();
  }
  // Ball carrier: a thin white ring so possession reads at a glance.
  if (p.hasBall) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, TUNE.playerRadius + 3, 0, Math.PI * 2); ctx.stroke();
  }
  // Stamina bar under the controlled player.
  if (p.controlled && p.stamina < 99) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(p.x - 16, p.y + TUNE.playerRadius + 20, 32, 5);
    ctx.fillStyle = p.stamina > 30 ? '#7CFC9A' : '#ff8a5c';
    ctx.fillRect(p.x - 15, p.y + TUNE.playerRadius + 21, 30 * (p.stamina / 100), 3);
  }
}

export function drawBall(ctx, ball, time) {
  const b = ball.body;
  // Shadow shrinks as the ball rises: real height for lobs/crosses, plus a
  // little lift after a hard shot.
  const speed = Math.hypot(b.vx, b.vy);
  const lift = Math.min(52, (ball.z || 0) * 0.55 + Math.min(8, speed / 110));
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(b.x, b.y + TUNE.ballRadius + 2, Math.max(2.5, 9 - lift * 0.16), 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(b.x, b.y - lift, TUNE.ballRadius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Spinning pentagon patches so the ball reads at speed.
  ctx.fillStyle = '#1c1c1c';
  const a = ball.spin;
  for (let i = 0; i < 3; i++) {
    const ang = a + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(ang) * 4.5, b.y - lift + Math.sin(ang) * 4.5, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#1c1c1c';
  ctx.beginPath(); ctx.arc(b.x, b.y - lift, 2, 0, Math.PI * 2); ctx.fill();
  // Shot trail when the ball is flying.
  if (speed > 420) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x - (b.vx / speed) * 26, b.y - lift - (b.vy / speed) * 26);
    ctx.lineTo(b.x, b.y - lift);
    ctx.stroke();
  }
}

export function drawParticles(ctx, particles) {
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.c;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

export function drawShotMeter(ctx, x, y, charge) {
  if (charge <= 0.02) return;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 26, y - 34, 52, 8);
  ctx.fillStyle = charge > 0.75 ? '#ff5a3c' : '#ffd23e';
  ctx.fillRect(x - 25, y - 33, 50 * charge, 6);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('POWER', x, y - 38);
}

export function drawPassArrow(ctx, from, to) {
  ctx.strokeStyle = 'rgba(255,210,62,0.9)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 6]);
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke();
  ctx.setLineDash([]);
}

/** Team crest: a shield with a flame (Ember City) or wind swirl (Northwind). */
export function drawCrest(ctx, team, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, -s * 0.55);
  ctx.lineTo(s * 0.5, -s * 0.55);
  ctx.lineTo(s * 0.5, s * 0.1);
  ctx.quadraticCurveTo(s * 0.5, s * 0.55, 0, s * 0.72);
  ctx.quadraticCurveTo(-s * 0.5, s * 0.55, -s * 0.5, s * 0.1);
  ctx.closePath();
  ctx.fillStyle = team.kit;
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = Math.max(2, s * 0.07);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  if (team.crest === 'flame') {
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.38);
    ctx.quadraticCurveTo(s * 0.3, -s * 0.05, s * 0.18, s * 0.22);
    ctx.quadraticCurveTo(s * 0.08, s * 0.42, 0, s * 0.42);
    ctx.quadraticCurveTo(-s * 0.2, s * 0.4, -s * 0.16, s * 0.1);
    ctx.quadraticCurveTo(-s * 0.12, -s * 0.12, 0, -s * 0.38);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, s * 0.09);
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-s * 0.3, -s * 0.22 + i * s * 0.24);
      ctx.quadraticCurveTo(0, -s * 0.34 + i * s * 0.24, s * 0.28, -s * 0.2 + i * s * 0.24);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Broadcast lower-third: possession split, momentum bar, commentary ticker. */
export function drawBroadcast(ctx, match) {
  const total = match.stats.possession.home + match.stats.possession.away;
  const homePct = total > 1 ? Math.round((match.stats.possession.home / total) * 100) : 50;
  const x = VIEW.w / 2 - 330, y = VIEW.h - 58, w = 660;
  ctx.fillStyle = 'rgba(5,18,10,0.82)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 46, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Possession bar.
  ctx.fillStyle = TEAMS.home.kit;
  ctx.fillRect(x + 14, y + 8, (w - 28) * (homePct / 100), 7);
  ctx.fillStyle = TEAMS.away.kit;
  ctx.fillRect(x + 14 + (w - 28) * (homePct / 100), y + 8, (w - 28) * (1 - homePct / 100), 7);
  ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(`EMBER ${homePct}%`, x + 14, y + 24);
  ctx.textAlign = 'right';
  ctx.fillText(`${100 - homePct}% NORTHWIND`, x + w - 14, y + 24);
  // Momentum needle.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(VIEW.w / 2 - 60, y + 21, 120, 3);
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.arc(VIEW.w / 2 + match.momentum * 58, y + 22.5, 5, 0, Math.PI * 2); ctx.fill();
  // Commentary ticker.
  ctx.textAlign = 'center';
  ctx.font = 'italic 600 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#d7e8db';
  ctx.fillText(match.commentary, VIEW.w / 2, y + 38);
}

/** Radar minimap: every player and the ball, bottom-left. */
export function drawMinimap(ctx, match) {
  const w = 196, h = 92, x = 16, y = VIEW.h - h - 12;
  ctx.fillStyle = 'rgba(8,32,18,0.85)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
  ctx.beginPath(); ctx.moveTo(x + w / 2, y + 6); ctx.lineTo(x + w / 2, y + h - 6); ctx.stroke();
  const px = (gx) => x + 6 + ((gx - PITCH.x) / PITCH.w) * (w - 12);
  const py = (gy) => y + 6 + ((gy - PITCH.y) / PITCH.h) * (h - 12);
  for (const p of match.allPlayers()) {
    ctx.fillStyle = TEAMS[p.team].kit;
    ctx.beginPath(); ctx.arc(px(p.x), py(p.y), p.controlled ? 4 : 3, 0, Math.PI * 2); ctx.fill();
    if (p.controlled) { ctx.strokeStyle = '#ffd23e'; ctx.stroke(); }
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px(match.ball.body.x), py(match.ball.body.y), 3, 0, Math.PI * 2); ctx.fill();
}
