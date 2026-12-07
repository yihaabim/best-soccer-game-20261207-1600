// The match state: score, clock, phase, tactic, stats and the end-screen
// diagnosis. The world owns the players and the ball; this module owns what
// the scoreboard, the info strip and the full-time screen read.

export const LEAGUE_TABLE = [
  ['UNDERDOGS FC', 12],
  ['CHAMPIONS', 10],
  ['HARBOUR UTD', 8],
  ['RIVERSIDE', 7],
];

export const ONE_RULE = 'ONE RULE: OUTPLAY THE CHAMPIONS';

export function createMatchState() {
  return {
    home: 0, // UNDERDOGS goals
    away: 0, // CHAMPIONS goals
    clock: 180, // seconds left, 3:00
    half: '2ND HALF',
    phase: 'play', // 'play' | 'over'
    winner: -1, // -1 none, 0 home, 1 away, 2 draw
    tactic: 'PRESS',
    lastCause: 'KICKOFF',
    selected: 9, // index into the players list (LUKMAN #9)
    stats: { shotsH: 0, shotsA: 0, passesH: 0, passesA: 0, tacklesH: 0, tacklesA: 0 },
    hammerGoals: 0,
    lukmanGoals: 0,
    lastShooter: -1, // player index credited if the next goal goes in
    banner: '', // 'GOAL!' while bannerT > 0
    bannerT: 0,
    crowd: 0, // 0..1 excitement, spikes on goals
    elapsed: 0, // total seconds simulated (drives the crowd bounce)
    diagnosis: { title: '', cause: '', effect: '', fix: '' },
  };
}

/** "2:29" from 149 seconds left. */
export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

/** The full-time diagnosis: a numbered cause, its effect, and the fix. */
export function computeDiagnosis(match) {
  const h = match.home;
  const a = match.away;
  const s = match.stats;
  if (match.winner === 0) {
    return {
      title: `UNDERDOGS WIN ${h}–${a}`,
      cause: `CAUSE: LUKMAN #9 SCORED ${match.lukmanGoals} — PRESS FORCED ${s.tacklesH} TACKLES`,
      effect: `EFFECT: YOU OUTSHOT CHAMPIONS ${s.shotsH}–${s.shotsA}`,
      fix: 'FIX → KEEP PRESSING — SAME AGAIN NEXT MATCH',
    };
  }
  if (match.winner === 1) {
    return {
      title: `CHAMPIONS WIN ${a}–${h}`,
      cause: `CAUSE: HAMMER #9 SCORED ${match.hammerGoals} FROM CROSSES`,
      effect: `EFFECT: CHAMPIONS OUTSHOT YOU ${s.shotsA}–${s.shotsH}`,
      fix: 'FIX → MARK #9 TIGHT — DON\u2019T LET HIM TURN',
    };
  }
  return {
    title: `DRAW ${h}–${h}`,
    cause: `CAUSE: BOTH SIDES SCORED ${h} — NEITHER BROKE THE OTHER DOWN`,
    effect: `EFFECT: SHOTS LEVEL ${s.shotsH}–${s.shotsA}`,
    fix: 'FIX → WIN THE SECOND BALL — PRESS HIGHER NEXT MATCH',
  };
}
