// main.js — Neon Harbor Pinball: the game loop and the table's wiring.
// It owns the state machine (title, playing, paused, game over), steps the
// physics at a fixed 240 Hz, resolves every collision, and hands drawing to
// render.js. A `?demo=` query stages a real game state for screenshots:
// title, play, action (a multiball rally) or end.

import { mulberry32, TABLE_SEED } from './rng.js';
import {
  BALL_RADIUS,
  STEP,
  makeBall,
  stepBall,
  collideSegment,
  collideCircle,
  makeFlipper,
  stepFlipper,
  collideFlipper,
} from './physics.js';
import {
  buildWalls,
  buildBumpers,
  buildSlingshots,
  buildRollovers,
  buildDropTargets,
  RAMP,
  rampPoint,
  SPINNER,
  PLUNGER,
  FLIPPER_LEFT,
  FLIPPER_RIGHT,
  FLIPPER_LENGTH,
  DRAIN_Y,
  buildPosts,
} from './table.js';
import {
  POINTS,
  MAX_BALLS,
  makeRules,
  addScore,
  registerHit,
  tickCombo,
  lightRollover,
  sinkDropTarget,
  tryOpenMultiball,
  drainBall,
  loadHighScore,
  saveHighScore,
} from './rules.js';
import { makeAudio } from './audio.js';
import { makeLog } from './log.js';
import { makeInput } from './input.js';
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  drawTable,
  drawPanel,
  drawTitle,
  drawPaused,
  drawGameOver,
} from './render.js';

const canvas = document.getElementById('table');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;
const ctx = canvas.getContext('2d');

const audio = makeAudio();
const log = makeLog(9);
const rules = makeRules();
rules.highScore = loadHighScore();

// Star positions for the table background, drawn from the fixed seed.
const starRandom = mulberry32(TABLE_SEED);
const stars = [];
for (let i = 0; i < 92; i++) stars.push(starRandom());

// The table's fixed features.
const walls = buildWalls();
const bumpers = buildBumpers();
const slingshots = buildSlingshots();
const rollovers = buildRollovers();
const dropTargets = buildDropTargets();
const posts = buildPosts();
const spinner = { ...SPINNER };
const flipperLeft = makeFlipper('left', FLIPPER_LEFT.x, FLIPPER_LEFT.y, FLIPPER_LENGTH);
const flipperRight = makeFlipper('right', FLIPPER_RIGHT.x, FLIPPER_RIGHT.y, FLIPPER_LENGTH);

const game = {
  walls,
  bumpers,
  slingshots,
  rollovers,
  dropTargets,
  posts,
  spinner,
  flipperLeft,
  flipperRight,
  balls: [],
  rules,
  log,
  stars,
  plungerPull: 0,
  ballParked: false,
  state: 'title', // title | playing | paused | gameover
  time: 0,
  musicClock: 0,
  muted: false,
  // A ball that just drained waits a beat before the next one is served.
  serveTimer: 0,
  pendingServe: false,
};

// ---- serving and launching -------------------------------------------------

function parkBall() {
  const ball = makeBall(PLUNGER.x, PLUNGER.restY);
  ball.parked = true;
  ball.vx = 0;
  ball.vy = 0;
  game.balls = [ball];
  game.ballParked = true;
  game.plungerPull = 0;
}

function serveBall() {
  parkBall();
  log.add('Ball ' + (MAX_BALLS - rules.ballsLeft + 1) + ' served — hold SPACE', 0);
}

function launchBall(power) {
  const ball = game.balls[0];
  if (!ball || !ball.parked) return;
  const speed = PLUNGER.minLaunchSpeed + power * (PLUNGER.maxLaunchSpeed - PLUNGER.minLaunchSpeed);
  ball.parked = false;
  ball.vy = -speed;
  ball.vx = 0;
  game.ballParked = false;
  game.plungerPull = 0;
  audio.launch();
  log.add('Ball launched', 0);
  // A full-power launch that lands in the top lanes is a skill shot.
  if (power > 0.92) {
    game.skillShotArmed = true;
  }
}

function releasePlunger() {
  if (!game.ballParked) return;
  launchBall(game.plungerPull);
}

