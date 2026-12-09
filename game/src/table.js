// table.js — the Neon Harbor table: every wall, bumper, target and lane,
// laid out in table coordinates (640 wide, 944 tall). The playfield is the
// harbor at night: three buoy bumpers, a lighthouse rollover row, a dock of
// drop targets, a beacon ramp and a tide spinner, with the plunger lane
// running down the right side and the drain waiting between the flippers.

// The table's own size, in its own coordinates. The renderer translates by
// (8, 8) so the table sits inside the page with a small margin.
export const TABLE_WIDTH = 640;
export const TABLE_HEIGHT = 944;

// Build the outer boundary as segments: the arched ceiling, the side walls,
// the plunger-lane divider, and the slanted guides down to the flippers.
export function buildWalls() {
  const walls = [];
  // The arched ceiling: a half-ellipse from the left wall to the lane's
  // right wall, drawn as short segments so the ball rolls along the curve.
  const cx = 320;
  const cy = 140;
  const rx = 280;
  const ry = 92;
  const steps = 24;
  let prevX = cx - rx;
  let prevY = cy;
  for (let i = 1; i <= steps; i++) {
    const t = (Math.PI * i) / steps;
    const x = cx - rx * Math.cos(t);
    const y = cy - ry * Math.sin(t);
    walls.push({ x1: prevX, y1: prevY, x2: x, y2: y, restitution: 0.4 });
    prevX = x;
    prevY = y;
  }
  // Left wall, ceiling down to the lower guide.
  walls.push({ x1: 40, y1: 140, x2: 40, y2: 800, restitution: 0.35 });
  // Right wall of the playfield, ceiling down to the lower guide.
  walls.push({ x1: 540, y1: 140, x2: 540, y2: 800, restitution: 0.35 });
  // The plunger lane's right wall.
  walls.push({ x1: 600, y1: 140, x2: 600, y2: 896, restitution: 0.35 });
  // The lane divider: the ball launched up the lane arcs over its top
  // (y = 140) and falls into the playfield.
  walls.push({ x1: 562, y1: 140, x2: 562, y2: 786, restitution: 0.35 });
  // The divider's foot angles the ball back toward the right flipper.
  walls.push({ x1: 562, y1: 786, x2: 540, y2: 820, restitution: 0.35 });
  // Lower guides: slanted walls that feed the ball toward the flippers.
  walls.push({ x1: 40, y1: 800, x2: 208, y2: 872, restitution: 0.3 });
  walls.push({ x1: 540, y1: 800, x2: 402, y2: 872, restitution: 0.3 });
  // No floor under the playfield: a ball that slips between the flippers
  // falls out of the table and drains. The only floor is under the plunger
  // lane, so a ball that falls back down the lane rests there and is
  // re-parked by the game (see main.js).
  walls.push({ x1: 562, y1: 936, x2: 600, y2: 936, restitution: 0.2 });
  walls.push({ x1: 40, y1: 800, x2: 40, y2: 936, restitution: 0.2 });
  walls.push({ x1: 600, y1: 896, x2: 600, y2: 936, restitution: 0.2 });
  return walls;
}

// The three buoy bumpers in the upper table: round, lit, and loud. Two
// smaller channel buoys sit lower down, where the table would otherwise
// feel empty, and pay half points for a lighter touch.
export function buildBumpers() {
  return [
    { x: 205, y: 250, radius: 30, color: '#22d3ee', lit: false, flash: 0, points: 100, kick: 340 },
    { x: 330, y: 205, radius: 30, color: '#f472b6', lit: false, flash: 0, points: 100, kick: 340 },
    { x: 455, y: 250, radius: 30, color: '#fbbf24', lit: false, flash: 0, points: 100, kick: 340 },
    { x: 190, y: 580, radius: 18, color: '#34d399', lit: false, flash: 0, points: 50, kick: 220 },
    { x: 450, y: 580, radius: 18, color: '#a78bfa', lit: false, flash: 0, points: 50, kick: 220 },
  ];
}

