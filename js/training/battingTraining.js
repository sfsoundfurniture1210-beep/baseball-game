import {
  getActivePlayer,
  getTeamColor,
  updatePlayerProgress,
} from '../core/state.js';
import { goBack } from '../core/router.js';
import { sound } from '../core/audio.js';
import { CanvasManager } from '../engine/canvasManager.js';
import { drawStadiumView } from '../engine/fieldRenderer.js';
import {
  drawBaseball,
  drawChibiPlayer,
  drawImpactBurst,
} from '../engine/characterRenderer.js';
import { notifyNewBadges } from '../game/baseballLogic.js';
import { renderGlossaryLinksHTML, bindGlossaryLinks } from '../drills/glossaryModal.js';

const PITCHER_TEAM = {
  primary: '#ef4444',
  secondary: '#f87171',
  dark: '#b91c1c',
  capVisor: '#7f1d1d',
};

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildBattingDeck(level, batterHand) {
  // 7 strikes + 3 balls
  const flags = shuffle([true, true, true, true, true, true, true, false, false, false]);
  const buckets = ['in', 'mid', 'out'];
  const deck = [];

  for (let i = 0; i < flags.length; i++) {
    const isStrike = flags[i];
    // Prevent 3 consecutive pitches in the same course bucket
    let pool = buckets;
    if (i >= 2 && deck[i - 1].courseBucket === deck[i - 2].courseBucket) {
      pool = buckets.filter((b) => b !== deck[i - 1].courseBucket);
    }
    const courseBucket = pool[Math.floor(Math.random() * pool.length)];

    // Map courseBucket + batterHand to zone coordinates (col 0..4, row 0..4)
    const isRight = batterHand !== 'left';
    let col = 2;
    if (isStrike) {
      if (courseBucket === 'in') col = isRight ? 1 : 3;
      else if (courseBucket === 'out') col = isRight ? 3 : 1;
      else col = 2;
    } else {
      if (courseBucket === 'in') col = isRight ? 0 : 4;
      else if (courseBucket === 'out') col = isRight ? 4 : 0;
      else col = 2;
    }

    let row = 2;
    if (isStrike) {
      row = 1 + Math.floor(Math.random() * 3); // 1, 2, 3
    } else if (col === 2) {
      row = Math.random() < 0.5 ? 0 : 4; // High or low ball
    } else {
      row = [0, 1, 3, 4][Math.floor(Math.random() * 4)];
    }

    const isSlow = level === 'challenge' && Math.random() < 0.4;
    const travelMs =
      level === 'easy'
        ? 1100
        : isSlow
        ? 1150
        : 800;

    // Visual offset for balls: easy = 1.5+ balls outside, challenge = borderline 1.0 ball outside
    const ballSpread = level === 'easy' ? 1.55 : 1.05;

    deck.push({
      num: i + 1,
      isStrike,
      courseBucket,
      col,
      row,
      typeId: isSlow ? 'slow' : 'fast',
      typeLabel: isSlow ? 'ゆるいたま' : 'ストレート',
      travelMs,
      ballSpread,
      curve: isSlow ? 0.14 * (isRight ? 1 : -1) : 0,
    });
  }
  return deck;
}

