// Stadium Strikers — bootstrap: canvas, HUD wiring, the frame loop, screen overlays,
// and the ?shot= hooks the maker uses to stage real screenshots of each game state.

import { PITCH, TEAMS, VIEW, CROWD_COUNT } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { Match, PHASE } from './match.js';
import { makeCrowd, drawStands, drawPitch, drawGoals, drawPlayer, drawBall, drawParticles, drawShotMeter, drawPassArrow } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sound = new SoundBank();
const input = new Input(canvas);
const match = new Match(sound);
const fans = makeCrowd(CROWD_COUNT);

// Exposed for play-testing and for the screenshot staging script.
window.__match = match;
window.__sound = sound;

const el = (id) => document.getElementById(id);
const scoreHome = el('score-home');
const scoreAway = el('score-away');
const clockEl = el('clock');
const bannerEl = el('banner');
const btnPause = el('btn-pause');
const btnMute = el('btn-mute');
const btnRestart = el('btn-restart');

function fmtClock(sec) {
  const s = Math.ceil(sec);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function syncHud() {
  scoreHome.textContent = String(match.score.home);
  scoreAway.textContent = String(match.score.away);
  clockEl.textContent = fmtClock(match.clock);
  document.title = `Stadium Strikers — EMB ${match.score.home}:${match.score.away} NOR · ${fmtClock(match.clock)}`;
  if (match.banner) {
    bannerEl.textContent = match.banner;
    bannerEl.classList.remove('hidden');
    bannerEl.classList.toggle('small', match.bannerSmall);
  } else {
    bannerEl.classList.add('hidden');
  }
  btnPause.textContent = match.phase === PHASE.PAUSED ? '▶ Resume' : 'II Pause';
  btnMute.textContent = sound.muted ? 'Sound: Off' : 'Sound: On';
}

input.onPause = () => {
  if (match.phase === PHASE.TITLE || match.phase === PHASE.FULLTIME) return;
  match.pauseToggle();
  sound.click();
};
input.onRestart = () => { match.restart(); sound.click(); };
input.onMute = () => {
  sound.setMuted(!sound.muted);
  syncHud();
  sound.click();
};
input.onAnyKey = () => {
  sound.ensure();
  if (match.phase === PHASE.TITLE) match.startMatch();
  else if (match.phase === PHASE.FULLTIME) match.restart();
};
btnPause.addEventListener('click', () => input.onPause());
btnMute.addEventListener('click', () => input.onMute());
btnRestart.addEventListener('click', () => input.onRestart());
canvas.addEventListener('pointerdown', () => sound.ensure());

function drawTitleScreen() {
  ctx.fillStyle = 'rgba(4, 18, 9, 0.62)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 84px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  ctx.fillText('STADIUM STRIKERS', VIEW.w / 2, 250);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 30px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('EMBER CITY  vs  NORTHWIND  —  THE DERBY', VIEW.w / 2, 305);
  ctx.fillStyle = '#b9d8c2';
  ctx.font = '600 19px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('2-minute match  ·  First to the final whistle wins  ·  You are Ember City (red)', VIEW.w / 2, 348);
  const pulse = 0.65 + Math.sin(match.time * 3.2) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 26px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('CLICK OR PRESS ANY KEY TO KICK OFF', VIEW.w / 2, 420);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#d7e8db';
  ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('WASD / Arrows move  ·  Space shoot (hold to charge)  ·  Click / X pass  ·  Shift sprint  ·  P pause', VIEW.w / 2, 462);
  ctx.fillStyle = '#ffd23e';
  ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('No network. No ads. Just football.', VIEW.w / 2, 500);
}

function drawFulltimeScreen() {
  ctx.fillStyle = 'rgba(4, 18, 9, 0.66)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  const { home, away } = match.score;
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 72px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.w / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`EMBER CITY  ${home}  —  ${away}  NORTHWIND`, VIEW.w / 2, 330);
  ctx.fillStyle = '#b9d8c2';
  ctx.font = '600 20px "Segoe UI", system-ui, sans-serif';
  const verdict = home === away ? 'Honours even — a derby draw under the lights.'
    : home > away ? 'Ember City take the derby! The crowd goes home happy.'
    : 'Northwind steal it at the death. Ember City will want revenge.';
  ctx.fillText(verdict, VIEW.w / 2, 378);
  const pulse = 0.65 + Math.sin(match.time * 3.2) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 24px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', VIEW.w / 2, 448);
  ctx.globalAlpha = 1;
}

function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last ?? now)) / 1000 || 0.016);
  frame.last = now;
  match.update(dt, input);
  // Clear first: several layers use translucent paint (nets, shadows, trails),
  // which would accumulate to solid white if drawn over the previous frame.
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  // World.
  drawStands(ctx, fans, match.excitement, match.time);
  drawPitch(ctx);
  drawGoals(ctx);
  // Players, ball, effects — ball-carrier drawn last so the ball sits on top.
  for (const p of match.allPlayers()) drawPlayer(ctx, p, match.time);
  drawBall(ctx, match.ball, match.time);
  drawParticles(ctx, match.particles);
  const carrier = match.ballCarrier();
  if (match.phase === PHASE.PLAY && match.shotCharge > 0.02) {
    drawShotMeter(ctx, match.controlled.x, match.controlled.y - 6, match.shotCharge);
  }
  if (match.passTarget && match.phase === PHASE.PLAY) {
    drawPassArrow(ctx, match.controlled, match.passTarget);
  }
  if (match.phase === PHASE.TITLE) drawTitleScreen();
  if (match.phase === PHASE.FULLTIME) drawFulltimeScreen();
  syncHud();
  requestAnimationFrame(frame);
}

// ---- screenshot staging (?shot=title|play|goal|end) ----
// The game itself never reads these; they only stage a real render for screenshots.
function stageShot(kind) {
  if (kind === 'title') return; // title is the default phase
  match.startMatch();
  if (kind === 'play') {
    match.setPhase(PHASE.PLAY);
    match.banner = '';
    match.score = { home: 1, away: 0 };
    match.clock = 78;
    // A live midfield duel: our striker has the ball, two Rovers closing in.
    const milo = match.squads.home[4];
    milo.hasBall = true;
    milo.x = PITCH.x + PITCH.w * 0.58; milo.y = PITCH.y + PITCH.h * 0.44;
    const vex = match.squads.away[4];
    vex.x = milo.x + 70; vex.y = milo.y - 46;
    const dara = match.squads.away[3];
    dara.x = milo.x + 130; dara.y = milo.y + 60;
    const ren = match.squads.home[5];
    ren.x = milo.x + 150; ren.y = milo.y - 90;
    match.switchControlTo(milo);
    match.ball.body.x = milo.x + 24; match.ball.body.y = milo.y + 6;
  } else if (kind === 'goal') {
    match.score = { home: 2, away: 1 };
    match.clock = 41;
    match.onGoal('home');
  } else if (kind === 'end') {
    match.score = { home: 3, away: 2 };
    match.clock = 0;
    match.endMatch();
  }
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) stageShot(shot);
requestAnimationFrame(frame);
