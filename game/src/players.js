// The two squads. Every player has a name, a shirt number and a home spot in the
// 4-4-2 formation (fractions of the pitch, measured from the team's own goal).
// Underdogs (red) defend the left goal and attack right; Champions (blue) the reverse.
// THE HAMMER #9 is the Champions' star striker: bigger, faster, and the named threat.

export const UNDERDOGS = [
  { name: 'BUDI', number: 1, role: 'GK', fx: 0.06, fy: 0.50 },
  { name: 'AGUS', number: 2, role: 'DEF', fx: 0.16, fy: 0.18 },
  { name: 'DEDI', number: 3, role: 'DEF', fx: 0.16, fy: 0.40 },
  { name: 'EKO', number: 4, role: 'DEF', fx: 0.16, fy: 0.60 },
  { name: 'FAJAR', number: 5, role: 'DEF', fx: 0.16, fy: 0.82 },
  { name: 'GILANG', number: 6, role: 'MID', fx: 0.38, fy: 0.18 },
  { name: 'HADI', number: 7, role: 'MID', fx: 0.38, fy: 0.40 },
  { name: 'IRFAN', number: 8, role: 'MID', fx: 0.38, fy: 0.60 },
  { name: 'JOKO', number: 10, role: 'MID', fx: 0.38, fy: 0.82 },
  { name: 'LUKMAN', number: 9, role: 'FWD', fx: 0.62, fy: 0.36 },
  { name: 'KURNIA', number: 11, role: 'FWD', fx: 0.62, fy: 0.64 },
];

export const CHAMPIONS = [
  { name: 'SATRIA', number: 1, role: 'GK', fx: 0.06, fy: 0.50 },
  { name: 'BIMA', number: 2, role: 'DEF', fx: 0.16, fy: 0.18 },
  { name: 'CAKRA', number: 3, role: 'DEF', fx: 0.16, fy: 0.40 },
  { name: 'DIMAS', number: 4, role: 'DEF', fx: 0.16, fy: 0.60 },
  { name: 'ERLANGGA', number: 5, role: 'DEF', fx: 0.16, fy: 0.82 },
  { name: 'FAJAR', number: 6, role: 'MID', fx: 0.38, fy: 0.18 },
  { name: 'GUNTUR', number: 7, role: 'MID', fx: 0.38, fy: 0.40 },
  { name: 'HENDRA', number: 8, role: 'MID', fx: 0.38, fy: 0.60 },
  { name: 'IRFAN', number: 10, role: 'MID', fx: 0.38, fy: 0.82 },
  { name: 'JOKO', number: 11, role: 'FWD', fx: 0.62, fy: 0.64 },
  { name: 'THE HAMMER', number: 9, role: 'FWD', fx: 0.62, fy: 0.36, star: true },
];

/** The three tactics the tactics board offers; each shifts the whole team's shape. */
export const TACTICS = [
  { id: 'PRESS', label: 'PRESS', line: 'Win it high — 2 press the carrier' },
  { id: 'COUNTER', label: 'COUNTER', line: 'Sit deep, spring LUKMAN #9' },
  { id: 'PARK', label: 'PARK THE BUS', line: 'Everyone behind the ball' },
];

/** The 16-team cup the scope tiles count. */
export const CUP = {
  teams: 16,
  stadiums: 8,
  cup: 1,
  table: [
    { team: 'CHAMPIONS', p: 5, w: 4, d: 1, l: 0, pts: 13 },
    { team: 'UNDERDOGS FC', p: 5, w: 3, d: 1, l: 1, pts: 10 },
    { team: 'RIVERSIDE', p: 5, w: 3, d: 0, l: 2, pts: 9 },
    { team: 'HARBOUR UTD', p: 5, w: 2, d: 2, l: 1, pts: 8 },
  ],
};
