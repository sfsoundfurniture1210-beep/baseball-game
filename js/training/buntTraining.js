import {
  getActivePlayer,
  getTeamColor,
  updatePlayerProgress,
} from '../core/state.js';
import { goBack } from '../core/router.js';
import { sound } from '../core/audio.js';
import { CanvasManager } from '../engine/canvasManager.js';
import { drawTopDownField, getTopDownMetrics } from '../engine/fieldRenderer.js';
import { drawBaseball } from '../engine/characterRenderer.js';
import { notifyNewBadges } from '../game/baseballLogic.js';
import { renderGlossaryLinksHTML, bindGlossaryLinks } from '../drills/glossaryModal.js';

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildBuntDeck(level) {
  // 3 toward 1st-base line, 3 toward 3rd-base line
  const targets = shuffle(['first', 'first', 'first', 'third', 'third', 'third']);
  const highIndices = new Set();
  if (level === 'challenge') {
    const picked = shuffle([0, 1, 2, 3, 4, 5]).slice(0, 2);
    picked.forEach((i) => highIndices.add(i));
  }

  return targets.map((targetSide, idx) => {
    const isHighBall = highIndices.has(idx);
    const situation =
      targetSide === 'first'
        ? 'ランナー 1るい！ 1るいせんへ ころがそう！'
        : 'ランナー 1・2るい！ 3るいせんへ ころがそう！';
    return {
      num: idx + 1,
      targetSide, // 'first' | 'third'
      isHighBall,
      runners: targetSide === 'first' ? [true, false, false] : [true, true, false],
      situation,
      travelMs: level === 'easy' ? 1120 : 860,
    };
  });
}

