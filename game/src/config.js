// Every tuning number in one place. The playfield is a fixed 768x480 logical area
// (the screenshot size); the renderer scales it to the window, so no rule below
// depends on the screen size.

export const FIELD = { width: 768, height: 480 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The pitch rectangle inside the field (HUD bar + info strip sit above it). */
export const PITCH = { x: 24, y: 68, width: 720, height: 404 };
export const HUD_H = 40;
export const STRIP_H = 20;

/** Goals: mouths on the left (Underdogs defend) and right (Champions defend) edges. */
export const GOAL = { mouthTop: 195, mouthBottom: 285, depth: 14 };

/** A match lasts 3 minutes of match clock; first to 3 goals ends it early. */
export const MATCH_SECONDS = 180;
export const WIN_GOALS = 3;

export const PLAYER = {
  radius: 11,
  speed: 150,
  sprintSpeed: 205,
  accel: 900,
  staminaMax: 100,
  staminaDrain: 26,
  staminaRecover: 14,
  tackleCooldown: 0.9,
  tackleRange: 26,
  controlRange: 16,
};

export const HAMMER = {
  radius: 13,
  speed: 168,
  sprintSpeed: 222,
  shootRange: 190,
  shootCooldown: 2.2,
};

export const BALL = {
  radius: 6,
  friction: 0.92,
  passSpeed: 330,
  shootSpeed: 520,
  maxSpeed: 560,
  controlSpeed: 220,
  bounce: 0.55,
};

/** How far a goalkeeper strays from the goal line to track the ball. */
export const KEEPER = { range: 46, diveSpeed: 240 };

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
