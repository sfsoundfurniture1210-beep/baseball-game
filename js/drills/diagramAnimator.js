import {
  drawStadiumView,
  drawTopDownField,
  getTopDownMetrics,
} from '../engine/fieldRenderer.js';
import {
  drawBaseball,
  drawChibiPlayer,
} from '../engine/characterRenderer.js';

const OPPONENT_TEAM = {
  primary: '#ef4444',
  secondary: '#f87171',
  dark: '#b91c1c',
  capVisor: '#7f1d1d',
};

function lerp(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
}

function drawStamp(ctx, x, y, text, bg = '#1e293b', fg = '#fef08a') {
  ctx.save();
  ctx.font = '900 13px "Hiragino Maru Gothic ProN", sans-serif';
  const w = Math.max(64, ctx.measureText(text).width + 22);
  const h = 26;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x - w * 0.5, y - h * 0.5, w, h, 13);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

function drawCountCard(ctx, x, y, { b = 0, s = 0, o = 0 }) {
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.beginPath();
  ctx.roundRect(x, y, 78, 54, 10);
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const rows = [
    { label: 'B', val: b, max: 4, col: '#22c55e' },
    { label: 'S', val: s, max: 3, col: '#facc15' },
    { label: 'O', val: o, max: 3, col: '#ef4444' },
  ];
  rows.forEach((r, ri) => {
    const ry = y + 11 + ri * 15;
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 10px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(r.label, x + 7, ry);
    for (let i = 0; i < r.max; i++) {
      ctx.fillStyle = i < r.val ? r.col : '#334155';
      ctx.beginPath();
      ctx.arc(x + 24 + i * 13, ry, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  ctx.restore();
}

function drawSightLine(ctx, from, to, color = '#fde047') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.restore();
}

export function drawDiagramFrame(
  ctx,
  { width, height, elapsed = 0, animId = 'r_q1', teamColor = null, animate = true }
) {
  const t = animate ? (elapsed % 3.0) / 3.0 : 0.08;
  const team = teamColor || {
    primary: '#2563eb',
    secondary: '#60a5fa',
    dark: '#1d4ed8',
    capVisor: '#1e3a8a',
  };

  // Glossary & Stadium-perspective diagrams
  if (animId === 'g_senkyugan') {
    drawStadiumView(ctx, width, height, {
      time: elapsed,
      strikeZone: { visible: true, showEasyGuide: true },
    });
    drawChibiPlayer(ctx, width * 0.34, height * 0.86, {
      scale: Math.min(0.88, height / 220),
      teamColor: team,
      role: 'batter',
      pose: 'ready',
      time: elapsed,
    });
    const bx = width * 0.5 + Math.sin(t * Math.PI) * 56;
    const by = height * 0.6 - Math.sin(t * Math.PI) * 18;
    drawBaseball(ctx, bx, by, 5 + t * 6, { spin: t * 14, shadow: false });
    if (animate && t > 0.55) {
      drawStamp(ctx, width * 0.54, height * 0.34, 'ナイセン！', '#16a34a', '#ffffff');
    }
    return;
  }

  if (animId === 'g_full_count') {
    drawStadiumView(ctx, width, height, {
      time: elapsed,
      scoreboard: 'B3 S2',
      strikeZone: { visible: true, showEasyGuide: true },
    });
    drawChibiPlayer(ctx, width * 0.5, height * 0.65, {
      scale: 0.62,
      teamColor: OPPONENT_TEAM,
      role: 'pitcher',
      pose: 'idle',
      time: elapsed,
    });
    drawChibiPlayer(ctx, width * 0.34, height * 0.86, {
      scale: Math.min(0.88, height / 220),
      teamColor: team,
      role: 'batter',
      pose: 'ready',
      time: elapsed,
    });
    drawCountCard(ctx, 10, 10, { b: 3, s: 2, o: 1 });
    if (Math.sin(elapsed * 6) > 0) {
      drawStamp(ctx, width * 0.5, height * 0.32, 'しょうぶの 1きゅう！', '#b45309', '#fef08a');
    }
    return;
  }

  if (animId === 'g_in_out') {
    const showIn = Math.floor(elapsed / 1.5) % 2 === 0;
    drawStadiumView(ctx, width, height, {
      time: elapsed,
      strikeZone: {
        visible: true,
        targetCell: showIn ? 3 : 5,
        showEasyGuide: true,
      },
    });
    drawChibiPlayer(ctx, width * 0.32, height * 0.87, {
      scale: Math.min(0.88, height / 220),
      teamColor: team,
      role: 'batter',
      pose: 'ready',
      time: elapsed,
    });
    drawStamp(
      ctx,
      showIn ? width * 0.36 : width * 0.66,
      height * 0.32,
      showIn ? 'インコース（ちかい）' : 'アウトコース（とおい）',
      showIn ? '#ef4444' : '#2563eb',
      '#ffffff'
    );
    return;
  }

  if (animId === 'g_haikyu') {
    const isFirst = t < 0.5;
    drawStadiumView(ctx, width, height, {
      time: elapsed,
      strikeZone: {
        visible: true,
        targetCell: isFirst ? 0 : 8,
        showEasyGuide: true,
      },
    });
    drawChibiPlayer(ctx, width * 0.5, height * 0.65, {
      scale: 0.62,
      teamColor,
      role: 'pitcher',
      pose: 'pitch',
      pitchProgress: (t * 2) % 1,
      time: elapsed,
    });
    drawStamp(
      ctx,
      width * 0.5,
      height * 0.28,
      isFirst ? '1. インコース たかめ（はやい）' : '2. アウトコース ひくめ（ゆるい）',
      isFirst ? '#2563eb' : '#7c3aed',
      '#ffffff'
    );
    return;
  }

  if (animId === 'g_coacher') {
    ctx.fillStyle = '#3bb952';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#e7b97c';
    ctx.fillRect(0, height * 0.66, width, height * 0.34);
    const wave = Math.floor(elapsed / 1.8) % 2 === 0;
    drawChibiPlayer(ctx, width * 0.5, height * 0.86, {
      scale: Math.min(1.3, height / 170),
      teamColor: team,
      role: 'fielder',
      pose: wave ? 'coachWave' : 'coachStop',
      time: elapsed,
    });
    drawStamp(
      ctx,
      width * 0.5,
      26,
      wave ? 'まわれ！（GO！）' : 'ストップ！',
      wave ? '#16a34a' : '#ef4444',
      '#ffffff'
    );
    return;
  }

  // Top-down field diagrams (all R_Q1..R_Q15, D_Q1..D_Q20, and remaining glossary)
  const m = getTopDownMetrics(width, height);
  const customFielders = Object.entries(m.fielders).map(([num, pos]) => ({
    x: pos.x,
    y: pos.y,
    label: num,
    teamColor: team,
  }));

  const getF = (num) => customFielders.find((f) => f.label === String(num));
  const arrows = [];
  const runners = [];
  let ball = null;
  let highlightBases = [];
  let stamp = null;
  let countCard = null;
  let extraDraw = null;

  switch (animId) {
    case 'r_q1': {
      countCard = { b: animate ? 4 : 3, s: 1, o: 0 };
      const rPos = animate ? lerp(m.home, m.first, Math.min(1, t * 1.2)) : m.home;
      runners.push({ ...rPos, label: 'B' });
      highlightBases = ['first'];
      if (animate) {
        arrows.push({ from: m.home, to: m.first, color: '#fde047' });
        stamp = { x: width * 0.5, y: 26, text: 'フォアボール！ 1るいへ', bg: '#16a34a' };
      }
      break;
    }
    case 'r_q2': {
      countCard = { b: 1, s: 2, o: 1 };
      const foulPt = { x: m.first.x + 38, y: m.first.y + 18 };
      ball = animate ? lerp(m.home, foulPt, Math.min(1, t * 1.4)) : m.home;
      if (animate && t > 0.45) {
        stamp = { x: width * 0.5, y: 26, text: 'ファウル！ 2ストライクのまま', bg: '#0284c7' };
      }
      break;
    }
    case 'r_q3': {
      countCard = { b: 1, s: animate && t > 0.6 ? 3 : 2, o: animate && t > 0.6 ? 1 : 0 };
      const foulPt = { x: m.first.x + 22, y: m.first.y + 28 };
      ball = animate ? lerp(m.home, foulPt, Math.min(1, t * 1.5)) : m.home;
      if (animate && t > 0.55) {
        stamp = { x: width * 0.5, y: 26, text: 'バント ファウル ＝ アウト！', bg: '#ef4444' };
      }
      break;
    }
    case 'r_q4': {
      ball = animate ? lerp(m.mound, { x: m.home.x - 10, y: m.home.y }, Math.min(1, t * 2)) : m.mound;
      const walkPos = animate && t > 0.5 ? lerp(m.home, m.first, (t - 0.5) * 2) : m.home;
      runners.push({ ...walkPos, label: 'B' });
      highlightBases = ['first'];
      if (animate && t > 0.45) {
        arrows.push({ from: m.home, to: m.first, color: '#fde047' });
        stamp = { x: width * 0.5, y: 26, text: 'デッドボール！ 1るいへ', bg: '#f59e0b' };
      }
      break;
    }
    case 'r_q5': {
      const fairPt = lerp(m.home, m.first, 0.4);
      const foulPt = { x: fairPt.x + 36, y: fairPt.y + 16 };
      ball = animate
        ? t < 0.45
          ? lerp(m.home, fairPt, t / 0.45)
          : lerp(fairPt, foulPt, (t - 0.45) / 0.55)
        : m.home;
      if (animate && t > 0.5) {
        stamp = { x: width * 0.5, y: 26, text: '1るいてまえで そとへ → ファウル！', bg: '#ef4444' };
      }
      break;
    }
    case 'r_q6': {
      const landPt = { x: m.fielders[9].x - 12, y: m.fielders[9].y + 10 };
      const rollOut = { x: landPt.x + 48, y: landPt.y - 10 };
      ball = animate
        ? t < 0.5
          ? lerp(m.home, landPt, t * 2)
          : lerp(landPt, rollOut, (t - 0.5) * 2)
        : m.home;
      if (animate && t > 0.45) {
        stamp = { x: width * 0.5, y: 26, text: 'おくに おちたから フェア！', bg: '#16a34a' };
      }
      break;
    }
    case 'r_q7': {
      const outPt = { x: m.third.x - 42, y: m.third.y - 8 };
      ball = animate
        ? t < 0.5
          ? lerp(m.home, m.third, t * 2)
          : lerp(m.third, outPt, (t - 0.5) * 2)
        : m.home;
      highlightBases = ['third'];
      if (animate && t > 0.48) {
        stamp = { x: width * 0.5, y: 26, text: 'ベースに あたった！ フェア！', bg: '#16a34a' };
      }
      break;
    }
    case 'r_q8': {
      const over1 = { x: m.first.x + 22, y: m.first.y - 22 };
      const over2 = { x: m.second.x - 22, y: m.second.y };
      const r1 = animate ? lerp(m.home, over1, Math.min(1, t * 1.3)) : m.first;
      runners.push({ ...r1, label: '〇' });
      if (animate && t > 0.4) {
        runners.push({ ...over2, label: '×', color: '#dc2626' });
        stamp = { x: width * 0.5, y: 26, text: '1るい かけぬけOK ／ 2るいNG', bg: '#0284c7' };
      }
      highlightBases = ['first'];
      break;
    }
    case 'r_q9': {
      const r1 = animate ? lerp(m.first, m.second, Math.min(1, t * 1.3)) : m.first;
      const bRun = animate ? lerp(m.home, m.first, Math.min(1, t * 1.3)) : m.home;
      runners.push({ ...r1, label: '1' });
      runners.push({ ...bRun, label: 'B' });
      const ss = getF(6);
      const b2 = getF(4);
      if (animate && t > 0.25) {
        b2.x = m.second.x;
        b2.y = m.second.y;
        ball = t < 0.5 ? lerp(m.home, ss, (t - 0.25) / 0.25) : lerp(ss, m.second, Math.min(1, (t - 0.5) / 0.4));
        arrows.push({ from: ss, to: m.second, color: '#fde047' });
        if (t > 0.75) stamp = { x: width * 0.5, y: 26, text: 'ふむだけで フォースアウト！', bg: '#16a34a' };
      }
      highlightBases = ['second'];
      break;
    }
    case 'r_q10': {
      const r2 = animate ? lerp(m.second, m.third, Math.min(0.82, t * 1.2)) : m.second;
      runners.push({ ...r2, label: '2' });
      const ss = getF(6);
      const b3 = getF(5);
      if (animate) {
        b3.x = m.third.x + 12;
        b3.y = m.third.y - 6;
        ball = t < 0.45 ? lerp(m.home, ss, t / 0.45) : lerp(ss, b3, Math.min(1, (t - 0.45) / 0.45));
        arrows.push({ from: ss, to: b3, color: '#fde047' });
        if (t > 0.75) stamp = { x: width * 0.5, y: 26, text: '1るいあき → タッチアウト！', bg: '#ef4444' };
      }
      extraDraw = (c2d) => {
        c2d.save();
        c2d.strokeStyle = '#fde047';
        c2d.setLineDash([4, 3]);
        c2d.lineWidth = 2;
        c2d.strokeRect(m.first.x - 12, m.first.y - 12, 24, 24);
        c2d.restore();
      };
      highlightBases = ['third'];
      break;
    }
    case 'r_q11': {
      const rf = getF(9);
      const lead = lerp(m.first, m.second, 0.55);
      const r1 = animate
        ? t < 0.5
          ? lead
          : lerp(lead, m.first, (t - 0.5) * 2)
        : lead;
      runners.push({ ...r1, label: '1' });
      ball = animate
        ? t < 0.5
          ? lerp(m.home, rf, t * 2)
          : lerp(rf, m.first, (t - 0.5) * 2)
        : m.home;
      if (animate && t > 0.5) {
        arrows.push({ from: lead, to: m.first, color: '#fde047' });
        stamp = { x: width * 0.5, y: 26, text: 'キャッチ！ 1るいへ もどろう！', bg: '#f59e0b' };
      }
      highlightBases = ['first'];
      break;
    }
    case 'r_q12': {
      const cf = getF(8);
      ball = animate
        ? t < 0.5
          ? lerp(m.home, cf, t * 2)
          : lerp(cf, m.home, (t - 0.5) * 2)
        : m.home;
      const r3 = animate && t > 0.5 ? lerp(m.third, m.home, (t - 0.5) * 2) : m.third;
      runners.push({ ...r3, label: '3' });
      highlightBases = ['third', 'home'];
      if (animate && t > 0.5) {
        arrows.push({ from: m.third, to: m.home, color: '#fde047' });
        stamp = { x: width * 0.5, y: 26, text: 'キャッチの しゅんかん GO！', bg: '#16a34a' };
      }
      break;
    }
    case 'r_q13': {
      runners.push({ ...m.first, label: '1' });
      runners.push({ ...m.second, label: '2' });
      const ss = getF(6);
      ball = animate ? lerp(m.home, ss, Math.min(1, t * 1.4)) : m.home;
      if (animate && t > 0.4) {
        stamp = { x: width * 0.5, y: 26, text: 'インフィールドフライ！ バッター アウト', bg: '#7c3aed' };
      }
      break;
    }
    case 'r_q14': {
      countCard = { b: 0, s: 0, o: animate && t > 0.65 ? 3 : 2 };
      const r3 = animate ? lerp(m.third, m.home, Math.min(1, t * 1.8)) : m.third;
      const bRun = animate ? lerp(m.home, m.first, Math.min(0.88, t * 1.1)) : m.home;
      runners.push({ ...r3, label: '3' });
      runners.push({ ...bRun, label: 'B' });
      const ss = getF(6);
      ball = animate
        ? t < 0.45
          ? lerp(m.home, ss, t / 0.45)
          : lerp(ss, m.first, Math.min(1, (t - 0.45) / 0.35))
        : m.home;
      highlightBases = ['first'];
      if (animate && t > 0.7) {
        stamp = { x: width * 0.5, y: 26, text: '1るい 3アウト → 0てん！', bg: '#ef4444' };
      }
      break;
    }
    case 'r_q15': {
      const hitPt = lerp(m.first, m.second, 0.36);
      runners.push({ ...hitPt, label: '1' });
      ball = animate ? lerp(m.home, hitPt, Math.min(1, t * 1.5)) : m.home;
      if (animate && t > 0.65) {
        stamp = { x: width * 0.5, y: 26, text: 'ボールに あたった → ランナー アウト！', bg: '#ef4444' };
      }
      break;
    }
    case 'g_hippari_nagashi': {
      const isPull = Math.floor(elapsed / 1.5) % 2 === 0;
      const target = isPull ? m.fielders[7] : m.fielders[9];
      ball = animate ? lerp(m.home, target, (t * 2) % 1) : m.home;
      arrows.push({ from: m.home, to: target, color: isPull ? '#f97316' : '#38bdf8' });
      stamp = {
        x: width * 0.5,
        y: 26,
        text: isPull ? 'ひっぱり（はやめ）' : 'ながしうち（ひきつけ）',
        bg: isPull ? '#f97316' : '#0284c7',
      };
      break;
    }
    case 'g_okuri_bunt': {
      const r1 = animate ? lerp(m.first, m.second, Math.min(1, t * 1.3)) : m.first;
      runners.push({ ...r1, label: '1' });
      const buntSpot = lerp(m.home, m.third, 0.42);
      ball = animate ? lerp(m.home, buntSpot, Math.min(1, t * 1.6)) : m.home;
      if (animate) {
        arrows.push({ from: m.first, to: m.second, color: '#fde047' });
        stamp = { x: width * 0.5, y: 26, text: 'よわく ころがして 2るいへ！', bg: '#16a34a' };
      }
      break;
    }
    case 'g_tourui': {
      const r1 = animate ? lerp(m.first, m.second, Math.min(1, t * 1.35)) : m.first;
      runners.push({ ...r1, label: '1' });
      const p1 = getF(1);
      const c2 = getF(2);
      ball = animate
        ? t < 0.45
          ? lerp(p1, c2, t / 0.45)
          : lerp(c2, m.second, (t - 0.45) / 0.55)
        : p1;
      if (animate) {
        arrows.push({ from: m.first, to: m.second, color: '#fde047' });
        arrows.push({ from: c2, to: m.second, color: '#38bdf8' });
        if (t > 0.7) stamp = { x: width * 0.5, y: 26, text: 'とうるい セーフ！', bg: '#16a34a' };
      }
      highlightBases = ['second'];
      break;
    }
    case 'g_fair_foul': {
      const inFair = Math.floor(elapsed / 1.5) % 2 === 0;
      const pt = inFair ? { x: m.fielders[4].x, y: m.fielders[4].y - 20 } : { x: m.first.x + 42, y: m.first.y + 18 };
      ball = animate ? lerp(m.home, pt, (t * 2) % 1) : m.home;
      stamp = {
        x: width * 0.5,
        y: 26,
        text: inFair ? 'しろい せんの うちがわ＝フェア' : 'そとがわ＝ファウル',
        bg: inFair ? '#16a34a' : '#ef4444',
      };
      break;
    }

    // Defense drills (D_Q1..D_Q20)
    case 'd_q1': {
      const f3 = getF(3);
      const p1 = getF(1);
      const f3Ball = { x: f3.x + 12, y: f3.y + 8 };
      if (animate) {
        f3.x = f3Ball.x;
        f3.y = f3Ball.y;
        const pPos = lerp(m.mound, m.first, Math.min(1, t * 1.4));
        p1.x = pPos.x;
        p1.y = pPos.y;
        p1.isHighlight = true;
        ball = t < 0.45 ? lerp(m.home, f3Ball, t / 0.45) : lerp(f3Ball, m.first, Math.min(1, (t - 0.45) / 0.4));
        arrows.push({ from: m.mound, to: m.first, color: '#fde047' });
        arrows.push({ from: f3Ball, to: m.first, color: '#38bdf8' });
      }
      highlightBases = ['first'];
      break;
    }
    case 'd_q2': {
      runners.push({ ...m.third, label: '3' });
      const p1 = getF(1);
      const c2 = getF(2);
      const backPt = { x: m.home.x + 18, y: m.home.y + 24 };
      if (animate) {
        const cPos = lerp(m.home, backPt, Math.min(1, t * 1.5));
        c2.x = cPos.x;
        c2.y = cPos.y;
        const pPos = lerp(m.mound, m.home, Math.min(1, t * 1.4));
        p1.x = pPos.x;
        p1.y = pPos.y;
        p1.isHighlight = true;
        ball = t < 0.5 ? lerp(m.mound, backPt, t * 2) : lerp(backPt, m.home, (t - 0.5) * 2);
        arrows.push({ from: m.mound, to: m.home, color: '#fde047' });
      }
      highlightBases = ['home'];
      break;
    }
    case 'd_q3': {
      const r2 = animate ? lerp(m.second, m.home, Math.min(0.8, t)) : m.second;
      runners.push({ ...r2, label: '2' });
      const cf = getF(8);
      const p1 = getF(1);
      const backupPt = { x: m.home.x - 10, y: m.home.y + 26 };
      if (animate) {
        const pPos = lerp(m.mound, backupPt, Math.min(1, t * 1.4));
        p1.x = pPos.x;
        p1.y = pPos.y;
        p1.isHighlight = true;
        ball = t < 0.4 ? lerp(m.home, cf, t / 0.4) : lerp(cf, m.home, (t - 0.4) / 0.6);
        arrows.push({ from: m.mound, to: backupPt, color: '#fde047' });
        arrows.push({ from: cf, to: m.home, color: '#38bdf8' });
      }
      highlightBases = ['home'];
      break;
    }
    case 'd_q4': {
      const r1 = animate ? lerp(m.first, m.third, Math.min(0.85, t)) : m.first;
      runners.push({ ...r1, label: '1' });
      const rf = getF(9);
      const p1 = getF(1);
      const backup3 = { x: m.third.x - 26, y: m.third.y + 10 };
      if (animate) {
        const pPos = lerp(m.mound, backup3, Math.min(1, t * 1.4));
        p1.x = pPos.x;
        p1.y = pPos.y;
        p1.isHighlight = true;
        ball = t < 0.4 ? lerp(m.home, rf, t / 0.4) : lerp(rf, m.third, (t - 0.4) / 0.6);
        arrows.push({ from: m.mound, to: backup3, color: '#fde047' });
        arrows.push({ from: rf, to: m.third, color: '#38bdf8' });
      }
      highlightBases = ['third'];
      break;
    }
    case 'd_q5': {
      runners.push({ ...m.first, label: '1' });
      const p1 = getF(1);
      const c2 = getF(2);
      const buntSpot = lerp(m.home, m.mound, 0.45);
      if (animate) {
        const pPos = lerp(m.mound, buntSpot, Math.min(1, t * 1.5));
        p1.x = pPos.x;
        p1.y = pPos.y;
        c2.isHighlight = true;
        ball = t < 0.4 ? lerp(m.home, buntSpot, t / 0.4) : lerp(buntSpot, m.first, (t - 0.4) / 0.6);
        arrows.push({ from: buntSpot, to: m.first, color: '#38bdf8' });
        stamp = { x: c2.x, y: c2.y - 22, text: '「ファースト！」', bg: '#2563eb' };
      }
      highlightBases = ['first'];
      break;
    }
    case 'd_q6': {
      const ss = getF(6);
      const c2 = getF(2);
      const backup1 = { x: m.first.x + 24, y: m.first.y + 8 };
      if (animate) {
        const cPos = lerp(m.home, backup1, Math.min(1, t * 1.3));
        c2.x = cPos.x;
        c2.y = cPos.y;
        c2.isHighlight = true;
        ball = t < 0.45 ? lerp(m.home, ss, t / 0.45) : lerp(ss, m.first, (t - 0.45) / 0.55);
        arrows.push({ from: m.home, to: backup1, color: '#fde047' });
        arrows.push({ from: ss, to: m.first, color: '#38bdf8' });
      }
      highlightBases = ['first'];
      break;
    }
    case 'd_q7': {
      const c2 = getF(2);
      const popPt = { x: m.home.x, y: m.home.y + 18 };
      if (animate) {
        c2.isHighlight = true;
        ball = { x: popPt.x, y: popPt.y - Math.sin(t * Math.PI) * 32, height: Math.sin(t * Math.PI) * 26 };
        arrows.push({ from: popPt, to: { x: m.home.x - 38, y: m.home.y + 14 }, color: '#f97316' });
        stamp = { x: width * 0.5, y: 26, text: 'マスクを はんたいへ ポイッ！', bg: '#0284c7' };
      }
      break;
    }
    case 'd_q8': {
      runners.push({ ...m.first, label: '1' });
      const b3 = getF(5);
      const c2 = getF(2);
      const buntSpot = lerp(m.home, m.third, 0.45);
      if (animate) {
        const b3Pos = lerp(m.fielders[5], buntSpot, Math.min(1, t * 1.4));
        b3.x = b3Pos.x;
        b3.y = b3Pos.y;
        c2.isHighlight = true;
        ball = t < 0.45 ? lerp(m.home, buntSpot, t / 0.45) : lerp(buntSpot, m.first, (t - 0.45) / 0.55);
        arrows.push({ from: buntSpot, to: m.first, color: '#38bdf8' });
        stamp = { x: c2.x, y: c2.y - 22, text: '「ファースト！」', bg: '#2563eb' };
      }
      highlightBases = ['first'];
      break;
    }
    case 'd_q9': {
      runners.push({ ...lerp(m.second, m.home, animate ? Math.min(0.8, t) : 0), label: '2' });
      const rf = getF(9);
      const b1 = getF(3);
      const c2 = getF(2);
      const cutPt = lerp(rf, m.home, 0.55);
      if (animate) {
        const b1Pos = lerp(m.fielders[3], cutPt, Math.min(1, t * 1.8));
        b1.x = b1Pos.x;
        b1.y = b1Pos.y;
        c2.isHighlight = true;
        ball = t < 0.45 ? lerp(m.home, rf, t / 0.45) : lerp(rf, m.home, (t - 0.45) / 0.55);
        arrows.push({ from: rf, to: m.home, color: '#38bdf8' });
        stamp = { x: c2.x, y: c2.y - 22, text: '「そのまま！／カット！」', bg: '#7c3aed' };
      }
      highlightBases = ['home'];
      break;
    }
    case 'd_q10': {
      const r1 = animate ? lerp(m.first, m.second, Math.min(0.85, t)) : m.first;
      runners.push({ ...r1, label: '1' });
      runners.push({ ...m.third, label: '3' });
      const c2 = getF(2);
      if (animate) {
        c2.isHighlight = true;
        extraDraw = (c2d) => drawSightLine(c2d, c2, m.third, '#facc15');
        if (t > 0.45) {
          ball = lerp(c2, m.second, (t - 0.45) / 0.55);
          arrows.push({ from: c2, to: m.second, color: '#38bdf8' });
        }
        stamp = { x: width * 0.5, y: 26, text: 'まず 3るいを ちらっと みる！', bg: '#f59e0b' };
      }
      highlightBases = ['third', 'second'];
      break;
    }
    case 'd_q11': {
      runners.push({ ...m.first, label: '1' });
      const b3 = getF(5);
      const b2 = getF(4);
      if (animate) {
        const b2Pos = lerp(m.fielders[4], m.second, Math.min(1, t * 1.6));
        b2.x = b2Pos.x;
        b2.y = b2Pos.y;
        b2.isHighlight = true;
        ball = t < 0.45 ? lerp(m.home, b3, t / 0.45) : lerp(b3, m.second, (t - 0.45) / 0.55);
        arrows.push({ from: m.fielders[4], to: m.second, color: '#fde047' });
        arrows.push({ from: b3, to: m.second, color: '#38bdf8' });
      }
      highlightBases = ['second'];
      break;
    }
    case 'd_q12': {
      runners.push({ ...m.first, label: '1' });
      const b2 = getF(4);
      const ss = getF(6);
      if (animate) {
        const ssPos = lerp(m.fielders[6], m.second, Math.min(1, t * 1.8));
        ss.x = ssPos.x;
        ss.y = ssPos.y;
        ss.isHighlight = true;
        ball =
          t < 0.35
            ? lerp(m.home, b2, t / 0.35)
            : t < 0.68
            ? lerp(b2, m.second, (t - 0.35) / 0.33)
            : lerp(m.second, m.first, (t - 0.68) / 0.32);
        arrows.push({ from: b2, to: m.second, color: '#38bdf8' });
        arrows.push({ from: m.second, to: m.first, color: '#fde047' });
        if (t > 0.72) stamp = { x: width * 0.5, y: 26, text: '2るい → 1るい ゲッツー！', bg: '#16a34a' };
      }
      highlightBases = ['second', 'first'];
      break;
    }
    case 'd_q13': {
      runners.push({ ...m.second, label: '2' });
      const b3 = getF(5);
      if (animate) {
        b3.isHighlight = true;
        extraDraw = (c2d) => drawSightLine(c2d, b3, m.second, '#facc15');
        ball = t < 0.45 ? lerp(m.home, b3, t / 0.45) : lerp(b3, m.first, (t - 0.45) / 0.55);
        arrows.push({ from: b3, to: m.first, color: '#38bdf8' });
        stamp = { x: width * 0.5, y: 26, text: '2るいを みてから 1るい！', bg: '#0284c7' };
      }
      highlightBases = ['second', 'first'];
      break;
    }
    case 'd_q14': {
      const rcf = { x: (m.fielders[8].x + m.fielders[9].x) * 0.55, y: m.fielders[8].y + 8 };
      const b2 = getF(4);
      const ss = getF(6);
      const cutPt = lerp(rcf, m.second, 0.52);
      if (animate) {
        const b2Pos = lerp(m.fielders[4], cutPt, Math.min(1, t * 1.5));
        const ssPos = lerp(m.fielders[6], m.second, Math.min(1, t * 1.5));
        b2.x = b2Pos.x;
        b2.y = b2Pos.y;
        b2.isHighlight = true;
        ss.x = ssPos.x;
        ss.y = ssPos.y;
        ball = t < 0.45 ? lerp(m.home, rcf, t / 0.45) : lerp(rcf, cutPt, (t - 0.45) / 0.55);
        arrows.push({ from: m.fielders[4], to: cutPt, color: '#fde047' });
        arrows.push({ from: m.fielders[6], to: m.second, color: '#fde047' });
        arrows.push({ from: rcf, to: cutPt, color: '#38bdf8' });
      }
      highlightBases = ['second'];
      break;
    }
    case 'd_q15': {
      runners.push({ ...m.second, label: '2' });
      const rf = getF(9);
      const b1 = getF(3);
      const cutPt = lerp(m.mound, m.home, 0.42);
      if (animate) {
        const b1Pos = lerp(m.fielders[3], cutPt, Math.min(1, t * 1.6));
        b1.x = b1Pos.x;
        b1.y = b1Pos.y;
        b1.isHighlight = true;
        ball = t < 0.45 ? lerp(m.home, rf, t / 0.45) : lerp(rf, cutPt, (t - 0.45) / 0.55);
        arrows.push({ from: m.fielders[3], to: cutPt, color: '#fde047' });
        arrows.push({ from: rf, to: cutPt, color: '#38bdf8' });
      }
      highlightBases = ['home'];
      break;
    }
    case 'd_q16': {
      const ss = getF(6);
      const rf = getF(9);
      const backup1 = { x: m.first.x + 28, y: m.first.y - 26 };
      if (animate) {
        const rfPos = lerp(m.fielders[9], backup1, Math.min(1, t * 1.3));
        rf.x = rfPos.x;
        rf.y = rfPos.y;
        rf.isHighlight = true;
        ball = t < 0.45 ? lerp(m.home, ss, t / 0.45) : lerp(ss, m.first, (t - 0.45) / 0.55);
        arrows.push({ from: m.fielders[9], to: backup1, color: '#fde047' });
        arrows.push({ from: ss, to: m.first, color: '#38bdf8' });
      }
      highlightBases = ['first'];
      break;
    }
    case 'd_q17': {
      runners.push({ ...lerp(m.first, m.second, animate ? Math.min(0.85, t) : 0), label: '1' });
      const c2 = getF(2);
      const cf = getF(8);
      const backup2 = { x: m.second.x, y: m.second.y - 28 };
      if (animate) {
        const cfPos = lerp(m.fielders[8], backup2, Math.min(1, t * 1.3));
        cf.x = cfPos.x;
        cf.y = cfPos.y;
        cf.isHighlight = true;
        ball = lerp(c2, m.second, Math.min(1, t * 1.4));
        arrows.push({ from: m.fielders[8], to: backup2, color: '#fde047' });
        arrows.push({ from: c2, to: m.second, color: '#38bdf8' });
      }
      highlightBases = ['second'];
      break;
    }
    case 'd_q18': {
      const lcf = { x: (m.fielders[7].x + m.fielders[8].x) * 0.5, y: m.fielders[8].y + 4 };
      const cf = getF(8);
      const lf = getF(7);
      if (animate) {
        const cfPos = lerp(m.fielders[8], lcf, Math.min(1, t * 1.4));
        const lfPos = lerp(m.fielders[7], { x: lcf.x - 24, y: lcf.y + 12 }, Math.min(1, t * 1.1));
        cf.x = cfPos.x;
        cf.y = cfPos.y;
        cf.isHighlight = true;
        lf.x = lfPos.x;
        lf.y = lfPos.y;
        ball = lerp(m.home, lcf, Math.min(1, t * 1.3));
        stamp = { x: cf.x, y: cf.y - 22, text: '「オーライ！」', bg: '#16a34a' };
      }
      break;
    }
    case 'd_q19': {
      const lf = getF(7);
      const cf = getF(8);
      const coverPt = { x: lf.x - 16, y: lf.y - 22 };
      if (animate) {
        const cfPos = lerp(m.fielders[8], coverPt, Math.min(1, t * 1.4));
        cf.x = cfPos.x;
        cf.y = cfPos.y;
        cf.isHighlight = true;
        ball = lerp(m.home, lf, Math.min(1, t * 1.4));
        arrows.push({ from: m.fielders[8], to: coverPt, color: '#fde047' });
      }
      break;
    }
    case 'd_q20': {
      runners.push({ ...m.second, label: '2' });
      const cf = getF(8);
      const ss = getF(6);
      const cutPt = lerp(cf, m.home, 0.45);
      if (animate) {
        ss.x = cutPt.x;
        ss.y = cutPt.y;
        ss.isHighlight = true;
        ball = t < 0.5 ? lerp(cf, cutPt, t * 2) : lerp(cutPt, m.home, (t - 0.5) * 2);
        arrows.push({ from: cf, to: cutPt, color: '#38bdf8' });
        arrows.push({ from: cutPt, to: m.home, color: '#fde047' });
        stamp = { x: width * 0.5, y: 26, text: 'ひくく つよく カットマンへ！', bg: '#0284c7' };
      }
      highlightBases = ['home'];
      break;
    }
    default:
      break;
  }

  drawTopDownField(ctx, width, height, {
    teamColor: team,
    fielders: customFielders,
    runners,
    ball,
    arrows,
    highlightBases,
    time: elapsed,
  });

  if (extraDraw) extraDraw(ctx);
  if (countCard) drawCountCard(ctx, 8, 8, countCard);
  if (stamp) drawStamp(ctx, stamp.x, stamp.y, stamp.text, stamp.bg, stamp.fg || '#ffffff');
}
