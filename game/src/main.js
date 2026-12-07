// Boot and the one loop: input is read every frame, the match advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The match moves between five phases: title, play, goal, restart and full time.
//
// ?seed=N fixes the random pattern. ?shot=kickoff|goal|fulltime (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import {
  ACTION_CONFIRM, ACTION_PASS, ACTION_SHOOT, ACTION_SWITCH, createInput,
} from './input.js';
import {
  PHASE_FULLTIME, PHASE_GOAL, PHASE_OUT, PHASE_PLAY, PHASE_TITLE,
  createMatch, startMatch, stepMatch,
} from './match.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const state = createMatch(createRandom(seed), audio);
const renderer = createRenderer(canvas);

// A read-only handle for play-testing: the score, clock and phase a test can assert on.
window.__match = state;

function runShot(name) {
  stageShot(name, state);
  let painted = 0;
  function paint() {
    renderer.draw(state);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    const actions = input.takeActions();
    const confirm = (actions & ACTION_CONFIRM) !== 0;
    if (confirm) audio.unlock();
    let started = false;
    if (confirm && (state.phase === PHASE_TITLE || state.phase === PHASE_FULLTIME)) {
      audio.click();
      startMatch(state);
      started = true;
      announce('Kick-off! Foxes against Sharks, two minutes.');
    }

    while (accumulator >= STEP) {
      if (state.phase === PHASE_PLAY) {
        // The Space that kicked off must not also pass the ball on the first touch.
        stepMatch(state, {
          move: input.move(),
          sprinting: input.sprinting(),
          actions: {
            pass: !started && (actions & ACTION_PASS) !== 0,
            shoot: !started && (actions & ACTION_SHOOT) !== 0,
            switch: !started && (actions & ACTION_SWITCH) !== 0,
          },
          face: input.facing(),
        });
      } else {
        stepMatch(state, null);
      }
      accumulator -= STEP;
    }
    if (state.phase === PHASE_FULLTIME && !state.announced) {
      state.announced = true;
      announce(`Full time. Foxes ${state.score.foxes}, Sharks ${state.score.sharks}. Press Space for a rematch.`);
    }
    renderer.draw(state);
  }

  // Leaving the tab pauses nothing (the clock only runs in play) but a hidden tab's frames
  // are dropped by MAX_FRAME, so the match never jumps forward unseen.
  announce('Foxes vs Sharks. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