// ---- collisions ------------------------------------------------------------

// The ball rolls over a rollover button: light its letter.
function checkRollovers(ball) {
  for (let i = 0; i < rollovers.length; i++) {
    const r = rollovers[i];
    const d = Math.hypot(ball.x - r.x, ball.y - r.y);
    if (d < r.radius + BALL_RADIUS && !r.recentlyHit) {
      r.recentlyHit = true;
      r.flash = 0.4;
      lightRollover(rules, i, (m, p) => log.add(m, p));
      audio.rollover();
      // A full-power launch that reaches a rollover is a skill shot.
      if (game.skillShotArmed) {
        game.skillShotArmed = false;
        addScore(rules, POINTS.skillShot, (m, p) => log.add(m, p), 'Skill shot!');
      }
    }
    if (d >= r.radius + BALL_RADIUS + 6) r.recentlyHit = false;
  }
}

// The ball hits a drop target's face: sink it.
function checkDropTargets(ball) {
  for (let i = 0; i < dropTargets.length; i++) {
    const t = dropTargets[i];
    if (t.down) continue;
    const cx = Math.max(t.x, Math.min(ball.x, t.x + t.w));
    const cy = Math.max(t.y, Math.min(ball.y, t.y + t.h));
    const dx = ball.x - cx;
    const dy = ball.y - cy;
    const d = Math.hypot(dx, dy);
    if (d < BALL_RADIUS) {
      t.down = true;
      t.flash = 0.4;
      const cleared = sinkDropTarget(rules, i, (m, p) => log.add(m, p));
      audio.target();
      ball.vx += (dx / (d || 1)) * 120;
      ball.vy = -Math.abs(ball.vy) * 0.6 - 80;
      if (cleared) {
        // Clearing the bank after completing BAY once opens multiball.
        if (rules.bayCompleted) {
          if (tryOpenMultiball(rules, (m, p) => log.add(m, p))) {
            audio.multiball();
            spawnMultiballBalls();
          }
        } else {
          log.add('Bank cleared — light BAY for multiball', 0);
        }
      }
    }
  }
}

function spawnMultiballBalls() {
  for (let i = 0; i < 2; i++) {
    const ball = makeBall(320 + (i === 0 ? -60 : 60), 180);
    ball.vx = i === 0 ? -140 : 140;
    ball.vy = 60;
    game.balls.push(ball);
  }
}

// The ramp: a fast climbing ball at the mouth rides the curve to the top.
function checkRamp(ball) {
  if (ball.onRamp) return;
  const d = Math.hypot(ball.x - RAMP.mouthX, ball.y - RAMP.mouthY);
  if (d < RAMP.mouthRadius && ball.vy < RAMP.minEnterVy) {
    ball.onRamp = true;
    ball.rampT = 0;
    addScore(rules, POINTS.ramp, (m, p) => log.add(m, p), 'Beacon Ramp!');
    audio.ramp();
  }
}

function stepRampBall(ball, dt) {
  // The ramp is about 0.55 s of guided flight along its bezier.
  ball.rampT += dt / 0.55;
  if (ball.rampT >= 1) {
    const p = rampPoint(1);
    ball.x = p.x;
    ball.y = p.y;
    ball.vx = RAMP.exitVx;
    ball.vy = RAMP.exitVy;
    ball.onRamp = false;
    addScore(rules, POINTS.rampExitBonus, (m, p) => log.add(m, p), 'Ramp exit bonus');
    return;
  }
  const p = rampPoint(ball.rampT);
  ball.x = p.x;
  ball.y = p.y;
  // Keep the ball's velocity along the ramp so it leaves with direction.
  ball.vx = p.tx * 900;
  ball.vy = p.ty * 900;
}

