// The match simulation: movement, ball physics, possession, passing, shooting,
// tackling, stamina, goals, the clock and the end-of-match diagnosis.
// step() advances one fixed step and returns what happened as bit flags.
import { BALL, FIELD, GOAL, HAMMER, KEEPER, MATCH_SECONDS, PITCH, PLAYER, STEP, WIN_GOALS } from './config.js';
import { TEAM_AWAY, TEAM_HOME } from './state.js';

export const EVENT_GOAL = 1;
export const EVENT_SHOT = 2;
export const EVENT_TACKLE = 4;
export const EVENT_SAVE = 8;
export const EVENT_OVER = 16;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

/** The goal the team attacks: home attacks right, away attacks left. */
function attackGoalX(team) {
  return team === TEAM_HOME ? PITCH.x + PITCH.width : PITCH.x;
}

function ownGoalX(team) {
  return team === TEAM_HOME ? PITCH.x : PITCH.x + PITCH.width;
}

function goalCentreY() {
  return (GOAL.mouthTop + GOAL.mouthBottom) / 2;
}

export function createWorld(match) {
  const { state } = match;

  function holderSpeed(p) {
    const base = p.star ? HAMMER.speed : PLAYER.speed;
    const sprint = p.star ? HAMMER.sprintSpeed : PLAYER.sprintSpeed;
    return p.sprinting ? sprint : base;
  }

  /** Move a player toward (tx, ty) with acceleration, capped at its speed. */
  function steer(p, tx, ty, sprint, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 2) {
      p.vx *= 0.8;
      p.vy *= 0.8;
      return;
    }
    const sp = (sprint ? (p.star ? HAMMER.sprintSpeed : PLAYER.sprintSpeed) : (p.star ? HAMMER.speed : PLAYER.speed))
      * (0.55 + 0.45 * (p.stamina / PLAYER.staminaMax));
    const ax = (dx / d) * PLAYER.accel;
    const ay = (dy / d) * PLAYER.accel;
    p.vx += ax * dt;
    p.vy += ay * dt;
    const v = Math.hypot(p.vx, p.vy);
    if (v > sp) {
      p.vx = (p.vx / v) * sp;
      p.vy = (p.vy / v) * sp;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = clamp(p.x, PITCH.x + 8, PITCH.x + PITCH.width - 8);
    p.y = clamp(p.y, PITCH.y + 8, PITCH.y + PITCH.height - 8);
    p.sprinting = sprint;
    if (sprint && v > 40) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
    else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRecover * dt);
    if (p.tackleCd > 0) p.tackleCd -= dt;
    if (p.shootCd > 0) p.shootCd -= dt;
  }

  /** The formation anchor for a player, shifted toward the ball so the shape stays compact. */
  function anchor(p, attack) {
    const fx = attack ? 1 - p.homeFx : p.homeFx;
    const bx = (state.ball.x - (PITCH.x + PITCH.width / 2)) / (PITCH.width / 2);
    const by = (state.ball.y - (PITCH.y + PITCH.height / 2)) / (PITCH.height / 2);
    const shift = p.role === 'GK' ? 0.05 : 0.22;
    return {
      x: PITCH.x + (fx + bx * shift) * PITCH.width,
      y: PITCH.y + (p.homeFy + by * shift * 0.5) * PITCH.height,
    };
  }

  function nearestTeammate(p, list, skip) {
    let best = null;
    let bd = Infinity;
    for (const q of list) {
      if (q === skip) continue;
      const d = dist(p.x, p.y, q.x, q.y);
      if (d < bd) {
        bd = d;
        best = q;
      }
    }
    return best;
  }

  /** Pick the teammate to pass to: the one most forward in the direction of play. */
  function passTarget(holder, list) {
    const dir = holder.team === TEAM_HOME ? 1 : -1;
    let best = null;
    let bs = -Infinity;
    for (const q of list) {
      if (q === holder) continue;
      const forward = (q.x - holder.x) * dir;
      const d = dist(holder.x, holder.y, q.x, q.y);
      const score = forward * 1.4 - d * 0.35 + (q.role === 'FWD' ? 60 : 0);
      if (score > bs) {
        bs = score;
        best = q;
      }
    }
    return best;
  }

  function pass(holder) {
    const list = holder.team === TEAM_HOME ? state.home : state.away;
    const target = passTarget(holder, list);
    if (!target) return false;
    const d = dist(holder.x, holder.y, target.x, target.y);
    const sp = Math.min(BALL.passSpeed, 200 + d * 0.9);
    state.ball.vx = ((target.x - holder.x) / d) * sp;
    state.ball.vy = ((target.y - holder.y) / d) * sp;
    state.ball.holder = null;
    state.ball.holderTeam = null;
    if (holder.team === TEAM_HOME) state.stats.passesHome += 1;
    else state.stats.passesAway += 1;
    return true;
  }

  function shoot(holder) {
    const gx = attackGoalX(holder.team);
    const gy = goalCentreY() + (state.random() - 0.5) * 44;
    const d = dist(holder.x, holder.y, gx, gy);
    state.ball.vx = ((gx - holder.x) / d) * BALL.shootSpeed;
    state.ball.vy = ((gy - holder.y) / d) * BALL.shootSpeed;
    state.ball.holder = null;
    state.ball.holderTeam = null;
    holder.shootCd = 1.2;
    if (holder.team === TEAM_HOME) state.stats.shotsHome += 1;
    else state.stats.shotsAway += 1;
    return true;
  }

  /** A tackle knocks the ball loose from the carrier. Returns true when it connects. */
  function tackle(tackler) {
    if (tackler.tackleCd > 0) return false;
    tackler.tackleCd = PLAYER.tackleCooldown;
    const carrier = state.ball.holder;
    if (!carrier || carrier.team === tackler.team) return false;
    if (dist(tackler.x, tackler.y, carrier.x, carrier.y) > PLAYER.tackleRange + 6) return false;
    const dir = state.random();
    state.ball.vx = Math.cos(dir * Math.PI * 2) * 190;
    state.ball.vy = Math.sin(dir * Math.PI * 2) * 190;
    state.ball.holder = null;
    state.ball.holderTeam = null;
    state.lastCause = `${tackler.name} #${tackler.number} won it back — ${carrier.name} #${carrier.number} dispossessed.`;
    if (tackler.team === TEAM_HOME) state.stats.tacklesHome += 1;
    else state.stats.tacklesAway += 1;
    return true;
  }

  function buildDiagnosis() {
    const sh = state.scoreHome;
    const sa = state.scoreAway;
    const won = sh > sa;
    const hammerGoals = Math.max(0, sa - 1);
    if (won) {
      return {
        headline: `WHY YOU WON ${sh}-${sa}`,
        cause: `LUKMAN #9 finished ${sh} from crosses while THE HAMMER #9 was kept to ${sa}.`,
        effect: `Shots ${state.stats.shotsHome}-${state.stats.shotsAway} · tackles ${state.stats.tacklesHome}-${state.stats.tacklesAway}.`,
        fix: 'FIX → keep feeding #9 early and press the carrier, not the ball.',
      };
    }
    if (sh === sa) {
      return {
        headline: `WHY YOU DREW ${sh}-${sa}`,
        cause: `Both strikers traded goals; THE HAMMER #9 still found ${sa} from the edge of the box.`,
        effect: `Shots ${state.stats.shotsHome}-${state.stats.shotsAway} · passes ${state.stats.passesHome}-${state.stats.passesAway}.`,
        fix: 'FIX → mark #9 tight on the edge and shoot earlier yourself.',
      };
    }
    return {
      headline: `WHY YOU LOST ${sh}-${sa}`,
      cause: `THE HAMMER #9 scored ${hammerGoals > 0 ? hammerGoals : sa} from crosses while your press left the edge open.`,
      effect: `Shots ${state.stats.shotsHome}-${state.stats.shotsAway} · tackles ${state.stats.tacklesHome}-${state.stats.tacklesAway}.`,
      fix: 'FIX → mark #9 tight, press the crosser, and sprint back on every turnover.',
    };
  }

  function finishMatch() {
    state.phase = 'over';
    state.phaseT = 0;
    state.winner = state.scoreHome > state.scoreAway ? TEAM_HOME : state.scoreAway > state.scoreHome ? TEAM_AWAY : 'draw';
    state.diagnosis = buildDiagnosis();
  }

  function goalScored(team) {
    if (team === TEAM_HOME) state.scoreHome += 1;
    else state.scoreAway += 1;
    const scorer = state.ball.holderTeam === team ? state.ball.holder : null;
    const who = scorer ? `${scorer.name} #${scorer.number}` : team === TEAM_HOME ? 'UNDERDOGS' : 'CHAMPIONS';
    state.goalMsg = `GOAL! ${who} — ${state.scoreHome} : ${state.scoreAway}`;
    state.phase = 'goal';
    state.phaseT = 0;
    state.crowd = 1;
    state.lastCause = `${who} scored — the crowd is on its feet.`;
    state.ball.vx = 0;
    state.ball.vy = 0;
  }

  /**
   * One fixed step. `input` is { dx, dy, sprint, pass, shoot, tackle, switch } for the
   * selected Underdogs player. With `harmless` set the match runs as a backdrop: the clock
   * does not move and no goal counts.
   */
  function step(dt, input, harmless) {
    let events = 0;
    if (state.phase === 'over') return events;
    state.elapsed += dt;

    if (state.phase === 'goal') {
      state.phaseT += dt;
      state.crowd = Math.max(0, state.crowd - dt * 0.4);
      if (state.phaseT >= 2.0) {
        const conceded = state.scoreHome > state.scoreAway ? TEAM_AWAY : TEAM_HOME;
        match.kickoff(conceded === TEAM_HOME ? TEAM_AWAY : TEAM_HOME);
        if (!harmless && (state.scoreHome >= WIN_GOALS || state.scoreAway >= WIN_GOALS)) finishMatch();
      }
      return events;
    }

    if (!harmless) {
      state.clock -= dt;
      if (state.clock <= 0) {
        state.clock = 0;
        finishMatch();
        return EVENT_OVER;
      }
    }
    state.crowd = Math.max(0, state.crowd - dt * 0.25);

    // --- possession time ---
    if (state.ball.holderTeam === TEAM_HOME) state.stats.possHome += dt;
    else if (state.ball.holderTeam === TEAM_AWAY) state.stats.possAway += dt;

    // --- the selected Underdogs player (human) ---
    const sel = state.home[state.selected];
    if (input.switch) {
      let best = null;
      let bd = Infinity;
      for (let i = 0; i < state.home.length; i += 1) {
        const p = state.home[i];
        if (p.role === 'GK') continue;
        const d = dist(p.x, p.y, state.ball.x, state.ball.y);
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      if (best !== null) state.selected = best;
    }
    const cur = state.home[state.selected];
    if (state.ball.holder === cur) {
      steer(cur, cur.x + input.dx * 60, cur.y + input.dy * 60, input.sprint, dt);
      if (input.pass) pass(cur);
      else if (input.shoot) {
        shoot(cur);
        events |= EVENT_SHOT;
      }
    } else {
      // chase the ball when it is loose or theirs; hold shape otherwise
      const chase = !state.ball.holder || state.ball.holderTeam === TEAM_AWAY;
      if (chase) {
        steer(cur, state.ball.x + input.dx * 30, state.ball.y + input.dy * 30, input.sprint, dt);
      } else {
        const a = anchor(cur, false);
        steer(cur, a.x + input.dx * 40, a.y + input.dy * 40, input.sprint, dt);
      }
      if (input.tackle) {
        if (tackle(cur)) events |= EVENT_TACKLE;
      }
      if (input.pass && state.ball.holder === null) {
        // pass is a call for the ball when we do not have it: switch to the nearest man
        const n = nearestTeammate(cur, state.home, cur);
        if (n) {
          const idx = state.home.indexOf(n);
          if (idx >= 0) state.selected = idx;
        }
      }
    }

    // --- the other Underdogs (AI teammates) ---
    for (let i = 0; i < state.home.length; i += 1) {
      const p = state.home[i];
      if (p === cur) continue;
      if (p.role === 'GK') {
        const gx = ownGoalX(TEAM_HOME) + 14;
        const gy = clamp(state.ball.y, GOAL.mouthTop - KEEPER.range, GOAL.mouthBottom + KEEPER.range);
        steer(p, gx, gy, false, dt);
        continue;
      }
      if (state.ball.holder === p) {
        // dribble forward toward the away goal, pass if pressed
        const gx = attackGoalX(TEAM_HOME);
        const presser = nearestTeammate(p, state.away, null);
        const pressed = presser && dist(presser.x, presser.y, p.x, p.y) < 34;
        if (pressed && state.random() < 0.02) pass(p);
        else steer(p, gx, goalCentreY() + (p.y - goalCentreY()) * 0.4, false, dt);
      } else if (!state.ball.holder || state.ball.holderTeam === TEAM_AWAY) {
        // press the carrier when closest, else hold the shape
        const carrier = state.ball.holder;
        const closest = carrier ? nearestTeammate(carrier, state.home, null) === p : false;
        if (closest) {
          steer(p, state.ball.x, state.ball.y, true, dt);
          if (dist(p.x, p.y, state.ball.x, state.ball.y) < PLAYER.tackleRange && state.random() < 0.03) {
            if (tackle(p)) events |= EVENT_TACKLE;
          }
        } else {
          const a = anchor(p, false);
          steer(p, a.x, a.y, false, dt);
        }
      } else {
        const a = anchor(p, false);
        steer(p, a.x, a.y, false, dt);
      }
    }

    // --- the Champions (AI) ---
    for (const p of state.away) {
      if (p.role === 'GK') {
        const gx = ownGoalX(TEAM_AWAY) - 14;
        const gy = clamp(state.ball.y, GOAL.mouthTop - KEEPER.range, GOAL.mouthBottom + KEEPER.range);
        steer(p, gx, gy, false, dt);
        continue;
      }
      if (state.ball.holder === p) {
        const gx = attackGoalX(TEAM_AWAY);
        const dGoal = dist(p.x, p.y, gx, goalCentreY());
        const presser = nearestTeammate(p, state.home, null);
        const pressed = presser && dist(presser.x, presser.y, p.x, p.y) < 34;
        if (p.star && dGoal < HAMMER.shootRange && p.shootCd <= 0) {
          shoot(p);
          events |= EVENT_SHOT;
        } else if (pressed && state.random() < 0.03) {
          pass(p);
        } else {
          steer(p, gx, goalCentreY() + (p.y - goalCentreY()) * 0.4, p.star, dt);
        }
      } else if (!state.ball.holder || state.ball.holderTeam === TEAM_HOME) {
        const carrier = state.ball.holder;
        const closest = carrier ? nearestTeammate(carrier, state.away, null) === p : false;
        if (closest) {
          steer(p, state.ball.x, state.ball.y, true, dt);
          if (dist(p.x, p.y, state.ball.x, state.ball.y) < PLAYER.tackleRange && state.random() < 0.04) {
            if (tackle(p)) events |= EVENT_TACKLE;
          }
        } else if (p.star && state.ball.holderTeam === TEAM_AWAY) {
          // THE HAMMER makes a run toward the home goal
          steer(p, ownGoalX(TEAM_HOME) + 120, goalCentreY(), true, dt);
        } else {
          const a = anchor(p, true);
          steer(p, a.x, a.y, false, dt);
        }
      } else {
        const a = anchor(p, true);
        steer(p, a.x, a.y, false, dt);
      }
    }

    // --- the ball ---
    const b = state.ball;
    if (b.holder) {
      const h = b.holder;
      const face = h.team === TEAM_HOME ? 1 : -1;
      b.x = h.x + face * 13;
      b.y = h.y + 4;
      b.vx = h.vx;
      b.vy = h.vy;
    } else {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const fr = Math.pow(BALL.friction, dt * 60);
      b.vx *= fr;
      b.vy *= fr;
      if (Math.hypot(b.vx, b.vy) < 8) {
        b.vx = 0;
        b.vy = 0;
      }
      // goal mouths: a goal when the ball crosses the line inside the mouth
      if (b.x < PITCH.x - 2 && b.y > GOAL.mouthTop && b.y < GOAL.mouthBottom) {
        if (!harmless) {
          goalScored(TEAM_AWAY);
          return EVENT_GOAL;
        }
        b.x = PITCH.x - 2;
        b.vx = Math.abs(b.vx) * BALL.bounce;
      } else if (b.x > PITCH.x + PITCH.width + 2 && b.y > GOAL.mouthTop && b.y < GOAL.mouthBottom) {
        if (!harmless) {
          goalScored(TEAM_HOME);
          return EVENT_GOAL;
        }
        b.x = PITCH.x + PITCH.width + 2;
        b.vx = -Math.abs(b.vx) * BALL.bounce;
      }
      // otherwise the pitch bounds bounce the ball back
      if (b.x < PITCH.x + BALL.radius) {
        b.x = PITCH.x + BALL.radius;
        b.vx = Math.abs(b.vx) * BALL.bounce;
      }
      if (b.x > PITCH.x + PITCH.width - BALL.radius) {
        b.x = PITCH.x + PITCH.width - BALL.radius;
        b.vx = -Math.abs(b.vx) * BALL.bounce;
      }
      if (b.y < PITCH.y + BALL.radius) {
        b.y = PITCH.y + BALL.radius;
        b.vy = Math.abs(b.vy) * BALL.bounce;
      }
      if (b.y > PITCH.y + PITCH.height - BALL.radius) {
        b.y = PITCH.y + PITCH.height - BALL.radius;
        b.vy = -Math.abs(b.vy) * BALL.bounce;
      }
      // a slow ball near a player is controlled by them
      const speed = Math.hypot(b.vx, b.vy);
      if (speed < BALL.controlSpeed) {
        let best = null;
        let bd = Infinity;
        for (const p of [...state.home, ...state.away]) {
          const d = dist(p.x, p.y, b.x, b.y);
          if (d < bd) {
            bd = d;
            best = p;
          }
        }
        if (best && bd < PLAYER.controlRange) {
          // the goalkeeper smothers a shot instead of dribbling it
          if (best.role === 'GK' && speed > 260) {
            b.vx = (best.team === TEAM_HOME ? 1 : -1) * 160;
            b.vy = (state.random() - 0.5) * 160;
            state.lastCause = `${best.name} #${best.number} smothered the shot.`;
            events |= EVENT_SAVE;
          } else {
            b.holder = best;
            b.holderTeam = best.team;
          }
        }
      }
    }
    // ball trail for the "reads at speed" look
    b.trail.push({ x: b.x, y: b.y });
    if (b.trail.length > 7) b.trail.shift();

    return events;
  }

  return { step };
}

export { STEP };
