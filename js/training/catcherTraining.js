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
import {
  PITCH_TYPES,
  ZONE_CELLS,
  getZoneDescription,
} from '../data/gameScenarios.js';
import { CATCHER_SCENARIOS } from '../data/trainingScenarios.js';
import { renderMiniBasesSVG, renderZoneGridHTML } from '../game/gameOverlays.js';
import { notifyNewBadges } from '../game/baseballLogic.js';
import { renderGlossaryLinksHTML, bindGlossaryLinks } from '../drills/glossaryModal.js';

const OPPONENT_TEAM = {
  primary: '#ef4444',
  secondary: '#f87171',
  dark: '#b91c1c',
  capVisor: '#7f1d1d',
};

export function createCatcherTrainingScreen() {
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
      const teamColor = getTeamColor(player.teamColorId);

      const getFilterPool = (filterKey) => {
        if (filterKey === 'easy') return CATCHER_SCENARIOS.filter((s) => s.level === 'easy');
        if (filterKey === 'challenge') return CATCHER_SCENARIOS.filter((s) => s.level === 'challenge');
        return CATCHER_SCENARIOS;
      };

      const state = {
        filter: player.level === 'easy' ? 'easy' : 'all',
        deck: getFilterPool(player.level === 'easy' ? 'easy' : 'all'),
        index: 0,
        scores: [],
        phase: 'pick', // 'pick' | 'pitching' | 'feedback' | 'summary'
        selectedPitchType: 'fast',
        selectedCellId: 12,
        pitchProgress: 0,
        swingTimer: 0,
        burstTimer: 0,
        evalResult: null,
        saved: false,
      };

      const root = document.createElement('section');
      root.className = 'training-screen';
      root.innerHTML = `
        <div class="training-hud" id="catcher-hud"></div>
        <div class="scene-card" id="catcher-scene"></div>
        <div class="training-stage" id="catcher-stage">
          <canvas id="catcher-canvas"></canvas>
          <div class="stage-banner" id="catcher-banner" style="display:none;"></div>
        </div>
        <div class="training-panel" id="catcher-panel"></div>
      `;
      container.appendChild(root);

      const hudEl = root.querySelector('#catcher-hud');
      const sceneEl = root.querySelector('#catcher-scene');
      const stageEl = root.querySelector('#catcher-stage');
      const canvasEl = root.querySelector('#catcher-canvas');
      const bannerEl = root.querySelector('#catcher-banner');
      const panelEl = root.querySelector('#catcher-panel');

      const currentScenario = () => state.deck[state.index] || state.deck[0];

      const setBanner = (text = '', tone = '') => {
        if (!text) {
          bannerEl.style.display = 'none';
          return;
        }
        bannerEl.style.display = 'block';
        bannerEl.className = `stage-banner${tone ? ` stage-banner--${tone}` : ''}`;
        bannerEl.textContent = text;
      };

      const avgSoFar = () => {
        if (state.scores.length === 0) return 0;
        const sum = state.scores.reduce((a, b) => a + b, 0);
        return Math.round(sum / state.scores.length);
      };

      const renderHud = () => {
        const sc = currentScenario();
        const c = sc.count;
        hudEl.innerHTML = `
          <div class="training-hud__left">
            <span class="hud-pill hud-pill--blue">${Math.min(state.index + 1, state.deck.length)} / ${state.deck.length}もん</span>
            <span class="hud-pill">B${c.balls} S${c.strikes} O${c.outs}</span>
            ${renderMiniBasesSVG(sc.runners)}
          </div>
          <div class="training-hud__right">
            <button type="button" class="hud-toggle-btn ${state.filter === 'easy' ? 'is-active' : ''}" data-cset="easy">かんたん4</button>
            <button type="button" class="hud-toggle-btn ${state.filter === 'challenge' ? 'is-active' : ''}" data-cset="challenge">チャレンジ6</button>
            <button type="button" class="hud-toggle-btn ${state.filter === 'all' ? 'is-active' : ''}" data-cset="all">ぜんぶ10</button>
          </div>
        `;
        hudEl.querySelectorAll('[data-cset]').forEach((btn) => {
          btn.addEventListener('click', () => {
            sound.switch();
            clearTimers();
            stageEl.querySelectorAll('.game-overlay').forEach((el) => el.remove());
            panelEl.style.display = '';
            state.filter = btn.dataset.cset;
            state.deck = getFilterPool(state.filter);
            state.index = 0;
            state.scores = [];
            state.phase = 'pick';
            state.evalResult = null;
            state.saved = false;
            setBanner('');
            renderAll();
          });
        });
      };

      const renderScene = () => {
        const sc = currentScenario();
        sceneEl.innerHTML = `
          <span style="display:inline-block;padding:1px 8px;border-radius:999px;background:#ede9fe;color:#6d28d9;font-size:0.72rem;font-weight:900;margin-right:6px;">
            ${sc.id}
          </span>
          <span>${sc.scene}</span>
        `;
      };

      const renderPanel = () => {
        const sc = currentScenario();

        if (state.phase === 'pick') {
          panelEl.innerHTML = `
            <div class="action-seg action-seg--2">
              <button type="button" class="seg-btn ${state.selectedPitchType === 'fast' ? 'is-active' : ''}" data-cptype="fast">
                <span>${PITCH_TYPES.fast.label}</span>
                <span class="seg-btn__sub">${PITCH_TYPES.fast.desc}</span>
              </button>
              <button type="button" class="seg-btn ${state.selectedPitchType === 'slow' ? 'is-active' : ''}" data-cptype="slow">
                <span>${PITCH_TYPES.slow.label}</span>
                <span class="seg-btn__sub">${PITCH_TYPES.slow.desc}</span>
              </button>
            </div>
            <div class="pitch-controls-row">
              ${renderZoneGridHTML({ selectedCellId: state.selectedCellId })}
              <div style="flex:1;display:flex;flex-direction:column;gap:6px;">
                <div style="font-size:0.72rem;font-weight:800;color:var(--ink-soft);text-align:center;">
                  ${getZoneDescription(state.selectedCellId, 'right')}
                </div>
                <button type="button" class="btn btn--primary btn--full" id="catcher-submit-btn" style="min-height:54px;">
                  サインを だす！
                </button>
              </div>
            </div>
          `;
          panelEl.querySelectorAll('[data-cptype]').forEach((b) => {
            b.addEventListener('click', () => {
              sound.switch();
              state.selectedPitchType = b.dataset.cptype;
              renderPanel();
            });
          });
          panelEl.querySelectorAll('[data-zone-cell]').forEach((b) => {
            b.addEventListener('click', () => {
              sound.tap();
              state.selectedCellId = Number(b.dataset.zoneCell);
              renderPanel();
            });
          });
          panelEl.querySelector('#catcher-submit-btn').addEventListener('click', startPitchAnim);
          return;
        }

        if (state.phase === 'pitching') {
          panelEl.innerHTML = `
            <div style="text-align:center;padding:12px;font-weight:900;color:var(--ink-soft);">
              ピッチャーが サインどおりに なげているよ…
            </div>
          `;
          return;
        }

        if (state.phase === 'feedback' && state.evalResult) {
          const ev = state.evalResult;
          const badgeClass =
            ev.grade === 'double'
              ? 'grade-badge--double'
              : ev.grade === 'circle'
              ? 'grade-badge--circle'
              : 'grade-badge--cross';
          const glossaryHtml = renderGlossaryLinksHTML(sc.glossaryIds);

          panelEl.innerHTML = `
            <div class="grade-row">
              <span class="grade-badge ${badgeClass}">${ev.gradeLabel}</span>
              <span class="hud-pill hud-pill--gold">へいきん ${avgSoFar()}てん</span>
            </div>
            <p class="training-feedback-text">${sc.explanation}</p>
            ${glossaryHtml}
            ${
              ev.grade === 'cross'
                ? `<div class="btn-row-2">
                    <button type="button" class="btn btn--secondary btn--sm" id="catcher-retry-btn">もう1かい ちょうせん！</button>
                    <button type="button" class="btn btn--primary btn--sm" id="catcher-next-btn">${state.index + 1 >= state.deck.length ? 'けっかを みる' : 'つぎへ'}</button>
                  </div>`
                : `<button type="button" class="btn btn--primary btn--full" id="catcher-next-btn">
                    ${state.index + 1 >= state.deck.length ? 'けっかを みる！' : 'つぎの ばめんへ'}
                  </button>`
            }
          `;
          bindGlossaryLinks(panelEl);

          const retryBtn = panelEl.querySelector('#catcher-retry-btn');
          if (retryBtn) {
            retryBtn.addEventListener('click', () => {
              sound.tap();
              state.scores.pop();
              state.phase = 'pick';
              state.evalResult = null;
              setBanner('');
              renderAll();
            });
          }
          panelEl.querySelector('#catcher-next-btn').addEventListener('click', () => {
            sound.tap();
            if (state.index + 1 >= state.deck.length) {
              showSummary();
            } else {
              state.index += 1;
              state.phase = 'pick';
              state.evalResult = null;
              setBanner('');
              renderAll();
            }
          });
        }
      };

      const startPitchAnim = () => {
        if (state.phase !== 'pick') return;
        state.phase = 'pitching';
        state.pitchProgress = 0;
        sound.pitchWhoosh();
        setBanner('');
        renderPanel();
      };

      const finishPitchAnim = () => {
        const sc = currentScenario();
        const ev = sc.evaluate(state.selectedPitchType, state.selectedCellId);
        state.evalResult = ev;
        state.scores.push(ev.score);
        state.phase = 'feedback';

        if (ev.grade === 'double') {
          sound.correct();
          setBanner(ev.reactionBanner, 'gold');
          state.burstTimer = 0.55;
        } else if (ev.grade === 'circle') {
          sound.safeCall();
          setBanner(ev.reactionBanner, 'good');
        } else {
          sound.wrong();
          state.swingTimer = 0.35;
          setBanner(ev.reactionBanner, 'alert');
        }
        renderHud();
        renderPanel();
      };

      const showSummary = () => {
        state.phase = 'summary';
        panelEl.style.display = 'none';
        setBanner('');
        const avg = avgSoFar();
        const perfectCount = state.scores.filter((s) => s === 100).length;

        if (!state.saved) {
          state.saved = true;
          const latestPlayer = getActivePlayer();
          const prevPlays = latestPlayer.counters?.catcherPlays || 0;
          const prevAvg = latestPlayer.counters?.catcherAvgScore || 0;
          const nextAvg = Math.round((prevAvg * prevPlays + avg) / (prevPlays + 1));

          const { newlyUnlockedBadges } = updatePlayerProgress({
            skillDeltas: {
              pitching: avg >= 80 ? 8 : avg >= 50 ? 5 : 2,
            },
            counterDeltas: {
              catcherPlays: 1,
            },
            highScores: {
              catcherHighScore: avg,
            },
            setCounters: {
              catcherAvgScore: nextAvg,
            },
          });
          notifyNewBadges(newlyUnlockedBadges);
        }

        if (avg >= 80) sound.fanfare();
        else sound.correct();

        const overlay = document.createElement('div');
        overlay.className = 'game-overlay';
        overlay.innerHTML = `
          <div class="game-overlay__card">
            <div class="game-overlay__head">
              <span class="game-overlay__pill">はいきゅう とっくん けっか</span>
            </div>
            <p class="game-overlay__prompt">
              ${avg >= 80 ? 'すばらしい！ きみは はいきゅう はかせ だ！' : avg >= 60 ? 'ナイス リード！ もっと かんきゅうを みがこう！' : 'よく がんばったね！ かいせつを よんで もう1かい！'}
            </p>
            <div class="summary-stats-grid">
              <div class="summary-stat">
                <span class="summary-stat__label">へいきん てんすう</span>
                <span class="summary-stat__val">${avg} てん</span>
              </div>
              <div class="summary-stat">
                <span class="summary-stat__label">◎ だいせいかい</span>
                <span class="summary-stat__val">${perfectCount} / ${state.deck.length}もん</span>
              </div>
            </div>
            <button type="button" class="btn btn--primary btn--full" id="catcher-again-btn">もう 1かい とっくん！</button>
            <button type="button" class="btn btn--secondary btn--full" id="catcher-back-btn">とっくん めにゅー へ</button>
          </div>
        `;
        stageEl.appendChild(overlay);
        overlay.querySelector('#catcher-again-btn').addEventListener('click', () => {
          sound.tap();
          overlay.remove();
          panelEl.style.display = '';
          state.index = 0;
          state.scores = [];
          state.phase = 'pick';
          state.evalResult = null;
          state.saved = false;
          setBanner('');
          renderAll();
        });
        overlay.querySelector('#catcher-back-btn').addEventListener('click', () => {
          sound.back();
          goBack();
        });
      };

      const renderAll = () => {
        renderHud();
        renderScene();
        renderPanel();
      };

      const getZoneScreenPoint = (cellId, width, height) => {
        const c = ZONE_CELLS[cellId] || ZONE_CELLS[12];
        const zw = Math.min(width * 0.32, 126);
        const zh = Math.min(height * 0.3, 108);
        const zx = width * 0.5 - zw * 0.5;
        const zy = height * 0.54 - zh * 0.5;
        return {
          x: zx + (c.col - 1 + 0.5) * (zw / 3),
          y: zy + (c.row - 1 + 0.5) * (zh / 3),
        };
      };

      canvasMgr = new CanvasManager(canvasEl);
      canvasMgr.startLoop((ctx, { width, height, dt, elapsed }) => {
        const sc = currentScenario();
        if (state.swingTimer > 0) state.swingTimer = Math.max(0, state.swingTimer - dt);
        if (state.burstTimer > 0) state.burstTimer = Math.max(0, state.burstTimer - dt);

        const selCell = ZONE_CELLS[state.selectedCellId];
        drawStadiumView(ctx, width, height, {
          time: elapsed,
          scoreboard: `${sc.count.balls}-${sc.count.strikes}`,
          strikeZone: {
            visible: true,
            targetCell: selCell?.isStrike ? selCell.strikeIndex : null,
            showEasyGuide: true,
          },
        });

        drawChibiPlayer(ctx, width * 0.5, height * 0.65, {
          scale: Math.min(0.62, width / 560),
          teamColor,
          role: 'pitcher',
          pose: state.phase === 'pitching' && state.pitchProgress < 0.45 ? 'pitch' : 'idle',
          pitchProgress: Math.min(1, state.pitchProgress / 0.45),
          time: elapsed,
        });

        drawChibiPlayer(ctx, width * 0.33, height * 0.88, {
          scale: Math.min(0.92, Math.max(0.68, height / 230)),
          teamColor: OPPONENT_TEAM,
          role: 'batter',
          pose:
            state.swingTimer > 0
              ? 'swing'
              : sc.batterBunt
              ? 'bunt'
              : 'ready',
          swingProgress: state.swingTimer > 0 ? 1 - state.swingTimer / 0.35 : 0,
          time: elapsed,
        });

        if (state.phase === 'pitching') {
          const dur = state.selectedPitchType === 'slow' ? 0.85 : 0.55;
          state.pitchProgress += dt / dur;
          const p = Math.min(1, state.pitchProgress);
          const targetPt = getZoneScreenPoint(state.selectedCellId, width, height);
          const startX = width * 0.5;
          const startY = height * 0.58;
          const arcY = -Math.sin(p * Math.PI) * (state.selectedPitchType === 'slow' ? 26 : 9);
          const curveX = Math.sin(p * Math.PI) * (state.selectedPitchType === 'slow' ? 18 : 0);
          drawBaseball(
            ctx,
            startX + (targetPt.x - startX) * p + curveX,
            startY + (targetPt.y - startY) * p + arcY,
            4 + p * 8,
            { spin: p * 20, shadow: false }
          );
          if (p >= 1) {
            sound.mittPop();
            finishPitchAnim();
          }
        }

        if (state.burstTimer > 0) {
          drawImpactBurst(ctx, width * 0.5, height * 0.58, 1 - state.burstTimer / 0.55, {
            color: '#fde047',
            label: 'ナイス！',
          });
        }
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
