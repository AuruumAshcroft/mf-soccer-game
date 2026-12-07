// Everything the eye sees: the stands and crowd, the marked pitch, the goals, the players,
// the ball with its trail and its shadow, the confetti, the scoreboard and the banners. The
// canvas is a fixed 1280x720 logical area scaled by CSS, so every drawing decision below is
// in pitch coordinates and never depends on the window.

import { BALL, FONT, PALETTE, PITCH, PLAYER, VIEW } from './config.js';
import {
  PHASE_FULLTIME, PHASE_GOAL, PHASE_TITLE, matchClock, resultLine,
} from './match.js';
import { createRandom } from './random.js';

/** Crowd dots in the stands, placed once at boot from a fixed seed. */
function buildCrowd() {
  const random = createRandom(20261207);
  const dots = [];
  for (let i = 0; i < 900; i += 1) {
    const top = random() < 0.5;
    dots.push({
      x: 24 + random() * (VIEW.width - 48),
      y: top ? 12 + random() * 76 : 632 + random() * 76,
      r: 2.2 + random() * 2.4,
      color: PALETTE.crowd[Math.floor(random() * PALETTE.crowd.length)],
      phase: random() * Math.PI * 2,
      speed: 6 + random() * 5,
    });
  }
  return dots;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const crowd = buildCrowd();

  function drawCrowd(state) {
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(0, 0, VIEW.width, 100);
    ctx.fillRect(0, 620, VIEW.width, 100);
    ctx.fillStyle = PALETTE.standEdge;
    ctx.fillRect(0, 96, VIEW.width, 4);
    ctx.fillRect(0, 620, VIEW.width, 4);
    const jump = state.excitement;
    for (const dot of crowd) {
      const bounce = jump > 0 ? Math.abs(Math.sin(state.elapsed * dot.speed + dot.phase)) * 14 * jump : 0;
      ctx.fillStyle = dot.color;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y - bounce, dot.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPitch() {
    // Mow stripes.
    const stripes = 10;
    const stripeWidth = (PITCH.right - PITCH.left) / stripes;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.left + i * stripeWidth, PITCH.top, stripeWidth + 1, PITCH.bottom - PITCH.top);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    // Boundary.
    ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.centreX, PITCH.top);
    ctx.lineTo(PITCH.centreX, PITCH.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.centreX, PITCH.centreY, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(PITCH.centreX, PITCH.centreY, 5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [-1, 1]) {
      const x = side < 0 ? PITCH.left : PITCH.right;
      const boxDepth = 150;
      const boxHalf = 150;
      const sixDepth = 62;
      const sixHalf = 92;
      ctx.strokeRect(
        side < 0 ? x : x - boxDepth,
        PITCH.centreY - boxHalf,
        boxDepth,
        boxHalf * 2,
      );
      ctx.strokeRect(
        side < 0 ? x : x - sixDepth,
        PITCH.centreY - sixHalf,
        sixDepth,
        sixHalf * 2,
      );
      // Penalty spot.
      ctx.beginPath();
      ctx.arc(side < 0 ? x + 104 : x - 104, PITCH.centreY, 4, 0, Math.PI * 2);
      ctx.fill();
      // Corner arcs.
      ctx.beginPath();
      ctx.arc(x, PITCH.top, 16, side < 0 ? 0 : Math.PI / 2, side < 0 ? Math.PI / 2 : Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, PITCH.bottom, 16, side < 0 ? -Math.PI / 2 : Math.PI, side < 0 ? 0 : Math.PI * 1.5);
      ctx.stroke();
    }
  }

  function drawGoals() {
    for (const side of [-1, 1]) {
      const x = side < 0 ? PITCH.left : PITCH.right;
      const depth = PITCH.goalDepth;
      const y0 = PITCH.centreY - PITCH.goalHalf;
      const y1 = PITCH.centreY + PITCH.goalHalf;
      // Net.
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(side < 0 ? x - depth : x, y0, depth, y1 - y0);
      ctx.strokeStyle = PALETTE.net;
      ctx.lineWidth = 1;
      for (let gy = y0; gy <= y1; gy += 10) {
        ctx.beginPath();
        ctx.moveTo(side < 0 ? x - depth : x, gy);
        ctx.lineTo(side < 0 ? x : x + depth, gy);
        ctx.stroke();
      }
      for (let gx = 0; gx <= depth; gx += 9) {
        ctx.beginPath();
        ctx.moveTo(side < 0 ? x - gx : x + gx, y0);
        ctx.lineTo(side < 0 ? x - gx : x + gx, y1);
        ctx.stroke();
      }
      // Frame: two posts and the bar.
      ctx.strokeStyle = PALETTE.goalFrame;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(side < 0 ? x - depth : x + depth, y0);
      ctx.lineTo(side < 0 ? x - depth : x + depth, y1);
      ctx.lineTo(x, y1);
      ctx.stroke();
    }
  }

  function drawPlayer(player, state) {
    const isControlled = state.controlled === player;
    // Shadow.
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(player.x + 2, player.y + 5, PLAYER.radius, PLAYER.radius * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled player: a white ring and a marker above, so you always find your player.
    if (isControlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - PLAYER.radius - 16);
      ctx.lineTo(player.x - 7, player.y - PLAYER.radius - 26);
      ctx.lineTo(player.x + 7, player.y - PLAYER.radius - 26);
      ctx.closePath();
      ctx.fill();
    }
    // Body: kit colour with a dark rim and a trim stripe.
    ctx.fillStyle = player.team.kit;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = player.team.kitDark;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = player.team.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius - 5, -0.6, 0.6);
    ctx.stroke();
    // Shirt number.
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), player.x, player.y + 0.5);
    // Tired players sag: a grey ring when stamina runs low.
    if (player.stamina < 25 && player.role !== 'GK') {
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.radius + 9, -Math.PI / 2, -Math.PI / 2 + (player.stamina / 25) * Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawBall(ball) {
    // Motion trail, fading behind the ball.
    for (let i = ball.trail.length - 1; i >= 1; i -= 1) {
      const point = ball.trail[i];
      const alpha = 0.28 * (1 - i / ball.trail.length);
      ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(point.x, point.y, BALL.radius * (1 - i / (ball.trail.length + 2)), 0, Math.PI * 2);
      ctx.fill();
    }
    // Shadow on the grass, then the ball itself lifted by its height.
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(ball.x + 2, ball.y + 4, BALL.radius, BALL.radius * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    const lift = ball.z * 0.55;
    const scale = 1 + ball.z / 260;
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, BALL.radius * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ballMark;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ballMark;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, 2.6 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawConfetti(state) {
    for (const piece of state.confetti) {
      ctx.globalAlpha = Math.max(0, 1 - piece.age / piece.life);
      ctx.fillStyle = piece.color;
      ctx.fillRect(piece.x, piece.y, piece.size, piece.size * 0.6);
    }
    ctx.globalAlpha = 1;
  }

  function drawScoreboard(state) {
    const width = 560;
    const height = 76;
    const x = (VIEW.width - width) / 2;
    const y = 12;
    ctx.fillStyle = PALETTE.hud;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 12);
    ctx.fill();
    ctx.textBaseline = 'middle';
    // Foxes (left, red) and Sharks (right, blue).
    ctx.font = `bold 24px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ff6b5e';
    ctx.fillText('FOXES', x + 168, y + 26);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#6db3ff';
    ctx.fillText('SHARKS', x + width - 168, y + 26);
    // Score, big in the middle.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText(`${state.score.foxes}  –  ${state.score.sharks}`, x + width / 2, y + 26);
    // Clock, under the score.
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(matchClock(state), x + width / 2, y + 60);
    // Small team tags at the bar's ends.
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('YOU', x + 14, y + height / 2);
    ctx.textAlign = 'right';
    ctx.fillText('CPU', x + width - 14, y + height / 2);
  }

  function drawStamina(state) {
    const player = state.controlled;
    if (!player || state.phase === PHASE_TITLE) return;
    const x = 24;
    const y = VIEW.height - 66;
    const width = 210;
    const height = 14;
    ctx.fillStyle = PALETTE.hud;
    ctx.beginPath();
    ctx.roundRect(x - 10, y - 24, width + 20, 52, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`STAMINA  #${player.number} ${player.role}`, x, y - 12);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 7);
    ctx.fill();
    const frac = player.stamina / 100;
    ctx.fillStyle = frac > 0.5 ? '#7ede9b' : frac > 0.25 ? '#ffd23f' : '#ff6b5e';
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(8, width * frac), height, 7);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('SHIFT sprint · SPACE pass · X shoot · Q switch player', x, y + 26);
  }

  function banner(text, subtext) {
    ctx.fillStyle = 'rgba(10,14,22,0.55)';
    ctx.fillRect(0, 250, VIEW.width, 150);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.banner;
    ctx.font = `bold 84px ${FONT}`;
    ctx.fillText(text, VIEW.width / 2, 305);
    if (subtext) {
      ctx.fillStyle = PALETTE.hudText;
      ctx.font = `bold 26px ${FONT}`;
      ctx.fillText(subtext, VIEW.width / 2, 362);
    }
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(8,12,20,0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.banner;
    ctx.font = `bold 76px ${FONT}`;
    ctx.fillText('FOXES vs SHARKS', VIEW.width / 2, 210);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText('A 5-a-side cup final — two minutes, most goals wins', VIEW.width / 2, 282);
    ctx.font = `22px ${FONT}`;
    ctx.fillStyle = '#d7dee8';
    ctx.fillText('Move  WASD / Arrows      Pass  SPACE      Shoot  X      Sprint  SHIFT      Switch player  Q', VIEW.width / 2, 350);
    ctx.fillText('Pass to shape a move, sprint to press — but watch your stamina.', VIEW.width / 2, 388);
    ctx.fillStyle = PALETTE.banner;
    ctx.font = `bold 30px ${FONT}`;
    const blink = Math.sin(state.elapsed * 4) > -0.2;
    if (blink) ctx.fillText('Press SPACE or click to kick off', VIEW.width / 2, 470);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText('Crimson Foxes (you, red) vs Azure Sharks (blue) — an original game, no licensed teams', VIEW.width / 2, 540);
  }

  function drawFullTime(state) {
    ctx.fillStyle = 'rgba(8,12,20,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText('FULL TIME', VIEW.width / 2, 170);
    ctx.font = `bold 44px ${FONT}`;
    ctx.fillStyle = '#ff6b5e';
    ctx.fillText('FOXES', VIEW.width / 2 - 190, 250);
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(`${state.score.foxes} – ${state.score.sharks}`, VIEW.width / 2, 250);
    ctx.fillStyle = '#6db3ff';
    ctx.fillText('SHARKS', VIEW.width / 2 + 190, 250);
    ctx.fillStyle = PALETTE.banner;
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText(resultLine(state), VIEW.width / 2, 330);
    const fox = state.stats.foxes;
    const shark = state.stats.sharks;
    ctx.fillStyle = '#d7dee8';
    ctx.font = `22px ${FONT}`;
    ctx.fillText(`Passes   Foxes ${fox.passes}  ·  Sharks ${shark.passes}`, VIEW.width / 2, 400);
    ctx.fillText(`Shots   Foxes ${fox.shots}  ·  Sharks ${shark.shots}`, VIEW.width / 2, 436);
    ctx.fillText(`Tackles   Foxes ${fox.tackles}  ·  Sharks ${shark.tackles}`, VIEW.width / 2, 472);
    const blink = Math.sin(state.elapsed * 4) > -0.2;
    if (blink) {
      ctx.fillStyle = PALETTE.banner;
      ctx.font = `bold 26px ${FONT}`;
      ctx.fillText('Press SPACE for a rematch', VIEW.width / 2, 550);
    }
  }

  return {
    draw(state) {
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = '#10131a';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      drawCrowd(state);
      drawPitch();
      drawGoals();
      // Players behind the ball when it is in the air read better.
      for (const player of [...state.foxes, ...state.sharks]) drawPlayer(player, state);
      drawBall(state.ball);
      drawConfetti(state);
      drawScoreboard(state);
      drawStamina(state);
      if (state.phase === PHASE_TITLE) drawTitle(state);
      else if (state.phase === PHASE_GOAL) {
        const team = state.lastGoalTeam === 'foxes' ? 'CRIMSON FOXES' : 'AZURE SHARKS';
        banner('GOAL!', `${team} score — ${state.score.foxes} – ${state.score.sharks}  ·  ${state.lastGoalMinute}`);
      } else if (state.phase === PHASE_FULLTIME) drawFullTime(state);
    },
  };
}
