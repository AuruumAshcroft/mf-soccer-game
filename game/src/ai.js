// The brains of the eleven players you do not control: pressing, holding shape, supporting
// a move, and — when a Shark has the ball — picking a pass or a shot. The Foxes' AI teammates
// use the same code, so both sides play the same game.

import { BALL, PITCH, PLAYER, STEP } from './config.js';
import { attackGoalCentre, defendGoalCentre, penaltyBox, slotPosition } from './pitch.js';
import { distanceTo, movePlayer, nearestOutfield } from './players.js';
import { ballSpeed, kickBall } from './ball.js';

/** How far a player drifts from its formation slot toward the ball, as a fraction. */
const SHAPE_PULL = 0.35;
/** Inside this distance of the ball, the nearest opponent presses the carrier. */
const PRESS_RADIUS = 190;
/** Inside this distance of the goal, an AI carrier shoots instead of passing. */
const SHOOT_RANGE = 380;

/**
 * Where an AI player wants to stand when its team does not have the ball: its formation
 * slot, pulled toward the ball so the team stays compact around play.
 */
export function shapeTarget(player, ball) {
  const home = slotPosition(player.team, player.slotIndex);
  return {
    x: home.x + (ball.x - home.x) * SHAPE_PULL,
    y: home.y + (ball.y - home.y) * SHAPE_PULL,
  };
}

/**
 * Where an AI player wants to stand when its team has the ball: push up the pitch and spread
 * wide, so a pass always has somewhere to go.
 */
function supportTarget(player, ball) {
  const home = slotPosition(player.team, player.slotIndex);
  const forward = player.team.attacksRight ? 90 : -90;
  const wide = player.slotIndex % 2 === 0 ? -46 : 46;
  return {
    x: home.x + forward + (ball.x - home.x) * 0.22,
    y: home.y + wide + (ball.y - home.y) * 0.22,
  };
}

/** Steer an AI player toward a point at jogging pace. */
function jogTo(player, x, y, now) {
  const dx = x - player.x;
  const dy = y - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 6) {
    movePlayer(player, 0, 0, false, now);
    return;
  }
  movePlayer(player, dx / d, dy / d, false, now);
}

/**
 * Goalkeeper: shuffle along the goal line tracking the ball, and rush out to smother a slow
 * ball that comes inside the box.
 */
export function stepGoalkeeper(player, ball, now) {
  const home = defendGoalCentre(player.team.attacksRight);
  // The box in front of the goal this keeper defends: a team attacking right defends left.
  const box = penaltyBox(!player.team.attacksRight);
  const ballInBox =
    ball.x >= box.x0 && ball.x <= box.x1 && ball.y >= box.y0 && ball.y <= box.y1;
  const loose = ballSpeed(ball) < BALL.trapSpeed && ball.z < 20;
  if (ballInBox && loose && distanceTo(player, ball.x, ball.y) < 190) {
    jogTo(player, ball.x, ball.y, now);
    return;
  }
  // Stand on the line between the ball and the centre of the goal, a step off the line.
  const t = 0.22;
  const gx = home.x + (ball.x - home.x) * t;
  const gy = PITCH.centreY + (ball.y - PITCH.centreY) * 0.45;
  const clamped = {
    x: Math.max(box.x0 + 14, Math.min(box.x1 - 14, gx)),
    y: Math.max(PITCH.centreY - PITCH.goalHalf - 6, Math.min(PITCH.centreY + PITCH.goalHalf + 6, gy)),
  };
  jogTo(player, clamped.x, clamped.y, now);
}

/**
 * Try to save a shot: when a fast ball is heading at this keeper's goal and passes close,
 * the keeper gets a hand to it and parries it wide.
 */
export function trySave(keeper, ball, random, now) {
  if (ball.z > BALL.crossbar) return false;
  const goal = defendGoalCentre(keeper.team.attacksRight);
  const towardGoal = keeper.team.attacksRight ? ball.vx < -260 : ball.vx > 260;
  if (!towardGoal) return false;
  if (distanceTo(keeper, ball.x, ball.y) > 58) return false;
  if (random() > 0.62) return false; // not every shot is saveable
  const away = keeper.team.attacksRight ? 1 : -1;
  const side = ball.y > PITCH.centreY ? 1 : -1;
  kickBall(ball, away * 0.7, side * 0.7, 430, 60, keeper, now);
  return true;
}

/**
 * What an AI ball carrier does with the ball: shoot when close, pass when pressed, otherwise
 * dribble up the pitch. Returns 'shot' | 'pass' | 'dribble'.
 */
export function carrierDecision(player, ball, teammates, opponents, random) {
  const goal = attackGoalCentre(player.team.attacksRight);
  const goalDistance = distanceTo(player, goal.x, goal.y);
  const nearestOpponent = opponents.reduce((best, other) => {
    const d = distanceTo(other, player.x, player.y);
    return d < best.d ? { player: other, d } : best;
  }, { player: null, d: Infinity });
  if (goalDistance < SHOOT_RANGE && random() < 0.65) return 'shot';
  if (nearestOpponent.d < 55 && random() < 0.7) return 'pass';
  if (goalDistance < SHOOT_RANGE * 0.6 && random() < 0.35) return 'shot';
  return 'dribble';
}

/** Pick the teammate a pass should travel to: ahead of the carrier, open, and up the pitch. */
export function pickPassTarget(carrier, teammates) {
  const goal = attackGoalCentre(carrier.team.attacksRight);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === carrier || mate.role === 'GK') continue;
    const dx = mate.x - carrier.x;
    const dy = mate.y - carrier.y;
    const d = Math.hypot(dx, dy);
    if (d < 40 || d > 520) continue;
    const forward = carrier.team.attacksRight ? dx : -dx;
    const progress = (goal.x - mate.x) * (carrier.team.attacksRight ? -1 : 1);
    const score = forward * 1.4 - d * 0.4 + progress * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best ?? teammates.find((mate) => mate !== carrier && mate.role !== 'GK') ?? null;
}

/**
 * One fixed step for every AI player. `controlled` is the Foxes player the human drives and
 * is skipped. `carrier` is whoever has the ball, or null for a loose ball.
 */
export function stepAi(foxes, sharks, ball, carrier, controlled, random, now) {
  const all = [...foxes, ...sharks];
  for (const player of all) {
    if (player === controlled) continue;
    const mates = player.team.key === 'foxes' ? foxes : sharks;
    if (player.role === 'GK') {
      stepGoalkeeper(player, ball, now);
      continue;
    }
    if (carrier === player) {
      // The carrier's movement is driven by stepAiCarrier in match.js, every step; this
      // loop must not stop it (a movePlayer(0, 0) here would cancel every dribble).
      continue;
    }
    const myTeamHasBall = carrier !== null && carrier.team.key === player.team.key;
    if (myTeamHasBall) {
      const target = supportTarget(player, ball);
      jogTo(player, target.x, target.y, now);
      continue;
    }
    // Defending: the nearest outfield player presses the ball, the rest hold shape.
    const presser = carrier ? nearestOutfield(mates, ball.x, ball.y) : null;
    const ballNear = distanceTo(player, ball.x, ball.y) < PRESS_RADIUS;
    if ((presser === player && carrier) || (!carrier && ballNear && nearestOutfield(mates, ball.x, ball.y) === player)) {
      jogTo(player, ball.x, ball.y, now);
    } else {
      const target = shapeTarget(player, ball);
      jogTo(player, target.x, target.y, now);
    }
  }
}
