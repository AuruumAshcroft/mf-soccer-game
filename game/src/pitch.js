// Pitch geometry: where the lines are, where each goal stands, and where a formation slot
// lands on the grass. Everything else asks here instead of hard-coding coordinates.

import { FORMATION, PITCH } from './config.js';

/** The centre of the goal a team attacks (the goal they shoot at). */
export function attackGoalCentre(attacksRight) {
  return {
    x: attacksRight ? PITCH.right : PITCH.left,
    y: PITCH.centreY,
  };
}

/** The centre of the goal a team defends. */
export function defendGoalCentre(attacksRight) {
  return {
    x: attacksRight ? PITCH.left : PITCH.right,
    y: PITCH.centreY,
  };
}

/** Is the point inside the goal mouth (between the posts, on the goal line)? */
export function insideGoalMouth(x, y) {
  const onLine = x <= PITCH.left || x >= PITCH.right;
  return onLine && Math.abs(y - PITCH.centreY) <= PITCH.goalHalf;
}

/** Which goal, if any, has the ball just crossed? 'left' | 'right' | null. */
export function crossedGoalLine(ball) {
  if (ball.x < PITCH.left && Math.abs(ball.y - PITCH.centreY) <= PITCH.goalHalf) return 'left';
  if (ball.x > PITCH.right && Math.abs(ball.y - PITCH.centreY) <= PITCH.goalHalf) return 'right';
  return null;
}

/** Clamp a point to the pitch, keeping a margin inside the lines. */
export function clampToPitch(x, y, margin) {
  return {
    x: Math.max(PITCH.left + margin, Math.min(PITCH.right - margin, x)),
    y: Math.max(PITCH.top + margin, Math.min(PITCH.bottom - margin, y)),
  };
}

/**
 * Where a formation slot lands for a team: slots are written from a team's own goal towards
 * the goal it attacks, then mirrored for the team attacking left.
 */
export function slotPosition(team, slotIndex, shiftX, shiftY) {
  const slot = FORMATION[slotIndex];
  const xFrac = team.attacksRight ? slot.x : 1 - slot.x;
  const x = PITCH.left + xFrac * (PITCH.right - PITCH.left) + (shiftX ?? 0);
  const y = PITCH.top + slot.y * (PITCH.bottom - PITCH.top) + (shiftY ?? 0);
  return clampToPitch(x, y, 20);
}

/**
 * The penalty box in front of the goal at the end a team attacks (pass !attacksRight for
 * the box a goalkeeper defends). The two ends are mirror images of each other.
 */
export function penaltyBox(attacksRight) {
  const nearLeft = !attacksRight;
  const depth = 150;
  const halfHeight = 150;
  return {
    x0: nearLeft ? PITCH.left : PITCH.right - depth,
    x1: nearLeft ? PITCH.left + depth : PITCH.right,
    y0: PITCH.centreY - halfHeight,
    y1: PITCH.centreY + halfHeight,
  };
}
