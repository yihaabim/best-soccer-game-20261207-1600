// Drawing only: the world's state and the current screen in, pixels out. The
// 768x480 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Flat shapes and canvas text for the HUD and the
// panels. Text that holds a number is rebuilt only when the number changes, so
// a frame allocates nothing.
import { BALL, FIELD, GOAL, INFO_H, INFO_RULE_H, PITCH, PLAY, SCOREBOARD_H } from './config.js';
import { FONT, PALETTE } from './palette.js';
import { formatClock, LEAGUE_TABLE, ONE_RULE } from './state.js';
import { HAMMER_NAME } from './players.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_TACTICS = 'tactics';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('');
  const clockLabel = cachedLabel('');
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, bold) {
    const key = `${size}|${bold ? 1 : 0}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? 'bold ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function pill(x, y, w, h, color) {
    context.fillStyle = color;
    context.beginPath();
    context.roundRect(x, y, w, h, 6);
    context.fill();
  }

  function drawCrowd(state) {
    const excitement = state.match.crowd;
    const t = state.match.elapsed;
    for (let strip = 0; strip < 2; strip += 1) {
      const baseY = strip === 0 ? 75 : 475;
      for (let i = 0; i < 64; i += 1) {
        const x = 24 + ((i * 37) % 720);
        const bounce = excitement > 0.05 ? -Math.abs(Math.sin(t * 6 + i * 0.7)) * excitement * 3 : 0;
        context.fillStyle = PALETTE.crowd[i % PALETTE.crowd.length];
        context.beginPath();
        context.arc(x, baseY + ((i * 13) % 5) + bounce, 2, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawPitch(state) {
    // Striped bright grass.
    for (let s = 0; s < 8; s += 1) {
      context.fillStyle = s % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      context.fillRect(PITCH.left + (s * (PITCH.right - PITCH.left)) / 8, PITCH.top,
        (PITCH.right - PITCH.left) / 8 + 1, PITCH.bottom - PITCH.top);
    }
    drawCrowd(state);
    // Marked areas: boundary (gaps at the mouths), halfway line, centre circle.
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(PITCH.left, PITCH.top);
    context.lineTo(PITCH.right, PITCH.top);
    context.moveTo(PITCH.left, PITCH.bottom - 2);
    context.lineTo(PITCH.right, PITCH.bottom - 2);
    context.moveTo(PITCH.left, PITCH.top);
    context.lineTo(PITCH.left, GOAL.mouthTop);
    context.moveTo(PITCH.left, GOAL.mouthBottom);
    context.lineTo(PITCH.left, PITCH.bottom - 2);
    context.moveTo(PITCH.right, PITCH.top);
    context.lineTo(PITCH.right, GOAL.mouthTop);
    context.moveTo(PITCH.right, GOAL.mouthBottom);
    context.lineTo(PITCH.right, PITCH.bottom - 2);
    context.moveTo(384, PITCH.top);
    context.lineTo(384, PITCH.bottom - 2);
    context.stroke();
    context.beginPath();
    context.arc(384, GOAL.centreY, 52, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.line;
    context.beginPath();
    context.arc(384, GOAL.centreY, 3, 0, Math.PI * 2);
    context.fill();
    // Penalty boxes, goal boxes, penalty spots, corner arcs.
    context.lineWidth = 3;
    context.strokeRect(PITCH.left, 176, 92, 128);
    context.strokeRect(PITCH.right - 92, 176, 92, 128);
    context.strokeRect(PITCH.left, 216, 40, 48);
    context.strokeRect(PITCH.right - 40, 216, 40, 48);
    context.beginPath();
    context.arc(PITCH.left + 68, GOAL.centreY, 3, 0, Math.PI * 2);
    context.arc(PITCH.right - 68, GOAL.centreY, 3, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(PITCH.left, PITCH.top, 12, 0, Math.PI / 2);
    context.arc(PITCH.right, PITCH.top, 12, Math.PI / 2, Math.PI);
    context.arc(PITCH.left, PITCH.bottom - 2, 12, -Math.PI / 2, 0);
    context.arc(PITCH.right, PITCH.bottom - 2, 12, Math.PI, Math.PI * 1.5);
    context.stroke();
    // Goals: nets behind the line, white posts at the mouth corners.
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.left - GOAL.depth : PITCH.right;
      context.fillStyle = 'rgba(255,255,255,0.25)';
      context.fillRect(gx, GOAL.mouthTop, GOAL.depth, GOAL.mouthBottom - GOAL.mouthTop);
      context.strokeStyle = 'rgba(255,255,255,0.6)';
      context.lineWidth = 1;
      for (let ny = GOAL.mouthTop + 12; ny < GOAL.mouthBottom; ny += 12) {
        context.beginPath();
        context.moveTo(gx, ny);
        context.lineTo(gx + GOAL.depth, ny);
        context.stroke();
      }
      context.fillStyle = PALETTE.white;
      const postX = side === 0 ? PITCH.left : PITCH.right;
      context.fillRect(postX - 2, GOAL.mouthTop - 2, 4, 8);
      context.fillRect(postX - 2, GOAL.mouthBottom - 6, 4, 8);
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    // Speed trail.
    for (let i = 0; i < ball.trail.length; i += 1) {
      const p = ball.trail[i];
      context.fillStyle = `rgba(255,255,255,${0.35 * (1 - i / ball.trail.length)})`;
      context.beginPath();
      context.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      context.fill();
    }
    // Shadow stays on the grass; the ball rises above it on a shot.
    context.fillStyle = 'rgba(0,0,0,0.25)';
    context.beginPath();
    context.ellipse(ball.x, ball.y + 4, 6, 2.5, 0, 0, Math.PI * 2);
    context.fill();
    const lift = ball.z * 1.5;
    const r = BALL.radius + ball.z * 0.12;
    context.fillStyle = PALETTE.ball;
    context.beginPath();
    context.arc(ball.x, ball.y - lift, r, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.black;
    context.lineWidth = 1.5;
    context.stroke();
    context.fillStyle = PALETTE.black;
    context.beginPath();
    context.arc(ball.x, ball.y - lift, 2, 0, Math.PI * 2);
    context.fill();
  }

  function drawPlayers(state) {
    const match = state.match;
    for (let i = 0; i < state.players.length; i += 1) {
      const p = state.players[i];
      const isSelected = i === match.selected;
      context.fillStyle = 'rgba(0,0,0,0.22)';
      context.beginPath();
      context.ellipse(p.x, p.y + p.radius * 0.7, p.radius, p.radius * 0.35, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = p.team === 0 ? PALETTE.home : PALETTE.away;
      context.beginPath();
      context.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = PALETTE.white;
      context.lineWidth = 2;
      context.stroke();
      if (p.isHammer) {
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(p.x, p.y, p.radius + 3, 0, Math.PI * 2);
        context.stroke();
      }
      if (isSelected) {
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(p.x, p.y, p.radius + 5, 0, Math.PI * 2);
        context.stroke();
      }
      text(String(p.num), p.x, p.y + 4, 11, PALETTE.white, 'center', true);
      if (isSelected) {
        // Name pill above, stamina bar below.
        const label = `${p.name} #${p.num}`;
        const w = label.length * 7.5 + 14;
        const lx = Math.min(Math.max(p.x - w / 2, 8), FIELD.width - w - 8);
        const ly = p.y - p.radius - 24;
        pill(lx, ly, w, 18, PALETTE.navyDeep);
        text(label, lx + w / 2, ly + 13, 12, PALETTE.white, 'center', true);
        const bw = 44;
        const bx = p.x - bw / 2;
        const by = p.y + p.radius + 6;
        context.fillStyle = 'rgba(0,0,0,0.45)';
        context.fillRect(bx - 1, by - 1, bw + 2, 7);
        context.fillStyle = p.stamina > 50 ? '#7ED957' : p.stamina > 25 ? PALETTE.gold : PALETTE.red;
        context.fillRect(bx, by, bw * (p.stamina / 100), 5);
      }
    }
  }

  /** The named threat callout: distance + behaviour + counter, always visible. */
  function drawThreatCallout(state) {
    let hammer = null;
    for (const p of state.players) if (p.isHammer) hammer = p;
    if (!hammer) return;
    // A village pitch: 12 px is a metre, so 12 m is the edge of the box.
    const d = Math.round(Math.abs(hammer.x - PLAY.left) / 12);
    const line1 = `${HAMMER_NAME} #9 · ${d} m`;
    const line2 = 'SHOOTS IN 2 s — TACKLE OR BLOCK';
    const w = 240;
    const h = 46;
    // To the right of the Hammer when he is near our goal (so the box never
    // covers the goalkeeper); centred on him anywhere else.
    let x = hammer.x < 320 ? hammer.x + 20 : hammer.x - w / 2;
    x = Math.min(Math.max(x, 8), FIELD.width - w - 8);
    // Below the Hammer when he is high (so the title banner never covers it).
    let y = hammer.y < 190 ? hammer.y + hammer.radius + 12 : hammer.y - hammer.radius - h - 10;
    y = Math.min(Math.max(y, SCOREBOARD_H + INFO_H + INFO_RULE_H + 4), FIELD.height - h - 6);
    pill(x, y, w, h, PALETTE.red);
    context.strokeStyle = PALETTE.redDark;
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(x, y, w, h, 6);
    context.stroke();
    text(line1, x + w / 2, y + 19, 13, PALETTE.white, 'center', true);
    text(line2, x + w / 2, y + 38, 12, PALETTE.white, 'center', true);
  }

  function drawScoreboard(state) {
    const match = state.match;
    context.fillStyle = PALETTE.navyDeep;
    context.fillRect(0, 0, FIELD.width, SCOREBOARD_H);
    text('UNDERDOGS FC', 14, 26, 19, PALETTE.white, 'left', true);
    text(scoreLabel(`${match.home} – ${match.away}`), FIELD.width / 2, 28, 26, PALETTE.gold, 'center', true);
    text('CHAMPIONS', FIELD.width - 14, 26, 19, PALETTE.white, 'right', true);
    text(clockLabel(`${formatClock(match.clock)} · FINAL · ${match.half}`),
      FIELD.width / 2, 42, 13, PALETTE.gold, 'center', true);
  }

  function drawInfoStrip(state) {
    const match = state.match;
    const y0 = SCOREBOARD_H;
    context.fillStyle = PALETTE.cream;
    context.fillRect(0, y0, FIELD.width, INFO_H);
    let hammer = null;
    for (const p of state.players) if (p.isHammer) hammer = p;
    const d = hammer ? Math.round(Math.abs(hammer.x - PLAY.left) / 12) : 12;
    text(ONE_RULE, 12, y0 + 17, 12, PALETTE.navy, 'left', true);
    text(`THREAT: HAMMER #9 · ${d} m · SHOOTS IN 2 s`, FIELD.width / 2, y0 + 17, 12, PALETTE.red, 'center', true);
    text(`CAUSE: ${match.lastCause}`, FIELD.width - 12, y0 + 17, 12, PALETTE.navy, 'right', true);
    context.fillStyle = PALETTE.red;
    context.fillRect(0, y0 + INFO_H, FIELD.width, INFO_RULE_H);
  }

  function drawGoalBanner(state) {
    if (state.match.bannerT <= 0 || !state.match.banner) return;
    const alpha = Math.min(1, state.match.bannerT);
    context.save();
    context.globalAlpha = alpha;
    text(state.match.banner, FIELD.width / 2, 220, 64, PALETTE.gold, 'center', true);
    context.restore();
  }

  function drawTitle(state, best) {
    pill(134, 108, 500, 88, PALETTE.navyDeep);
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 3;
    context.beginPath();
    context.roundRect(134, 108, 500, 88, 10);
    context.stroke();
    text('UNDERDOGS FC', FIELD.width / 2, 152, 44, PALETTE.white, 'center', true);
    text('Outplay the Champions — 16 Teams · 8 Stadiums · 1 Cup',
      FIELD.width / 2, 180, 15, PALETTE.gold, 'center', true);
    const prompt = 'PRESS SPACE OR CLICK TO PLAY';
    const w = prompt.length * 8.5 + 28;
    pill(FIELD.width / 2 - w / 2, 408, w, 30, PALETTE.navyDeep);
    text(prompt, FIELD.width / 2, 428, 15, PALETTE.white, 'center', true);
    if (best > 0) text(`WINS: ${best}`, FIELD.width / 2, 462, 13, PALETTE.gold, 'center', true);
  }

  function drawTactics(state) {
    const match = state.match;
    pill(20, 76, 728, 396, PALETTE.cream);
    context.strokeStyle = PALETTE.navy;
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(20, 76, 728, 396, 10);
    context.stroke();
    text('TACTICS BOARD — UNDERDOGS FC', FIELD.width / 2, 104, 20, PALETTE.navy, 'center', true);
    // Mini pitch (vertical board, attack up) with the 4-4-2 and named players.
    const mx = 44;
    const my = 122;
    const mw = 296;
    const mh = 318;
    context.fillStyle = PALETTE.grassA;
    context.fillRect(mx, my, mw, mh);
    context.fillStyle = PALETTE.grassB;
    for (let s = 0; s < 4; s += 1) context.fillRect(mx, my + (s * mh) / 4, mw, mh / 8);
    context.strokeStyle = PALETTE.white;
    context.lineWidth = 2;
    context.strokeRect(mx, my, mw, mh);
    context.beginPath();
    context.moveTo(mx, my + mh / 2);
    context.lineTo(mx + mw, my + mh / 2);
    context.arc(mx + mw / 2, my + mh / 2, 26, 0, Math.PI * 2);
    context.stroke();
    for (let i = 0; i < 11; i += 1) {
      const p = state.players[i];
      const px = mx + ((p.y - PLAY.top) / (PLAY.bottom - PLAY.top)) * mw;
      const py = my + mh - ((p.x - PLAY.left) / (PLAY.right - PLAY.left)) * mh;
      context.fillStyle = PALETTE.home;
      context.beginPath();
      context.arc(px, py, 9, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = PALETTE.white;
      context.lineWidth = 2;
      context.stroke();
      text(String(p.num), px, py + 4, 10, PALETTE.white, 'center', true);
      // Names sit below their dot (centred, so neighbours never overlap);
      // the keeper's name goes above, since he stands on the bottom edge.
      const ny = p.role === 'GK' ? py - 14 : py + 20;
      text(p.name, px, ny, 10, PALETTE.navy, 'center', true);
    }
    // Right column: tactic buttons, scope tiles, league table.
    const rx = 360;
    const rw = 368;
    text('TACTIC', rx, 140, 14, PALETTE.navy, 'left', true);
    const tactics = ['PRESS', 'COUNTER', 'PARK THE BUS'];
    for (let i = 0; i < tactics.length; i += 1) {
      const by = 150 + i * 48;
      const on = match.tactic === tactics[i];
      pill(rx, by, rw, 44, on ? PALETTE.gold : PALETTE.white);
      context.strokeStyle = PALETTE.navy;
      context.lineWidth = 2;
      context.beginPath();
      context.roundRect(rx, by, rw, 44, 8);
      context.stroke();
      text(`${i + 1}  ${tactics[i]}`, rx + 16, by + 28, 16, PALETTE.navy, 'left', true);
    }
    const tiles = ['16 TEAMS', '8 STADIUMS', '1 CUP', '11 NAMED PLAYERS'];
    for (let i = 0; i < tiles.length; i += 1) {
      const tx = rx + (i % 2) * 184;
      const ty = 306 + Math.floor(i / 2) * 36;
      pill(tx, ty, 180, 32, PALETTE.navy);
      text(tiles[i], tx + 90, ty + 21, 14, PALETTE.white, 'center', true);
    }
    text('LEAGUE — TOP 4', rx, 388, 13, PALETTE.navy, 'left', true);
    for (let i = 0; i < LEAGUE_TABLE.length; i += 1) {
      const [name, pts] = LEAGUE_TABLE[i];
      text(`${i + 1}. ${name}`, rx, 404 + i * 16, 13, PALETTE.navy, 'left', i === 0);
      text(`${pts} PTS`, rx + rw, 404 + i * 16, 13, PALETTE.navy, 'right', i === 0);
    }
    text('T — RETURN · 1/2/3 — CHANGE TACTIC', FIELD.width / 2, 466, 12, PALETTE.navy, 'center', true);
  }

  function drawPaused() {
    context.fillStyle = 'rgba(18,46,88,0.7)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    pill(234, 180, 300, 120, PALETTE.cream);
    text('PAUSED', FIELD.width / 2, 226, 32, PALETTE.navy, 'center', true);
    text('The match waits for you.', FIELD.width / 2, 258, 15, PALETTE.navy, 'center');
    text('Press P to resume', FIELD.width / 2, 284, 15, PALETTE.gold, 'center', true);
  }

  function drawOver(state) {
    const match = state.match;
    const d = match.diagnosis;
    pill(84, 88, 600, 352, PALETTE.navyDeep);
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 3;
    context.beginPath();
    context.roundRect(84, 88, 600, 352, 12);
    context.stroke();
    text('FULL TIME', FIELD.width / 2, 126, 34, PALETTE.gold, 'center', true);
    text(`UNDERDOGS FC ${match.home} — ${match.away} CHAMPIONS`, FIELD.width / 2, 162, 22, PALETTE.white, 'center', true);
    // Diagnosis card: numbered cause, effect, and the fix.
    pill(120, 184, 528, 136, PALETTE.cream);
    text(d.title, FIELD.width / 2, 208, 16, PALETTE.navy, 'center', true);
    text(d.cause, FIELD.width / 2, 236, 14, PALETTE.navy, 'center');
    text(d.effect, FIELD.width / 2, 260, 14, PALETTE.navy, 'center');
    pill(136, 274, 496, 34, PALETTE.red);
    text(d.fix, FIELD.width / 2, 296, 15, PALETTE.white, 'center', true);
    const s = match.stats;
    text(`SHOTS ${s.shotsH}–${s.shotsA} · PASSES ${s.passesH}–${s.passesA} · TACKLES ${s.tacklesH}–${s.tacklesA}`,
      FIELD.width / 2, 350, 15, PALETTE.white, 'center', true);
    text('NEXT MATCH: SEMI-FINAL vs HARBOUR UTD', FIELD.width / 2, 378, 14, PALETTE.gold, 'center', true);
    text('PRESS SPACE TO PLAY AGAIN', FIELD.width / 2, 406, 14, PALETTE.white, 'center', true);
    text('16 TEAMS · 8 STADIUMS · 1 CUP', FIELD.width / 2, 428, 12, PALETTE.gold, 'center');
  }

  /** Convert a click in CSS pixels to logical playfield coordinates. */
  function toLogical(cssX, cssY) {
    const ratio = window.devicePixelRatio || 1;
    return {
      x: (cssX * ratio - view.x) / view.scale,
      y: (cssY * ratio - view.y) / view.scale,
    };
  }

  /** Paint one frame: the pitch, then the HUD or a panel for the screen. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.navyDeep;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawPitch(state);
    drawBall(state);
    drawPlayers(state);
    drawThreatCallout(state);
    drawScoreboard(state);
    drawInfoStrip(state);
    drawGoalBanner(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_TACTICS) drawTactics(state);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical };
}
