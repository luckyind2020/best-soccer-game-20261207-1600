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
  const running = Math.hypot(p.vx, p.vy) > 30;
  const bob = running ? Math.sin(time * 14 + p.num * 1.7) * 1.5 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + TUNE.playerRadius - 2, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Body: kit circle with trim ring and shirt number.
  ctx.fillStyle = team.kit;
  ctx.beginPath(); ctx.arc(p.x, p.y + bob * 0.3, TUNE.playerRadius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + bob * 0.3 + 0.5);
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
  // Shadow grows smaller as the ball "rises" after a hard shot.
  const speed = Math.hypot(b.vx, b.vy);
  const lift = Math.min(10, speed / 90);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(b.x, b.y + TUNE.ballRadius + 2, 9 - lift * 0.4, 4, 0, 0, Math.PI * 2); ctx.fill();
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