// The spinner: a ball crossing its bar spins it and scores per half-turn.
function checkSpinner(ball) {
  const dx = ball.x - spinner.x;
  const dy = ball.y - spinner.y;
  const along = Math.abs(dx * Math.cos(spinner.angle) + dy * Math.sin(spinner.angle));
  const across = Math.abs(-dx * Math.sin(spinner.angle) + dy * Math.cos(spinner.angle));
  if (along < SPINNER.halfLength && across < BALL_RADIUS + 5) {
    spinner.angularVelocity += (ball.vx * Math.cos(spinner.angle) + ball.vy * Math.sin(spinner.angle)) * 0.02 + 3;
    if (Math.abs(spinner.angularVelocity) > 2) {
      addScore(rules, POINTS.spinner, null, null);
      rules.totalHits += 1;
      audio.spinner();
      spinner.angularVelocity = Math.max(-18, Math.min(18, spinner.angularVelocity));
    }
    // Nudge the ball through instead of letting it rest on the bar.
    ball.vy += 30;
  }
}

function collideSlingshots(ball) {
  for (const sling of slingshots) {
    if (sling.cooldown > 0) continue;
    const hitA = collideSegment(ball, sling.ax, sling.ay, sling.bx, sling.by, 0.4);
    const hitB = collideSegment(ball, sling.ax, sling.ay, sling.cx, sling.cy, 0.4);
    if (hitA || hitB) {
      sling.flash = 0.3;
      sling.cooldown = 0.3;
      const dir = sling.side === 'left' ? 1 : -1;
      ball.vx += dir * 200;
      ball.vy -= 320;
      addScore(rules, POINTS.slingshot, (m, p) => log.add(m, p), 'Slingshot');
      audio.slingshot();
    }
  }
}

// One physics step for one ball, in table coordinates.
function stepOneBall(ball, dt) {
  if (ball.dead || ball.parked) return;
  if (ball.onRamp) {
    stepRampBall(ball, dt);
    return;
  }
  stepBall(ball, dt);
  // A weak launch falls back down the lane: when the ball has settled at
  // the lane's foot, park it on the plunger again instead of leaving it
  // stranded where it can neither play nor drain.
  if (ball.x > 566 && ball.y > 840 && Math.abs(ball.vy) < 60 && Math.abs(ball.vx) < 60) {
    ball.parked = true;
    ball.x = PLUNGER.x;
    ball.y = PLUNGER.restY;
    ball.vx = 0;
    ball.vy = 0;
    game.ballParked = true;
    log.add('Ball back on the plunger — launch again', 0);
    return;
  }
  for (const wall of walls) {
    collideSegment(ball, wall.x1, wall.y1, wall.x2, wall.y2, wall.restitution);
  }
  for (const post of posts) {
    collideCircle(ball, post.x, post.y, post.radius, 0.4, 0);
  }
  for (const bumper of bumpers) {
    if (collideCircle(ball, bumper.x, bumper.y, bumper.radius, 0.6, bumper.kick)) {
      bumper.flash = 0.35;
      const steppedUp = registerHit(rules, dt);
      const points = bumper.points || 100;
      addScore(rules, points, null, null);
      log.add('Buoy bumper +' + points * rules.multiplier, points * rules.multiplier);
      audio.bumper();
      if (steppedUp) log.add('Multiplier up to x' + rules.multiplier + '!', 0);
    }
  }
  collideSlingshots(ball);
  collideFlipper(ball, flipperLeft);
  collideFlipper(ball, flipperRight);
  checkRollovers(ball);
  checkDropTargets(ball);
  checkRamp(ball);
  checkSpinner(ball);

  // The drain: below the flippers, the ball is gone.
  if (ball.y > DRAIN_Y) {
    ball.dead = true;
    audio.drain();
    log.add('Ball drained', 0);
    onBallDrained();
  }
}

function onBallDrained() {
  game.skillShotArmed = false;
  const live = game.balls.filter((b) => !b.dead);
  if (live.length > 0) return; // multiball still has balls in play
  const outcome = drainBall(rules);
  if (outcome === 'again') {
    // A multiball ball drained but others remain; nothing to serve.
    return;
  }
  if (outcome === 'next') {
    game.serveTimer = 0.9;
    game.pendingServe = true;
    return;
  }
  // Game over.
  game.state = 'gameover';
  if (rules.score > rules.highScore) {
    rules.highScore = rules.score;
    saveHighScore(rules.score);
  }
  audio.gameOver();
  log.add('Game over — final score ' + rules.score, 0);
}