export function createBattingTrainingScreen() {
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

      const state = {
        batterHand: 'right',
        deck: buildBattingDeck(level, 'right'),
        index: 0,
        totalScore: 0,
        goodTakes: 0,
        perfectPulls: 0,
        perfectOpposites: 0,
        hitsCount: 0,
        ballJudgments: [],
        phase: 'ready', // 'ready' | 'pitching' | 'feedback' | 'summary'
        pitchElapsedMs: 0,
        swingDone: false,
        swingTimer: 0,
        burstTimer: 0,
        burstLabel: '',
        burstColor: '#fde047',
        lastResult: null,
        showTimingBar: false,
        saved: false,
      };

      const root = document.createElement('section');
      root.className = 'training-screen';
      root.innerHTML = `
        <div class="training-hud" id="bat-hud"></div>
        <div class="training-stage" id="bat-stage">
          <canvas id="bat-canvas"></canvas>
          <div class="stage-banner" id="bat-banner" style="display:none;"></div>
        </div>
        <div class="training-panel" id="bat-panel"></div>
      `;
      container.appendChild(root);

      const hudEl = root.querySelector('#bat-hud');
      const stageEl = root.querySelector('#bat-stage');
      const canvasEl = root.querySelector('#bat-canvas');
      const bannerEl = root.querySelector('#bat-banner');
      const panelEl = root.querySelector('#bat-panel');

      const currentPitch = () => state.deck[state.index] || state.deck[0];

      const setBanner = (text = '', tone = '') => {
        if (!text) {
          bannerEl.style.display = 'none';
          return;
        }
        bannerEl.style.display = 'block';
        bannerEl.className = `stage-banner${tone ? ` stage-banner--${tone}` : ''}`;
        bannerEl.textContent = text;
      };

      const getIdealOffsetMs = (courseBucket) => {
        const scale = level === 'easy' ? 0.5 : 1.0;
        if (courseBucket === 'in') return -60 * scale;
        if (courseBucket === 'out') return 60 * scale;
        return 0;
      };

      const evaluateSwing = (diffMs, pitch) => {
        const perfTol = level === 'easy' ? 110 : 65;
        const hitTol = level === 'easy' ? 210 : 140;
        const foulTol = level === 'easy' ? 280 : 210;

        if (!pitch.isStrike) {
          return {
            score: 0,
            grade: 'cross',
            headline: 'ボールだまを ふっちゃった！',
            comment: 'ボールだまだったよ！ストライクの わくを よくみよう',
            diffMs,
            swung: true,
          };
        }

        const absDiff = Math.abs(diffMs);
        if (absDiff <= perfTol) {
          state.hitsCount += 1;
          let comment = 'かんぺき！どまんなかを センターがえし！';
          if (pitch.courseBucket === 'in') {
            state.perfectPulls += 1;
            comment = 'かんぺき！インコースを まえで ひっぱったね！';
          } else if (pitch.courseBucket === 'out') {
            state.perfectOpposites += 1;
            comment = 'すごい！アウトコースを ひきつけて ながしうち！';
          }
          return {
            score: 100,
            grade: 'double',
            headline: 'パーフェクト うちわけ！ 100てん',
            comment,
            diffMs,
            swung: true,
          };
        }

        if (absDiff <= hitTol) {
          state.hitsCount += 1;
          const hintDir = diffMs < 0 ? 'ひきつけて' : 'まえで とらえて';
          return {
            score: 75,
            grade: 'circle',
            headline: 'ナイスヒット！ 75てん',
            comment: `ナイスバッティング！つぎは もうすこし ${hintDir}みよう`,
            diffMs,
            swung: true,
          };
        }

        if (absDiff <= foulTol) {
          return {
            score: 30,
            grade: 'circle',
            headline: 'おしい！ ゴロ・ファウル 30てん',
            comment:
              diffMs < 0
                ? 'おしい！ちょっと はやかったよ'
                : 'おしい！ちょっと おそかったよ',
            diffMs,
            swung: true,
          };
        }

        return {
          score: 0,
          grade: 'cross',
          headline: 'からぶり！ 0てん',
          comment: 'ストライクだったよ！おそれず バットを ふってみよう',
          diffMs,
          swung: true,
        };
      };

      const evaluateTake = (pitch) => {
        if (!pitch.isStrike) {
          state.goodTakes += 1;
          return {
            score: 100,
            grade: 'double',
            headline: 'ナイセン！ 100てん',
            comment: 'ナイセン！ボールだまを よく みきわめたね！',
            diffMs: 0,
            swung: false,
          };
        }
        return {
          score: 0,
          grade: 'cross',
          headline: 'みのがし ストライク！ 0てん',
          comment: 'ストライクだったよ！おそれず バットを ふってみよう',
          diffMs: 0,
          swung: false,
        };
      };

      const applyPitchResult = (res) => {
        state.lastResult = res;
        state.totalScore += res.score;
        state.phase = 'feedback';
        state.showTimingBar = true;

        if (res.score === 100) {
          sound.correct();
          setBanner(res.headline, 'gold');
          if (res.swung) {
            sound.batCrack();
            state.burstLabel = 'パーフェクト！';
            state.burstColor = '#fde047';
            state.burstTimer = 0.6;
          }
        } else if (res.score >= 75) {
          sound.batCrack();
          setBanner(res.headline, 'good');
          state.burstLabel = 'カキーン！';
          state.burstColor = '#4ade80';
          state.burstTimer = 0.5;
        } else if (res.score >= 30) {
          sound.batDull();
          setBanner(res.headline, '');
        } else {
          if (res.swung) sound.swingMiss();
          else sound.wrong();
          setBanner(res.headline, 'alert');
        }

        renderHud();
        renderPanel();

        // Keep timing bar highlighted for 1.5s, then fade highlight cleanly
        setTimer(() => {
          state.showTimingBar = false;
          const barWrap = panelEl.querySelector('#bat-timing-wrap');
          if (barWrap) barWrap.style.opacity = '0.78';
        }, 1500);
      };

      const triggerSwing = () => {
        if (state.phase !== 'pitching' || state.swingDone) return;
        state.swingDone = true;
        state.swingTimer = 0.36;
        const p = currentPitch();
        const idealMs = p.travelMs * 0.92 + getIdealOffsetMs(p.courseBucket);
        const diffMs = state.pitchElapsedMs - idealMs;
        const prevPulls = state.perfectPulls;
        const prevOpposites = state.perfectOpposites;
        const res = evaluateSwing(diffMs, p);

        const counterDeltas = {};
        if (state.perfectPulls > prevPulls) {
          counterDeltas.pullHits = state.perfectPulls - prevPulls;
        }
        if (state.perfectOpposites > prevOpposites) {
          counterDeltas.oppositeHits = state.perfectOpposites - prevOpposites;
        }
        const ballJudgments = !p.isStrike ? [false] : [];
        if (ballJudgments.length > 0) state.ballJudgments.push(false);
        if (Object.keys(counterDeltas).length > 0 || ballJudgments.length > 0) {
          const { newlyUnlockedBadges } = updatePlayerProgress({
            counterDeltas,
            addBallJudgments: ballJudgments,
          });
          notifyNewBadges(newlyUnlockedBadges);
        }
        applyPitchResult(res);
      };

      const triggerTakeFinish = () => {
        if (state.phase !== 'pitching' || state.swingDone) return;
        state.swingDone = true;
        sound.mittPop();
        const p = currentPitch();
        const prevGoodTakes = state.goodTakes;
        const res = evaluateTake(p);
        if (!p.isStrike) {
          state.ballJudgments.push(true);
          const counterDeltas = state.goodTakes > prevGoodTakes ? { goodTakes: 1 } : {};
          const { newlyUnlockedBadges } = updatePlayerProgress({
            counterDeltas,
            addBallJudgments: [true],
          });
          notifyNewBadges(newlyUnlockedBadges);
        }
        applyPitchResult(res);
      };

      const startPitch = () => {
        if (state.phase !== 'ready') return;
        state.phase = 'pitching';
        state.pitchElapsedMs = 0;
        state.swingDone = false;
        setBanner('');
        sound.pitchWhoosh();
        renderPanel();
      };

      const renderHud = () => {
        const p = currentPitch();
        const courseText =
          p.courseBucket === 'in'
            ? 'インコース'
            : p.courseBucket === 'out'
            ? 'アウトコース'
            : 'まんなか';
        hudEl.innerHTML = `
          <div class="training-hud__left">
            <span class="hud-pill hud-pill--blue">${state.index + 1} / ${state.deck.length}きゅう</span>
            <span class="hud-pill hud-pill--gold">${state.totalScore}てん</span>
            <span class="hud-pill">${p.typeLabel}${level === 'easy' ? `・${courseText}` : ''}</span>
          </div>
          <div class="training-hud__right">
            <button type="button" class="hud-toggle-btn ${state.batterHand === 'right' ? 'is-active' : ''}" data-bhand="right">みぎうち</button>
            <button type="button" class="hud-toggle-btn ${state.batterHand === 'left' ? 'is-active' : ''}" data-bhand="left">ひだりうち</button>
          </div>
        `;
        hudEl.querySelectorAll('[data-bhand]').forEach((btn) => {
          btn.addEventListener('click', () => {
            if (state.phase === 'pitching') return;
            sound.switch();
            state.batterHand = btn.dataset.bhand;
            // Re-build remaining deck mirrored for new hand
            const fresh = buildBattingDeck(level, state.batterHand);
            for (let i = state.index; i < state.deck.length; i++) {
              state.deck[i] = fresh[i];
            }
            renderHud();
            renderPanel();
          });
        });
      };

      const renderPanel = () => {
        if (state.phase === 'ready') {
          panelEl.innerHTML = `
            <div style="font-size:0.8rem;font-weight:800;color:var(--ink-soft);text-align:center;">
              インコースは はやめ・アウトコースは ひきつけ！ ボールだまは まとう！
            </div>
            <button type="button" class="btn btn--primary btn--full" id="bat-start-btn">
              ピッチャー なげて！
            </button>
          `;
          panelEl.querySelector('#bat-start-btn').addEventListener('click', startPitch);
          return;
        }

        if (state.phase === 'pitching') {
          panelEl.innerHTML = `
            <button type="button" class="btn btn--danger btn--full" id="bat-swing-btn"
                    style="min-height:58px;font-size:1.15rem;">
              スイング！！（ボールなら みのがす）
            </button>
          `;
          panelEl.querySelector('#bat-swing-btn').addEventListener('click', triggerSwing);
          return;
        }

        if (state.phase === 'feedback' && state.lastResult) {
          const r = state.lastResult;
          const badgeClass =
            r.grade === 'double'
              ? 'grade-badge--double'
              : r.grade === 'circle'
              ? 'grade-badge--circle'
              : 'grade-badge--cross';
          const pinPct = Math.max(4, Math.min(96, 50 + (r.diffMs / 300) * 46));

          panelEl.innerHTML = `
            <div class="grade-row">
              <span class="grade-badge ${badgeClass}">${r.headline}</span>
              <span class="hud-pill">のこり ${state.deck.length - 1 - state.index}きゅう</span>
            </div>
            ${
              r.swung
                ? `<div class="timing-feedback-wrap" id="bat-timing-wrap">
                    <div class="timing-feedback-labels">
                      <span>はやい（ひっぱり）</span>
                      <span>ジャスト</span>
                      <span>おそい（ながし）</span>
                    </div>
                    <div class="timing-feedback-track">
                      <div class="timing-feedback-ideal" style="left:50%;"></div>
                      <div class="timing-feedback-pin" style="left:${pinPct}%;"></div>
                    </div>
                  </div>`
                : ''
            }
            <p class="training-feedback-text">${r.comment}</p>
            <button type="button" class="btn btn--primary btn--full" id="bat-next-btn">
              ${state.index + 1 >= state.deck.length ? 'けっかを みる！' : 'つぎの たまへ'}
            </button>
          `;
          panelEl.querySelector('#bat-next-btn').addEventListener('click', () => {
            sound.tap();
            clearTimers();
            if (state.index + 1 >= state.deck.length) {
              showSummary();
            } else {
              state.index += 1;
              state.phase = 'ready';
              state.lastResult = null;
              setBanner('');
              renderHud();
              renderPanel();
            }
          });
        }
      };

      const showSummary = () => {
        state.phase = 'summary';
        panelEl.style.display = 'none';
        setBanner('');
        const avg = Math.round(state.totalScore / state.deck.length);

        if (!state.saved) {
          state.saved = true;
          const { newlyUnlockedBadges } = updatePlayerProgress({
            skillDeltas: {
              eye: state.goodTakes * 2 + 1,
              contact: Math.round(avg / 15) + state.perfectPulls + state.perfectOpposites,
            },
            counterDeltas: {
              battingPlays: 1,
            },
            highScores: {
              battingHighScore: state.totalScore,
            },
          });
          notifyNewBadges(newlyUnlockedBadges);
        }

        if (avg >= 75) sound.fanfare();
        else sound.correct();

        const glossaryHtml = renderGlossaryLinksHTML(['senkyugan', 'in_out_course', 'hippari_nagashi']);

        const overlay = document.createElement('div');
        overlay.className = 'game-overlay';
        overlay.innerHTML = `
          <div class="game-overlay__card">
            <div class="game-overlay__head">
              <span class="game-overlay__pill">バッティング とっくん けっか</span>
            </div>
            <p class="game-overlay__prompt">
              ${avg >= 80 ? 'すごすぎる！ うちわけ マスター だ！' : 'よく がんばったね！ コースを みて うちわけよう！'}
            </p>
            <div class="summary-stats-grid">
              <div class="summary-stat">
                <span class="summary-stat__label">ごうけい スコア</span>
                <span class="summary-stat__val">${state.totalScore} / 1000てん</span>
              </div>
              <div class="summary-stat">
                <span class="summary-stat__label">ナイセン（みきわめ）</span>
                <span class="summary-stat__val">${state.goodTakes}かい</span>
              </div>
              <div class="summary-stat">
                <span class="summary-stat__label">パーフェクト ひっぱり</span>
                <span class="summary-stat__val">${state.perfectPulls}かい</span>
              </div>
              <div class="summary-stat">
                <span class="summary-stat__label">パーフェクト ながしうち</span>
                <span class="summary-stat__val">${state.perfectOpposites}かい</span>
              </div>
            </div>
            ${glossaryHtml}
            <button type="button" class="btn btn--primary btn--full" id="bat-again-btn">もう 1かい とっくん！</button>
            <button type="button" class="btn btn--secondary btn--full" id="bat-back-btn">とっくん めにゅー へ</button>
          </div>
        `;
        stageEl.appendChild(overlay);
        bindGlossaryLinks(overlay);
        overlay.querySelector('#bat-again-btn').addEventListener('click', () => {
          sound.tap();
          overlay.remove();
          panelEl.style.display = '';
          state.deck = buildBattingDeck(level, state.batterHand);
          state.index = 0;
          state.totalScore = 0;
          state.goodTakes = 0;
          state.perfectPulls = 0;
          state.perfectOpposites = 0;
          state.hitsCount = 0;
          state.ballJudgments = [];
          state.phase = 'ready';
          state.lastResult = null;
          state.saved = false;
          setBanner('');
          renderHud();
          renderPanel();
        });
        overlay.querySelector('#bat-back-btn').addEventListener('click', () => {
          sound.back();
          goBack();
        });
      };

      canvasEl.addEventListener('click', () => {
        if (state.phase === 'pitching' && !state.swingDone) {
          triggerSwing();
        }
      });

      const getPitchTargetPt = (p, width, height) => {
        const zw = Math.min(width * 0.32, 126);
        const zh = Math.min(height * 0.3, 108);
        const zx = width * 0.5 - zw * 0.5;
        const zy = height * 0.54 - zh * 0.5;
        const cellW = zw / 3;
        const cellH = zh / 3;

        let offsetCol = p.col - 1;
        let offsetRow = p.row - 1;
        if (!p.isStrike) {
          if (p.col === 0) offsetCol = 0.5 - p.ballSpread;
          else if (p.col === 4) offsetCol = 2.5 + p.ballSpread;
          if (p.row === 0) offsetRow = 0.5 - p.ballSpread;
          else if (p.row === 4) offsetRow = 2.5 + p.ballSpread;
        }
        return {
          x: zx + (offsetCol + (p.isStrike ? 0.5 : 0)) * cellW,
          y: zy + (offsetRow + (p.isStrike ? 0.5 : 0)) * cellH,
        };
      };

      canvasMgr = new CanvasManager(canvasEl);
      canvasMgr.startLoop((ctx, { width, height, dt, elapsed }) => {
        const p = currentPitch();
        if (state.swingTimer > 0) state.swingTimer = Math.max(0, state.swingTimer - dt);
        if (state.burstTimer > 0) state.burstTimer = Math.max(0, state.burstTimer - dt);

        const targetStrikeIdx =
          level === 'easy' && p.isStrike ? (p.row - 1) * 3 + (p.col - 1) : null;

        drawStadiumView(ctx, width, height, {
          time: elapsed,
          scoreboard: `${state.index + 1}/10`,
          strikeZone: {
            visible: true,
            targetCell: targetStrikeIdx,
            showEasyGuide: level === 'easy',
          },
        });

        drawChibiPlayer(ctx, width * 0.5, height * 0.65, {
          scale: Math.min(0.62, width / 560),
          teamColor: PITCHER_TEAM,
          role: 'pitcher',
          pose: state.phase === 'pitching' && state.pitchElapsedMs < 350 ? 'pitch' : 'idle',
          pitchProgress: Math.min(1, state.pitchElapsedMs / 350),
          time: elapsed,
        });

        const isLeft = state.batterHand === 'left';
        drawChibiPlayer(ctx, isLeft ? width * 0.66 : width * 0.34, height * 0.87, {
          scale: Math.min(0.92, Math.max(0.68, height / 230)),
          teamColor,
          role: 'batter',
          facing: isLeft ? -1 : 1,
          pose: state.swingTimer > 0 ? 'swing' : 'ready',
          swingProgress: state.swingTimer > 0 ? 1 - state.swingTimer / 0.36 : 0,
          time: elapsed,
        });

        if (state.phase === 'pitching' && !state.swingDone) {
          state.pitchElapsedMs += dt * 1000;
          const prog = Math.min(1, state.pitchElapsedMs / p.travelMs);
          const targetPt = getPitchTargetPt(p, width, height);
          const startX = width * 0.5;
          const startY = height * 0.58;
          const arcY = -Math.sin(prog * Math.PI) * (p.typeId === 'slow' ? 28 : 10);
          const curveX = Math.sin(prog * Math.PI) * p.curve * 42;
          const bx = startX + (targetPt.x - startX) * prog + curveX;
          const by = startY + (targetPt.y - startY) * prog + arcY;

          if (level === 'easy' && prog > 0.52) {
            const idealP = 0.92 + getIdealOffsetMs(p.courseBucket) / p.travelMs;
            const ringR = Math.max(10, 12 + Math.abs(prog - idealP) * 58);
            ctx.save();
            ctx.strokeStyle = Math.abs(prog - idealP) < 0.12 ? '#facc15' : 'rgba(255,255,255,0.8)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(targetPt.x, targetPt.y, ringR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          drawBaseball(ctx, bx, by, 4 + prog * 8, { spin: prog * 22, shadow: false });
          if (prog >= 1) {
            triggerTakeFinish();
          }
        }

        if (state.burstTimer > 0) {
          drawImpactBurst(ctx, width * 0.5, height * 0.58, 1 - state.burstTimer / 0.6, {
            color: state.burstColor,
            label: state.burstLabel,
          });
        }
      });

      renderHud();
      renderPanel();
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
