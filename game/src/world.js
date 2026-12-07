// The game's rules and state, with no drawing and no browser in it: the two
// teams, the ball, passing, pressing, shooting, stamina, goalkeepers, goals
// and the match clock. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react without the world knowing
// about screens or sound. Nothing here allocates after createWorld returns.
import { BALL, GOAL, MATCH, PLAY, PLAYER } from './config.js';
import { createTeams, findPlayer, HAMMER_NAME, LUKMAN_NAME } from './players.js';
import { computeDiagnosis, createMatchState } from './state.js';

export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;
export const EVENT_SAVE = 4;

const HOME = 0;
const AWAY = 1;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

export function createWorld(random) {
  const players = createTeams();
  const match = createMatchState();
  const ball = { x: 384, y: 276, vx: 0, vy: 0, z: 0, owner: -1, trail: [], lastTouch: HOME };
  const state = { players, ball, match };

  function goalXFor(team) {
    // The goal the team attacks: home attacks right, away attacks left.
    return team === HOME ? PLAY.right : PLAY.left;
  }

  function ownGoalXFor(team) {
    return team === HOME ? PLAY.left : PLAY.right;
  }

  function playerSpeed(p, sprinting) {
    const base = p.speed * (0.62 + 0.38 * (p.stamina / 100));
    return sprinting ? base * PLAYER.sprintMult : base;
  }

  function moveToward(p, tx, ty, speed, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.5) return;
    const stepLen = Math.min(d, speed * dt);
    p.x += (dx / d) * stepLen;
    p.y += (dy / d) * stepLen;
    p.faceX = dx / d;
    p.faceY = dy / d;
  }

  function moveDir(p, dir, speed, dt) {
    if (dir.x === 0 && dir.y === 0) return;
    p.x += dir.x * speed * dt;
    p.y += dir.y * speed * dt;
    p.faceX = dir.x;
    p.faceY = dir.y;
    p.x = clamp(p.x, PLAY.left, PLAY.right);
    p.y = clamp(p.y, PLAY.top, PLAY.bottom);
  }

  /** Where a player should stand when their team has the ball or is defending. */
  function supportTarget(p) {
    const shift = match.tactic === 'PRESS' ? 0.35 : match.tactic === 'COUNTER' ? 0.15 : 0.08;
    let tx = p.homeX + (ball.x - p.homeX) * shift;
    let ty = p.homeY + (ball.y - p.homeY) * shift;
    if (match.tactic === 'COUNTER' && p.role === 'FWD') tx += p.team === HOME ? 40 : -40;
    if (match.tactic === 'PARK THE BUS') tx += p.team === HOME ? -30 : 30;
    return { x: clamp(tx, PLAY.left, PLAY.right), y: clamp(ty, PLAY.top, PLAY.bottom) };
  }

  function gkTarget(p) {
    const x = p.team === HOME ? PLAY.left + 12 : PLAY.right - 12;
    const y = clamp(ball.y, GOAL.mouthTop + 10, GOAL.mouthBottom - 10);
    return { x, y };
  }

  function nearestHomeToBall() {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < 11; i += 1) {
      const d = dist(players[i].x, players[i].y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  function selectNearestToBall() {
    match.selected = nearestHomeToBall();
  }

  /** The away player with this name who plays forward (names repeat across teams). */
  function findAwayForward(list, name) {
    for (let i = 11; i < list.length; i += 1) {
      if (list[i].name === name && list[i].role === 'FWD') return i;
    }
    return 20;
  }

  function giveBallTo(index) {
    ball.owner = index;
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    ball.trail.length = 0;
    const p = players[index];
    p.hasBall = true;
    ball.lastTouch = p.team;
    if (p.team === HOME && p.role !== 'GK') match.selected = index;
  }

  function loseBall() {
    if (ball.owner >= 0) players[ball.owner].hasBall = false;
    ball.owner = -1;
  }

  /** Kickoff after a goal: everyone home, ball centre, the conceding team starts. */
  function kickoff(concededTeam) {
    for (const p of players) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.hasBall = false;
      p.stun = 0;
      p.tackleTimer = 0;
      p.shootTimer = 0;
      p.holdT = 0;
      p.faceX = p.team === HOME ? 1 : -1;
      p.faceY = 0;
    }
    ball.x = 384;
    ball.y = GOAL.centreY;
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    ball.trail.length = 0;
    const kickoffTaker = concededTeam === HOME
      ? findPlayer(players, LUKMAN_NAME)
      : findAwayForward(players, 'JOKO');
    ball.owner = kickoffTaker;
    players[kickoffTaker].hasBall = true;
    ball.lastTouch = concededTeam;
    if (concededTeam === HOME) match.selected = kickoffTaker;
    else match.selected = nearestHomeToBall();
  }

  function reset() {
    for (const p of players) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.hasBall = false;
      p.stun = 0;
      p.tackleTimer = 0;
      p.shootTimer = 0;
      p.holdT = 0;
      p.stamina = 100;
      p.faceX = p.team === HOME ? 1 : -1;
      p.faceY = 0;
    }
    const fresh = createMatchState();
    match.home = fresh.home;
    match.away = fresh.away;
    match.clock = fresh.clock;
    match.half = fresh.half;
    match.phase = fresh.phase;
    match.winner = fresh.winner;
    match.tactic = fresh.tactic;
    match.lastCause = fresh.lastCause;
    match.selected = fresh.selected;
    match.stats = fresh.stats;
    match.hammerGoals = fresh.hammerGoals;
    match.lukmanGoals = fresh.lukmanGoals;
    match.lastShooter = fresh.lastShooter;
    match.banner = fresh.banner;
    match.bannerT = fresh.bannerT;
    match.crowd = fresh.crowd;
    match.elapsed = fresh.elapsed;
    match.diagnosis = fresh.diagnosis;
    ball.x = 384;
    ball.y = GOAL.centreY;
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    ball.owner = -1;
    ball.trail.length = 0;
    ball.lastTouch = HOME;
  }

  function endMatch() {
    match.phase = 'over';
    match.winner = match.home > match.away ? HOME : match.away > match.home ? AWAY : 2;
    match.diagnosis = computeDiagnosis(match);
  }

  function scoreGoal(scoringTeam) {
    if (scoringTeam === HOME) {
      match.home += 1;
      if (match.lastShooter >= 0 && players[match.lastShooter].name === LUKMAN_NAME) match.lukmanGoals += 1;
    } else {
      match.away += 1;
      if (match.lastShooter >= 0 && players[match.lastShooter].name === HAMMER_NAME) match.hammerGoals += 1;
    }
    match.lastShooter = -1;
    match.banner = 'GOAL!';
    match.bannerT = 2;
    match.crowd = 1;
    match.lastCause = scoringTeam === HOME ? 'LUKMAN FINISHES' : 'HAMMER STRIKES';
    loseBall();
    if (match.home >= MATCH.winGoals || match.away >= MATCH.winGoals) {
      endMatch();
      return EVENT_GOAL | EVENT_OVER;
    }
    kickoff(scoringTeam === HOME ? AWAY : HOME);
    return EVENT_GOAL;
  }

  /** Pass from `from` to the teammate best placed toward `point` (or upfield). */
  function pass(fromIndex, point) {
    const from = players[fromIndex];
    if (ball.owner !== fromIndex) return false;
    const tx = point ? point.x : goalXFor(from.team);
    const ty = point ? point.y : GOAL.centreY;
    let best = -1;
    let bestScore = -Infinity;
    for (let i = 0; i < players.length; i += 1) {
      const mate = players[i];
      if (mate.team !== from.team || i === fromIndex || mate.role === 'GK') continue;
      const dx = mate.x - from.x;
      const dy = mate.y - from.y;
      const d = Math.hypot(dx, dy);
      if (d < 24 || d > 340) continue;
      const wantX = tx - from.x;
      const wantY = ty - from.y;
      const wantLen = Math.hypot(wantX, wantY) || 1;
      const align = (dx * wantX + dy * wantY) / (d * wantLen);
      const score = align * 2 - d / 340;
      if (score > bestScore) {
        bestScore = score;
        best = i;
      }
    }
    if (best < 0) return false;
    const target = players[best];
    const dx = target.x - ball.x;
    const dy = target.y - ball.y;
    const d = Math.hypot(dx, dy) || 1;
    loseBall();
    ball.vx = (dx / d) * BALL.passSpeed;
    ball.vy = (dy / d) * BALL.passSpeed;
    ball.z = 0;
    ball.lastTouch = from.team;
    if (from.team === HOME) match.stats.passesH += 1;
    else match.stats.passesA += 1;
    match.lastShooter = -1;
    return true;
  }

  /** Shoot at the opponent goal, aiming at the far corner from the keeper. */
  function shoot(fromIndex) {
    const from = players[fromIndex];
    if (ball.owner !== fromIndex) return false;
    const gk = players[from.team === HOME ? 11 : 0];
    const gx = goalXFor(from.team);
    const aimY = gk.y > GOAL.centreY
      ? GOAL.mouthTop + 14 + random() * 18
      : GOAL.mouthBottom - 14 - random() * 18;
    const dx = gx - ball.x;
    const dy = aimY - ball.y;
    const d = Math.hypot(dx, dy) || 1;
    loseBall();
    ball.vx = (dx / d) * BALL.shootSpeed;
    ball.vy = (dy / d) * BALL.shootSpeed;
    ball.z = BALL.shotRise;
    ball.lastTouch = from.team;
    if (from.team === HOME) match.stats.shotsH += 1;
    else match.stats.shotsA += 1;
    match.lastShooter = fromIndex;
    from.shootTimer = 2;
    return true;
  }

  /** A tackle: a lunge at the carrier that can win the ball and stun them. */
  function tackle(playerIndex) {
    const p = players[playerIndex];
    if (p.tackleTimer > 0 || p.stun > 0) return false;
    p.tackleTimer = PLAYER.tackleCooldown;
    const carrier = ball.owner;
    if (carrier < 0) return false;
    const foe = players[carrier];
    if (foe.team === p.team) return false;
    const d = dist(p.x, p.y, foe.x, foe.y);
    if (d > PLAYER.tackleRange + foe.radius) return false;
    loseBall();
    const dx = foe.x - p.x;
    const dy = foe.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / len) * (200 + random() * 120);
    ball.vy = (dy / len) * (200 + random() * 120);
    ball.lastTouch = p.team;
    foe.stun = PLAYER.stun;
    if (p.team === HOME) match.stats.tacklesH += 1;
    else match.stats.tacklesA += 1;
    match.lastCause = 'TACKLE WON';
    return true;
  }

  function setTactic(tactic) {
    match.tactic = tactic;
  }

  /** One fixed step. `control` is the human input (null in staged shots). */
  function step(dt, control, harmless) {
    let events = 0;
    match.elapsed += dt;
    if (match.bannerT > 0) match.bannerT -= dt;
    if (match.crowd > 0) match.crowd = Math.max(0, match.crowd - 0.25 * dt);
    for (const p of players) {
      if (p.stun > 0) p.stun -= dt;
      if (p.tackleTimer > 0) p.tackleTimer -= dt;
      if (p.shootTimer > 0) p.shootTimer -= dt;
      if (p.holdT > 0) p.holdT -= dt;
    }

    if (harmless) {
      // Attract mode behind the title: drift home, ball stays with its owner.
      for (const p of players) moveToward(p, p.homeX, p.homeY, p.speed * 0.4, dt);
      if (ball.owner >= 0) {
        const o = players[ball.owner];
        ball.x = o.x + o.faceX * 14;
        ball.y = o.y + o.faceY * 14;
      }
      return 0;
    }
    if (match.phase !== 'play') return 0;

    match.clock -= dt;
    if (match.clock <= 90 && match.half === '1ST HALF') match.half = '2ND HALF';
    if (match.clock <= 0) {
      match.clock = 0;
      endMatch();
      return EVENT_OVER;
    }

    const sel = players[match.selected];

    // --- Human input on the selected player ---
    if (control) {
      if (control.switch) {
        // Cycle to the next home player nearest the ball.
        const order = [];
        for (let i = 0; i < 11; i += 1) order.push(i);
        order.sort((a, b) => dist(players[a].x, players[a].y, ball.x, ball.y)
          - dist(players[b].x, players[b].y, ball.x, ball.y));
        const at = order.indexOf(match.selected);
        match.selected = order[(at + 1) % order.length];
      }
      if (control.shoot) {
        if (ball.owner === match.selected) shoot(match.selected);
        else tackle(match.selected);
      }
      if (control.pass && ball.owner === match.selected) {
        pass(match.selected, control.passPoint);
      }
      const cur = players[match.selected];
      if (cur.stun <= 0) {
        const sprinting = control.sprint && cur.stamina > 0;
        if (sprinting) cur.stamina = Math.max(0, cur.stamina - PLAYER.staminaDrain * dt);
        else cur.stamina = Math.min(100, cur.stamina + PLAYER.staminaRecover * dt);
        moveDir(cur, control.dir, playerSpeed(cur, sprinting), dt);
      }
    }

    // --- Everyone else: AI ---
    const carrier = ball.owner;
    const carrierTeam = carrier >= 0 ? players[carrier].team : -1;
    for (let i = 0; i < players.length; i += 1) {
      const p = players[i];
      if (control && i === match.selected) continue;
      if (p.stun > 0) continue;
      if (p.role === 'GK') {
        const t = gkTarget(p);
        moveToward(p, t.x, t.y, playerSpeed(p, false), dt);
        continue;
      }
      if (carrier === i) {
        // Dribble at the goal; shoot when close enough.
        const gx = goalXFor(p.team);
        const dGoal = dist(p.x, p.y, gx, GOAL.centreY);
        const range = p.isHammer ? 200 : 150;
        if (dGoal < range && p.shootTimer <= 0) {
          shoot(i);
          continue;
        }
        moveToward(p, gx, GOAL.centreY + (p.y - GOAL.centreY) * 0.4, playerSpeed(p, false), dt);
        // Away link-up: feed the Hammer when he is ahead and open.
        if (p.team === AWAY && !p.isHammer && p.shootTimer <= 0) {
          const h = players[findPlayer(players, HAMMER_NAME)];
          if (h && h.x < p.x - 60 && dist(p.x, p.y, h.x, h.y) < 260 && random() < dt * 1.2) {
            pass(i, { x: h.x, y: h.y });
          }
        }
        continue;
      }
      if (carrier >= 0 && players[carrier].team === p.team) {
        const t = supportTarget(p);
        moveToward(p, t.x, t.y, playerSpeed(p, false), dt);
        continue;
      }
      if (carrier >= 0) {
        // Defending: the nearest outfielder presses the carrier.
        let nearest = -1;
        let nearestD = Infinity;
        for (let j = 0; j < players.length; j += 1) {
          const q = players[j];
          if (q.team !== p.team || q.role === 'GK') continue;
          const d = dist(q.x, q.y, players[carrier].x, players[carrier].y);
          if (d < nearestD) {
            nearestD = d;
            nearest = j;
          }
        }
        if (nearest === i) {
          moveToward(p, players[carrier].x, players[carrier].y, playerSpeed(p, false), dt);
          if (nearestD < PLAYER.tackleRange + 4) tackle(i);
        } else {
          const t = supportTarget(p);
          moveToward(p, t.x, t.y, playerSpeed(p, false), dt);
        }
        continue;
      }
      // Loose ball: nearest outfielder of each team chases it.
      let nearest = -1;
      let nearestD = Infinity;
      for (let j = 0; j < players.length; j += 1) {
        const q = players[j];
        if (q.team !== p.team || q.role === 'GK') continue;
        const d = dist(q.x, q.y, ball.x, ball.y);
        if (d < nearestD) {
          nearestD = d;
          nearest = j;
        }
      }
      if (nearest === i) moveToward(p, ball.x, ball.y, playerSpeed(p, true), dt);
      else {
        const t = supportTarget(p);
        moveToward(p, t.x, t.y, playerSpeed(p, false), dt);
      }
    }

    // --- Goalkeeper distribution: hold half a second, then find a defender. ---
    if (ball.owner >= 0) {
      const owner = players[ball.owner];
      if (owner.role === 'GK' && owner.holdT <= 0) {
        // Pass to the nearest defender.
        let best = -1;
        let bestD = Infinity;
        for (let i = 0; i < players.length; i += 1) {
          const mate = players[i];
          if (mate.team !== owner.team || mate.role !== 'DEF') continue;
          const d = dist(owner.x, owner.y, mate.x, mate.y);
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        }
        if (best >= 0) pass(ball.owner, { x: players[best].x, y: players[best].y });
      }
    }

    // --- Ball ---
    if (ball.owner >= 0) {
      const o = players[ball.owner];
      ball.x = o.x + o.faceX * 14;
      ball.y = o.y + o.faceY * 14;
      ball.z = 0;
    } else {
      ball.trail.unshift({ x: ball.x, y: ball.y });
      if (ball.trail.length > BALL.trail) ball.trail.pop();
      const decay = Math.exp(-BALL.friction * dt);
      ball.vx *= decay;
      ball.vy *= decay;
      if (ball.z > 0) ball.z = Math.max(0, ball.z - 26 * dt);
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed < BALL.stopSpeed) {
        ball.vx = 0;
        ball.vy = 0;
      }
      // Goal or bounce off the goal line.
      if (ball.x < PLAY.left) {
        if (ball.y > GOAL.mouthTop && ball.y < GOAL.mouthBottom) {
          return scoreGoal(AWAY);
        }
        ball.x = PLAY.left;
        ball.vx = Math.abs(ball.vx) * 0.5;
      } else if (ball.x > PLAY.right) {
        if (ball.y > GOAL.mouthTop && ball.y < GOAL.mouthBottom) {
          return scoreGoal(HOME);
        }
        ball.x = PLAY.right;
        ball.vx = -Math.abs(ball.vx) * 0.5;
      }
      if (ball.y < PLAY.top) {
        ball.y = PLAY.top;
        ball.vy = Math.abs(ball.vy) * 0.5;
      } else if (ball.y > PLAY.bottom) {
        ball.y = PLAY.bottom;
        ball.vy = -Math.abs(ball.vy) * 0.5;
      }
      // Control: the nearest player who can take it, keeper first.
      let taker = -1;
      let takerD = Infinity;
      for (let i = 0; i < players.length; i += 1) {
        const p = players[i];
        if (p.stun > 0) continue;
        const radius = p.role === 'GK' ? PLAYER.gkControlRadius : PLAYER.controlRadius;
        const maxSpeed = p.role === 'GK' ? PLAYER.gkControlMaxSpeed : PLAYER.controlMaxSpeed;
        const d = dist(p.x, p.y, ball.x, ball.y);
        if (d < radius && speed < maxSpeed && d < takerD) {
          takerD = d;
          taker = i;
        }
      }
      if (taker >= 0) {
        const wasShot = match.lastShooter >= 0 && speed > 300;
        giveBallTo(taker);
        if (wasShot && players[taker].role === 'GK') {
          match.lastCause = `SAVE BY ${players[taker].name}`;
          events |= EVENT_SAVE;
        }
        if (ball.owner >= 0 && players[ball.owner].role === 'GK') players[ball.owner].holdT = 0.5;
        selectNearestToBall();
      }
    }

    return events;
  }

  reset();
  return { state, reset, step, kickoff, pass, shoot, tackle, setTactic, selectNearestToBall, giveBallTo };
}
