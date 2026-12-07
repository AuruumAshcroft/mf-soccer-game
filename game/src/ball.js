// The ball: position, velocity and height. A shot lifts it off the grass (z), gravity pulls
// it back down, and the walls keep it in play except across a goal mouth. The ball keeps a
// short trail so a fast pass or shot still reads at speed.

import { BALL, PITCH, STEP } from './config.js';
import { crossedGoalLine } from './pitch.js';

export function createBall() {
  return {
    x: PITCH.centreX,
    y: PITCH.centreY,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    // Who last touched it, as a player object or null; the match uses it for throw-ins.
    lastTouch: null,
    // The team key that last touched it ('foxes' | 'sharks' | null).
    lastTeam: null,
    // Match seconds of the last kick, and who kicked it: the kicker cannot trap its own
    // pass back before the ball has had a beat to travel.
    kickAt: -10,
    kicker: null,
    // Recent ground positions, newest first, for the motion trail.
    trail: [],
  };
}

export function resetBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.lastTouch = null;
  ball.lastTeam = null;
  ball.kickAt = -10;
  ball.kicker = null;
  ball.trail.length = 0;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/** Kick the ball in a direction: speed in px/s, rise in px/s of height. `now` is the match
 * clock, recorded so the kicker cannot trap its own kick straight back. */
export function kickBall(ball, dx, dy, speed, rise, kicker, now) {
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = rise ?? 0;
  if (kicker) {
    ball.lastTouch = kicker;
    ball.lastTeam = kicker.team.key;
    ball.kicker = kicker;
    ball.kickAt = now ?? 0;
  }
}

/**
 * Advance the ball one fixed step. Returns 'goal-left' | 'goal-right' when it crosses a goal
 * line inside the mouth and below the crossbar, 'out-left' | 'out-right' | 'out-top' |
 * 'out-bottom' when it leaves the pitch anywhere else, or null while play continues.
 */
export function stepBall(ball) {
  const drag = Math.pow(BALL.friction, STEP);
  ball.vx *= drag;
  ball.vy *= drag;
  const speed = ballSpeed(ball);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
  ball.x += ball.vx * STEP;
  ball.y += ball.vy * STEP;

  // Height: a shot rises, then gravity brings it back to the grass.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * STEP;
    ball.vz -= BALL.gravity * STEP;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }

  ball.trail.unshift({ x: ball.x, y: ball.y });
  if (ball.trail.length > 7) ball.trail.pop();

  // Across a goal line: a goal only counts below the crossbar, otherwise it sails over.
  const goal = crossedGoalLine(ball);
  if (goal && ball.z <= BALL.crossbar) return goal === 'left' ? 'goal-left' : 'goal-right';
  if (ball.x < PITCH.left - PITCH.goalDepth) return 'out-left';
  if (ball.x > PITCH.right + PITCH.goalDepth) return 'out-right';

  // The touchlines and the goal line outside the mouth bounce the ball back in: this is a
  // fast 5-a-side game, and a dead ball every few seconds would kill its flow.
  if (ball.y < PITCH.top) {
    ball.y = PITCH.top;
    ball.vy = Math.abs(ball.vy) * BALL.wallBounce;
  } else if (ball.y > PITCH.bottom) {
    ball.y = PITCH.bottom;
    ball.vy = -Math.abs(ball.vy) * BALL.wallBounce;
  }
  if (ball.x < PITCH.left && !goal) {
    ball.x = PITCH.left;
    ball.vx = Math.abs(ball.vx) * BALL.wallBounce;
  } else if (ball.x > PITCH.right && !goal) {
    ball.x = PITCH.right;
    ball.vx = -Math.abs(ball.vx) * BALL.wallBounce;
  }
  if (goal) return ball.x < PITCH.left ? 'out-left' : 'out-right';
  return null;
}
