// rules.js — the scoring and mission rules of Neon Harbor Pinball.
// Score is the thing worth chasing: bumpers and the spinner pay little and
// often, the ramp and the lit lanes pay big, and the multiplier turns a good
// rally into a great one. Lighting BAY and sinking DOCK together opens
// multiball, the table's loudest moment.

export const POINTS = {
  bumper: 100,
  slingshot: 50,
  rollover: 500,
  dropTarget: 250,
  spinner: 25,
  ramp: 1000,
  rampExitBonus: 250,
  skillShot: 2000,
  ballSave: 0,
};

export const MAX_BALLS = 3;
export const MAX_MULTIPLIER = 5;

// A fresh rules state: score, multiplier, balls, mission lights, multiball.
export function makeRules() {
  return {
    score: 0,
    highScore: 0,
    multiplier: 1,
    ballsLeft: MAX_BALLS,
    ballsInPlay: 0,
    multiball: false,
    multiballBalls: 0,
    // The BAY rollovers and DOCK drop targets, lit as the ball earns them.
    bayLit: [false, false, false],
    dockDown: [false, false, false, false],
    combo: 0,
    comboTimer: 0,
    // The best rally this game, for the end screen.
    bestRally: 0,
    rallyScore: 0,
    totalHits: 0,
    // True once the BAY row has been completed on this ball: the key that
    // lets a cleared DOCK bank open multiball.
    bayCompleted: false,
  };
}

// Add points, multiplied, and count the hit toward the rally total.
export function addScore(rules, base, log, message) {
  const gained = base * rules.multiplier;
  rules.score += gained;
  rules.rallyScore += gained;
  rules.totalHits += 1;
  if (rules.rallyScore > rules.bestRally) rules.bestRally = rules.rallyScore;
  if (message && log) log(message, gained);
  return gained;
}

// A bumper hit grows the combo while hits keep coming within 2.5 seconds;
// a long combo steps the multiplier up, one step at a time.
export function registerHit(rules, dt) {
  rules.combo += 1;
  rules.comboTimer = 2.5;
  if (rules.combo > 0 && rules.combo % 8 === 0 && rules.multiplier < MAX_MULTIPLIER) {
    rules.multiplier += 1;
    return true;
  }
  return false;
}

export function tickCombo(rules, dt) {
  if (rules.comboTimer > 0) {
    rules.comboTimer -= dt;
    if (rules.comboTimer <= 0) {
      rules.combo = 0;
    }
  }
}

// Light one BAY rollover. Lighting all three raises the multiplier and
// re-arms the row for another round.
export function lightRollover(rules, index, log) {
  if (rules.bayLit[index]) return false;
  rules.bayLit[index] = true;
  addScore(rules, POINTS.rollover, log, `Rollover ${'BAY'[index]} lit`);
  if (rules.bayLit.every(Boolean)) {
    rules.bayLit = [false, false, false];
    rules.bayCompleted = true;
    if (rules.multiplier < MAX_MULTIPLIER) rules.multiplier += 1;
    if (log) log('BAY complete — multiplier up!', 0);
    return true;
  }
  return false;
}

// Sink one DOCK drop target. Sinking all four resets the bank and, with the
// rollovers lit at least once this ball, opens multiball.
export function sinkDropTarget(rules, index, log) {
  if (rules.dockDown[index]) return false;
  rules.dockDown[index] = true;
  addScore(rules, POINTS.dropTarget, log, `Dock target ${'DOCK'[index]} sunk`);
  if (rules.dockDown.every(Boolean)) {
    rules.dockDown = [false, false, false, false];
    if (log) log('DOCK cleared — bank reset', 0);
    return true;
  }
  return false;
}

// Multiball opens when the player clears the dock bank while the BAY row is
// fully lit, or clears it twice in one ball. Two extra balls join the one
// already in play; every ball drained ends it.
export function tryOpenMultiball(rules, log) {
  if (rules.multiball) return false;
  rules.multiball = true;
  rules.multiballBalls = 2;
  if (log) log('MULTIBALL! Two more balls in the harbor!', 0);
  return true;
}

// A ball drained. Returns 'again' when multiball still has balls to lose,
// 'next' when another ball is owed, or 'over' when the game is done.
export function drainBall(rules) {
  rules.rallyScore = 0;
  rules.combo = 0;
  rules.comboTimer = 0;
  rules.bayCompleted = false;
  if (rules.multiball) {
    rules.multiballBalls -= 1;
    if (rules.multiballBalls > 0) return 'again';
    rules.multiball = false;
    rules.multiplier = 1;
  }
  rules.ballsLeft -= 1;
  if (rules.ballsLeft > 0) return 'next';
  return 'over';
}

// The high score lives in localStorage so it survives a reload. A missing
// or blocked storage just means the table starts at zero.
export function loadHighScore() {
  try {
    const raw = window.localStorage.getItem('neon-harbor-highscore');
    const n = raw === null ? 0 : parseInt(raw, 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function saveHighScore(score) {
  try {
    window.localStorage.setItem('neon-harbor-highscore', String(score));
  } catch {
    // A browser that blocks storage still plays fine.
  }
}
