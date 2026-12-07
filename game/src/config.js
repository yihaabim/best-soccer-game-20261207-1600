// Every tuning number in one place. The playfield is a fixed 768x480 logical
// area; the renderer scales it to the window, so no rule depends on screen size.

export const FIELD = { width: 768, height: 480 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Scoreboard bar (navy) and info strip (cream) sit on top of the pitch. */
export const SCOREBOARD_H = 46;
export const INFO_H = 24;
export const INFO_RULE_H = 2;

/** The pitch rectangle and the area the players and ball move in. */
export const PITCH = { left: 16, top: 72, right: 752, bottom: 480 };
export const PLAY = { left: 20, top: 82, right: 748, bottom: 468 };

/** Goal mouths: centred on the pitch's middle line, opening in the goal line. */
export const GOAL = { mouthTop: 231, mouthBottom: 321, centreY: 276, depth: 14 };

export const MATCH = {
  duration: 180, // 3:00, first to 3 goals ends it early
  winGoals: 3,
};

export const PLAYER = {
  radius: 9,
  gkRadius: 10,
  hammerRadius: 12,
  speed: 150,
  hammerSpeed: 175,
  gkSpeed: 130,
  sprintMult: 1.45,
  staminaDrain: 28, // per second while sprinting
  staminaRecover: 14, // per second while not sprinting
  controlRadius: 17,
  controlMaxSpeed: 280,
  gkControlRadius: 24,
  gkControlMaxSpeed: 340,
  tackleRange: 20,
  tackleCooldown: 0.8,
  stun: 0.4,
};

export const BALL = {
  radius: 7,
  friction: 1.6, // velocity *= exp(-friction * dt)
  passSpeed: 430,
  shootSpeed: 640,
  shotRise: 14, // visual height of a shot, decays to 0
  stopSpeed: 12,
  trail: 8,
};

export const TACTICS = ['PRESS', 'COUNTER', 'PARK THE BUS'];

/** Where the best (wins) total is kept between visits (this browser only). */
export const BEST_KEY = 'underdogs-fc.wins';
