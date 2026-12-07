// Players: one object per footballer, with a formation slot, a speed, stamina and a tackle
// clock. Movement is acceleration-based so a player gathers pace instead of teleporting,
// and sprinting spends stamina that only comes back when the player eases off.

import { BALL, FORMATION, PITCH, PLAYER, STEP } from './config.js';
import { clampToPitch, slotPosition } from './pitch.js';

let nextId = 1;

export function createPlayer(team, slotIndex) {
  const slot = FORMATION[slotIndex];
  return {
    id: nextId,
    team,
    slotIndex,
    role: slot.role,
    number: slotIndex + 1,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    stamina: PLAYER.staminaMax,
    tackleAt: -10, // last tackle time, in match seconds
    hasBall: false,
    // Where the AI wants this player to be; the controlled player ignores it.
    targetX: 0,
    targetY: 0,
  };
}

export function createTeam(team, random) {
  const players = FORMATION.map((_, i) => createPlayer(team, i));
  for (const player of players) {
    const home = slotPosition(team, player.slotIndex);
    // A little jitter so the two teams never stand in perfect mirror lines.
    player.x = home.x + (random() - 0.5) * 8;
    player.y = home.y + (random() - 0.5) * 8;
  }
  return players;
}

/** Put both teams on their formation spots for a kick-off. */
export function resetPositions(foxes, sharks, random) {
  for (const players of [foxes, sharks]) {
    for (const player of players) {
      const home = slotPosition(player.team, player.slotIndex);
      player.x = home.x + (random() - 0.5) * 8;
      player.y = home.y + (random() - 0.5) * 8;
      player.vx = 0;
      player.vy = 0;
      player.hasBall = false;
      player.stamina = PLAYER.staminaMax;
    }
  }
}

function speedFor(player, sprinting) {
  let speed = PLAYER.speed;
  if (sprinting && player.stamina > PLAYER.staminaFloor) speed *= PLAYER.sprintMultiplier;
  if (player.stamina < 25) speed *= PLAYER.tiredSpeed;
  return speed;
}

/**
 * Steer a player toward a direction for one fixed step. `sprinting` spends stamina; standing
 * still or jogging lets it come back.
 */
export function movePlayer(player, dx, dy, sprinting, now) {
  const len = Math.hypot(dx, dy);
  const wantSprint = sprinting && player.stamina > PLAYER.staminaFloor && len > 0;
  if (wantSprint) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * STEP);
  else player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * STEP);

  const speed = speedFor(player, wantSprint);
  const tx = len > 0 ? (dx / len) * speed : 0;
  const ty = len > 0 ? (dy / len) * speed : 0;
  const accel = PLAYER.accel * STEP;
  player.vx += Math.max(-accel, Math.min(accel, tx - player.vx));
  player.vy += Math.max(-accel, Math.min(accel, ty - player.vy));
  player.x += player.vx * STEP;
  player.y += player.vy * STEP;
  const clamped = clampToPitch(player.x, player.y, PLAYER.radius + 4);
  player.x = clamped.x;
  player.y = clamped.y;
  return now;
}

/** Distance between a player and a point. */
export function distanceTo(player, x, y) {
  return Math.hypot(player.x - x, player.y - y);
}

/** The outfield player of a team nearest a point (goalkeepers are never picked). */
export function nearestOutfield(players, x, y) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of players) {
    if (player.role === 'GK') continue;
    const d = distanceTo(player, x, y);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
}

/**
 * Can this player tackle right now? A tackle is a short lunge at the ball carrier that
 * needs its cooldown to have passed.
 */
export function canTackle(player, now) {
  return now - player.tackleAt >= PLAYER.tackleCooldown;
}

export function markTackle(player, now) {
  player.tackleAt = now;
}

/** True when the player is close enough to trap a slow ball or dribble with it. */
export function touchesBall(player, ball) {
  return ball.z < 20 && distanceTo(player, ball.x, ball.y) <= BALL.controlRadius + PLAYER.radius;
}
