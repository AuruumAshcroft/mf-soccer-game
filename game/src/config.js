// Every tuning number, team and colour in one place. The pitch is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// "Foxes vs Sharks" is a 5-a-side arcade match: Crimson Foxes (you, red) against Azure
// Sharks (blue). A match lasts 2 minutes of play; most goals wins at full time.

export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Match length in seconds of play (the clock pauses for goals and restarts). */
export const MATCH_SECONDS = 120;

/** Goal celebration and restart pauses, in seconds. */
export const GOAL_PAUSE = 3.0;
export const RESTART_PAUSE = 0.9;

// Pitch geometry. Goals sit on the left (x = PITCH.left) and right (x = PITCH.right) lines.
export const PITCH = {
  left: 90,
  right: 1190,
  top: 108,
  bottom: 612,
  goalHalf: 62, // half the width of a goal mouth, in px
  goalDepth: 26,
  centreX: 640,
  centreY: 360,
};

export const BALL = {
  radius: 8,
  friction: 0.62, // velocity kept per second while rolling
  wallBounce: 0.55,
  maxSpeed: 980,
  dribbleOffset: 16, // how far ahead of its carrier the ball sits
  controlRadius: 26, // carrier must be this close to trap the ball
  trapSpeed: 260, // a ball slower than this can be trapped on contact
  passSpeed: 560,
  shotSpeed: 820,
  shotRise: 300, // upward velocity of a shot, so it visibly lifts off the grass
  gravity: 900, // pulls the ball's height back to the ground
  crossbar: 52, // a ball higher than this over the line sails over the goal
};

export const PLAYER = {
  radius: 14,
  speed: 235,
  sprintMultiplier: 1.45,
  accel: 2400,
  staminaMax: 100,
  staminaDrain: 30, // per second while sprinting
  staminaRegen: 14, // per second while not sprinting
  staminaFloor: 8, // sprint stops working below this
  tiredSpeed: 0.82, // speed factor while stamina is under 25
  tackleRadius: 24,
  tackleCooldown: 1.1, // a beaten tackler needs a beat before it can lunge again
};

export const TEAMS = {
  foxes: {
    key: 'foxes',
    name: 'CRIMSON FOXES',
    short: 'FOXES',
    kit: '#e23b3b',
    kitDark: '#8f1d1d',
    trim: '#ffffff',
    attacksRight: true,
  },
  sharks: {
    key: 'sharks',
    name: 'AZURE SHARKS',
    short: 'SHARKS',
    kit: '#2f7fe0',
    kitDark: '#174a8f',
    trim: '#ffffff',
    attacksRight: false,
  },
};

/** Formation slots as fractions of the pitch (x from own goal to opponent goal, y across). */
export const FORMATION = [
  { role: 'GK', x: 0.03, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.28 },
  { role: 'DF', x: 0.24, y: 0.72 },
  { role: 'MF', x: 0.48, y: 0.38 },
  { role: 'FW', x: 0.68, y: 0.55 },
];

export const PALETTE = {
  grassA: '#3da35d',
  grassB: '#379452',
  line: 'rgba(255,255,255,0.92)',
  stand: '#20242e',
  standEdge: '#2c3140',
  crowd: ['#f2c94c', '#e26d5a', '#7fb3e8', '#f5f0e6', '#9b7ede', '#e8e8e8'],
  goalFrame: '#f5f5f5',
  net: 'rgba(255,255,255,0.35)',
  hud: 'rgba(12,16,24,0.88)',
  hudText: '#f5f7fa',
  muted: '#aab3c2',
  ball: '#f8f8f2',
  ballMark: '#22242a',
  banner: '#ffd23f',
  shadow: 'rgba(0,0,0,0.30)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
