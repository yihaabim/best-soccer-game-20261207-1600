// All drawing: the pitch, the two teams, the ball, the scoreboard, the info strip,
// the crowd, the threat callout, and the title / tactics / full-time screens.
// The canvas is a fixed 768x480 logical field, scaled to the window.
import { FIELD, GOAL, HUD_H, PITCH, STRIP_H } from './config.js';
import { PALETTE } from './palette.js';
import { CUP, TACTICS } from './players.js';
import { TEAM_AWAY, TEAM_HOME } from './state.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_TACTICS = 2;
export const SCREEN_OVER = 3;
export const SCREEN_PAUSED = 4;

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || FIELD.width;
    const h = canvas.clientHeight || FIELD.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
  }

  function text(str, x, y, size, color, weight, align) {
    ctx.fillStyle = color;
    ctx.font = `${weight || 700} ${size}px ${'system-ui, -apple-system, "Segoe UI", sans-serif'}`;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function pill(x, y, w, h, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fill();
  }

  function drawScoreboard(state) {
    ctx.fillStyle = PALETTE.scoreboard;
    ctx.fillRect(0, 0, FIELD.width, HUD_H);
    // gold rule under the bar
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(0, HUD_H - 2, FIELD.width, 2);
    text('UNDERDOGS FC', 14, HUD_H / 2, 15, PALETTE.white, 800);
    pill(150, 8, 118, 24, PALETTE.cream);
    text(`${state.scoreHome} — ${state.scoreAway}`, 209, 21, 16, PALETTE.navy, 800, 'center');
    text('CHAMPIONS', 276, HUD_H / 2, 15, PALETTE.white, 800);
    pill(396, 8, 74, 24, PALETTE.gold);
    text(fmtClock(state.clock), 433, 21, 15, PALETTE.goldText, 800, 'center');
    text(state.phase === 'over' ? 'FULL-TIME' : 'FINAL · 2ND HALF', 480, HUD_H / 2, 12, PALETTE.gold, 700);
    text('T = TACTICS', 756, HUD_H / 2, 10, PALETTE.creamDark, 600, 'right');
  }

  function drawInfoStrip(state) {
    const y = HUD_H;
    ctx.fillStyle = PALETTE.cream;
    ctx.fillRect(0, y, FIELD.width, STRIP_H);
    ctx.fillStyle = PALETTE.red;
    ctx.fillRect(0, y + STRIP_H - 2, FIELD.width, 2);
    text('ONE RULE: OUTPLAY THE CHAMPIONS — SCORE MORE, CONCEDE LESS', 10, y + STRIP_H / 2, 10, PALETTE.navy, 800);
    const hammer = state.away.find((p) => p.star);
    const d = hammer ? Math.round(Math.hypot(hammer.x - (PITCH.x + 14), hammer.y - ((GOAL.mouthTop + GOAL.mouthBottom) / 2)) / 14) : 0;
    text(`THREAT: THE HAMMER #9 · ${d} m · SHOOTS IN 2 s · TACKLE OR BLOCK`, 430, y + STRIP_H / 2, 10, PALETTE.red, 800);
  }

  function drawPitch() {
    // stands (crowd band) above and below the pitch
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(0, HUD_H + STRIP_H, FIELD.width, 8);
    ctx.fillRect(0, FIELD.height - 8, FIELD.width, 8);
    // grass stripes
    const stripes = 10;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.x + (i * PITCH.width) / stripes, PITCH.y, PITCH.width / stripes + 1, PITCH.height);
    }
    // markings
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 2;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 3, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.line;
    ctx.fill();
    // penalty boxes
    ctx.strokeRect(PITCH.x, PITCH.y + 112, 104, 180);
    ctx.strokeRect(PITCH.x + PITCH.width - 104, PITCH.y + 112, 104, 180);
    ctx.strokeRect(PITCH.x, PITCH.y + 162, 44, 80);
    ctx.strokeRect(PITCH.x + PITCH.width - 44, PITCH.y + 162, 44, 80);
    // penalty spots
    ctx.beginPath();
    ctx.arc(PITCH.x + 76, PITCH.y + PITCH.height / 2, 3, 0, Math.PI * 2);
    ctx.arc(PITCH.x + PITCH.width - 76, PITCH.y + PITCH.height / 2, 3, 0, Math.PI * 2);
    ctx.fill();
    // goals: white posts + net
    for (const gx of [PITCH.x, PITCH.x + PITCH.width]) {
      const dir = gx === PITCH.x ? -1 : 1;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(gx - 3, GOAL.mouthTop - 4, 6, GOAL.mouthBottom - GOAL.mouthTop + 8);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(gx + dir * GOAL.depth, GOAL.mouthTop);
      ctx.lineTo(gx + dir * GOAL.depth, GOAL.mouthBottom);
      ctx.stroke();
      for (let y = GOAL.mouthTop; y <= GOAL.mouthBottom; y += 12) {
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx + dir * GOAL.depth, y);
        ctx.stroke();
      }
    }
  }

  function drawCrowd(state) {
    const n = 46;
    const jump = state.crowd;
    for (let i = 0; i < n; i += 1) {
      const x = 14 + (i / (n - 1)) * (FIELD.width - 28);
      const ph = (i * 0.7) % 1;
      const j = jump > 0.05 ? Math.abs(Math.sin((state.elapsed * 6 + ph * 6))) * 5 * jump : 0;
      ctx.fillStyle = i % 3 === 0 ? PALETTE.gold : PALETTE.crowdDot;
      ctx.beginPath();
      ctx.arc(x, HUD_H + STRIP_H + 4 - j, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, FIELD.height - 4 - j, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayer(p, selected) {
    const r = p.star ? 13 : 11;
    const col = p.team === TEAM_HOME ? PALETTE.underdogs : PALETTE.champions;
    const dark = p.team === TEAM_HOME ? PALETTE.underdogsDark : PALETTE.championsDark;
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x + 2, p.y + r - 2, r * 0.9, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // star ring for THE HAMMER
    if (p.star) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    // selected ring
    if (selected) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(String(p.number), p.x, p.y + 0.5, p.star ? 12 : 11, PALETTE.white, 800, 'center');
    // name above the selected player only (the star is named by the threat callout)
    if (selected) {
      text(`${p.name} #${p.number}`, p.x, p.y - r - 9, 9, PALETTE.white, 800, 'center');
    }
    // stamina bar under the selected player
    if (selected) {
      const w = 30;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(p.x - w / 2, p.y + r + 4, w, 4);
      ctx.fillStyle = p.stamina > 35 ? PALETTE.gold : PALETTE.red;
      ctx.fillRect(p.x - w / 2, p.y + r + 4, (w * p.stamina) / 100, 4);
    }
  }

  function drawBall(b) {
    // speed trail
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 120) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < b.trail.length; i += 1) {
        const t = b.trail[i];
        if (i === 0) ctx.moveTo(t.x, t.y);
        else ctx.lineTo(t.x, t.y);
      }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(b.x + 2, b.y + 4, 6, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ballLine;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ballLine;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawThreatCallout(state, screen) {
    const hammer = state.away.find((p) => p.star);
    if (!hammer) return;
    const homeGoalX = PITCH.x + 14;
    const gy = (GOAL.mouthTop + GOAL.mouthBottom) / 2;
    const d = Math.round(Math.hypot(hammer.x - homeGoalX, hammer.y - gy) / 14);
    const line1 = `THE HAMMER #9 · ${d} m · SHOOTS IN 2 s`;
    const line2 = 'TACKLE OR BLOCK';
    const w = 224;
    const h = 36;
    const x = clamp(hammer.x - w / 2, 8, FIELD.width - w - 8);
    // below the Hammer when he is high (so the box never hides behind the title
    // banner on the cover), above him otherwise
    const below = hammer.y < 260 || screen === SCREEN_TITLE;
    const y = below
      ? clamp(hammer.y + 20, HUD_H + STRIP_H + 6, FIELD.height - h - 12)
      : clamp(hammer.y - 52, HUD_H + STRIP_H + 6, FIELD.height - h - 12);
    ctx.fillStyle = 'rgba(192,57,43,0.94)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 6);
    ctx.fill();
    text(line1, x + w / 2, y + 12, 11, PALETTE.white, 800, 'center');
    text(line2, x + w / 2, y + 27, 9, PALETTE.gold, 800, 'center');
    // leader line from the callout to the Hammer
    ctx.strokeStyle = PALETTE.threatBg;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (below) {
      ctx.moveTo(x + w / 2, y);
      ctx.lineTo(hammer.x, hammer.y + 16);
    } else {
      ctx.moveTo(x + w / 2, y + h);
      ctx.lineTo(hammer.x, hammer.y - 16);
    }
    ctx.stroke();
  }

  function drawGoalBanner(state) {
    if (state.phase !== 'goal') return;
    const a = state.phaseT < 0.25 ? state.phaseT / 0.25 : 1;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(18,46,88,0.82)';
    ctx.fillRect(0, 180, FIELD.width, 84);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(0, 180, FIELD.width, 3);
    ctx.fillRect(0, 261, FIELD.width, 3);
    text(state.goalMsg, FIELD.width / 2, 214, 30, PALETTE.white, 800, 'center');
    text('THE CROWD IS ON ITS FEET', FIELD.width / 2, 246, 12, PALETTE.gold, 700, 'center');
    ctx.globalAlpha = 1;
  }

  function drawTitle(state) {
    // the cover: the title sits over the live play scene
    ctx.fillStyle = 'rgba(18,46,88,0.88)';
    ctx.fillRect(0, 96, FIELD.width, 96);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(0, 96, FIELD.width, 3);
    ctx.fillRect(0, 189, FIELD.width, 3);
    text('UNDERDOGS FC', FIELD.width / 2, 130, 40, PALETTE.white, 800, 'center');
    text('Outplay the Champions — 16 Teams · 8 Stadiums · 1 Cup', FIELD.width / 2, 166, 15, PALETTE.gold, 700, 'center');
  }

  function drawTactics(state) {
    ctx.fillStyle = PALETTE.cream;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('TACTICS BOARD — UNDERDOGS FC', 24, 30, 20, PALETTE.navy, 800);
    text('16 TEAMS · 8 STADIUMS · 1 CUP', 744, 30, 14, PALETTE.red, 800, 'right');
    // the board: a small pitch with the 4-4-2 on it
    const bx = 24;
    const by = 56;
    const bw = 400;
    const bh = 300;
    ctx.fillStyle = PALETTE.grassA;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.beginPath();
    ctx.moveTo(bx + bw / 2, by);
    ctx.lineTo(bx + bw / 2, by + bh);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bx + bw / 2, by + bh / 2, 34, 0, Math.PI * 2);
    ctx.stroke();
    for (const p of state.home) {
      const x = bx + p.homeFx * bw;
      const y = by + p.homeFy * bh;
      ctx.fillStyle = PALETTE.underdogs;
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.underdogsDark;
      ctx.lineWidth = 2;
      ctx.stroke();
      text(String(p.number), x, y + 0.5, 11, PALETTE.white, 800, 'center');
      text(p.name, x, y - 18, 9, PALETTE.navy, 800, 'center');
    }
    text('FORMATION 4-4-2', bx + bw / 2, by + bh + 22, 12, PALETTE.navy, 800, 'center');
    // tactic buttons
    let ty = 56;
    for (const t of TACTICS) {
      const active = state.tactic === t.id;
      ctx.fillStyle = active ? PALETTE.gold : PALETTE.white;
      ctx.strokeStyle = PALETTE.navy;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(448, ty, 296, 54, 8);
      ctx.fill();
      ctx.stroke();
      text(t.label, 464, ty + 20, 15, active ? PALETTE.goldText : PALETTE.navy, 800);
      text(t.line, 464, ty + 40, 11, PALETTE.navy, 600);
      ty += 66;
    }
    // scope tiles
    const tiles = [
      ['16', 'TEAMS'],
      ['8', 'STADIUMS'],
      ['1', 'CUP'],
      ['11', 'NAMED PLAYERS'],
    ];
    let tx = 448;
    for (const [num, label] of tiles) {
      ctx.fillStyle = PALETTE.scoreboard;
      ctx.beginPath();
      ctx.roundRect(tx, 262, 68, 56, 8);
      ctx.fill();
      text(num, tx + 34, 282, 20, PALETTE.gold, 800, 'center');
      text(label, tx + 34, 304, 8, PALETTE.white, 700, 'center');
      tx += 76;
    }
    // league table
    text('LEAGUE TABLE — TOP 4', 448, 350, 13, PALETTE.navy, 800);
    let ry = 372;
    for (const row of CUP.table) {
      const mine = row.team === 'UNDERDOGS FC';
      ctx.fillStyle = mine ? PALETTE.gold : PALETTE.white;
      ctx.fillRect(448, ry, 296, 22);
      text(row.team, 456, ry + 11, 11, mine ? PALETTE.goldText : PALETTE.navy, 800);
      text(`P${row.p}  W${row.w}  D${row.d}  L${row.l}  ${row.pts} PTS`, 736, ry + 11, 11, mine ? PALETTE.goldText : PALETTE.navy, 700, 'right');
      ry += 26;
    }
    text('SPACE = PLAY · T = BACK TO THE PITCH', 24, 462, 11, PALETTE.navy, 700);
  }

  function drawEnd(state) {
    const d = state.diagnosis || {
      headline: 'FULL-TIME',
      cause: '',
      effect: '',
      fix: 'FIX → mark #9 tight.',
    };
    const won = state.winner === TEAM_HOME;
    ctx.fillStyle = PALETTE.scoreboard;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(0, 0, FIELD.width, 4);
    text('FULL-TIME', FIELD.width / 2, 44, 16, PALETTE.gold, 800, 'center');
    text(`UNDERDOGS FC  ${state.scoreHome} — ${state.scoreAway}  CHAMPIONS`, FIELD.width / 2, 92, 30, PALETTE.white, 800, 'center');
    text(won ? 'THE UNDERDOGS TAKE THE CUP TIE' : state.winner === 'draw' ? 'HONOURS EVEN — IT GOES TO THE REPLAY' : 'THE CHAMPIONS TAKE THE CUP TIE', FIELD.width / 2, 126, 13, PALETTE.gold, 700, 'center');
    // diagnosis card
    ctx.fillStyle = PALETTE.cream;
    ctx.beginPath();
    ctx.roundRect(84, 152, 600, 168, 10);
    ctx.fill();
    text(d.headline, 384, 178, 18, PALETTE.navy, 800, 'center');
    text(d.cause, 384, 210, 13, PALETTE.navy, 600, 'center');
    text(d.effect, 384, 238, 13, PALETTE.navy, 600, 'center');
    ctx.fillStyle = PALETTE.red;
    ctx.beginPath();
    ctx.roundRect(104, 258, 560, 40, 8);
    ctx.fill();
    text(d.fix, 384, 279, 14, PALETTE.white, 800, 'center');
    // stats row
    const s = state.stats;
    text(`SHOTS ${s.shotsHome}–${s.shotsAway}   PASSES ${s.passesHome}–${s.passesAway}   TACKLES ${s.tacklesHome}–${s.tacklesAway}`, 384, 348, 13, PALETTE.white, 700, 'center');
    text('PRESS SPACE FOR THE NEXT MATCH', 384, 396, 13, PALETTE.gold, 700, 'center');
    text('16 TEAMS · 8 STADIUMS · 1 CUP — UNDERDOGS FC', 384, 424, 11, PALETTE.creamDark, 600, 'center');
  }

  function draw(state, screen, best) {
    fit();
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    if (screen === SCREEN_TACTICS) {
      drawTactics(state);
      return;
    }
    if (screen === SCREEN_OVER) {
      drawEnd(state);
      return;
    }
    drawScoreboard(state);
    drawInfoStrip(state);
    drawPitch();
    drawCrowd(state);
    const sel = state.home[state.selected];
    for (const p of state.away) drawPlayer(p, false);
    for (const p of state.home) drawPlayer(p, p === sel);
    drawBall(state.ball);
    drawThreatCallout(state, screen);
    drawGoalBanner(state);
    if (screen === SCREEN_TITLE) drawTitle(state);
    // cause line at the bottom of the pitch, on a dark pill so it reads over the grass
    const cause = `CAUSE: ${state.lastCause}`;
    ctx.font = `700 10px ${'system-ui, -apple-system, "Segoe UI", sans-serif'}`;
    const cw = ctx.measureText(cause).width + 16;
    ctx.fillStyle = 'rgba(18,42,74,0.85)';
    ctx.beginPath();
    ctx.roundRect(8, FIELD.height - 26, Math.min(cw, FIELD.width - 16), 18, 9);
    ctx.fill();
    text(cause, 16, FIELD.height - 17, 10, 'rgba(255,255,255,0.95)', 700);
  }

  return { draw };
}