// ---- the loop --------------------------------------------------------------

let lastTime = 0;
let accumulator = 0;

function frame(timestamp) {
  requestAnimationFrame(frame);
  const now = timestamp || 0;
  let dt = (now - lastTime) / 1000;
  lastTime = now;
  if (dt > 0.1) dt = 0.1;
  if (dt < 0) dt = 0;
  game.time = now;

  const paused = game.state === 'paused';
  if (!paused) {
    accumulator += dt;
    let guard = 0;
    while (accumulator >= STEP && guard < 40) {
      stepGame(STEP);
      accumulator -= STEP;
      guard++;
    }
    if (guard >= 40) accumulator = 0;
    // Fade the flashes.
    for (const b of bumpers) if (b.flash > 0) b.flash -= dt;
    for (const r of rollovers) if (r.flash > 0) r.flash -= dt;
    for (const t of dropTargets) if (t.flash > 0) t.flash -= dt;
    for (const s of slingshots) if (s.flash > 0) s.flash -= dt;
    // The spinner coasts down.
    spinner.angle += spinner.angularVelocity * dt;
    spinner.angularVelocity *= Math.pow(0.4, dt);
    if (Math.abs(spinner.angularVelocity) < 0.05) spinner.angularVelocity = 0;
    // Music: a bass pulse about once a second while playing.
    if (game.state === 'playing') {
      game.musicClock += dt;
      if (game.musicClock > 1) {
        game.musicClock = 0;
        audio.musicTick();
      }
    }
  }

  drawTable(ctx, game, now);
  drawPanel(ctx, game, now);
  if (game.state === 'title') drawTitle(ctx, game, now);
  if (game.state === 'paused') drawPaused(ctx);
  if (game.state === 'gameover') drawGameOver(ctx, game);
}

function stepGame(dt) {
  tickCombo(rules, dt);
  stepFlipper(flipperLeft, dt);
  stepFlipper(flipperRight, dt);
  for (const sling of slingshots) {
    if (sling.cooldown > 0) sling.cooldown -= dt;
  }

  // The plunger spring charges while held.
  if (game.ballParked && input.state.plungerHeld) {
    game.plungerPull = Math.min(1, game.plungerPull + dt * 1.4);
  }
  if (game.pendingServe) {
    game.serveTimer -= dt;
    if (game.serveTimer <= 0) {
      game.pendingServe = false;
      serveBall();
    }
  }
  if (game.state !== 'playing' && game.state !== 'title') return;
  for (const ball of game.balls) stepOneBall(ball, dt);
  // Drop drained balls from the list once the outcome was handled.
  if (game.balls.some((b) => b.dead)) {
    game.balls = game.balls.filter((b) => !b.dead);
  }
}

// ---- input wiring ----------------------------------------------------------

const input = makeInput({
  onFlipper(side, down) {
    audio.ensure();
    if (game.state === 'title' && down) {
      startGame();
      return;
    }
    if (game.state !== 'playing') return;
    if (side === 'left') {
      flipperLeft.pressed = down;
      if (down) audio.flipper();
    } else {
      flipperRight.pressed = down;
      if (down) audio.flipper();
    }
  },
  onPlungerHold(held) {
    audio.ensure();
    if (game.state === 'title' && held) {
      startGame();
      return;
    }
    if (game.state !== 'playing') return;
    if (!held) releasePlunger();
  },
  onPlungerDrag(pixels) {
    if (game.state !== 'playing' || !game.ballParked) return;
    game.plungerPull = Math.min(1, pixels / 120);
  },
  onPointer() {
    audio.ensure();
  },
  onPause() {
    if (game.state === 'playing') game.state = 'paused';
    else if (game.state === 'paused') game.state = 'playing';
  },
  onRestart() {
    if (game.state === 'playing' || game.state === 'paused' || game.state === 'gameover') {
      startGame();
    }
  },
  onMute() {
    game.muted = !game.muted;
    audio.setMuted(game.muted);
    log.add(game.muted ? 'Sound muted' : 'Sound on', 0);
  },
  onStart() {
    audio.ensure();
    if (game.state === 'title' || game.state === 'gameover') startGame();
    else if (game.state === 'paused') game.state = 'playing';
  },
});
input.attach(canvas);

