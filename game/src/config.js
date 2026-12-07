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
export const GOAL_FREEZE_MS = 2100; // clock pauses while the crowd celebrates
export const CROWD_COUNT = 900;    // fans drawn in the two stands

export const TEAMS = {
  home: {
    key: 'home', name: 'Ember City', short: 'EMBER CITY', colour: '#ff5a3c', trim: '#ffd23e',
    kit: '#ff5a3c', socks: '#7a1d0c',
    players: [
      { num: 1,  name: 'Kip',   role: 'GK',  home: [0.06, 0.50] },
      { num: 4,  name: 'Bram',  role: 'DF',  home: [0.24, 0.26] },
      { num: 5,  name: 'Sana',  role: 'DF',  home: [0.24, 0.74] },
      { num: 7,  name: 'Joss',  role: 'MF',  home: [0.46, 0.50] },
      { num: 9,  name: 'Milo',  role: 'FW',  home: [0.62, 0.36] },
      { num: 11, name: 'Ren',   role: 'FW',  home: [0.62, 0.64] },
    ],
  },
  away: {
    key: 'away', name: 'Northwind', short: 'NORTHWIND', colour: '#2f7bff', trim: '#9fd0ff',
    kit: '#2f7bff', socks: '#0d2f66',
    players: [
      { num: 1,  name: 'Ash',   role: 'GK',  home: [0.94, 0.50] },
      { num: 2,  name: 'Fen',   role: 'DF',  home: [0.76, 0.26] },
      { num: 3,  name: 'Cole',  role: 'DF',  home: [0.76, 0.74] },
      { num: 8,  name: 'Dara',  role: 'MF',  home: [0.54, 0.50] },
      { num: 10, name: 'Vex',   role: 'FW',  home: [0.38, 0.36] },
      { num: 6,  name: 'Noor',  role: 'FW',  home: [0.38, 0.64] },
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
};
