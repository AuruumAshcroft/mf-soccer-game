// The match: kick-off, play, goals, restarts and full time. One fixed step moves the clock,
// the players, the ball and the crowd; the phases are title → play → (goal | restart) →
// full time, and any phase can be drawn from the state alone.

import {
  BALL, GOAL_PAUSE, MATCH_SECONDS, PITCH, PLAYER, RESTART_PAUSE, STEP, TEAMS,
} from './config.js';
import { ballSpeed, createBall, kickBall, resetBall, stepBall } from './ball.js';
import { attackGoalCentre, clampToPitch, defendGoalCentre } from './pitch.js';
import {
  canTackle, createTeam, distanceTo, markTackle, movePlayer, nearestOutfield,
  resetPositions, touchesBall,
} from './players.js';
import { carrierDecision, pickPassTarget, stepAi, trySave } from './ai.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_OUT = 'out';
export const PHASE_FULLTIME = 'fulltime';

const SWITCH_COOLDOWN = 0.3;
const AI_DECISION_EVERY = 0.4;

export function createMatch(random, audio) {
  const foxes = createTeam(TEAMS.foxes, random);
  const sharks = createTeam(TEAMS.sharks, random);
  const ball = createBall();
  const state = {
    phase: PHASE_TITLE,
    random,
    audio,
    foxes,
    sharks,
    ball,
    score: { foxes: 0, sharks: 0 },
    clock: MATCH_SECONDS,
    elapsed: 0,
    carrier: null,
    controlled: nearestOutfield(foxes, ball.x, ball.y),
    phaseTimer: 0,
    lastGoalTeam: null,
    lastGoalMinute: '',
    excitement: 0,
    confetti: [],
    stats: {
      foxes: { passes: 0, shots: 0, tackles: 0 },
      sharks: { passes: 0, shots: 0, tackles: 0 },
    },
    aiDecisionAt: 0,
    switchAt: -10,
    // The team that kicks off after a goal: the team that conceded.
    kickoffTeam: 'foxes',
    message: '',
  };
  resetBall(ball, PITCH.centreX, PITCH.centreY);
  return state;
}

/** Formation reset for a kick-off, with the kicking team's forward on the ball. */
export function kickoff(state) {
  const { random } = state;
  resetPositions(state.foxes, state.sharks, random);
  resetBall(state.ball, PITCH.centreX, PITCH.centreY);
  const kickers = state.kickoffTeam === 'foxes' ? state.foxes : state.sharks;
  const forward = kickers.find((p) => p.role === 'FW');
  state.carrier = forward;
  forward.x = PITCH.centreX - (state.kickoffTeam === 'foxes' ? 24 : -24);
  forward.y = PITCH.centreY;
  state.controlled = state.kickoffTeam === 'foxes'
    ? forward
    : nearestOutfield(state.foxes, state.ball.x, state.ball.y);
  state.phase = PHASE_PLAY;
  state.phaseTimer = 0;
}

export function startMatch(state) {
  state.score = { foxes: 0, sharks: 0 };
  state.clock = MATCH_SECONDS;
  state.elapsed = 0;
  state.stats = {
    foxes: { passes: 0, shots: 0, tackles: 0 },
    sharks: { passes: 0, shots: 0, tackles: 0 },
  };
  state.kickoffTeam = 'foxes';
  state.lastGoalTeam = null;
  state.announced = false;
  state.confetti.length = 0;
  state.excitement = 0;
  state.audio.whistle(1);
  kickoff(state);
}

