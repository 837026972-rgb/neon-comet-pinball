// The renderer: everything the player sees, painted on one canvas in the
// table's own 720 x 1280 logical space and scaled to the window. Neon tubes,
// glowing bumpers, lit lanes and targets, the ball's motion trail, the
// backglass score strip, and the title / pause / bonus / game-over screens.

import { BALLS_PER_GAME, FONT, PALETTE, VIEW } from './config.js';
import { archPoints, RAMP_PATH } from './table.js';
import { flipperTip } from './flippers.js';
import { frenzyActive } from './bumpers.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const arch = archPoints();
  // A fixed starfield behind the table, drawn once per frame from this list.
  const stars = [];
  for (let i = 0; i < 110; i++) {
    stars.push({
      x: 20 + Math.random() * (VIEW.width - 40),
      y: 140 + Math.random() * (VIEW.height - 160),
      r: 0.6 + Math.random() * 1.6,
      phase: Math.random() * Math.PI * 2,
      speed: 0.5 + Math.random() * 1.5,
    });
  }

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(canvas.clientWidth * dpr);
    canvas.height = Math.floor(canvas.clientHeight * dpr);
  }
  resize();
  window.addEventListener('resize', resize);

  function frame() {
    const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    const ox = (canvas.width - VIEW.width * scale) / 2;
    const oy = (canvas.height - VIEW.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    ctx.fillStyle = PALETTE.space;
    ctx.fillRect(-ox / scale, -oy / scale, canvas.width / scale, canvas.height / scale);
  }

  function glow(color, blur) {
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
  }
  function noGlow() {
    ctx.shadowBlur = 0;
  }

  function drawStars(now) {
    for (const s of stars) {
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now * s.speed + s.phase));
      ctx.globalAlpha = tw * 0.8;
      ctx.fillStyle = '#cdd7ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawBackglass(game) {
    const grad = ctx.createLinearGradient(0, 0, VIEW.width, 0);
    grad.addColorStop(0, '#1b0f3a');
    grad.addColorStop(0.5, '#2a1454');
    grad.addColorStop(1, '#12082e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, 120);
    ctx.strokeStyle = PALETTE.neonViolet;
    ctx.lineWidth = 2;
    glow(PALETTE.neonViolet, 12);
    ctx.beginPath();
    ctx.moveTo(0, 120);
    ctx.lineTo(VIEW.width, 120);
    ctx.stroke();
    noGlow();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.neonCyan;
    ctx.font = `900 34px ${FONT}`;
    glow(PALETTE.neonCyan, 14);
    ctx.fillText('NEON COMET', 24, 34);
    noGlow();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText('PINBALL', 24, 66);

    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 44px ${FONT}`;
    glow(PALETTE.text, 8);
    ctx.fillText(String(game.score).padStart(6, '0'), VIEW.width - 24, 42);
    noGlow();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText(`BEST ${String(game.best).padStart(6, '0')}`, VIEW.width - 24, 76);

    // Balls left, as small glowing dots, and the multiplier badge.
    const ballsShown = game.screen === 'title' ? BALLS_PER_GAME
      : game.screen === 'over' ? 0
      : game.ballsLeft + ((game.screen === 'play' || game.screen === 'paused') ? game.balls.length : 0);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.neonGold;
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText('BALLS', 24, 100);
    for (let i = 0; i < BALLS_PER_GAME; i++) {
      ctx.beginPath();
      ctx.arc(92 + i * 24, 100, 7, 0, Math.PI * 2);
      ctx.fillStyle = i < ballsShown ? PALETTE.neonGold : '#3a3160';
      if (i < ballsShown) glow(PALETTE.neonGold, 8);
      ctx.fill();
      noGlow();
    }
    if (game.multiplier > 1) {
      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.neonPink;
      ctx.font = `900 22px ${FONT}`;
      glow(PALETTE.neonPink, 10);
      ctx.fillText(`x${game.multiplier}`, VIEW.width - 24, 104);
      noGlow();
    }
  }

  function drawTableFrame(game) {
    ctx.fillStyle = PALETTE.table;
    ctx.beginPath();
    ctx.roundRect(28, 132, 664, 1136, 28);
    ctx.fill();
    ctx.strokeStyle = PALETTE.tableEdge;
    ctx.lineWidth = 3;
    glow(PALETTE.neonViolet, 10);
    ctx.stroke();
    noGlow();
    // Faint orbit rings for depth.
    ctx.strokeStyle = 'rgba(167,139,250,0.10)';
    ctx.lineWidth = 1;
    for (const r of [150, 210, 265]) {
      ctx.beginPath();
      ctx.ellipse(360, 450, r, r * 0.78, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawStars(game.now);
  }

  function neonTube(points, color, width, alpha) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    glow(color, 14);
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.5, width / 4);
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.stroke();
    ctx.globalAlpha = 1;
    noGlow();
  }

  function drawRamp(game) {
    const riding = game.balls.some((b) => b.riding);
    neonTube(RAMP_PATH, PALETTE.neonPink, riding ? 16 : 10, riding ? 0.95 : 0.55);
    // Label down the ramp's left side, clear of the arch and the rollovers.
    ctx.save();
    ctx.translate(82, 430);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.neonPink;
    ctx.font = `900 16px ${FONT}`;
    glow(PALETTE.neonPink, 8);
    ctx.fillText('COMET RAMP', 0, 0);
    ctx.restore();
    noGlow();
  }

  function drawBumpers(game) {
    const frenzy = frenzyActive(game.bumpers, game.now);
    for (const b of game.bumpers.list) {
      const lit = b.flash > 0 || frenzy;
      const grad = ctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, b.r);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, b.color);
      grad.addColorStop(1, '#1a1038');
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.globalAlpha = lit ? 1 : 0.75;
      if (lit) glow(b.color, 26);
      ctx.fill();
      noGlow();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r - 7, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#0b0618';
      ctx.font = `900 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(frenzy ? '500' : '100', b.x, b.y);
    }
  }

  function drawSlings(game) {
    const tris = [
      { pts: [[175, 1050], [255, 1105], [175, 1125]], flash: game.slingFlashL },
      { pts: [[545, 1050], [465, 1105], [545, 1125]], flash: game.slingFlashR },
    ];
    for (const t of tris) {
      ctx.beginPath();
      ctx.moveTo(t.pts[0][0], t.pts[0][1]);
      ctx.lineTo(t.pts[1][0], t.pts[1][1]);
      ctx.lineTo(t.pts[2][0], t.pts[2][1]);
      ctx.closePath();
      ctx.fillStyle = t.flash > 0 ? '#f472b6' : '#241b4d';
      if (t.flash > 0) glow(PALETTE.neonPink, 18);
      ctx.fill();
      noGlow();
      ctx.strokeStyle = PALETTE.neonPink;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function drawTargets(game) {
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.neonGold;
    ctx.font = `900 15px ${FONT}`;
    glow(PALETTE.neonGold, 8);
    ctx.fillText('JACKPOT', 600, 610);
    noGlow();
    for (const t of game.targets.list) {
      ctx.beginPath();
      ctx.roundRect(t.x - t.w / 2, t.y - t.h / 2, t.w, t.h, 4);
      ctx.fillStyle = t.lit ? PALETTE.neonCyan : '#2c2358';
      if (t.lit || t.flash > 0) glow(PALETTE.neonCyan, 16);
      ctx.fill();
      noGlow();
      ctx.strokeStyle = PALETTE.neonCyan;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function drawStar(cx, cy, r, color, lit) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const rr = i % 2 === 0 ? r : r * 0.45;
      const x = cx + Math.cos(a) * rr;
      const y = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = lit ? color : '#2c2358';
    if (lit) glow(color, 18);
    ctx.fill();
    noGlow();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function drawRollovers(game) {
    for (const r of game.rollovers.list) {
      drawStar(r.x, r.y, 20, PALETTE.neonGold, r.lit || r.flash > 0);
      ctx.fillStyle = '#0b0618';
      ctx.font = `900 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(r.letter, r.x, r.y + 1);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('LIGHT C-O-M FOR x2 x3 x4 x5', 360, 240);
  }

  function drawFlipper(f, color) {
    const tip = flipperTip(f);
    ctx.beginPath();
    ctx.moveTo(f.pivot.x, f.pivot.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 24;
    ctx.lineCap = 'round';
    glow(color, 16);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 7;
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(f.pivot.x, f.pivot.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
    noGlow();
    ctx.beginPath();
    ctx.arc(f.pivot.x, f.pivot.y, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#0b0618';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  function drawPlunger(game) {
    // The spring at the bottom of the lane and the charge meter beside it.
    const laneX = 660;
    ctx.fillStyle = '#241b4d';
    ctx.beginPath();
    ctx.roundRect(laneX - 12, 1180, 24, 62, 6);
    ctx.fill();
    ctx.strokeStyle = PALETTE.neonCyan;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Spring coils compress as the plunger charges.
    const coils = 5;
    const top = 1186 + (1 - game.plunger.power) * 34;
    ctx.strokeStyle = PALETTE.neonCyan;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i <= coils; i++) {
      const y = top + (i / coils) * (1240 - top);
      const x = laneX + (i % 2 === 0 ? -8 : 8);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // Charge meter with the skill-shot sweet zone marked.
    const mx = 692;
    const my0 = 1060;
    const my1 = 1240;
    ctx.fillStyle = '#1a1038';
    ctx.beginPath();
    ctx.roundRect(mx, my0, 14, my1 - my0, 7);
    ctx.fill();
    const sweet0 = my1 - 0.8 * (my1 - my0);
    const sweet1 = my1 - 0.6 * (my1 - my0);
    ctx.fillStyle = PALETTE.neonGold;
    ctx.fillRect(mx, sweet0, 14, sweet1 - sweet0);
    if (game.plunger.power > 0) {
      const h = game.plunger.power * (my1 - my0);
      const grad = ctx.createLinearGradient(0, my1, 0, my0);
      grad.addColorStop(0, PALETTE.neonCyan);
      grad.addColorStop(1, PALETTE.neonPink);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(mx, my1 - h, 14, h, 7);
      ctx.fill();
    }
    ctx.strokeStyle = PALETTE.muted;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(mx, my0, 14, my1 - my0, 7);
    ctx.stroke();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('SKILL', mx + 7, my0 - 10);
  }

  function drawBalls(game) {
    for (const ball of game.balls) {
      // Motion trail.
      for (let i = 0; i < ball.trail.length; i++) {
        const p = ball.trail[i];
        ctx.globalAlpha = (i / ball.trail.length) * 0.25;
        ctx.fillStyle = PALETTE.ballCore;
        ctx.beginPath();
        ctx.arc(p.x, p.y, ball.r * (0.4 + 0.6 * (i / ball.trail.length)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      const grad = ctx.createRadialGradient(ball.x - 4, ball.y - 5, 1, ball.x, ball.y, ball.r + 2);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, PALETTE.ball);
      grad.addColorStop(1, PALETTE.ballCore);
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      glow('#fdba74', 14);
      ctx.fill();
      noGlow();
    }
  }

  function drawMessages(game) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let y = 640;
    for (const m of game.messages) {
      const fade = m.age < m.ttl - 0.4 ? 1 : Math.max(0, (m.ttl - m.age) / 0.4);
      ctx.globalAlpha = fade;
      ctx.fillStyle = m.color;
      ctx.font = `900 30px ${FONT}`;
      glow(m.color, 16);
      ctx.fillText(m.text, 360, y);
      noGlow();
      y += 40;
    }
    ctx.globalAlpha = 1;
  }

  function drawTilt(game) {
    if (game.now < game.tiltUntil) {
      ctx.strokeStyle = PALETTE.danger;
      ctx.lineWidth = 10;
      glow(PALETTE.danger, 24);
      ctx.beginPath();
      ctx.roundRect(28, 132, 664, 1136, 28);
      ctx.stroke();
      noGlow();
    }
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(7,5,18,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accent;
    ctx.font = `900 64px ${FONT}`;
    glow(accent, 24);
    ctx.fillText(title, 360, 480);
    noGlow();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 22px ${FONT}`;
    let y = 560;
    for (const line of lines) {
      ctx.fillText(line, 360, y);
      y += 38;
    }
  }

  function draw(game) {
    frame();
    drawTableFrame(game);
    drawBackglass(game);
    drawRamp(game);
    neonTube(arch, PALETTE.neonViolet, 7, 0.9);
    drawRollovers(game);
    drawBumpers(game);
    drawSlings(game);
    drawTargets(game);
    drawFlipper(game.flippers.left, PALETTE.neonCyan);
    drawFlipper(game.flippers.right, PALETTE.neonPink);
    drawPlunger(game);
    drawBalls(game);
    drawMessages(game);
    drawTilt(game);

    if (game.screen === 'title') {
      overlay('NEON COMET', [
        'PINBALL',
        '',
        'Press ENTER or click to launch',
        '',
        'Z / Left arrow — left flipper      / / Right arrow — right flipper',
        'Hold SPACE or DOWN — charge plunger, release to launch',
        'N — nudge      P — pause      M — mute',
        '',
        'Light C-O-M for a multiplier. Clear the targets for a jackpot.',
        'Ride the comet ramp to build a combo. Three balls per game.',
      ], PALETTE.neonCyan);
      if (game.best > 0) {
        ctx.fillStyle = PALETTE.neonGold;
        ctx.font = `700 20px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(`BEST  ${game.best}`, 360, 920);
      }
    } else if (game.screen === 'paused') {
      overlay('PAUSED', ['Press P to keep playing'], PALETTE.neonCyan);
    } else if (game.screen === 'bonus') {
      const lines = [...game.bonusLines, '', `TOTAL  +${game.bonusTotal}`];
      overlay('BONUS', lines, PALETTE.neonGold);
    } else if (game.screen === 'over') {
      const lines = [
        `SCORE  ${game.score}`,
        game.score >= game.best && game.score > 0 ? 'NEW BEST!' : `BEST  ${game.best}`,
        '',
        'Press ENTER or click to play again',
      ];
      overlay('GAME OVER', lines, PALETTE.neonPink);
    }
  }

  return { draw, resize };
}
