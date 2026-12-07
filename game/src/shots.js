// The screenshot scenes behind ?shot=cover|play|tactics|end. Each one stages a real
// moment of the match — a live mid-match scene for the cover, an attacking moment
// for play, the tactics board as the scope proof, and a full-time screen with a
// diagnosis — then steps the world a few frames so the ball and players carry
// motion. The same seed always gives the same frame.
import { STEP } from './config.js';
import { TEAM_AWAY, TEAM_HOME } from './state.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TACTICS, SCREEN_TITLE } from './render.js';

/** The autopilot input for the selected player: chase the ball, shoot when close. */
function autopilotInput(state) {
  const sel = state.home[state.selected];
  const b = state.ball;
  const gx = 744;
  const gy = 240;
  const dx = b.x - sel.x;
  const dy = b.y - sel.y;
  const d = Math.hypot(dx, dy) || 1;
  const input = { dx: 0, dy: 0, sprint: false, pass: false, shoot: false, tackle: false, switch: false };
  if (b.holder === sel) {
    const dg = Math.hypot(gx - sel.x, gy - sel.y);
    if (dg < 200) {
      input.shoot = true;
    } else {
      input.dx = (gx - sel.x) / dg;
      input.dy = (gy - sel.y) / dg;
      input.sprint = true;
    }
  } else if (b.holderTeam === TEAM_AWAY) {
    input.dx = dx / d;
    input.dy = dy / d;
    input.sprint = true;
    if (d < 26) input.tackle = true;
  } else {
    input.dx = dx / d;
    input.dy = dy / d;
    if (d < 200) input.sprint = true;
  }
  return input;
}

function runSteps(world, state, seconds) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i += 1) {
    world.step(STEP, autopilotInput(state), false);
    if (state.phase === 'over') break;
  }
}

/**
 * Set the match to the named scene and return the screen to draw over it.
 * cover: titled mid-match scene, 1-0 up, 2:31 left. play: an attacking moment,
 * the ball with LUKMAN #9 at the edge of the box. tactics: the board. end:
 * full-time 2-1 with the diagnosis.
 */
export function stageShot(name, match, world) {
  const { state } = match;
  if (name === 'tactics') {
    match.reset();
    state.tactic = 'PRESS';
    return { screen: SCREEN_TACTICS };
  }
  if (name === 'end') {
    match.reset();
    state.scoreHome = 2;
    state.scoreAway = 1;
    state.clock = 0;
    state.elapsed = 180;
    state.phase = 'over';
    state.winner = TEAM_HOME;
    state.stats = { shotsHome: 7, shotsAway: 5, passesHome: 24, passesAway: 19, tacklesHome: 11, tacklesAway: 9, possHome: 96, possAway: 84 };
    state.diagnosis = {
      headline: 'WHY YOU WON 2-1',
      cause: 'LUKMAN #9 finished 2 from crosses while THE HAMMER #9 was kept to 1.',
      effect: 'Shots 7-5 · tackles 11-9.',
      fix: 'FIX → keep feeding #9 early and press the carrier, not the ball.',
    };
    state.lastCause = 'Full-time — the underdogs take the cup tie.';
    return { screen: SCREEN_OVER };
  }
  if (name === 'play') {
    match.reset();
    state.scoreHome = 1;
    state.scoreAway = 0;
    state.clock = 98;
    state.elapsed = 82;
    // LUKMAN #9 has the ball at the edge of the Champions box, about to shoot.
    const lukman = state.home.find((p) => p.name === 'LUKMAN');
    const hammer = state.away.find((p) => p.star);
    lukman.x = 620;
    lukman.y = 240;
    state.selected = state.home.indexOf(lukman);
    state.ball.holder = lukman;
    state.ball.holderTeam = TEAM_HOME;
    state.ball.x = lukman.x + 13;
    state.ball.y = lukman.y + 4;
    // the Hammer is up the pitch, the named threat on the counter
    hammer.x = 300;
    hammer.y = 200;
    state.lastCause = 'LUKMAN #9 beat his man — shoot now, do not dribble into the box.';
    runSteps(world, state, 0.35);
    return { screen: SCREEN_PLAY };
  }
  // cover (default): a live mid-match scene, 1-0 up, 2:31 left
  match.reset();
  state.scoreHome = 1;
  state.scoreAway = 0;
  state.clock = 149;
  state.elapsed = 31;
  const lukman = state.home.find((p) => p.name === 'LUKMAN');
  lukman.x = 470;
  lukman.y = 250;
  state.selected = state.home.indexOf(lukman);
  state.ball.holder = lukman;
  state.ball.holderTeam = TEAM_HOME;
  state.ball.x = lukman.x + 13;
  state.ball.y = lukman.y + 4;
  state.lastCause = 'LUKMAN #9 scored the opener — shape the next move, do not chase.';
  runSteps(world, state, 0.5);
  return { screen: SCREEN_TITLE };
}