// Slingshots: triangular kickers just above each flipper. Their two faces
// are segments; hitting one fires the ball away and scores.
export function buildSlingshots() {
  return [
    {
      side: 'left',
      // Triangle: top corner, outer base, inner base.
      ax: 96, ay: 700, bx: 40, by: 800, cx: 208, cy: 800,
      flash: 0,
      // Seconds before this slingshot may fire again: a ball resting on
      // its face must not machine-gun the score.
      cooldown: 0,
    },
    {
      side: 'right',
      ax: 544, ay: 700, bx: 600 - 40, by: 800, cx: 432, cy: 800,
      flash: 0,
      cooldown: 0,
    },
  ];
}

// Rollover buttons across the top of the table. Rolling over one lights its
// letter; lighting B, A and Y together raises the multiplier.
export function buildRollovers() {
  return [
    { x: 185, y: 178, radius: 16, letter: 'B', lit: false, flash: 0 },
    { x: 320, y: 162, radius: 16, letter: 'A', lit: false, flash: 0 },
    { x: 455, y: 178, radius: 16, letter: 'Y', lit: false, flash: 0 },
  ];
}

// The dock: four drop targets in a bank down the left wall. Knocking all
// four down, together with the rollovers, opens multiball.
export function buildDropTargets() {
  const targets = [];
  for (let i = 0; i < 4; i++) {
    targets.push({
      x: 62,
      y: 330 + i * 52,
      w: 26,
      h: 40,
      letter: 'DOCK'[i],
      down: false,
      flash: 0,
    });
  }
  return targets;
}

// The beacon ramp: a raised curve on the right side. A ball that enters its
// mouth fast and climbing rides the curve to the top-left and drops out
// above the bumpers. The path is a quadratic bezier, sampled per step.
export const RAMP = {
  mouthX: 486,
  mouthY: 452,
  mouthRadius: 30,
  // The ball must be moving up this fast to climb the ramp.
  minEnterVy: -420,
  p0: { x: 486, y: 452 },
  p1: { x: 520, y: 130 },
  p2: { x: 268, y: 148 },
  // Where the ball leaves the ramp, and how fast, in each direction.
  exitVx: -260,
  exitVy: 120,
};

// Point on the ramp's bezier at t, plus its tangent for the ball's motion.
export function rampPoint(t) {
  const u = 1 - t;
  const x = u * u * RAMP.p0.x + 2 * u * t * RAMP.p1.x + t * t * RAMP.p2.x;
  const y = u * u * RAMP.p0.y + 2 * u * t * RAMP.p1.y + t * t * RAMP.p2.y;
  const tx = 2 * u * (RAMP.p1.x - RAMP.p0.x) + 2 * t * (RAMP.p2.x - RAMP.p1.x);
  const ty = 2 * u * (RAMP.p1.y - RAMP.p0.y) + 2 * t * (RAMP.p2.y - RAMP.p1.y);
  const len = Math.hypot(tx, ty) || 1;
  return { x, y, tx: tx / len, ty: ty / len };
}

// The tide spinner: a bar across a gate in the middle of the table. A ball
// passing through spins it; each spin scores.
export const SPINNER = {
  x: 330,
  y: 400,
  halfLength: 34,
  angle: 0,
  angularVelocity: 0,
};

// The plunger lane: where a fresh ball waits, and the spring that launches it.
export const PLUNGER = {
  x: 581,
  restY: 884,
  // How far the spring may be pulled back, and the launch speeds it gives.
  pullMax: 46,
  minLaunchSpeed: 620,
  maxLaunchSpeed: 2050,
};

// Flipper pivots, in table coordinates.
export const FLIPPER_LEFT = { x: 218, y: 872 };
export const FLIPPER_RIGHT = { x: 392, y: 872 };
export const FLIPPER_LENGTH = 72;

// The drain: a ball whose center falls below this line is lost. The line
// sits below the table's bottom edge, so only a ball that slipped between
// the flippers (never one resting on a flipper) can cross it.
export const DRAIN_Y = 940;

// Small round posts that shape the ball's path near the top lanes.
export function buildPosts() {
  return [
    { x: 120, y: 210, radius: 7 },
    { x: 250, y: 150, radius: 7 },
    { x: 390, y: 150, radius: 7 },
    { x: 520, y: 210, radius: 7 },
    { x: 150, y: 620, radius: 6 },
    { x: 490, y: 620, radius: 6 },
  ];
}
