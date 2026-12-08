// Stadium Strikers — tuning, teams and pitch geometry. One clear job: constants only.
// Canvas is 1280x720. The pitch sits between the two stands (top/bottom strips).

export const VIEW = { w: 1280, h: 720 };

// Stands occupy the top and bottom strips; the pitch is the green band between them.
export const STAND = { top: 0, height: 62, bottomHeight: 62 };
export const PITCH = {
  x: 44, y: STAND.height + 26, w: 1192, h: 520,
  goalDepth: 26, goalHalf: 62, // goal mouth half-height
  lineWidth: 3,
};

export const MATCH_SECONDS = 120; // 2:00 on the clock
export const GOAL_FREEZE_MS = 2600; // clock pauses while the crowd celebrates (slow-mo + replay flash)
export const CROWD_COUNT = 1400;   // fans drawn in the two stands

// Difficulty chosen on the title screen (keys 1/2/3). Scales Northwind's pace,
// pressing, shooting and goalkeeper reactions; Ember City is always you.
export const DIFFICULTY = {
  amateur: { label: 'AMATEUR', aiSpeed: 0.88, press: 0.75, shoot: 0.7, gk: 0.82, tackle: 0.7 },
  pro:     { label: 'PRO',     aiSpeed: 1.0,  press: 1.0,  shoot: 1.0, gk: 1.0,  tackle: 1.0 },
  legend:  { label: 'LEGEND',  aiSpeed: 1.12, press: 1.3,  shoot: 1.25, gk: 1.18, tackle: 1.35 },
};

// Cup mode (key C on the title screen): win three straight derbies of rising
// difficulty — Quarter-final, Semi-final, Final — to lift the Ember Cup.
export const CUP_ROUNDS = [
  { label: 'QUARTER-FINAL', diff: 'amateur' },
  { label: 'SEMI-FINAL', diff: 'pro' },
  { label: 'THE FINAL', diff: 'legend' },
];

export const TEAMS = {
  home: {
    key: 'home', name: 'Ember City', short: 'EMBER CITY', colour: '#ff5a3c', trim: '#ffd23e',
    kit: '#ff5a3c', socks: '#7a1d0c',
    crest: 'flame',
    players: [
      { num: 1,  name: 'Kip',   role: 'GK',  home: [0.06, 0.50], skin: '#f2c79b', hair: '#3a2415' },
      { num: 4,  name: 'Bram',  role: 'DF',  home: [0.23, 0.24], skin: '#c98a5a', hair: '#14100c' },
      { num: 5,  name: 'Sana',  role: 'DF',  home: [0.23, 0.76], skin: '#8a5a3b', hair: '#0d0d0d' },
      { num: 6,  name: 'Theo',  role: 'MF',  home: [0.42, 0.30], skin: '#f7d7b0', hair: '#b5772c' },
      { num: 8,  name: 'Joss',  role: 'MF',  home: [0.44, 0.68], skin: '#6e4530', hair: '#1c1c1c' },
      { num: 9,  name: 'Milo',  role: 'FW',  home: [0.63, 0.36], skin: '#f2c79b', hair: '#5a3212' },
      { num: 11, name: 'Ren',   role: 'FW',  home: [0.63, 0.64], skin: '#d9a066', hair: '#222222' },
    ],
  },
  away: {
    key: 'away', name: 'Northwind', short: 'NORTHWIND', colour: '#2f7bff', trim: '#9fd0ff',
    kit: '#2f7bff', socks: '#0d2f66',
    crest: 'wind',
    players: [
      { num: 1,  name: 'Ash',   role: 'GK',  home: [0.94, 0.50], skin: '#e8b98a', hair: '#2c2c34' },
      { num: 2,  name: 'Fen',   role: 'DF',  home: [0.77, 0.24], skin: '#f7d7b0', hair: '#7a4a1f' },
      { num: 3,  name: 'Cole',  role: 'DF',  home: [0.77, 0.76], skin: '#5c3a26', hair: '#0a0a0a' },
      { num: 4,  name: 'Ilya',  role: 'MF',  home: [0.58, 0.32], skin: '#f2c79b', hair: '#c9c9c9' },
      { num: 8,  name: 'Dara',  role: 'MF',  home: [0.56, 0.66], skin: '#a06a42', hair: '#30180a' },
      { num: 10, name: 'Vex',   role: 'FW',  home: [0.37, 0.36], skin: '#d9a066', hair: '#101820' },
      { num: 6,  name: 'Noor',  role: 'FW',  home: [0.37, 0.64], skin: '#8a5a3b', hair: '#1a1208' },
    ],
  },
};

export const TUNE = {
  playerRadius: 15,
  ballRadius: 8,
  walkSpeed: 235,      // px/s, controlled player
  sprintSpeed: 335,
  aiSpeed: 218,        // AI outfield top speed
  gkSpeed: 205,
  accel: 2100,
  friction: 0.985,     // ball rolling friction per frame at 60fps
  ballStop: 6,
  kickPower: 520,      // pass speed
  shotPower: 780,      // full-power shot
  shotChargeTime: 0.7, // seconds holding Space to reach full power
  tackleRange: 30,
  staminaMax: 100,
  staminaDrain: 34,    // per second of sprinting
  staminaRegen: 22,
  kickoffCountdown: 3, // seconds of "KICK OFF" before play starts
  throughPower: 600,   // Q: through ball into space ahead of the runner
  lobPower: 640,       // E: lofted cross / switch of play (ball flies, can't be trapped mid-flight)
  slideRange: 74,      // F: slide-tackle lunge distance
  slideCooldown: 1.1,  // seconds before you can slide again
  foulChance: 0.38,    // a mistimed slide from behind gives away a free kick
  setPiecePause: 1.15, // seconds the game breathes at a throw-in / corner / free kick
};
