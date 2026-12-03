import { drawBaseball, drawFielderMarker } from './characterRenderer.js';

export function drawStadiumView(ctx, width, height, options = {}) {
  const {
    time = 0,
    strikeZone = null,
    scoreboard = null,
  } = options;

  const horizonY = height * 0.43;

  // Sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, '#3ab7ff');
  skyGrad.addColorStop(0.65, '#8ee0ff');
  skyGrad.addColorStop(1, '#dcf5ff');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, horizonY + 8);

  // Sun glow
  ctx.save();
  const sunX = width * 0.85;
  const sunY = horizonY * 0.28;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 54);
  sunGlow.addColorStop(0, '#fffbeb');
  sunGlow.addColorStop(0.35, '#fef08a');
  sunGlow.addColorStop(1, 'rgba(254, 240, 138, 0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Drifting clouds
  drawCloud(ctx, ((width * 0.16 + time * 10) % (width + 120)) - 60, horizonY * 0.25, 0.9);
  drawCloud(ctx, ((width * 0.56 + time * 7) % (width + 140)) - 70, horizonY * 0.42, 0.72);
  drawCloud(ctx, ((width * 0.84 + time * 5) % (width + 120)) - 60, horizonY * 0.18, 0.58);

  // Distant stadium wall & stands
  const wallTop = horizonY - height * 0.08;
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, wallTop, width, horizonY - wallTop + 2);

  // Colorful spectator dots
  const crowdColors = ['#f87171', '#facc15', '#60a5fa', '#ffffff', '#fb923c'];
  ctx.save();
  for (let gx = 10; gx < width - 8; gx += 14) {
    const color = crowdColors[Math.floor(gx / 14) % crowdColors.length];
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(gx, wallTop + 8 + ((gx * 7) % 7), 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Green outfield fence & batter's eye
  ctx.fillStyle = '#15803d';
  ctx.fillRect(0, horizonY - 12, width, 15);
  ctx.fillStyle = '#fde047';
  ctx.fillRect(0, horizonY - 13, width, 2.5);

  if (scoreboard) {
    const sbW = Math.min(110, width * 0.26);
    const sbH = 26;
    const sbX = width * 0.5 - sbW * 0.5;
    const sbY = wallTop - 10;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(sbX, sbY, sbW, sbH);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sbX, sbY, sbW, sbH);
    ctx.fillStyle = '#fef08a';
    ctx.font = '800 11px "Hiragino Maru Gothic ProN", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(scoreboard, width * 0.5, sbY + sbH * 0.5);
  }

  // Outfield grass stripes
  const turfGrad = ctx.createLinearGradient(0, horizonY, 0, height);
  turfGrad.addColorStop(0, '#36b24d');
  turfGrad.addColorStop(1, '#2a8f3d');
  ctx.fillStyle = turfGrad;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  const stripes = 8;
  const stripeW = width / stripes;
  for (let i = 0; i < stripes; i += 2) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.moveTo(i * stripeW, horizonY);
    ctx.lineTo((i + 1) * stripeW, horizonY);
    ctx.lineTo((i + 1.35) * stripeW, height);
    ctx.lineTo((i - 0.35) * stripeW, height);
    ctx.closePath();
    ctx.fill();
  }

  // Perspective infield dirt arc
  ctx.fillStyle = '#dfb070';
  ctx.beginPath();
  ctx.ellipse(width * 0.5, height * 0.94, width * 0.58, height * 0.34, 0, Math.PI, 0);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  // Inner grass diamond cutout
  ctx.fillStyle = '#40b857';
  ctx.beginPath();
  ctx.moveTo(width * 0.5, height * 0.62);
  ctx.lineTo(width * 0.72, height * 0.79);
  ctx.lineTo(width * 0.5, height * 0.94);
  ctx.lineTo(width * 0.28, height * 0.79);
  ctx.closePath();
  ctx.fill();

  // Foul chalk lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(width * 0.5, height * 0.96);
  ctx.lineTo(width * 0.04, horizonY + 12);
  ctx.moveTo(width * 0.5, height * 0.96);
  ctx.lineTo(width * 0.96, horizonY + 12);
  ctx.stroke();

  // Pitcher's mound
  const moundX = width * 0.5;
  const moundY = height * 0.66;
  ctx.fillStyle = '#d39a55';
  ctx.beginPath();
  ctx.ellipse(moundX, moundY, width * 0.075, height * 0.032, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(moundX - 11, moundY - 2, 22, 4);

  // Home plate & batter's boxes
  const plateY = height * 0.93;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 2;
  ctx.strokeRect(width * 0.35, plateY - 16, width * 0.08, 24);
  ctx.strokeRect(width * 0.57, plateY - 16, width * 0.08, 24);

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(width * 0.5 - 12, plateY - 4);
  ctx.lineTo(width * 0.5 + 12, plateY - 4);
  ctx.lineTo(width * 0.5 + 12, plateY + 4);
  ctx.lineTo(width * 0.5, plateY + 11);
  ctx.lineTo(width * 0.5 - 12, plateY + 4);
  ctx.closePath();
  ctx.fill();

  // Optional 9-zone strike grid overlay (used in Phase 2/3 & preview)
  if (strikeZone && strikeZone.visible) {
    const zw = Math.min(width * 0.32, 126);
    const zh = Math.min(height * 0.3, 108);
    const zx = width * 0.5 - zw * 0.5;
    const zy = height * 0.54 - zh * 0.5;
    const cellW = zw / 3;
    const cellH = zh / 3;

    // Outer ball zone hint frame
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(zx - 16, zy - 14, zw + 32, zh + 28);
    ctx.restore();

    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const idx = r * 3 + c;
        const cx = zx + c * cellW;
        const cy = zy + r * cellH;
        const isTarget = strikeZone.targetCell === idx;
        const isHover = strikeZone.highlightCell === idx;
        const pulse = 0.5 + 0.5 * Math.sin(time * 5.2);

        ctx.fillStyle = isTarget
          ? `rgba(250, 204, 21, ${(0.34 + pulse * 0.28).toFixed(2)})`
          : isHover
          ? 'rgba(96, 165, 250, 0.38)'
          : strikeZone.showEasyGuide
          ? 'rgba(255, 255, 255, 0.16)'
          : 'rgba(255, 255, 255, 0.08)';
        ctx.fillRect(cx, cy, cellW, cellH);

        ctx.strokeStyle = isTarget ? '#fef08a' : 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = isTarget ? 2.6 : 1.5;
        ctx.strokeRect(cx, cy, cellW, cellH);

        if (isTarget) {
          ctx.save();
          ctx.strokeStyle = `rgba(250, 204, 21, ${(0.55 + pulse * 0.45).toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.strokeRect(cx + 3, cy + 3, cellW - 6, cellH - 6);
          ctx.fillStyle = `rgba(255, 255, 255, ${(0.65 + pulse * 0.35).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(cx + cellW * 0.5, cy + cellH * 0.5, 4 + pulse * 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }
  }
}

export function getTopDownMetrics(width, height) {
  const cx = width * 0.5;
  const homeY = height * 0.84;
  const diamondRadius = Math.min(width * 0.44, height * 0.72);
  const baseDist = diamondRadius * 0.42;

  const home = { x: cx, y: homeY };
  const first = { x: cx + baseDist * 0.72, y: homeY - baseDist * 0.72 };
  const second = { x: cx, y: homeY - baseDist * 1.44 };
  const third = { x: cx - baseDist * 0.72, y: homeY - baseDist * 0.72 };
  const mound = { x: cx, y: homeY - baseDist * 0.72 };

  const fielders = {
    1: { x: mound.x, y: mound.y },
    2: { x: home.x, y: home.y + 12 },
    3: { x: first.x + 12, y: first.y - 16 },
    4: { x: cx + baseDist * 0.42, y: second.y + 8 },
    5: { x: third.x - 12, y: third.y - 16 },
    6: { x: cx - baseDist * 0.42, y: second.y + 8 },
    7: { x: cx - diamondRadius * 0.68, y: homeY - diamondRadius * 0.72 },
    8: { x: cx, y: homeY - diamondRadius * 0.86 },
    9: { x: cx + diamondRadius * 0.68, y: homeY - diamondRadius * 0.72 },
  };

  return {
    cx,
    homeY,
    diamondRadius,
    baseDist,
    home,
    first,
    second,
    third,
    mound,
    fielders,
  };
}

export function drawTopDownField(ctx, width, height, options = {}) {
  const {
    teamColor = null,
    fielders = null,
    runners = null,
    ball = null,
    arrows = [],
    highlightBases = [],
    showBuntZones = false,
    time = 0,
  } = options;

  const m = getTopDownMetrics(width, height);

  // Stadium outer grass backdrop
  ctx.fillStyle = '#247e37';
  ctx.fillRect(0, 0, width, height);

  // Warning track dirt fan
  const fanRadius = m.diamondRadius * 1.06;
  ctx.fillStyle = '#c98f4c';
  ctx.beginPath();
  ctx.moveTo(m.home.x, m.home.y + 18);
  ctx.arc(m.home.x, m.home.y, fanRadius, -Math.PI * 0.76, -Math.PI * 0.24);
  ctx.closePath();
  ctx.fill();

  // Outfield green turf fan
  ctx.fillStyle = '#3bb952';
  ctx.beginPath();
  ctx.moveTo(m.home.x, m.home.y + 10);
  ctx.arc(m.home.x, m.home.y, fanRadius * 0.94, -Math.PI * 0.76, -Math.PI * 0.24);
  ctx.closePath();
  ctx.fill();

  // Subtle radial grass mow lines
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(m.home.x, m.home.y);
  ctx.arc(m.home.x, m.home.y, fanRadius * 0.94, -Math.PI * 0.76, -Math.PI * 0.24);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let i = -3; i <= 3; i += 2) {
    ctx.fillRect(m.cx + i * 32 - 16, 0, 32, height);
  }
  ctx.restore();

  // Outfield fence border
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(m.home.x, m.home.y, fanRadius * 0.94, -Math.PI * 0.76, -Math.PI * 0.24);
  ctx.stroke();

  // Infield dirt arc
  ctx.fillStyle = '#e7b97c';
  ctx.beginPath();
  ctx.arc(m.mound.x, m.mound.y + 10, m.baseDist * 1.08, -Math.PI * 0.95, -Math.PI * 0.05);
  ctx.lineTo(m.first.x + 12, m.first.y + 12);
  ctx.lineTo(m.home.x, m.home.y + 18);
  ctx.lineTo(m.third.x - 12, m.third.y + 12);
  ctx.closePath();
  ctx.fill();

  // Inner grass diamond
  ctx.fillStyle = '#4cc45d';
  ctx.beginPath();
  ctx.moveTo(m.home.x, m.home.y - 12);
  ctx.lineTo(m.first.x - 10, m.first.y);
  ctx.lineTo(m.second.x, m.second.y + 10);
  ctx.lineTo(m.third.x + 10, m.third.y);
  ctx.closePath();
  ctx.fill();

  // Foul lines
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(m.home.x, m.home.y);
  ctx.lineTo(
    m.home.x + Math.cos(-Math.PI * 0.25) * fanRadius * 0.95,
    m.home.y + Math.sin(-Math.PI * 0.25) * fanRadius * 0.95
  );
  ctx.moveTo(m.home.x, m.home.y);
  ctx.lineTo(
    m.home.x + Math.cos(-Math.PI * 0.75) * fanRadius * 0.95,
    m.home.y + Math.sin(-Math.PI * 0.75) * fanRadius * 0.95
  );
  ctx.stroke();

  // Optional bunt target zones along 1st and 3rd base lines
  if (showBuntZones) {
    drawBuntZone(ctx, m.home, m.first, '#fde047');
    drawBuntZone(ctx, m.home, m.third, '#fde047');
  }

  // Pitcher mound circle
  ctx.fillStyle = '#d39a55';
  ctx.beginPath();
  ctx.arc(m.mound.x, m.mound.y, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(m.mound.x - 5, m.mound.y - 1.5, 10, 3);

  // Bases
  const baseMap = {
    first: m.first,
    second: m.second,
    third: m.third,
  };
  for (const [name, pt] of Object.entries(baseMap)) {
    const isHot = highlightBases.includes(name);
    drawBaseSquare(ctx, pt.x, pt.y, isHot, time);
  }
  drawHomePlateTopDown(ctx, m.home.x, m.home.y, highlightBases.includes('home'));

  // Tactical arrows
  for (const arrow of arrows) {
    drawArrow(ctx, arrow.from, arrow.to, arrow.color || '#facc15', arrow.dashed !== false);
  }

  // Fielders
  const activeFielders = fielders || Object.entries(m.fielders).map(([num, pos]) => ({
    x: pos.x,
    y: pos.y,
    label: num,
  }));

  for (const f of activeFielders) {
    drawFielderMarker(ctx, f.x, f.y, {
      label: f.label,
      teamColor: f.teamColor || teamColor,
      isHighlight: f.isHighlight,
      hasBall: f.hasBall,
      scale: f.scale || 0.85,
    });
  }

  // Runners
  if (Array.isArray(runners)) {
    for (const r of runners) {
      ctx.save();
      ctx.fillStyle = r.color || '#ef4444';
      ctx.beginPath();
      ctx.arc(r.x, r.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 10px "Hiragino Maru Gothic ProN", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(r.label || 'ラ', r.x, r.y + 0.5);
      ctx.restore();
    }
  }

  // Ball
  if (ball) {
    drawBaseball(ctx, ball.x, ball.y, ball.radius || 7, {
      spin: time * 8,
      height: ball.height || 0,
    });
  }

  return m;
}

function drawCloud(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.arc(16, -4, 15, 0, Math.PI * 2);
  ctx.arc(-16, -2, 14, 0, Math.PI * 2);
  ctx.arc(28, 3, 11, 0, Math.PI * 2);
  ctx.arc(-28, 4, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBaseSquare(ctx, x, y, isHighlight, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  if (isHighlight) {
    const pulse = 1 + Math.sin(time * 6) * 0.14;
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.strokeRect(-9 * pulse, -9 * pulse, 18 * pulse, 18 * pulse);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-6, -6, 12, 12);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-6, -6, 12, 12);
  ctx.restore();
}

function drawHomePlateTopDown(ctx, x, y, isHighlight) {
  ctx.save();
  ctx.translate(x, y);
  if (isHighlight) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-6, -5);
  ctx.lineTo(6, -5);
  ctx.lineTo(6, 2);
  ctx.lineTo(0, 7);
  ctx.lineTo(-6, 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBuntZone(ctx, home, base, color) {
  const dx = base.x - home.x;
  const dy = base.y - home.y;
  const len = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);

  ctx.save();
  ctx.translate(home.x + dx * 0.45, home.y + dy * 0.45);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.fillRect(-len * 0.24, -10, len * 0.48, 20);
  ctx.strokeRect(-len * 0.24, -10, len * 0.48, 20);
  ctx.restore();
}

function drawArrow(ctx, from, to, color, dashed) {
  if (!from || !to) return;
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  if (dashed) ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(to.x - Math.cos(angle - 0.45) * 11, to.y - Math.sin(angle - 0.45) * 11);
  ctx.lineTo(to.x - Math.cos(angle + 0.45) * 11, to.y - Math.sin(angle + 0.45) * 11);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
