import {
  getActivePlayer,
  getTeamColor,
  updatePlayerProgress,
} from '../core/state.js';
import { goBack } from '../core/router.js';
import { sound } from '../core/audio.js';
import { CanvasManager } from '../engine/canvasManager.js';
import {
  DEFENSE_CATEGORIES,
  DEFENSE_QUESTIONS,
} from '../data/defenseQuestions.js';
import { drawDiagramFrame } from './diagramAnimator.js';
import { renderGlossaryLinksHTML, bindGlossaryLinks } from './glossaryModal.js';

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildDefenseDeck(catId, player) {
  if (catId === 'all') {
    const solved = new Set(player.counters?.defenseCorrectIds || []);
    const unsolved = shuffle(DEFENSE_QUESTIONS.filter((q) => !solved.has(q.id)));
    const already = shuffle(DEFENSE_QUESTIONS.filter((q) => solved.has(q.id)));
    return [...unsolved, ...already].slice(0, 5);
  }
  return DEFENSE_QUESTIONS.filter((q) => q.category === catId);
}

export function createDefenseDrillScreen() {
  let canvasMgr = null;

  return {
    mount(container) {
      const player = getActivePlayer();
      const teamColor = getTeamColor(player.teamColorId);

      const state = {
        category: 'pitcher',
        deck: buildDefenseDeck('pitcher', player),
        index: 0,
        phase: 'question', // 'question' | 'feedback' | 'summary'
        pickedId: null,
        isCorrect: false,
        correctInSet: 0,
        correctIdsInSet: [],
        animEpoch: performance.now(),
        saved: false,
      };

      const root = document.createElement('section');
      root.className = 'drill-screen';
      root.innerHTML = `
        <div class="cat-scroll-row" id="def-cats"></div>
        <div class="training-hud" id="def-hud"></div>
        <div class="scene-card" id="def-prompt"></div>
        <div class="drill-stage" id="def-stage">
          <canvas id="def-canvas"></canvas>
          <button type="button" class="drill-replay-btn" id="def-replay-btn" style="display:none;">
            もういちど みる
          </button>
        </div>
        <div class="drill-panel" id="def-panel"></div>
      `;
      container.appendChild(root);

      const catsEl = root.querySelector('#def-cats');
      const hudEl = root.querySelector('#def-hud');
      const promptEl = root.querySelector('#def-prompt');
      const stageEl = root.querySelector('#def-stage');
      const canvasEl = root.querySelector('#def-canvas');
      const replayBtn = root.querySelector('#def-replay-btn');
      const panelEl = root.querySelector('#def-panel');

      const currentQ = () => state.deck[state.index] || state.deck[0];

      const selectCategory = (catId) => {
        const p = getActivePlayer();
        stageEl.querySelectorAll('.game-overlay').forEach((el) => el.remove());
        panelEl.style.display = '';
        state.category = catId;
        state.deck = buildDefenseDeck(catId, p);
        state.index = 0;
        state.phase = 'question';
        state.pickedId = null;
        state.isCorrect = false;
        state.correctInSet = 0;
        state.correctIdsInSet = [];
        state.animEpoch = performance.now();
        state.saved = false;
        renderAll();
      };

      const renderCategories = () => {
        catsEl.innerHTML = DEFENSE_CATEGORIES.map(
          (c) => `
            <button type="button" class="cat-pill ${state.category === c.id ? 'is-active' : ''}" data-def-cat="${c.id}">
              ${c.label}
            </button>
          `
        ).join('');
        catsEl.querySelectorAll('[data-def-cat]').forEach((btn) => {
          btn.addEventListener('click', () => {
            sound.switch();
            selectCategory(btn.dataset.defCat);
          });
        });
      };

      const renderHud = () => {
        const p = getActivePlayer();
        const cleared = p.counters?.defenseCorrectIds?.length || 0;
        hudEl.innerHTML = `
          <div class="training-hud__left">
            <span class="hud-pill hud-pill--blue">${state.index + 1} / ${state.deck.length}もん</span>
            <span class="hud-pill hud-pill--gold">クリア ${cleared}/${DEFENSE_QUESTIONS.length}</span>
          </div>
          <div class="training-hud__right">
            <span class="hud-pill">せいかい ${state.correctInSet}もん</span>
          </div>
        `;
      };

      const renderPrompt = () => {
        const q = currentQ();
        promptEl.innerHTML = `
          <span style="display:inline-block;padding:1px 8px;border-radius:999px;background:#ccfbf1;color:#0f766e;font-size:0.72rem;font-weight:900;margin-right:6px;">
            ${q.id.replace('D_', '')}
          </span>
          <span>${q.prompt}</span>
        `;
      };

      const renderPanel = () => {
        const q = currentQ();
        replayBtn.style.display = state.phase === 'feedback' ? 'inline-flex' : 'none';

        if (state.phase === 'question') {
          panelEl.innerHTML = `
            <div class="choice-stack">
              ${q.choices
                .map(
                  (c) => `
                    <button type="button" class="choice-btn" data-def-ans="${c.id}">
                      <span>${c.id}.</span>
                      <span>${c.label}</span>
                    </button>
                  `
                )
                .join('')}
            </div>
          `;
          panelEl.querySelectorAll('[data-def-ans]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const picked = btn.dataset.defAns;
              state.pickedId = picked;
              state.isCorrect = picked === q.answer;
              state.phase = 'feedback';
              state.animEpoch = performance.now();

              if (state.isCorrect) {
                sound.correct();
                state.correctInSet += 1;
                state.correctIdsInSet.push(q.id);
              } else {
                sound.wrong();
              }
              updatePlayerProgress({
                addDefenseIds: state.isCorrect ? [q.id] : [],
                counterDeltas: {
                  defenseAttempts: 1,
                  defenseCorrectTotal: state.isCorrect ? 1 : 0,
                },
              });
              renderAll();
            });
          });
          return;
        }

        if (state.phase === 'feedback') {
          const ansObj = q.choices.find((c) => c.id === q.answer);
          panelEl.innerHTML = `
            <div class="grade-row">
              <span class="grade-badge ${state.isCorrect ? 'grade-badge--circle' : 'grade-badge--cross'}">
                ${state.isCorrect ? '◎ せいかい！' : '× おしい！'}
              </span>
              <span style="font-size:0.76rem;font-weight:900;color:#15803d;">
                こたえ：${q.answer}. ${ansObj ? ansObj.label : ''}
              </span>
            </div>
            <p class="training-feedback-text">${q.explanation}</p>
            ${renderGlossaryLinksHTML(q.glossaryIds)}
            <button type="button" class="btn btn--primary btn--full" id="def-next-btn">
              ${state.index + 1 >= state.deck.length ? 'けっかを みる！' : 'つぎの もんだいへ'}
            </button>
          `;
          bindGlossaryLinks(panelEl);
          panelEl.querySelector('#def-next-btn').addEventListener('click', () => {
            sound.tap();
            if (state.index + 1 >= state.deck.length) {
              showSummary();
            } else {
              state.index += 1;
              state.phase = 'question';
              state.pickedId = null;
              state.animEpoch = performance.now();
              renderAll();
            }
          });
        }
      };

      const showSummary = () => {
        state.phase = 'summary';
        panelEl.style.display = 'none';
        replayBtn.style.display = 'none';

        if (!state.saved) {
          state.saved = true;
          renderHud();
        }

        if (state.correctInSet >= 4) sound.fanfare();
        else sound.correct();

        const p = getActivePlayer();
        const cleared = p.counters?.defenseCorrectIds?.length || 0;

        const overlay = document.createElement('div');
        overlay.className = 'game-overlay';
        overlay.innerHTML = `
          <div class="game-overlay__card">
            <div class="game-overlay__head">
              <span class="game-overlay__pill">しゅび ドリル けっか</span>
            </div>
            <p class="game-overlay__prompt">
              ${state.correctInSet >= 4 ? 'ばっちり カバー！ しゅびの リーダー だね！' : 'よく がんばったね！ うごきを イメージ しよう！'}
            </p>
            <div class="summary-stats-grid">
              <div class="summary-stat">
                <span class="summary-stat__label">このセット せいかい</span>
                <span class="summary-stat__val">${state.correctInSet} / ${state.deck.length}もん</span>
              </div>
              <div class="summary-stat">
                <span class="summary-stat__label">クリア ごうけい</span>
                <span class="summary-stat__val">${cleared} / ${DEFENSE_QUESTIONS.length}もん</span>
              </div>
            </div>
            <button type="button" class="btn btn--primary btn--full" id="def-again-btn">もう 1かい ちょうせん！</button>
            <button type="button" class="btn btn--secondary btn--full" id="def-back-btn">やきゅうのう へ もどる</button>
          </div>
        `;
        stageEl.appendChild(overlay);

        overlay.querySelector('#def-again-btn').addEventListener('click', () => {
          sound.tap();
          selectCategory(state.category);
        });
        overlay.querySelector('#def-back-btn').addEventListener('click', () => {
          sound.back();
          goBack();
        });
      };

      const renderAll = () => {
        renderCategories();
        renderHud();
        renderPrompt();
        renderPanel();
      };

      replayBtn.addEventListener('click', () => {
        sound.tap();
        state.animEpoch = performance.now();
      });

      canvasMgr = new CanvasManager(canvasEl);
      canvasMgr.startLoop((ctx, { width, height }) => {
        const q = currentQ();
        const animElapsed = (performance.now() - state.animEpoch) / 1000;
        drawDiagramFrame(ctx, {
          width,
          height,
          elapsed: animElapsed,
          animId: q.animId,
          teamColor,
          animate: state.phase === 'feedback',
        });
      });

      renderAll();
    },

    unmount() {
      if (canvasMgr) {
        canvasMgr.destroy();
        canvasMgr = null;
      }
    },
  };
}