function clockText(state) {
  const seconds = Math.max(0, Math.ceil(state.clock));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

function spawnConfetti(state, x, y) {
  for (let i = 0; i < 90; i += 1) {
    state.confetti.push({
      x,
      y,
      vx: (state.random() - 0.5) * 420,
      vy: -state.random() * 380 - 60,
      life: 1.6 + state.random() * 0.8,
      age: 0,
      color: ['#ffd23f', '#e23b3b', '#2f7fe0', '#f5f0e6', '#7ede9b'][i % 5],
      size: 4 + state.random() * 5,
    });
  }
}

function stepConfetti(state) {
  for (const piece of state.confetti) {
    piece.age += STEP;
    piece.vy += 520 * STEP;
    piece.x += piece.vx * STEP;
    piece.y += piece.vy * STEP;
  }
  state.confetti = state.confetti.filter((piece) => piece.age < piece.life && piece.y < 730);
}

/** The goal a shot is aimed at, with a little spread so not every shot is on target. */
function shootAt(state, shooter) {
  const goal = attackGoalCentre(shooter.team.attacksRight);
  const spread = (state.random() - 0.5) * 56;
  const aimY = Math.max(
    PITCH.centreY - PITCH.goalHalf + 8,
    Math.min(PITCH.centreY + PITCH.goalHalf - 8, goal.y + spread),
  );
  const distance = distanceTo(shooter, goal.x, goal.y);
  const power = BALL.shotSpeed * (distance > 420 ? 0.92 : 1);
  kickBall(state.ball, goal.x - shooter.x, aimY - shooter.y, power, BALL.shotRise * (0.6 + state.random() * 0.7), shooter, state.elapsed);
  state.stats[shooter.team.key].shots += 1;
  state.carrier = null;
  state.audio.kick(1);
}

/** Pass to the teammate best aligned with where the carrier is facing or moving. */
function passBall(state, passer, faceX, faceY) {
  const mates = passer.team.key === 'foxes' ? state.foxes : state.sharks;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    if (mate === passer || mate.role === 'GK') continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const d = Math.hypot(dx, dy);
    if (d < 50 || d > 560) continue;
    const align = (dx * faceX + dy * faceY) / d;
    const forward = passer.team.attacksRight ? dx : -dx;
    const score = align * 2.2 + forward / 260 - d / 700;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return false;
  // Lead the receiver slightly so the pass travels to where they are going, not where they are.
  const lead = 0.22;
  const tx = best.x + best.vx * lead;
  const ty = best.y + best.vy * lead;
  kickBall(state.ball, tx - passer.x, ty - passer.y, BALL.passSpeed, 0, passer, state.elapsed);
  state.stats[passer.team.key].passes += 1;
  state.carrier = null;
  state.audio.kick(0.6);
  return true;
}

function onGoal(state, side) {
  // The Foxes defend the left goal and attack the right: a ball crossing the left line is a
  // Sharks goal, and a ball crossing the right line is a Foxes goal.
  const scorer = side === 'left' ? 'sharks' : 'foxes';
  state.score[scorer] += 1;
  state.lastGoalTeam = scorer;
  state.lastGoalMinute = clockText(state);
  state.kickoffTeam = scorer === 'foxes' ? 'sharks' : 'foxes';
  state.phase = PHASE_GOAL;
  state.phaseTimer = GOAL_PAUSE;
  state.carrier = null;
  state.excitement = 1;
  const goalX = side === 'left' ? PITCH.left : PITCH.right;
  spawnConfetti(state, goalX, PITCH.centreY);
  state.audio.cheer();
  state.audio.whistle(1);
}

function onOut(state, side) {
  // The ball sailed over the bar or past the goal: a goal kick for the team defending that
  // end (the Foxes defend the left goal, the Sharks the right).
  const defending = side === 'left' ? 'foxes' : 'sharks';
  const keepers = defending === 'foxes' ? state.foxes : state.sharks;
  const keeper = keepers.find((p) => p.role === 'GK');
  const goal = defendGoalCentre(TEAMS[defending].attacksRight);
  resetBall(state.ball, goal.x + (TEAMS[defending].attacksRight ? 60 : -60), PITCH.centreY);
  state.carrier = keeper;
  keeper.x = state.ball.x;
  keeper.y = state.ball.y;
  state.phase = PHASE_OUT;
  state.phaseTimer = RESTART_PAUSE;
}

function fullTime(state) {
  state.phase = PHASE_FULLTIME;
  state.phaseTimer = 0;
  state.carrier = null;
  state.audio.whistle(3);
}

/** Keep the controlled player on the Foxes outfielder nearest the ball. */
function autoSwitch(state) {
  // Whoever has the ball for the Foxes is always the player you drive: a teammate who
  // traps a pass becomes yours at once, so play never stalls on an AI carrier.
  if (state.carrier && state.carrier.team.key === 'foxes' && state.carrier.role !== 'GK') {
    if (state.controlled !== state.carrier) {
      state.controlled = state.carrier;
      state.switchAt = state.elapsed;
    }
    return;
  }
  if (state.elapsed - state.switchAt < SWITCH_COOLDOWN) return;
  const best = nearestOutfield(state.foxes, state.ball.x, state.ball.y);
  if (best && best !== state.controlled) {
    state.controlled = best;
    state.switchAt = state.elapsed;
  }
}

/**
 * Drive the controlled player for one step: move, dribble, pass, shoot, switch. Returns
 * nothing; the match state carries the result.
 */
function stepControlled(state, move, sprinting, actions, face) {
  const player = state.controlled;
  movePlayer(player, move.x, move.y, sprinting, state.elapsed);
  if (state.carrier === player) {
    // Dribble: the ball rides just ahead of the carrier, in the direction they face.
    state.ball.x = player.x + face.x * BALL.dribbleOffset;
    state.ball.y = player.y + face.y * BALL.dribbleOffset;
    state.ball.z = 0;
    state.ball.vx = player.vx;
    state.ball.vy = player.vy;
    if (actions.pass) passBall(state, player, face.x, face.y);
    else if (actions.shoot) shootAt(state, player);
  } else if (actions.switch) {
    const mates = state.foxes.filter((p) => p.role !== 'GK' && p !== player);
    let best = null;
    let bestDistance = Infinity;
    for (const mate of mates) {
      const d = distanceTo(mate, state.ball.x, state.ball.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = mate;
      }
    }
    if (best) {
      state.controlled = best;
      state.switchAt = state.elapsed;
    }
  }
}

/** A defender lunging into the carrier wins the ball — sometimes. A failed tackle beats the
 * tackler instead: it still spends the cooldown, so pressing is a gamble, not a guarantee,
 * and a team that keeps the ball can build a move instead of losing it every second. */
function stepTackles(state) {
  if (!state.carrier) return;
  const carrier = state.carrier;
  const defenders = carrier.team.key === 'foxes' ? state.sharks : state.foxes;
  for (const defender of defenders) {
    if (defender.role === 'GK') continue;
    if (!canTackle(defender, state.elapsed)) continue;
    if (distanceTo(defender, carrier.x, carrier.y) > PLAYER.tackleRadius + PLAYER.radius) continue;
    markTackle(defender, state.elapsed);
    if (state.random() > 0.6) return; // beaten: the carrier keeps the ball and goes past
    state.stats[defender.team.key].tackles += 1;
    state.carrier = defender;
    state.ball.x = defender.x;
    state.ball.y = defender.y;
    state.audio.kick(0.3);
    return;
  }
}

/** A slow ball touching a player is trapped: that player becomes the carrier. A pass
 * (up to pass speed) can be trapped on contact; a shot cannot — it must be saved or scored.
 * The player who just kicked it cannot trap it straight back for a beat, so a pass
 * actually leaves their feet. */
function stepTrapping(state) {
  if (state.carrier) return;
  if (ballSpeed(state.ball) > BALL.passSpeed || state.ball.z >= 20) return;
  const all = [...state.foxes, ...state.sharks];
  for (const player of all) {
    if (player === state.ball.kicker && state.elapsed - state.ball.kickAt < 0.35) continue;
    if (distanceTo(player, state.ball.x, state.ball.y) <= BALL.controlRadius + PLAYER.radius) {
      state.carrier = player;
      state.ball.vx = 0;
      state.ball.vy = 0;
      return;
    }
  }
}

/** Dribble the AI carrier up the pitch every step, veering away from the nearest presser,
 * with the ball glued to its feet like the human's dribble. */
function dribbleCarrier(state, carrier, opponents) {
  const goal = attackGoalCentre(carrier.team.attacksRight);
  const presser = nearestOutfield(opponents, carrier.x, carrier.y);
  let dx = goal.x - carrier.x;
  let dy = goal.y - carrier.y;
  if (presser && distanceTo(presser, carrier.x, carrier.y) < 70) {
    dx += (carrier.x - presser.x) * 1.2;
    dy += (carrier.y - presser.y) * 1.2;
  }
  const len = Math.hypot(dx, dy) || 1;
  movePlayer(carrier, dx / len, dy / len, false, state.elapsed);
  state.ball.x = carrier.x + (dx / len) * BALL.dribbleOffset;
  state.ball.y = carrier.y + (dy / len) * BALL.dribbleOffset;
  state.ball.vx = carrier.vx;
  state.ball.vy = carrier.vy;
}

/** The AI carrier's decisions, a few times a second. Dribbling itself runs every step. */
function stepAiCarrier(state) {
  if (!state.carrier) return;
  // A goalkeeper who collects the ball distributes it up the pitch instead of holding it.
  if (state.carrier.role === 'GK') {
    if (state.elapsed < state.aiDecisionAt) return;
    state.aiDecisionAt = state.elapsed + AI_DECISION_EVERY;
    const keeper = state.carrier;
    const mates = keeper.team.key === 'foxes' ? state.foxes : state.sharks;
    const target = pickPassTarget(keeper, mates);
    if (target) {
      kickBall(state.ball, target.x - keeper.x, target.y - keeper.y, BALL.passSpeed, 0, keeper, state.elapsed);
      state.carrier = null;
      state.audio.kick(0.5);
    }
    return;
  }
  if (state.carrier.team.key === 'foxes') return; // Foxes carriers are always the human's.
  const carrier = state.carrier;
  dribbleCarrier(state, carrier, state.foxes);
  if (state.elapsed < state.aiDecisionAt) return;
  state.aiDecisionAt = state.elapsed + AI_DECISION_EVERY;
  const mates = state.sharks;
  const opponents = state.foxes;
  const choice = carrierDecision(carrier, state.ball, mates, opponents, state.random);
  if (choice === 'shot') {
    shootAt(state, carrier);
  } else if (choice === 'pass') {
    const target = pickPassTarget(carrier, mates);
    if (target) {
      const lead = 0.22;
      kickBall(state.ball, target.x + target.vx * lead - carrier.x, target.y + target.vy * lead - carrier.y, BALL.passSpeed, 0, carrier, state.elapsed);
      state.stats.sharks.passes += 1;
      state.carrier = null;
      state.audio.kick(0.6);
    }
  }
}

/** One fixed step of the match. `input` is { move, sprinting, actions, face } or null on menus. */
export function stepMatch(state, input) {
  state.excitement = Math.max(0, state.excitement - STEP * 0.22);
  stepConfetti(state);

  if (state.phase === PHASE_TITLE || state.phase === PHASE_FULLTIME) {
    // The title screen idles with the teams in formation; full time freezes the result.
    if (state.phase === PHASE_TITLE) {
      const home = state.ball;
      home.x = PITCH.centreX + Math.sin(state.elapsed * 0.4) * 6;
      home.y = PITCH.centreY + Math.cos(state.elapsed * 0.3) * 4;
    }
    state.elapsed += STEP;
    return;
  }

  if (state.phase === PHASE_GOAL) {
    state.phaseTimer -= STEP;
    if (state.phaseTimer <= 0) kickoff(state);
    state.elapsed += STEP;
    return;
  }

  if (state.phase === PHASE_OUT) {
    state.phaseTimer -= STEP;
    if (state.phaseTimer <= 0) state.phase = PHASE_PLAY;
    state.elapsed += STEP;
    return;
  }

  // PHASE_PLAY
  state.elapsed += STEP;
  state.clock -= STEP;
  if (state.clock <= 0) {
    state.clock = 0;
    fullTime(state);
    return;
  }

  if (input) stepControlled(state, input.move, input.sprinting, input.actions, input.face);
  stepAiCarrier(state);
  stepAi(state.foxes, state.sharks, state.ball, state.carrier, state.controlled, state.random, state.elapsed);
  stepTackles(state);

  if (!state.carrier) {
    const outcome = stepBall(state.ball);
    if (outcome === 'goal-left') onGoal(state, 'left');
    else if (outcome === 'goal-right') onGoal(state, 'right');
    else if (outcome === 'out-left') onOut(state, 'left');
    else if (outcome === 'out-right') onOut(state, 'right');
  } else {
    // A carrier keeps the ball glued to their feet; the ball never rolls free.
    state.ball.trail.unshift({ x: state.ball.x, y: state.ball.y });
    if (state.ball.trail.length > 7) state.ball.trail.pop();
  }

  stepTrapping(state);
  for (const keeper of [...state.foxes, ...state.sharks].filter((p) => p.role === 'GK')) {
    if (!state.carrier) trySave(keeper, state.ball, state.random, state.elapsed);
  }
  autoSwitch(state);
}

/** Human-readable result line for the full-time screen. */
export function resultLine(state) {
  const { foxes, sharks } = state.score;
  if (foxes > sharks) return 'FOXES WIN THE CUP!';
  if (sharks > foxes) return 'SHARKS TAKE IT — REMATCH?';
  return 'DEAD LEVEL — A DRAW!';
}

export function matchClock(state) {
  return clockText(state);
}
