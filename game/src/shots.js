// The screenshot scenes behind ?shot=cover|play|tactics|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, so the
// frame is what a short game really looks like and the same seed always gives
// the same frame. Scores, clocks and diagnoses are set explicitly per scene,
// then the world is stepped in harmless (attract) mode so the clock never moves.
import { STEP } from './config.js';
import { findPlayer } from './players.js';
import { computeDiagnosis } from './state.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TACTICS, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;

/** Step the world forward `seconds` in attract mode (no clock, no goals). */
function attract(world, seconds) {
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) world.step(SAMPLE, null, true);
}

/** Move a named player to a spot and face them upfield. */
function place(world, name, x, y) {
  const p = world.state.players[findPlayer(world.state.players, name)];
  p.x = x;
  p.y = y;
  p.faceX = 1;
  p.faceY = 0;
  return p;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best (wins) total to show.
 */
export function stageShot(name, world) {
  const match = world.state.match;
  if (name === 'play') {
    world.reset();
    match.home = 1;
    match.away = 0;
    match.clock = 98;
    match.half = '2ND HALF';
    attract(world, 0.35);
    // LUKMAN #9 on the edge of the Champions box, ball at his feet.
    place(world, 'LUKMAN', 660, 280);
    world.giveBallTo(findPlayer(world.state.players, 'LUKMAN'));
    // THE HAMMER up the pitch, 13 m from our goal.
    place(world, 'THE HAMMER', 180, 220);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'tactics') {
    world.reset();
    world.setTactic('PRESS');
    return { screen: SCREEN_TACTICS, best: 0 };
  }
  if (name === 'end') {
    world.reset();
    match.home = 2;
    match.away = 1;
    match.clock = 0;
    match.phase = 'over';
    match.winner = 0;
    match.lastCause = 'FULL TIME';
    match.stats = { shotsH: 7, shotsA: 5, passesH: 24, passesA: 19, tacklesH: 11, tacklesA: 9 };
    match.lukmanGoals = 2;
    match.hammerGoals = 1;
    match.diagnosis = computeDiagnosis(match);
    return { screen: SCREEN_OVER, best: 0 };
  }
  // Default: the cover — title over live play, UNDERDOGS ahead.
  world.reset();
  match.home = 1;
  match.away = 0;
  match.clock = 149;
  match.half = '2ND HALF';
  attract(world, 0.5);
  // LUKMAN on the ball in the attacking third, clear of the defenders.
  place(world, 'LUKMAN', 620, 300);
  world.giveBallTo(findPlayer(world.state.players, 'LUKMAN'));
  // THE HAMMER lurking 12 m from our goal, callout clear of the keeper.
  place(world, 'THE HAMMER', 165, 340);
  return { screen: SCREEN_TITLE, best: 0 };
}
