const DEFAULT_TEAM = {
  primary: '#2563eb',
  secondary: '#60a5fa',
  dark: '#1d4ed8',
  light: '#dbeafe',
  capVisor: '#1e3a8a',
  stripe: '#93c5fd',
};

export function drawBaseball(ctx, x, y, radius, options = {}) {
  const { spin = 0, height = 0, shadow = true } = options;

  ctx.save();
  if (shadow && height >= 0) {
    const shadowScale = Math.max(0.35, 1 - height * 0.015);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.beginPath();
    ctx.ellipse(
      x,
      y + height + radius * 0.4,
      radius * 0.95 * shadowScale,
      radius * 0.36 * shadowScale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  ctx.translate(x, y);
  const grad = ctx.createRadialGradient(
    -radius * 0.32,
    -radius * 0.32,
    radius * 0.12,
    0,
    0,
    radius
  );
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.75, '#f8fafc');
  grad.addColorStop(1, '#cbd5e1');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, radius * 0.1);
  ctx.strokeStyle = '#94a3b8';
  ctx.stroke();

  // Clip inside ball for rotating seams
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.94, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(spin);

  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = Math.max(1.3, radius * 0.13);
  ctx.lineCap = 'round';
  ctx.setLineDash([radius * 0.24, radius * 0.18]);

  ctx.beginPath();
  ctx.arc(-radius * 0.78, 0, radius * 0.72, -0.85, 0.85);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(radius * 0.78, 0, radius * 0.72, Math.PI - 0.85, Math.PI + 0.85);
  ctx.stroke();
  ctx.restore();

  // Glossy highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.beginPath();
  ctx.ellipse(-radius * 0.34, -radius * 0.36, radius * 0.24, radius * 0.12, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawChibiPlayer(ctx, x, y, options = {}) {
  const {
    scale = 1,
    teamColor = DEFAULT_TEAM,
    pose = 'idle',
    facing = 1,
    role = 'batter',
    time = 0,
    swingProgress = 0,
    pitchProgress = 0,
    buntAngle = -0.08,
    expression = 'happy',
  } = options;

  const team = teamColor || DEFAULT_TEAM;
  const crouchY = pose === 'coachSlide' ? 14 : 0;
  const bob =
    pose === 'run'
      ? Math.abs(Math.sin(time * 12)) * -5
      : pose === 'cheer'
      ? Math.abs(Math.sin(time * 8)) * -6
      : pose === 'coachSlide'
      ? Math.sin(time * 8) * 1.8
      : Math.sin(time * 3.2) * 1.6;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * facing, scale);

  // Ground shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 3, pose === 'coachSlide' ? 28 : 24, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, bob + crouchY);

  // Legs & cleats
  const stride = pose === 'run' ? Math.sin(time * 12) * 8 : pose === 'pitch' ? Math.sin(pitchProgress * Math.PI) * 7 : 0;
  drawLeg(ctx, -8 - stride * 0.5, -24, team);
  drawLeg(ctx, 8 + stride * 0.5, -24, team);

  // Torso (team jersey)
  ctx.fillStyle = team.primary;
  roundRect(ctx, -16, -54, 32, 32, 11);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = team.dark;
  ctx.stroke();

  // White front chest panel & team stripe
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, -7, -52, 14, 26, 6);
  ctx.fill();

  ctx.fillStyle = team.secondary;
  ctx.fillRect(-15, -40, 30, 4);

  // Back arm / glove or coach gesture
  if (pose === 'coachWave') {
    const waveAngle = Math.sin(time * 10) * 0.7 - 1.7;
    ctx.save();
    ctx.translate(14, -48);
    ctx.rotate(waveAngle);
    drawArm(ctx, 0, 0, 18, team.primary, '#fde2c4');
    ctx.restore();
  } else if (pose === 'coachStop') {
    ctx.save();
    ctx.translate(-15, -49);
    ctx.rotate(-2.4);
    drawArm(ctx, 0, 0, 19, team.primary, '#fde2c4');
    ctx.restore();
    ctx.save();
    ctx.translate(15, -49);
    ctx.rotate(2.4);
    drawArm(ctx, 0, 0, 19, team.primary, '#fde2c4');
    ctx.restore();
  } else if (pose === 'coachSlide') {
    const pushDown = Math.sin(time * 9) * 3;
    ctx.save();
    ctx.translate(-14, -42 + pushDown);
    ctx.rotate(0.28);
    drawArm(ctx, 0, 0, 20, team.primary, '#fde2c4');
    ctx.restore();
    ctx.save();
    ctx.translate(14, -42 + pushDown);
    ctx.rotate(-0.28);
    drawArm(ctx, 0, 0, 20, team.primary, '#fde2c4');
    ctx.restore();
    // Pulsing downward arrows pointing at the ground
    ctx.save();
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.5;
    [-14, 14].forEach((ax) => {
      const ay = -12 + pushDown * 0.8;
      ctx.beginPath();
      ctx.moveTo(ax, ay + 8);
      ctx.lineTo(ax - 5, ay);
      ctx.lineTo(ax + 5, ay);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
    ctx.restore();
  } else if (role === 'batter') {
    if (pose === 'bunt') {
      // Bunt stance: bat held nearly horizontal in front of body
      ctx.save();
      ctx.translate(-4, -42);
      drawArm(ctx, -6, 0, 12, team.primary, '#fde2c4');
      drawArm(ctx, 12, -2, 12, team.primary, '#fde2c4');

      ctx.translate(-8, 6);
      ctx.rotate(buntAngle);
      const batGrad = ctx.createLinearGradient(0, 0, 44, 0);
      batGrad.addColorStop(0, '#78350f');
      batGrad.addColorStop(0.28, '#f59e0b');
      batGrad.addColorStop(1, '#fde047');
      ctx.fillStyle = batGrad;
      ctx.beginPath();
      ctx.moveTo(0, -2.5);
      ctx.lineTo(42, -5);
      ctx.arc(42, 0, 5, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(0, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#92400e';
      ctx.stroke();
      ctx.restore();
    } else {
      // Bat & swing animation
      let batAngle = -0.85 + Math.sin(time * 3) * 0.06;
      if (pose === 'swing') {
        const p = Math.min(1, Math.max(0, swingProgress));
        batAngle = -1.25 + p * 3.15;
      } else if (pose === 'ready') {
        batAngle = -1.15;
      }

      ctx.save();
      ctx.translate(10, -44);
      ctx.rotate(batAngle);
      drawArm(ctx, 0, 0, 14, team.primary, '#fde2c4');
      // Bat
      ctx.translate(4, 10);
      ctx.rotate(-0.9);
      const batGrad = ctx.createLinearGradient(0, 0, 44, 0);
      batGrad.addColorStop(0, '#78350f');
      batGrad.addColorStop(0.28, '#f59e0b');
      batGrad.addColorStop(1, '#fde047');
      ctx.fillStyle = batGrad;
      ctx.beginPath();
      ctx.moveTo(0, -2.5);
      ctx.lineTo(42, -5.5);
      ctx.arc(42, 0, 5.5, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(0, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#92400e';
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // Pitcher / fielder glove arm
    const throwAngle =
      pose === 'pitch'
        ? -2.2 + pitchProgress * 3.4
        : pose === 'cheer'
        ? -2.3 + Math.sin(time * 10) * 0.25
        : -0.4;
    ctx.save();
    ctx.translate(-14, -46);
    ctx.rotate(throwAngle);
    drawArm(ctx, 0, 0, 16, team.primary, '#fde2c4');
    ctx.restore();

    ctx.save();
    ctx.translate(14, -44);
    ctx.rotate(pose === 'catch' ? -0.9 : 0.35);
    drawArm(ctx, 0, 0, 15, team.primary, '#92400e', 7.5);
    ctx.restore();
  }

  // Head
  ctx.save();
  ctx.translate(0, -70);

  // Face circle
  ctx.fillStyle = '#ffe3c6';
  ctx.beginPath();
  ctx.arc(0, 0, 18.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#e0a97d';
  ctx.stroke();

  // Rosy cheeks
  ctx.fillStyle = 'rgba(248, 113, 113, 0.38)';
  ctx.beginPath();
  ctx.ellipse(-9, 5, 4, 2.3, 0, 0, Math.PI * 2);
  ctx.ellipse(9, 5, 4, 2.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Blinking anime eyes
  const isBlink = Math.sin(time * 1.9) > 0.97;
  ctx.fillStyle = '#1e293b';
  if (isBlink) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(-3, 0);
    ctx.moveTo(3, 0);
    ctx.lineTo(8, 0);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.ellipse(-5.5, 0, 2.5, 3.3, 0, 0, Math.PI * 2);
    ctx.ellipse(5.5, 0, 2.5, 3.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-6.2, -1.2, 1, 0, Math.PI * 2);
    ctx.arc(4.8, -1.2, 1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mouth
  ctx.strokeStyle = '#9a3412';
  ctx.lineWidth = 1.9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (expression === 'focused') {
    ctx.moveTo(-4, 7.5);
    ctx.lineTo(4, 7.5);
  } else {
    ctx.arc(0, 6.2, 4.4, 0.15, Math.PI - 0.15);
  }
  ctx.stroke();

  // Baseball cap
  ctx.fillStyle = team.primary;
  ctx.beginPath();
  ctx.arc(0, -4, 19.2, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = team.dark;
  ctx.stroke();

  // Cap visor
  ctx.fillStyle = team.capVisor;
  ctx.beginPath();
  ctx.ellipse(7, -4.5, 16, 4.5, -0.08, 0, Math.PI * 2);
  ctx.fill();

  // Cap emblem
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, -12, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

function drawLeg(ctx, x, y, team) {
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, x - 5, y, 10, 16, 4);
  ctx.fill();
  ctx.fillStyle = team.primary;
  ctx.fillRect(x - 5, y + 10, 10, 6);
  ctx.fillStyle = '#1e293b';
  roundRect(ctx, x - 6, y + 16, 13, 6.5, 3);
  ctx.fill();
}

function drawArm(ctx, x, y, len, sleeveColor, handColor, handRadius = 4.6) {
  ctx.fillStyle = sleeveColor;
  roundRect(ctx, x - 4, y, 8, len * 0.68, 4);
  ctx.fill();
  ctx.fillStyle = handColor;
  ctx.beginPath();
  ctx.arc(x, y + len * 0.78, handRadius, 0, Math.PI * 2);
  ctx.fill();
}

export function drawImpactBurst(ctx, x, y, progress, options = {}) {
  const { color = '#fde047', label = '' } = options;
  if (progress <= 0 || progress >= 1) return;

  const alpha = progress < 0.2 ? progress / 0.2 : 1 - (progress - 0.2) / 0.8;
  const radius = 16 + progress * 64;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(x, y);

  // Expanding shock ring
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4 * (1 - progress * 0.6);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.85, 0, Math.PI * 2);
  ctx.stroke();

  // Comic star spikes
  const spikes = 10;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const angle = (i * Math.PI) / spikes + progress * 0.5;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  if (label) {
    const scale = 0.8 + Math.sin(Math.min(1, progress * 1.4) * Math.PI * 0.5) * 0.35;
    ctx.scale(scale, scale);
    ctx.font = '900 22px "Hiragino Maru Gothic ProN", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#1e293b';
    ctx.strokeText(label, 0, -28 - progress * 18);
    ctx.fillStyle = '#fef08a';
    ctx.fillText(label, 0, -28 - progress * 18);
  }

  ctx.restore();
}

export function drawFielderMarker(ctx, x, y, options = {}) {
  const {
    label = '1',
    teamColor = DEFAULT_TEAM,
    isHighlight = false,
    hasBall = false,
    scale = 1,
  } = options;
  const team = teamColor || DEFAULT_TEAM;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (isHighlight) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.beginPath();
  ctx.arc(0, 3, 15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = team.primary;
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  // Mini cap brim
  ctx.fillStyle = team.capVisor;
  ctx.beginPath();
  ctx.ellipse(0, -12, 7.5, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 12px "Hiragino Maru Gothic ProN", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 1);

  if (hasBall) {
    drawBaseball(ctx, 13, -11, 5.5, { shadow: false });
  }

  ctx.restore();
}

export function drawManagerSign(ctx, x, y, options = {}) {
  const {
    scale = 1,
    teamColor = DEFAULT_TEAM,
    touchTarget = null, // 'cap' | 'chest' | 'shoulder' | 'knee' | null
    pulse = 0,
    time = 0,
  } = options;
  const team = teamColor || DEFAULT_TEAM;

  const targetCoords = {
    cap: { x: 10, y: -92 },
    chest: { x: 0, y: -42 },
    shoulder: { x: -16, y: -52 },
    knee: { x: -10, y: -15 },
  };
  const handGoal = touchTarget ? targetCoords[touchTarget] : null;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 28, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  drawLeg(ctx, -10, -26, team);
  drawLeg(ctx, 10, -26, team);

  // Manager jacket torso
  ctx.fillStyle = team.dark;
  roundRect(ctx, -20, -60, 40, 36, 12);
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();

  // White undershirt stripe
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, -7, -58, 14, 30, 5);
  ctx.fill();

  // Left arm resting
  ctx.save();
  ctx.translate(-19, -52);
  ctx.rotate(0.28);
  drawArm(ctx, 0, 0, 20, team.dark, '#fde2c4');
  ctx.restore();

  // Head
  ctx.save();
  ctx.translate(0, -78);
  ctx.fillStyle = '#ffe3c6';
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#e0a97d';
  ctx.stroke();

  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(-6, -1, 2.5, 0, Math.PI * 2);
  ctx.arc(6, -1, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#9a3412';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 6, 4.5, 0.15, Math.PI - 0.15);
  ctx.stroke();

  // Manager cap
  ctx.fillStyle = team.primary;
  ctx.beginPath();
  ctx.arc(0, -5, 20.5, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = team.dark;
  ctx.stroke();

  ctx.fillStyle = team.capVisor;
  ctx.beginPath();
  ctx.ellipse(8, -5, 17, 5, -0.06, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(0, -13, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Right arm pointing/touching target site
  ctx.save();
  const shoulderX = 18;
  const shoulderY = -52;
  if (handGoal) {
    const dx = handGoal.x - shoulderX;
    const dy = handGoal.y - shoulderY;
    const dist = Math.max(12, Math.hypot(dx, dy));
    const angle = Math.atan2(dy, dx) - Math.PI / 2;
    ctx.translate(shoulderX, shoulderY);
    ctx.rotate(angle);
    drawArm(ctx, 0, 0, Math.min(38, dist), team.dark, '#fde2c4', 5.5);
  } else {
    ctx.translate(shoulderX, shoulderY);
    ctx.rotate(-0.22 + Math.sin(time * 2.5) * 0.05);
    drawArm(ctx, 0, 0, 20, team.dark, '#fde2c4', 5);
  }
  ctx.restore();

  // Golden ripple highlight at touched body part (no text spoiler)
  if (handGoal) {
    const ringR = 10 + pulse * 14;
    ctx.save();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3.5;
    ctx.globalAlpha = Math.max(0.25, 1 - pulse * 0.65);
    ctx.beginPath();
    ctx.arc(handGoal.x, handGoal.y, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
    ctx.beginPath();
    ctx.arc(handGoal.x, handGoal.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}
