// The match state: two squads of named players, the ball, the score, the clock,
// possession, stamina, the crowd and the diagnosis the end screen shows.
// No drawing and no browser in here; world.js advances it.
import { BALL, FIELD, GOAL, MATCH_SECONDS, PITCH, PLAYER } from './config.js';
import { CHAMPIONS, UNDERDOGS } from './players.js';

export const TEAM_HOME = 'home';
export const TEAM_AWAY = 'away';

function makePlayer(def, team, pitchX, pitchY) {
  return {
    name: def.name,
    number: def.number,
    role: def.role,
    star: !!def.star,
    team,
    homeFx: def.fx,
    homeFy: def.fy,
    x: pitchX,
    y: pitchY,
    vx: 0,
    vy: 0,
    stamina: PLAYER.staminaMax,
    tackleCd: 0,
    shootCd: 0,
  };
}

/** Where a player stands in the formation, in pitch coordinates. `attack` flips the
 *  formation for the away team (they defend the right goal and attack left). */
export function formationSpot(def, attack) {
  const fx = attack ? 1 - def.fx : def.fx;
  return {
    x: PITCH.x + fx * PITCH.width,
    y: PITCH.y + def.fy * PITCH.height,
  };
}

export function createMatch(random) {
  const home = UNDERDOGS.map((d) => {
    const s = formationSpot(d, false);
    return makePlayer(d, TEAM_HOME, s.x, s.y);
  });
  const away = CHAMPIONS.map((d) => {
    const s = formationSpot(d, true);
    return makePlayer(d, TEAM_AWAY, s.x, s.y);
  });
  const state = {
    home,
    away,
    ball: { x: FIELD.width / 2, y: PITCH.y + PITCH.height / 2, vx: 0, vy: 0, holder: null, holderTeam: null, trail: [] },
    scoreHome: 0,
    scoreAway: 0,
    clock: MATCH_SECONDS,
    elapsed: 0,
    phase: 'play',
    phaseT: 0,
    goalMsg: '',
    crowd: 0,
    lastCause: 'Kick-off — shape the move, do not chase the ball.',
    tactic: 'PRESS',
    selected: 9,
    stats: { shotsHome: 0, shotsAway: 0, passesHome: 0, passesAway: 0, tacklesHome: 0, tacklesAway: 0, possHome: 0, possAway: 0 },
    winner: null,
    diagnosis: null,
    random,
  };

  function reset() {
    for (const p of home) {
      const s = formationSpot({ fx: p.homeFx, fy: p.homeFy }, false);
      p.x = s.x;
      p.y = s.y;
      p.vx = 0;
      p.vy = 0;
      p.stamina = PLAYER.staminaMax;
      p.tackleCd = 0;
      p.shootCd = 0;
    }
    for (const p of away) {
      const s = formationSpot({ fx: p.homeFx, fy: p.homeFy }, true);
      p.x = s.x;
      p.y = s.y;
      p.vx = 0;
      p.vy = 0;
      p.stamina = PLAYER.staminaMax;
      p.tackleCd = 0;
      p.shootCd = 0;
    }
    state.ball.x = FIELD.width / 2;
    state.ball.y = PITCH.y + PITCH.height / 2;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.holder = null;
    state.ball.holderTeam = null;
    state.ball.trail.length = 0;
    state.scoreHome = 0;
    state.scoreAway = 0;
    state.clock = MATCH_SECONDS;
    state.elapsed = 0;
    state.phase = 'play';
    state.phaseT = 0;
    state.goalMsg = '';
    state.crowd = 0;
    state.lastCause = 'Kick-off — shape the move, do not chase the ball.';
    state.selected = 9;
    state.stats = { shotsHome: 0, shotsAway: 0, passesHome: 0, passesAway: 0, tacklesHome: 0, tacklesAway: 0, possHome: 0, possAway: 0 };
    state.winner = null;
    state.diagnosis = null;
  }

  /** Back to formation for a kick-off after a goal; the conceding team restarts. */
  function kickoff(concededTeam) {
    for (const p of home) {
      const s = formationSpot({ fx: p.homeFx, fy: p.homeFy }, false);
      p.x = s.x;
      p.y = s.y;
      p.vx = 0;
      p.vy = 0;
    }
    for (const p of away) {
      const s = formationSpot({ fx: p.homeFx, fy: p.homeFy }, true);
      p.x = s.x;
      p.y = s.y;
      p.vx = 0;
      p.vy = 0;
    }
    state.ball.x = FIELD.width / 2;
    state.ball.y = PITCH.y + PITCH.height / 2;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.holder = null;
    state.ball.holderTeam = null;
    state.ball.trail.length = 0;
    state.phase = 'play';
    state.phaseT = 0;
    state.goalMsg = '';
    state.lastCause = concededTeam === TEAM_HOME
      ? 'Conceded — win it back high and feed LUKMAN #9.'
      : 'Scored — keep the shape, do not chase the ball.';
  }

  reset();
  return { state, reset, kickoff };
}

export { GOAL, PITCH };
