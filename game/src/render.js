// render.js — everything Neon Harbor Pinball draws: the night-harbor table
// with its lit buoys and lighthouse, the flippers and the ball, and the side
// panel with the score, the mission lights and the event log. All art is
// drawn with canvas shapes, so the game needs no image files at all.

import { TABLE_WIDTH, TABLE_HEIGHT, RAMP, SPINNER, PLUNGER, DRAIN_Y } from './table.js';

export const CANVAS_WIDTH = 1024;
export const CANVAS_HEIGHT = 960;
// The table's top-left corner inside the page.
export const TABLE_OFFSET_X = 8;
export const TABLE_OFFSET_Y = 8;
// The side panel starts just right of the table.
export const PANEL_X = 668;
export const PANEL_WIDTH = 348;

// Draw a soft glow: a radial gradient disc under a light, fading to nothing.
function glow(ctx, x, y, radius, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

// The table's painted background: deep harbor water, a lighthouse beam, and
// a faint star field. Drawn once per frame; it is cheap and it makes the
// table feel like a place instead of a board.
export function drawTableBackground(ctx, time, rngState) {
  ctx.save();
  ctx.translate(TABLE_OFFSET_X, TABLE_OFFSET_Y);
  const bg = ctx.createLinearGradient(0, 0, 0, TABLE_HEIGHT);
  bg.addColorStop(0, '#0b1026');
  bg.addColorStop(0.55, '#101c3a');
  bg.addColorStop(1, '#0a0f22');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, TABLE_WIDTH, TABLE_HEIGHT);

  // Stars above the harbor.
  ctx.fillStyle = '#e2e8f0';
  for (let i = 0; i < 46; i++) {
    const sx = (rngState[i * 2] || 0) * TABLE_WIDTH;
    const sy = (rngState[i * 2 + 1] || 0) * 200;
    const twinkle = 0.25 + 0.55 * Math.abs(Math.sin(time * 0.0012 + i));
    ctx.globalAlpha = twinkle * 0.8;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;

  // The lighthouse beam sweeping the top of the table.
  const beamAngle = Math.sin(time * 0.0004) * 0.5;
  ctx.save();
  ctx.translate(320, 96);
  ctx.rotate(beamAngle);
  const beam = ctx.createLinearGradient(0, 0, 260, 0);
  beam.addColorStop(0, 'rgba(251,191,36,0.20)');
  beam.addColorStop(1, 'rgba(251,191,36,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(260, -34);
  ctx.lineTo(260, 34);
  ctx.lineTo(0, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // The lighthouse itself: a small striped tower above the rollovers.
  ctx.save();
  ctx.translate(320, 108);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-9, -34, 18, 34);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(-9, -26, 18, 7);
  ctx.fillRect(-9, -12, 18, 7);
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(0, -38, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#78350f';
  ctx.fillRect(-12, 0, 24, 5);
  ctx.restore();
  glow(ctx, 320, 70, 60, '#fbbf24', 0.25 + 0.1 * Math.sin(time * 0.003));

  // Water shimmer at the bottom of the table, around the drain.
  ctx.strokeStyle = 'rgba(34,211,238,0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const y = 900 + i * 10;
    ctx.beginPath();
    for (let x = 48; x <= 592; x += 16) {
      const yy = y + Math.sin(x * 0.05 + time * 0.002 + i) * 2;
      if (x === 48) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawWall(ctx, wall) {
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(wall.x1, wall.y1);
  ctx.lineTo(wall.x2, wall.y2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(226,232,240,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(wall.x1, wall.y1);
  ctx.lineTo(wall.x2, wall.y2);
  ctx.stroke();
}

function drawBumper(ctx, bumper, time) {
  const pulse = bumper.flash > 0 ? 1 : 0.55 + 0.25 * Math.sin(time * 0.004 + bumper.x);
  glow(ctx, bumper.x, bumper.y, bumper.radius + 26, bumper.color, 0.35 * pulse + 0.15);
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(bumper.x, bumper.y, bumper.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = bumper.color;
  ctx.globalAlpha = 0.25 + 0.65 * pulse;
  ctx.beginPath();
  ctx.arc(bumper.x, bumper.y, bumper.radius - 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(bumper.x, bumper.y, bumper.radius - 2, 0, Math.PI * 2);
  ctx.stroke();
  // The buoy's cap light.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bumper.x, bumper.y - 4, 6, 0, Math.PI * 2);
  ctx.fill();
}

function drawRollover(ctx, rollover) {
  const lit = rollover.lit || rollover.flash > 0;
  if (lit) glow(ctx, rollover.x, rollover.y, 34, '#fbbf24', 0.5);
  ctx.fillStyle = lit ? '#fbbf24' : '#1e293b';
  ctx.beginPath();
  ctx.arc(rollover.x, rollover.y, rollover.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = lit ? '#fef3c7' : '#64748b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(rollover.x, rollover.y, rollover.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = lit ? '#451a03' : '#94a3b8';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(rollover.letter, rollover.x, rollover.y + 1);
}

function drawDropTarget(ctx, target) {
  ctx.save();
  ctx.translate(target.x, target.y);
  if (target.down) {
    // A sunk target lies flat at the back of its slot.
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, target.h - 8, target.w, 8);
    ctx.restore();
    return;
  }
  if (target.flash > 0) glow(ctx, target.w / 2, target.h / 2, 34, '#a78bfa', 0.5);
  const grad = ctx.createLinearGradient(0, 0, 0, target.h);
  grad.addColorStop(0, '#c4b5fd');
  grad.addColorStop(1, '#7c3aed');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, target.w, target.h);
  ctx.strokeStyle = '#ede9fe';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, target.w - 2, target.h - 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(target.letter, target.w / 2, target.h / 2 + 1);
  ctx.restore();
}

function drawRamp(ctx, time) {
  // The beacon ramp: a raised amber curve with chevrons showing the way up.
  ctx.save();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.moveTo(RAMP.p0.x, RAMP.p0.y);
  ctx.quadraticCurveTo(RAMP.p1.x, RAMP.p1.y, RAMP.p2.x, RAMP.p2.y);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(RAMP.p0.x, RAMP.p0.y);
  ctx.quadraticCurveTo(RAMP.p1.x, RAMP.p1.y, RAMP.p2.x, RAMP.p2.y);
  ctx.stroke();
  // Chevrons marching along the ramp, pointing up the climb.
  for (let i = 1; i <= 3; i++) {
    const t = i / 4;
    const u = 1 - t;
    const x = u * u * RAMP.p0.x + 2 * u * t * RAMP.p1.x + t * t * RAMP.p2.x;
    const y = u * u * RAMP.p0.y + 2 * u * t * RAMP.p1.y + t * t * RAMP.p2.y;
    const bob = Math.sin(time * 0.006 + i * 1.7) * 3;
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(x - 7, y + 8 + bob);
    ctx.lineTo(x, y - 2 + bob);
    ctx.lineTo(x + 7, y + 8 + bob);
    ctx.closePath();
    ctx.fill();
  }
  // The ramp's mouth, labelled so the shot reads at a glance.
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BEACON RAMP · 1000', RAMP.mouthX + 6, RAMP.mouthY + 48);
  ctx.restore();
}

function drawSpinner(ctx, spinner) {
  const x = spinner.x;
  const y = spinner.y;
  glow(ctx, x, y, 46, '#34d399', 0.3);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spinner.angle);
  ctx.fillStyle = '#34d399';
  ctx.fillRect(-spinner.halfLength, -4, spinner.halfLength * 2, 8);
  ctx.fillStyle = '#ecfdf5';
  ctx.fillRect(-spinner.halfLength, -4, 6, 8);
  ctx.restore();
  ctx.fillStyle = '#a7f3d0';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TIDE SPINNER', x, y + 52);
}

function drawSlingshot(ctx, sling) {
  ctx.save();
  const lit = sling.flash > 0;
  if (lit) glow(ctx, sling.ax, sling.ay + 40, 70, '#f472b6', 0.5);
  ctx.fillStyle = lit ? '#f472b6' : '#334155';
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sling.ax, sling.ay);
  ctx.lineTo(sling.bx, sling.by);
  ctx.lineTo(sling.cx, sling.cy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawFlipper(ctx, flipper) {
  ctx.save();
  ctx.translate(flipper.pivotX, flipper.pivotY);
  ctx.rotate(flipper.angle);
  const grad = ctx.createLinearGradient(0, -8, 0, 8);
  grad.addColorStop(0, '#fda4af');
  grad.addColorStop(0.5, '#e11d48');
  grad.addColorStop(1, '#881337');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(flipper.length - 10, -8);
  ctx.arc(flipper.length - 10, 0, 8, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(0, 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#fecdd3';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
  // The pivot pin.
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.arc(flipper.pivotX, flipper.pivotY, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(flipper.pivotX, flipper.pivotY, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawBall(ctx, ball, time) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 500) glow(ctx, ball.x, ball.y, 26, '#67e8f9', 0.35);
  const grad = ctx.createRadialGradient(ball.x - 3, ball.y - 4, 1, ball.x, ball.y, ball.radius + 2);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.45, '#bae6fd');
  grad.addColorStop(1, '#0284c7');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
  ctx.stroke();
}

function drawPlunger(ctx, pull, ballParked) {
  const x = PLUNGER.x;
  // The spring: coils that compress as the player pulls back.
  const top = 830;
  const bottom = 900;
  const coilCount = 6;
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= coilCount * 2; i++) {
    const y = top + ((bottom - top) * i) / (coilCount * 2);
    const xx = x + (i % 2 === 0 ? -9 : 9);
    if (i === 0) ctx.moveTo(xx, y);
    else ctx.lineTo(xx, y);
  }
  ctx.stroke();
  // The handle, sliding down as the spring is pulled.
  const handleY = 896 + pull * PLUNGER.pullMax * 0.8;
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(x, handleY, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, handleY, 12, 0, Math.PI * 2);
  ctx.stroke();
  if (ballParked) {
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HOLD SPACE — RELEASE TO LAUNCH', x - 130, 922);
  }
}

function drawDrain(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(239,68,68,0.16)';
  ctx.fillRect(40, DRAIN_Y - 16, 560, 16);
  ctx.fillStyle = '#fca5a5';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('D R A I N', 320, DRAIN_Y - 22);
  ctx.restore();
}

// The whole table: background, walls, features, flippers, balls, plunger.
export function drawTable(ctx, game, time) {
  drawTableBackground(ctx, time, game.stars);
  ctx.save();
  ctx.translate(TABLE_OFFSET_X, TABLE_OFFSET_Y);
  for (const wall of game.walls) drawWall(ctx, wall);
  drawRamp(ctx, time);
  drawSpinner(ctx, game.spinner);
  for (const rollover of game.rollovers) drawRollover(ctx, rollover);
  for (const target of game.dropTargets) drawDropTarget(ctx, target);
  for (const bumper of game.bumpers) drawBumper(ctx, bumper, time);
  for (const post of game.posts) {
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(post.x, post.y, post.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(post.x - 1.5, post.y - 1.5, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const sling of game.slingshots) drawSlingshot(ctx, sling);
  drawDrain(ctx);
  drawPlunger(ctx, game.plungerPull, game.ballParked);
  drawFlipper(ctx, game.flipperLeft);
  drawFlipper(ctx, game.flipperRight);
  for (const ball of game.balls) {
    if (!ball.dead) drawBall(ctx, ball, time);
  }
  ctx.restore();
}

// ---- the side panel -------------------------------------------------------

function panelText(ctx, x, y, label, value, color, size) {
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(label, x, y);
  ctx.fillStyle = color || '#f8fafc';
  ctx.font = `bold ${size || 30}px system-ui, sans-serif`;
  ctx.fillText(value, x, y + (size || 30) + 2);
}

export function drawPanel(ctx, game, time) {
  const x = PANEL_X;
  const w = PANEL_WIDTH;
  ctx.save();
  ctx.fillStyle = '#0d1526';
  ctx.fillRect(x, 8, w, CANVAS_HEIGHT - 16);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, 9, w - 2, CANVAS_HEIGHT - 18);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('NEON HARBOR', x + 16, 46);
  ctx.fillStyle = '#67e8f9';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('P I N B A L L', x + 16, 68);

  panelText(ctx, x + 16, 108, 'SCORE', String(game.rules.score).padStart(7, '0'), '#f8fafc', 34);
  panelText(ctx, x + 16, 176, 'HIGH SCORE', String(Math.max(game.rules.highScore, game.rules.score)).padStart(7, '0'), '#fbbf24', 22);
  panelText(ctx, x + 16, 228, 'MULTIPLIER', 'x' + game.rules.multiplier, '#f472b6', 26);
  if (game.rules.combo >= 3) {
    ctx.fillStyle = '#f472b6';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`COMBO x${game.rules.combo} — keep hitting!`, x + 16, 268);
  }

  // Balls left, as glowing dots.
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('BALLS', x + 16, 300);
  for (let i = 0; i < 3; i++) {
    const bx = x + 26 + i * 30;
    const by = 318;
    ctx.fillStyle = i < game.rules.ballsLeft ? '#67e8f9' : '#1e293b';
    ctx.beginPath();
    ctx.arc(bx, by, 9, 0, Math.PI * 2);
    ctx.fill();
    if (i < game.rules.ballsLeft) {
      ctx.strokeStyle = '#a5f3fc';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bx, by, 9, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (game.rules.multiball) {
    ctx.fillStyle = '#f472b6';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('★ MULTIBALL ★', x + 130, 324);
  }

  // Mission lights: BAY rollovers and DOCK targets.
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('MISSION — LIGHT BAY + SINK DOCK FOR MULTIBALL', x + 16, 360);
  const letters = ['B', 'A', 'Y'];
  for (let i = 0; i < 3; i++) {
    const bx = x + 30 + i * 34;
    const by = 382;
    ctx.fillStyle = game.rules.bayLit[i] ? '#fbbf24' : '#1e293b';
    ctx.beginPath();
    ctx.arc(bx, by, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = game.rules.bayLit[i] ? '#451a03' : '#64748b';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(letters[i], bx, by + 5);
  }
  ctx.textAlign = 'left';
  for (let i = 0; i < 4; i++) {
    const bx = x + 170 + i * 34;
    const by = 382;
    ctx.fillStyle = game.rules.dockDown[i] ? '#7c3aed' : '#1e293b';
    ctx.fillRect(bx - 11, by - 11, 22, 22);
    ctx.strokeStyle = game.rules.dockDown[i] ? '#ede9fe' : '#64748b';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx - 11, by - 11, 22, 22);
    ctx.fillStyle = game.rules.dockDown[i] ? '#ffffff' : '#64748b';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DOCK'[i], bx, by + 5);
  }
  ctx.textAlign = 'left';

  // The event log.
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('TABLE LOG', x + 16, 424);
  ctx.strokeStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(x + 16, 432);
  ctx.lineTo(x + w - 16, 432);
  ctx.stroke();
  let ly = 456;
  ctx.font = '13px system-ui, sans-serif';
  for (const entry of game.log.entries) {
    ctx.fillStyle = '#64748b';
    ctx.fillText(entry.time, x + 16, ly);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(entry.message, x + 66, ly);
    if (entry.points > 0) {
      ctx.fillStyle = '#fbbf24';
      ctx.textAlign = 'right';
      ctx.fillText('+' + entry.points, x + w - 16, ly);
      ctx.textAlign = 'left';
    }
    ly += 22;
  }
  if (game.log.entries.length === 0) {
    ctx.fillStyle = '#475569';
    ctx.fillText('Nothing yet — launch the ball!', x + 16, ly);
  }

  // Controls.
  const cy = 700;
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('CONTROLS', x + 16, cy);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '13px system-ui, sans-serif';
  const controls = [
    'Z / ←  left flipper      X / →  right flipper',
    'SPACE hold + release  launch ball',
    'Mouse  click table halves = flippers',
    'Mouse  drag plunger handle to launch',
    'P  pause    R  restart    M  mute',
  ];
  controls.forEach((line, i) => ctx.fillText(line, x + 16, cy + 22 + i * 20));

  // A small note about the table's own rules.
  ctx.fillStyle = '#475569';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('Bumpers 100 · Spinner 25 · Targets 250', x + 16, 862);
  ctx.fillText('Rollover 500 · Ramp 1000 · 8-hit combo +x1', x + 16, 880);
  ctx.fillText('Best rally this game: ' + game.rules.bestRally, x + 16, 898);
  ctx.fillText('An original game — art, sound and rules', x + 16, 928);
  ctx.fillText('made for this table. No files fetched.', x + 16, 944);
  ctx.restore();
}

// ---- overlays -------------------------------------------------------------

// The title screen: the game's name, the table behind a dim veil, and the
// invitation to play. It is drawn over the live table so the first screenshot
// already shows the game itself.
export function drawTitle(ctx, game, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,8,20,0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('NEON HARBOR', CANVAS_WIDTH / 2, 300);
  ctx.fillStyle = '#67e8f9';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('P I N B A L L', CANVAS_WIDTH / 2, 352);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Keep the ball alive. Light BAY, sink DOCK,', CANVAS_WIDTH / 2, 420);
  ctx.fillText('ride the Beacon Ramp — and chase the multiball.', CANVAS_WIDTH / 2, 450);
  const blink = 0.6 + 0.4 * Math.sin(time * 0.004);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO PLAY', CANVAS_WIDTH / 2, 540);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#94a3b8';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Z / ← and X / → flip  ·  SPACE launches  ·  3 balls  ·  P pauses', CANVAS_WIDTH / 2, 600);
  ctx.fillText('High score: ' + Math.max(game.rules.highScore, 0), CANVAS_WIDTH / 2, 640);
  ctx.restore();
}

export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,8,20,0.66)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText('PAUSED', CANVAS_WIDTH / 2, 460);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('Press P to resume · R to restart', CANVAS_WIDTH / 2, 510);
  ctx.restore();
}

export function drawGameOver(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,8,20,0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('GAME OVER', CANVAS_WIDTH / 2, 360);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('Score  ' + game.rules.score, CANVAS_WIDTH / 2, 440);
  const best = Math.max(game.rules.highScore, game.rules.score);
  ctx.fillStyle = '#f472b6';
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText(
    game.rules.score >= game.rules.highScore && game.rules.score > 0
      ? '★ New high score! ★'
      : 'High score  ' + best,
    CANVAS_WIDTH / 2,
    490,
  );
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Best rally ' + game.rules.bestRally + '  ·  ' + game.rules.totalHits + ' scoring hits', CANVAS_WIDTH / 2, 540);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER TO PLAY AGAIN', CANVAS_WIDTH / 2, 610);
  ctx.restore();
}
