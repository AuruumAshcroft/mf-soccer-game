// Staged scenes for screenshots: each one builds a real match state with the game's own
// code and lets the renderer paint it, so a screenshot is a render of the game, not a mock.
// ?shot=kickoff stages a match in progress, ?shot=goal a goal celebration, ?shot=fulltime
// the result screen. Every scene is painted twice and then sets window.__shotReady.

import { PITCH } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, startMatch } from './match.js';
import { resetBall } from './ball.js';
import { clampToPitch } from './pitch.js';

function midfieldTussle(state) {
  // A pass travelling across midfield: the ball is loose and fast, both teams converging.
  const fox = state.foxes.find((p) => p.role === 'MF');
  const shark = state.sharks.find((p) => p.role === 'MF');
  resetBall(state.ball, PITCH.centreX - 40, PITCH.centreY - 30);
  state.ball.vx = 420;
  state.ball.vy = 120;
  state.carrier = null;
  fox.x = PITCH.centreX - 110;
  fox.y = PITCH.centreY - 60;
  shark.x = PITCH.centreX + 60;
  shark.y = PITCH.centreY + 40;
  state.controlled = fox;
  state.clock = 74; // 1:14 gone — a match well under way.
}

function goalScene(state) {
  // The ball is in the Sharks' net, the crowd is up, the banner is on.
  state.score = { foxes: 2, sharks: 1 };
  state.lastGoalTeam = 'foxes';
  state.lastGoalMinute = '1:22';
  resetBall(state.ball, PITCH.right - 6, PITCH.centreY + 8);
  state.ball.vx = 120;
  state.carrier = null;
  state.phase = PHASE_GOAL;
  state.phaseTimer = 2.2;
  state.excitement = 1;
  const forward = state.foxes.find((p) => p.role === 'FW');
  forward.x = PITCH.right - 190;
  forward.y = PITCH.centreY - 40;
  state.controlled = forward;
  state.clock = 38;
}

function fulltimeScene(state) {
  state.score = { foxes: 3, sharks: 2 };
  state.stats = {
    foxes: { passes: 41, shots: 9, tackles: 12 },
    sharks: { passes: 35, shots: 7, tackles: 10 },
  };
  state.clock = 0;
  state.phase = PHASE_FULLTIME;
  resetBall(state.ball, PITCH.centreX, PITCH.centreY);
  state.carrier = null;
  // Spread the teams out across the pitch behind the result panel.
  for (const players of [state.foxes, state.sharks]) {
    for (const player of players) {
      const home = clampToPitch(player.x + (state.random() - 0.5) * 120, player.y + (state.random() - 0.5) * 90, 20);
      player.x = home.x;
      player.y = home.y;
    }
  }
}

/**
 * Stage a screenshot scene on a match that has already started (startMatch runs first, so
 * the teams are in formation and the clock is running). Returns the phase to paint.
 */
export function stageShot(name, state) {
  startMatch(state);
  if (name === 'kickoff') midfieldTussle(state);
  else if (name === 'goal') goalScene(state);
  else if (name === 'fulltime') fulltimeScene(state);
  else midfieldTussle(state);
  return state.phase;
}