export function createBuntTrainingScreen() {
  let canvasMgr = null;
  let unmounted = false;
  const timers = new Set();

  const setTimer = (fn, ms) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      if (!unmounted) fn();
    }, ms);
    timers.add(id);
    return id;
  };

  const clearTimers = () => {
    for (const id of timers) clearTimeout(id);
    timers.clear();
  };

  return {
    mount(container) {
      unmounted = false;
      const player = getActivePlayer();
      const level = player.level || 'easy';
      const teamColor = getTeamColor(player.teamColorId);
      const justTolMs = level === 'easy' ? 90 : 55;

      const state = {
        deck: buildBuntDeck(level),
        index: 0,
        scores: [],
        perfectZones: 0,
        highTakes: 0,
        batAngleSide: 'third', // 'third' | 'first'
        phase: 'aim', // 'aim' | 'pitching' | 'rolling' | 'feedback' | 'summary'
        pitchElapsedMs: 0,
        tapped: false,
        rollAnim: null,
        lastEval: null,
        saved: false,
      };

      const root = document.createElement('section');
      root.className = 'training-screen';
      root.innerHTML = `
        <div class="training-hud" id="bunt-hud"></div>
        <div class="scene-card" id="bunt-scene"></div>
        <div class="training-stage" id="bunt-stage">
          <canvas id="bunt-canvas"></canvas>
          <div class="stage-banner" id="bunt-banner" style="display:none;"></div>
        </div>
        <div class="training-panel" id="bunt-panel"></div>
      `;
      container.appendChild(root);

      const hudEl = root.querySelector('#bunt-hud');
      const sceneEl = root.querySelector('#bunt-scene');
      const stageEl = root.querySelector('#bunt-stage');
      const canvasEl = root.querySelector('#bunt-canvas');
      const bannerEl = root.querySelector('#bunt-banner');
      const panelEl = root.querySelector('#bunt-panel');

      const currentRound = () => state.deck[state.index] || state.deck[0];

      const setBanner = (text = '', tone = '') => {
        if (!text) {
          bannerEl.style.display = 'none';
          return;
        }
        bannerEl.style.display = 'block';
        bannerEl.className = `stage-banner${tone ? ` stage-banner--${tone}` : ''}`;
        bannerEl.textContent = text;
      };

      const avgScore = () => {
        if (state.scores.length === 0) return 0;
        return Math.round(state.scores.reduce((a, b) => a + b, 0) / state.scores.length);
      };

      const renderHud = () => {
        hudEl.innerHTML = `
          <div class="training-hud__left">
            <span class="hud-pill hud-pill--blue">${state.index + 1} / ${state.deck.length}きゅう</span>
            <span class="hud-pill hud-pill--gold">へいきん ${avgScore()}てん</span>
          </div>
          <div class="training-hud__right">
            <span class="hud-pill">おうごん ${state.perfectZones}かい</span>
          </div>
        `;
      };

      const renderScene = () => {
        const r = currentRound();
        sceneEl.innerHTML = `
          <span>${r.situation}</span>
          ${
            level === 'challenge'
              ? '<span style="display:inline-block;margin-left:6px;font-size:0.74rem;color:#c2410c;">（※たかめの ボールだまは バットを ひこう！）</span>'
              : ''
          }
        `;
      };

      const evaluateBuntTap = (diffMs, round) => {
        if (round.isHighBall) {
          return {
            score: 0,
            grade: 'cross',
            headline: 'ちいさな フライになっちゃった！ 0てん',
            comment: 'たかめの たまを バントして フライになっちゃった！バットを ひいて みおくろう！',
            rollDest: 'popup',
          };
        }

        const absDiff = Math.abs(diffMs);
        if (absDiff > justTolMs * 2.5) {
          return {
            score: 0,
            grade: 'cross',
            headline: 'からぶり・ファウル！ 0てん',
            comment: 'ファウル（フライ）になっちゃった！バットの さきで やさしく うけとめよう',
            rollDest: 'foul',
          };
        }

        // Check wrong side
        if (state.batAngleSide !== round.targetSide) {
          return {
            score: 20,
            grade: 'cross',
            headline: 'ぎゃくの ラインへ ころがった！ 20てん',
            comment: 'バットの むきが ぎゃくだったよ！なげるまえに むきを かくにんしよう',
            rollDest: state.batAngleSide === 'first' ? 'first_gold' : 'third_gold',
          };
        }

        // Right side: check timing precision
        if (absDiff <= justTolMs) {
          state.perfectZones += 1;
          const fielderName = round.targetSide === 'first' ? 'ファースト' : 'サード';
          return {
            score: 100,
            grade: 'double',
            headline: 'おうごんゾーンに ピタッ！ 100てん',
            comment: `かんぺきな バント！ピッチャーも ${fielderName}も とれない さいこうの ばしょだよ！`,
            rollDest: `${round.targetSide}_gold`,
          };
        }

        if (absDiff <= justTolMs * 1.65) {
          return {
            score: 70,
            grade: 'circle',
            headline: 'おしい！ 70てん',
            comment: 'おしい！むきは バッチリ！もうすこし いきおいを ころしてみよう',
            rollDest: diffMs < 0 ? `${round.targetSide}_long` : `${round.targetSide}_short`,
          };
        }

        return {
          score: 30,
          grade: 'cross',
          headline: 'ピッチャーの まえ… 30てん',
          comment: 'ピッチャーの まえは ゲッツーに なりやすいよ！ラインぎわを ねらおう',
          rollDest: 'pitcher',
        };
      };

      const finishRound = (evalRes, pulledBat = false) => {
        state.lastEval = evalRes;
        state.scores.push(evalRes.score);
        state.phase = 'rolling';
        state.rollAnim = {
          t: 0,
          duration: pulledBat ? 0.35 : 0.95,
          dest: evalRes.rollDest,
          pulledBat,
        };

        if (evalRes.score === 100) {
          sound.batBunt();
          setTimeout(() => sound.correct(), 250);
          setBanner(evalRes.headline, 'gold');
        } else if (evalRes.score >= 70) {
          sound.batBunt();
          setBanner(evalRes.headline, 'good');
        } else {
          if (evalRes.rollDest === 'foul' || evalRes.rollDest === 'popup') sound.batDull();
          else sound.batBunt();
          setBanner(evalRes.headline, 'alert');
        }

        renderHud();
        renderPanel();

        setTimer(() => {
          state.phase = 'feedback';
          renderPanel();
        }, (state.rollAnim.duration + 0.1) * 1000);
      };

      const triggerBuntTap = () => {
        if (state.phase !== 'pitching' || state.tapped) return;
        state.tapped = true;
        const r = currentRound();
        const idealMs = r.travelMs * 0.88;
        const diffMs = state.pitchElapsedMs - idealMs;
        const prevPerfectZones = state.perfectZones;
        const evalRes = evaluateBuntTap(diffMs, r);
        const counterDeltas =
          state.perfectZones > prevPerfectZones
            ? { buntPerfectZones: state.perfectZones - prevPerfectZones }
            : {};
        const addBallJudgments = r.isHighBall ? [false] : [];
        if (Object.keys(counterDeltas).length > 0 || addBallJudgments.length > 0) {
          const { newlyUnlockedBadges } = updatePlayerProgress({
            counterDeltas,
            addBallJudgments,
          });
          notifyNewBadges(newlyUnlockedBadges);
        }
        finishRound(evalRes, false);
      };

      const triggerPitchPass = () => {
        if (state.phase !== 'pitching' || state.tapped) return;
        state.tapped = true;
        const r = currentRound();
        if (r.isHighBall) {
          state.highTakes += 1;
          sound.correct();
          const { newlyUnlockedBadges } = updatePlayerProgress({
            counterDeltas: { goodTakes: 1 },
            addBallJudgments: [true],
          });
          notifyNewBadges(newlyUnlockedBadges);
          finishRound(
            {
              score: 100,
              grade: 'double',
              headline: 'ナイス バットひき！ 100てん',
              comment:
                'ナイス バットひき！たかめの たまは フライに なりやすいから うたなくて せいかい！',
              rollDest: 'pass',
            },
            true
          );
        } else {
          sound.mittPop();
          finishRound(
            {
              score: 0,
              grade: 'cross',
              headline: 'みのがしちゃった！ 0てん',
              comment: 'ファウル（フライ）になっちゃった！バットの さきで やさしく うけとめよう',
              rollDest: 'pass',
            },
            false
          );
        }
      };

      const renderPanel = () => {
        if (state.phase === 'aim') {
          panelEl.innerHTML = `
            <div class="bunt-dir-row">
              <button type="button" class="seg-btn ${state.batAngleSide === 'third' ? 'is-active' : ''}" data-bdir="third">
                <span>3るいへ むける</span>
                <span class="seg-btn__sub">ひだりライン ねらい</span>
              </button>
              <button type="button" class="seg-btn ${state.batAngleSide === 'first' ? 'is-active' : ''}" data-bdir="first">
                <span>1るいへ むける</span>
                <span class="seg-btn__sub">みぎライン ねらい</span>
              </button>
            </div>
            <button type="button" class="btn btn--primary btn--full" id="bunt-pitch-btn">
              ピッチャー なげて！
            </button>
          `;
          panelEl.querySelectorAll('[data-bdir]').forEach((b) => {
            b.addEventListener('click', () => {
              sound.switch();
              state.batAngleSide = b.dataset.bdir;
              renderPanel();
            });
          });
          panelEl.querySelector('#bunt-pitch-btn').addEventListener('click', () => {
            sound.pitchWhoosh();
            state.phase = 'pitching';
            state.pitchElapsedMs = 0;
            state.tapped = false;
            setBanner('');
            renderPanel();
          });
          return;
        }

        if (state.phase === 'pitching') {
          panelEl.innerHTML = `
            <button type="button" class="btn btn--success btn--full" id="bunt-tap-btn"
                    style="min-height:58px;font-size:1.12rem;">
              バントで ころがす！（リングに きたら タップ）
            </button>
          `;
          panelEl.querySelector('#bunt-tap-btn').addEventListener('click', triggerBuntTap);
          return;
        }

        if (state.phase === 'rolling') {
          panelEl.innerHTML = `
            <div style="text-align:center;padding:12px;font-weight:900;color:var(--ink-soft);">
              ボールの ゆくえを みよう…
            </div>
          `;
          return;
        }

        if (state.phase === 'feedback' && state.lastEval) {
          const ev = state.lastEval;
          const badgeClass =
            ev.grade === 'double'
              ? 'grade-badge--double'
              : ev.grade === 'circle'
              ? 'grade-badge--circle'
              : 'grade-badge--cross';
          panelEl.innerHTML = `
            <div class="grade-row">
              <span class="grade-badge ${badgeClass}">${ev.headline}</span>
              <span class="hud-pill">のこり ${state.deck.length - 1 - state.index}きゅう</span>
            </div>
            <p class="training-feedback-text">${ev.comment}</p>
            <button type="button" class="btn btn--primary btn--full" id="bunt-next-btn">
              ${state.index + 1 >= state.deck.length ? 'けっかを みる！' : 'つぎの きゅうへ'}
            </button>
          `;
          panelEl.querySelector('#bunt-next-btn').addEventListener('click', () => {
            sound.tap();
            if (state.index + 1 >= state.deck.length) {
              showSummary();
            } else {
              state.index += 1;
              state.phase = 'aim';
              state.lastEval = null;
              state.rollAnim = null;
              setBanner('');
              renderAll();
            }
          });
        }
      };

      const showSummary = () => {
        state.phase = 'summary';
        panelEl.style.display = 'none';
        setBanner('');
        const avg = avgScore();
        const total = state.scores.reduce((a, b) => a + b, 0);

        if (!state.saved) {
          state.saved = true;
          const { newlyUnlockedBadges } = updatePlayerProgress({
            counterDeltas: {
              buntPlays: 1,
            },
            highScores: {
              buntHighScore: avg,
              buntBestTotal: total,
            },
          });
          notifyNewBadges(newlyUnlockedBadges);
        }

        if (avg >= 80) sound.fanfare();
        else sound.correct();

        const glossaryHtml = renderGlossaryLinksHTML(['okuri_bunt', 'senkyugan']);

        const overlay = document.createElement('div');
        overlay.className = 'game-overlay';
        overlay.innerHTML = `
          <div class="game-overlay__card">
            <div class="game-overlay__head">
              <span class="game-overlay__pill">バント とっくん けっか</span>
            </div>
            <p class="game-overlay__prompt">
              ${avg >= 80 ? 'バント しょくにん！ さいこうの ころがし だったよ！' : 'ナイス バント！ やさしく いきおいを ころそう！'}
            </p>
            <div class="summary-stats-grid">
              <div class="summary-stat">
                <span class="summary-stat__label">へいきん てんすう</span>
                <span class="summary-stat__val">${avg} てん</span>
              </div>
              <div class="summary-stat">
                <span class="summary-stat__label">おうごん ゾーン せいこう</span>
                <span class="summary-stat__val">${state.perfectZones} / ${state.deck.length}きゅう</span>
              </div>
            </div>
            ${glossaryHtml}
            <button type="button" class="btn btn--primary btn--full" id="bunt-again-btn">もう 1かい とっくん！</button>
            <button type="button" class="btn btn--secondary btn--full" id="bunt-back-btn">とっくん めにゅー へ</button>
          </div>
        `;
        stageEl.appendChild(overlay);
        bindGlossaryLinks(overlay);
        overlay.querySelector('#bunt-again-btn').addEventListener('click', () => {
          sound.tap();
          overlay.remove();
          panelEl.style.display = '';
          state.deck = buildBuntDeck(level);
          state.index = 0;
          state.scores = [];
          state.perfectZones = 0;
          state.highTakes = 0;
          state.phase = 'aim';
          state.lastEval = null;
          state.rollAnim = null;
          state.saved = false;
          setBanner('');
          renderAll();
        });
        overlay.querySelector('#bunt-back-btn').addEventListener('click', () => {
          sound.back();
          goBack();
        });
      };

      const renderAll = () => {
        renderHud();
        renderScene();
        renderPanel();
      };

      canvasEl.addEventListener('click', () => {
        if (state.phase === 'pitching' && !state.tapped) {
          triggerBuntTap();
        }
      });

      const lerp = (a, b, t) => ({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
      });

      const getRollEndPoint = (m, dest) => {
        switch (dest) {
          case 'first_gold':
            return lerp(m.home, m.first, 0.45);
          case 'third_gold':
            return lerp(m.home, m.third, 0.45);
          case 'first_long':
            return lerp(m.home, m.first, 0.85);
          case 'third_long':
            return lerp(m.home, m.third, 0.85);
          case 'first_short':
            return lerp(m.home, m.first, 0.16);
          case 'third_short':
            return lerp(m.home, m.third, 0.16);
          case 'pitcher':
            return lerp(m.home, m.mound, 0.72);
          case 'popup':
            return { x: m.home.x, y: m.home.y - 26 };
          case 'foul':
            return { x: m.home.x + 56, y: m.home.y + 8 };
          default:
            return { x: m.home.x, y: m.home.y + 12 };
        }
      };

      canvasMgr = new CanvasManager(canvasEl);
      canvasMgr.startLoop((ctx, { width, height, dt, elapsed }) => {
        const round = currentRound();
        const m = getTopDownMetrics(width, height);

        const runners = [];
        if (round.runners[0]) runners.push({ x: m.first.x - 9, y: m.first.y - 9, label: '1' });
        if (round.runners[1]) runners.push({ x: m.second.x - 9, y: m.second.y + 9, label: '2' });

        let ball = null;
        if (state.phase === 'pitching' && !state.tapped) {
          state.pitchElapsedMs += dt * 1000;
          const p = Math.min(1, state.pitchElapsedMs / round.travelMs);
          ball = lerp(m.mound, { x: m.home.x, y: m.home.y - 4 }, p);
          if (round.isHighBall) {
            ball.height = 18;
          }
          if (p >= 1) {
            triggerPitchPass();
          }
        } else if ((state.phase === 'rolling' || state.phase === 'feedback') && state.rollAnim) {
          state.rollAnim.t = Math.min(state.rollAnim.duration, state.rollAnim.t + dt);
          const p = state.rollAnim.t / state.rollAnim.duration;
          const endPt = getRollEndPoint(m, state.rollAnim.dest);
          const ease = 1 - Math.pow(1 - p, 2);
          ball = lerp({ x: m.home.x, y: m.home.y - 6 }, endPt, ease);
          if (state.rollAnim.dest === 'popup') {
            ball.height = Math.sin(p * Math.PI) * 32;
          }
        }

        drawTopDownField(ctx, width, height, {
          teamColor,
          runners,
          ball,
          highlightBases: [round.targetSide],
          showBuntZones: false,
          time: elapsed,
        });

        // Draw golden glowing bunt zone ONLY along the current target line
        const targetBase = round.targetSide === 'first' ? m.first : m.third;
        const dx = targetBase.x - m.home.x;
        const dy = targetBase.y - m.home.y;
        const len = Math.hypot(dx, dy);
        const angle = Math.atan2(dy, dx);
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 5);

        ctx.save();
        ctx.translate(m.home.x + dx * 0.45, m.home.y + dy * 0.45);
        ctx.rotate(angle);
        ctx.fillStyle = `rgba(250, 204, 21, ${(0.34 + pulse * 0.25).toFixed(2)})`;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.6;
        ctx.fillRect(-len * 0.22, -11, len * 0.44, 22);
        ctx.strokeRect(-len * 0.22, -11, len * 0.44, 22);
        ctx.restore();

        // Draw bunt timing ring in front of home plate
        const buntZonePt = { x: m.home.x, y: m.home.y - 12 };
        ctx.save();
        ctx.strokeStyle =
          state.phase === 'pitching' &&
          Math.abs(state.pitchElapsedMs - round.travelMs * 0.88) <= justTolMs
            ? '#facc15'
            : 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(buntZonePt.x, buntZonePt.y, 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Draw top-down angled bat at home plate showing 1st/3rd aim (or pulled back)
        const pulled = state.rollAnim?.pulledBat;
        const batDirAngle = pulled
          ? -Math.PI * 0.85
          : state.batAngleSide === 'first'
          ? -0.38
          : -Math.PI + 0.38;
        ctx.save();
        ctx.translate(m.home.x - 10, m.home.y - 4);
        ctx.rotate(batDirAngle);
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(0, -3.5, 28, 7, 3.5);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });

      renderAll();
    },

    unmount() {
      unmounted = true;
      clearTimers();
      if (canvasMgr) {
        canvasMgr.destroy();
        canvasMgr = null;
      }
    },
  };
}