function startGame() {
  rules.score = 0;
  rules.multiplier = 1;
  rules.ballsLeft = MAX_BALLS;
  rules.multiball = false;
  rules.multiballBalls = 0;
  rules.bayLit = [false, false, false];
  rules.dockDown = [false, false, false, false];
  rules.combo = 0;
  rules.bestRally = 0;
  rules.rallyScore = 0;
  rules.totalHits = 0;
  rules.bayCompleted = false;
  for (const b of bumpers) {
    b.flash = 0;
    b.lit = false;
  }
  for (const r of rollovers) {
    r.lit = false;
    r.flash = 0;
    r.recentlyHit = false;
  }
  for (const t of dropTargets) {
    t.down = false;
    t.flash = 0;
  }
  log.clear();
  log.add('Welcome to Neon Harbor!', 0);
  game.state = 'playing';
  serveBall();
}

// ---- demo staging for screenshots ------------------------------------------
// `?demo=title|play|action|end` stages a genuine game state — the same code
// paths a player reaches — so the screenshots show the real game.

function stageDemo(mode) {
  if (mode === 'title') {
    game.state = 'title';
    parkBall();
    return;
  }
  startGame();
  if (mode === 'play') {
    // A ball mid-table, score already ticking, BAY half lit.
    const ball = game.balls[0];
    ball.parked = false;
    game.ballParked = false;
    ball.x = 300;
    ball.y = 480;
    ball.vx = 220;
    ball.vy = -420;
    rules.score = 12450;
    rules.multiplier = 2;
    rules.combo = 5;
    rollovers[0].lit = true;
    rules.bayLit[0] = true;
    dropTargets[0].down = true;
    rules.dockDown[0] = true;
    bumpers[1].flash = 0.35;
    log.add('Buoy bumper +200', 200);
    log.add('Rollover B lit', 500);
    log.add('Beacon Ramp!', 1000);
    log.add('Ball launched', 0);
    return;
  }
  if (mode === 'action') {
    // Multiball: three balls live, multiplier high, lights flashing.
    rules.score = 48250;
    rules.multiplier = 4;
    rules.combo = 12;
    rules.multiball = true;
    rules.multiballBalls = 2;
    rollovers.forEach((r) => {
      r.lit = true;
    });
    rules.bayLit = [true, true, true];
    dropTargets.forEach((t, i) => {
      t.down = i < 3;
    });
    rules.dockDown = [true, true, true, false];
    bumpers.forEach((b) => {
      b.flash = 0.35;
    });
    game.balls = [
      makeBall(250, 380),
      makeBall(400, 300),
      makeBall(330, 560),
    ];
    game.balls[0].vx = -260;
    game.balls[0].vy = -180;
    game.balls[1].vx = 300;
    game.balls[1].vy = -260;
    game.balls[2].vx = -120;
    game.balls[2].vy = 320;
    game.ballParked = false;
    flipperLeft.pressed = true;
    flipperRight.pressed = true;
    log.add('MULTIBALL! Two more balls in the harbor!', 0);
    log.add('Beacon Ramp!', 1000);
    log.add('Buoy bumper +400', 400);
    log.add('Dock target O sunk', 250);
    log.add('Rollover Y lit', 500);
    return;
  }
  if (mode === 'end') {
    rules.score = 61300;
    rules.bestRally = 18400;
    rules.totalHits = 87;
    rules.highScore = Math.max(rules.highScore, 61300);
    game.state = 'gameover';
    log.add('Game over — final score 61300', 0);
  }
}

const params = new URLSearchParams(window.location.search);
const demo = params.get('demo');
// A read-only handle for automated play-testing (and curious players).
window.__game = game;
if (demo) {
  stageDemo(demo);
  // In a staged shot the table keeps simulating behind the overlay, so the
  // flippers and balls sit where the demo put them.
  if (demo === 'action') {
    game.state = 'playing';
  }
} else {
  parkBall();
}

requestAnimationFrame(frame);
