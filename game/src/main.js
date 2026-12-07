// Boot and the one loop: input is read every frame, the match advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play, tactics,
// paused and full-time.
//
// ?seed=N fixes the match. ?shot=cover|play|tactics|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createMatch } from './state.js';
import { createWorld, EVENT_GOAL, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_TACTICS, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TACTICS, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const match = createMatch(createRandom(seed));
const world = createWorld(match);
const renderer = createRenderer(canvas);

function runShot(name) {
  const scene = stageShot(name, match, world);
  let painted = 0;
  function paint() {
    renderer.draw(match.state, scene.screen, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    match.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Underdogs versus Champions. Space shoots, X passes, T for tactics.');
  }

  function endMatch() {
    screen = SCREEN_OVER;
    const s = match.state;
    announce(`Full-time. Underdogs ${s.scoreHome}, Champions ${s.scoreAway}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startMatch();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    } else if (actions & ACTION_TACTICS && (screen === SCREEN_PLAY || screen === SCREEN_TACTICS)) {
      screen = screen === SCREEN_PLAY ? SCREEN_TACTICS : SCREEN_PLAY;
      announce(screen === SCREEN_TACTICS ? 'Tactics board.' : 'Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { dx: 0, dy: 0, sprint: false, pass: false, shoot: false, tackle: false, switch: false }, true);
      return;
    }
    const dir = input.direction();
    const act = input.takePlayerActions();
    const events = world.step(STEP, { dx: dir.dx, dy: dir.dy, sprint: dir.sprint, pass: act.pass, shoot: act.shoot, tackle: act.tackle, switch: act.switch }, false);
    if (events & EVENT_OVER) endMatch();
    else if (events & EVENT_GOAL) announce(match.state.goalMsg);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const drawScreen = screen === SCREEN_PAUSED ? SCREEN_PLAY : screen;
    renderer.draw(match.state, drawScreen, 0);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Underdogs FC. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
