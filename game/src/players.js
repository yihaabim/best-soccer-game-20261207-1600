// The two squads: every player named, numbered and placed in a 4-4-2.
// Formation spots are fractions from the team's own goal (x) and the pitch
// top (y); createTeams turns them into pixel positions for the play area.
import { PLAY, PLAYER } from './config.js';

// [name, number, role, x-fraction from own goal, y-fraction from pitch top]
const HOME_ROSTER = [
  ['BUDI', 1, 'GK', 0.05, 0.50],
  ['AGUS', 2, 'DEF', 0.20, 0.16],
  ['DEDI', 3, 'DEF', 0.20, 0.38],
  ['EKO', 4, 'DEF', 0.20, 0.62],
  ['FAJAR', 5, 'DEF', 0.20, 0.84],
  ['GILANG', 6, 'MID', 0.44, 0.16],
  ['HADI', 7, 'MID', 0.44, 0.38],
  ['IRFAN', 8, 'MID', 0.44, 0.62],
  ['JOKO', 10, 'MID', 0.44, 0.84],
  ['LUKMAN', 9, 'FWD', 0.66, 0.34],
  ['KURNIA', 11, 'FWD', 0.66, 0.66],
];

const AWAY_ROSTER = [
  ['SATRIA', 1, 'GK', 0.05, 0.50],
  ['BIMA', 2, 'DEF', 0.20, 0.16],
  ['CAKRA', 3, 'DEF', 0.20, 0.38],
  ['DIMAS', 4, 'DEF', 0.20, 0.62],
  ['ERLANGGA', 5, 'DEF', 0.20, 0.84],
  ['FAJAR', 6, 'MID', 0.44, 0.16],
  ['GUNTUR', 7, 'MID', 0.44, 0.38],
  ['HENDRA', 8, 'MID', 0.44, 0.62],
  ['IRFAN', 10, 'MID', 0.44, 0.84],
  ['JOKO', 11, 'FWD', 0.66, 0.34],
  ['THE HAMMER', 9, 'FWD', 0.66, 0.66],
];

export const HAMMER_NAME = 'THE HAMMER';
export const LUKMAN_NAME = 'LUKMAN';

function buildTeam(roster, team, attackRight) {
  const width = PLAY.right - PLAY.left;
  const height = PLAY.bottom - PLAY.top;
  return roster.map(([name, num, role, fx, fy]) => {
    const x = attackRight
      ? PLAY.left + fx * width
      : PLAY.right - fx * width;
    const y = PLAY.top + fy * height;
    const isHammer = name === HAMMER_NAME;
    return {
      team,
      name,
      num,
      role,
      homeX: x,
      homeY: y,
      x,
      y,
      faceX: attackRight ? 1 : -1,
      faceY: 0,
      radius: role === 'GK' ? PLAYER.gkRadius : isHammer ? PLAYER.hammerRadius : PLAYER.radius,
      speed: isHammer ? PLAYER.hammerSpeed : role === 'GK' ? PLAYER.gkSpeed : PLAYER.speed,
      stamina: 100,
      hasBall: false,
      stun: 0,
      tackleTimer: 0,
      shootTimer: 0,
      isHammer,
    };
  });
}

/** Both teams, home (UNDERDOGS, red, attack right) first, away second. */
export function createTeams() {
  return [...buildTeam(HOME_ROSTER, 0, true), ...buildTeam(AWAY_ROSTER, 1, false)];
}

/** The index of the named player inside the flat 22-player list. */
export function findPlayer(players, name) {
  for (let i = 0; i < players.length; i += 1) {
    if (players[i].name === name) return i;
  }
  return -1;
}
