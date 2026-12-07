// Boot and the one loop: input is read once per frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens: title,
// play, tactics, paused and full time. One-shot presses apply to the first
// simulation step of the frame only; held keys steer every step.
//
// ?seed=N fixes the random pattern. ?shot=cover|play|tactics|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_GOAL, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, ACTION_SWITCH, ACTION_TACTICS, createInput } from './input.js';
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
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best total then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. UNDERDOGS FC against the Champions. First to 3 goals wins.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.match.winner === 0) {
      best += 1;
      saveBest(best);
    }
    announce(`Full time. UNDERDOGS FC ${world.state.match.home}, CHAMPIONS ${world.state.match.away}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // One-shot input, read once per frame.
    const actions = input.takeActions();
    const click = input.takeClick();

    // Screen transitions.
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) startGame();
      else if (actions & ACTION_TACTICS) screen = SCREEN_TACTICS;
    } else if (screen === SCREEN_TACTICS) {
      if (actions & (ACTION_TACTICS | ACTION_PAUSE | ACTION_CONFIRM)) screen = SCREEN_PLAY;
    } else if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) screen = SCREEN_PLAY;
    } else if (screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) startGame();
    } else if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (actions & ACTION_TACTICS) {
        screen = SCREEN_TACTICS;
        announce('Tactics board. Press 1, 2 or 3 to change tactic, T to return.');
      }
    }

    // Simulation steps.
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      let first = true;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        if (screen === SCREEN_TITLE) {
          world.step(STEP, null, true);
        } else {
          const control = {
            dir: input.direction(),
            sprint: input.sprinting(),
            shoot: first && Boolean(actions & ACTION_SHOOT),
            pass: first && (Boolean(actions & ACTION_PASS) || click !== null),
            passPoint: click ? renderer.toLogical(click.x, click.y) : null,
            switch: first && Boolean(actions & ACTION_SWITCH),
          };
          const events = world.step(STEP, control, false);
          if (events & EVENT_GOAL) {
            announce(`GOAL! UNDERDOGS FC ${world.state.match.home}, CHAMPIONS ${world.state.match.away}.`);
          }
          if (events & EVENT_OVER) {
            endGame();
            accumulator = 0;
            break;
          }
        }
        accumulator -= STEP;
        first = false;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the match run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // Tactic shortcuts on the tactics board: 1 PRESS, 2 COUNTER, 3 PARK THE BUS.
  window.addEventListener('keydown', (event) => {
    if (screen !== SCREEN_TACTICS) return;
    if (event.code === 'Digit1') world.setTactic('PRESS');
    else if (event.code === 'Digit2') world.setTactic('COUNTER');
    else if (event.code === 'Digit3') world.setTactic('PARK THE BUS');
  });

  announce('UNDERDOGS FC. Press Space or click to play. T opens the tactics board.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
