// physics.js — the ball and its collisions for Neon Harbor Pinball.
// A plain circle-and-segment world: no engine, no library, just the math the
// table needs. The simulation runs at a fixed 240 Hz so a flipper snap feels
// the same on every machine.

export const GRAVITY = 1500; // px per second squared, straight down
export const BALL_RADIUS = 9;
export const STEP = 1 / 240; // fixed physics step in seconds

// A ball: position, velocity, and whether it is riding the ramp or parked.
export function makeBall(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    radius: BALL_RADIUS,
    onRamp: false,
    rampT: 0,
    parked: false,
    dead: false,
  };
}

// The closest point on segment a->b to point p, as {x, y, t}.
export function closestPointOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = 0;
  if (len2 > 0) t = ((px - ax) * dx + (py - ay) * dy) / len2;
  if (t < 0) t = 0;
  if (t > 1) t = 1;
  return { x: ax + dx * t, y: ay + dy * t, t };
}

// Push the ball out of a segment and bounce it. Returns true on contact.
// `surfaceVx, surfaceVy` is how fast the segment itself moves at the contact
// point (a flipper's snap), so a flipping flipper throws the ball.
export function collideSegment(ball, ax, ay, bx, by, restitution, surfaceVx, surfaceVy) {
  const c = closestPointOnSegment(ball.x, ball.y, ax, ay, bx, by);
  let nx = ball.x - c.x;
  let ny = ball.y - c.y;
  const dist = Math.hypot(nx, ny);
  if (dist >= ball.radius || dist === 0) return false;
  nx /= dist;
  ny /= dist;
  const overlap = ball.radius - dist;
  ball.x += nx * overlap;
  ball.y += ny * overlap;
  const rvx = ball.vx - (surfaceVx || 0);
  const rvy = ball.vy - (surfaceVy || 0);
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    ball.vx -= (1 + restitution) * vn * nx;
    ball.vy -= (1 + restitution) * vn * ny;
    // A little rolling friction keeps long slides from feeling greasy.
    ball.vx *= 0.995;
    ball.vy *= 0.995;
  }
  return true;
}

// Push the ball out of a circle (a bumper or a post) and bounce it.
// Returns true on contact. `kick` adds an outward shove on top of the
// bounce, which is how a pop bumper fires the ball away.
export function collideCircle(ball, cx, cy, radius, restitution, kick) {
  let nx = ball.x - cx;
  let ny = ball.y - cy;
  const dist = Math.hypot(nx, ny);
  const minDist = ball.radius + radius;
  if (dist >= minDist || dist === 0) return false;
  nx /= dist;
  ny /= dist;
  const overlap = minDist - dist;
  ball.x += nx * overlap;
  ball.y += ny * overlap;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + restitution) * vn * nx;
    ball.vy -= (1 + restitution) * vn * ny;
  }
  if (kick) {
    ball.vx += nx * kick;
    ball.vy += ny * kick;
  }
  return true;
}

// One fixed physics step for a free ball: gravity, then integrate.
export function stepBall(ball, dt) {
  ball.vy += GRAVITY * dt;
  // Terminal velocity keeps a long fall from tunnelling through a wall.
  if (ball.vy > 2600) ball.vy = 2600;
  if (ball.vx > 2600) ball.vx = 2600;
  if (ball.vx < -2600) ball.vx = -2600;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
}

// A flipper: a pivot, a length, and an angle that swings between its rest
// angle and its raised angle. Angles are radians, y pointing down, so a
// left flipper rests near +0.5 and raises to -0.5.
export function makeFlipper(side, pivotX, pivotY, length) {
  const rest = side === 'left' ? 0.5 : Math.PI - 0.5;
  const raised = side === 'left' ? -0.5 : Math.PI + 0.5;
  return {
    side,
    pivotX,
    pivotY,
    length,
    angle: rest,
    restAngle: rest,
    raisedAngle: raised,
    // Radians per second while snapping up, and while falling back.
    snapSpeed: 24,
    returnSpeed: 9,
    angularVelocity: 0,
    pressed: false,
    // The tip of the flipper at its current angle.
    tipX() {
      return this.pivotX + Math.cos(this.angle) * this.length;
    },
    tipY() {
      return this.pivotY + Math.sin(this.angle) * this.length;
    },
  };
}

// Move a flipper toward its target angle for one step and report how fast
// its tip is moving, so the ball collision can borrow that speed.
export function stepFlipper(flipper, dt) {
  const target = flipper.pressed ? flipper.raisedAngle : flipper.restAngle;
  const speed = flipper.pressed ? flipper.snapSpeed : flipper.returnSpeed;
  const before = flipper.angle;
  const diff = target - flipper.angle;
  const maxMove = speed * dt;
  if (Math.abs(diff) <= maxMove) {
    flipper.angle = target;
  } else {
    flipper.angle += Math.sign(diff) * maxMove;
  }
  flipper.angularVelocity = (flipper.angle - before) / dt;
}

// Collide a ball with a flipper as a moving segment. The contact point's
// surface velocity comes from the flipper's angular velocity, which is what
// makes a timed flip launch the ball instead of just blocking it.
export function collideFlipper(ball, flipper) {
  const tipX = flipper.tipX();
  const tipY = flipper.tipY();
  const c = closestPointOnSegment(ball.x, ball.y, flipper.pivotX, flipper.pivotY, tipX, tipY);
  const rx = c.x - flipper.pivotX;
  const ry = c.y - flipper.pivotY;
  // Surface velocity of a rotating point: omega cross r.
  const svx = -flipper.angularVelocity * ry;
  const svy = flipper.angularVelocity * rx;
  return collideSegment(ball, flipper.pivotX, flipper.pivotY, tipX, tipY, 0.25, svx, svy);
}
