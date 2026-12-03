import {
  getActivePlayer,
  getTeamColor,
  updatePlayerProgress,
} from '../core/state.js';
import { goBack } from '../core/router.js';
import { sound } from '../core/audio.js';
import { CanvasManager } from '../engine/canvasManager.js';
import { RULE_QUESTIONS } from '../data/ruleQuestions.js';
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

function pickRuleSet(mode, player) {
  const level = player.level || 'easy';
  const solved = new Set(player.counters?.ruleCorrectIds || []);
  let pool =
    mode === 'level' && level === 'easy'
      ? RULE_QUESTIONS.filter((q) => q.level === 'easy')
      : RULE_QUESTIONS;

  const unsolved = shuffle(pool.filter((q) => !solved.has(q.id)));
  const already = shuffle(pool.filter((q) => solved.has(q.id)));
  return [...unsolved, ...already].slice(0, 5);
}

export function createRuleDrillScreen() {
  let canvasMgr = null;

  return {
    mount(container) {
      const player = getActivePlayer();
      const teamColor = getTeamColor(player.teamColorId);

      const state = {
        mode: 'level', // 'level' | 'all'
        deck: pickRuleSet('level', player),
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
        <div class="training-hud" id="rule-hud"></div>
        <div class="scene-card" id="rule-prompt"></div>
        <div class="drill-stage" id="rule-stage">
          <canvas id="rule-canvas"></canvas>
          <button type="button" class="drill-replay-btn" id="rule-replay-btn" style="display:none;">
            もういちど みる
          </button>
        </div>
        <div class="drill-panel" id="rule-panel"></div>
      `;
      container.appendChild(root);

      const hudEl = root.querySelector('#rule-hud');
      const promptEl = root.querySelector('#rule-prompt');
      const stageEl = root.querySelector('#rule-stage');
      const canvasEl = root.querySelector('#rule-canvas');
      const replayBtn = root.querySelector('#rule-replay-btn');
      const panelEl = root.querySelector('#rule-panel');

      const currentQ = () => state.deck[state.index] || state.deck[0];

      const startSet = (mode) => {
        const p = getActivePlayer();
        stageEl.querySelectorAll('.game-overlay').forEach((el) => el.remove());
        panelEl.style.display = '';
        state.mode = mode;
        state.deck = pickRuleSet(mode, p);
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

      const renderHud = () => {
        const p = getActivePlayer();
        const cleared = p.counters?.ruleCorrectIds?.length || 0;
        hudEl.innerHTML = `
          <div class="training-hud__left">
            <span class="hud-pill hud-pill--blue">${state.index + 1} / ${state.deck.length}もん</span>
            <span class="hud-pill hud-pill--gold">クリア ${cleared}/${RULE_QUESTIONS.length}</span>
          </div>
          <div class="training-hud__right">
            <button type="button" class="hud-toggle-btn ${state.mode === 'level' ? 'is-active' : ''}" data-rmode="level">
              ${p.level === 'easy' ? 'かんたん' : 'チャレンジ'}
            </button>
            <button type="button" class="hud-toggle-btn ${state.mode === 'all' ? 'is-active' : ''}" data-rmode="all">
              ぜんぶ15
            </button>
          </div>
        `;
        hudEl.querySelectorAll('[data-rmode]').forEach((b) => {
          b.addEventListener('click', () => {
            sound.switch();
            startSet(b.dataset.rmode);
          });
        });
      };

      const renderPrompt = () => {
        const q = currentQ();
        promptEl.innerHTML = `
          <span style="display:inline-block;padding:1px 8px;border-radius:999px;background:#dcfce7;color:#15803d;font-size:0.72rem;font-weight:900;margin-right:6px;">
            ${q.id.replace('R_', '')}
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
                    <button type="button" class="choice-btn" data-rule-ans="${c.id}">
                      <span>${c.id}.</span>
                      <span>${c.label}</span>
                    </button>
                  `
                )
                .join('')}
            </div>
          `;
          panelEl.querySelectorAll('[data-rule-ans]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const picked = btn.dataset.ruleAns;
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
                addRuleIds: state.isCorrect ? [q.id] : [],
                counterDeltas: {
                  ruleAttempts: 1,
                  ruleCorrectTotal: state.isCorrect ? 1 : 0,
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
            <button type="button" class="btn btn--primary btn--full" id="rule-next-btn">
              ${state.index + 1 >= state.deck.length ? 'けっかを みる！' : 'つぎの もんだいへ'}
            </button>
          `;
          bindGlossaryLinks(panelEl);
          panelEl.querySelector('#rule-next-btn').addEventListener('click', () => {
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
        const cleared = p.counters?.ruleCorrectIds?.length || 0;

        const overlay = document.createElement('div');
        overlay.className = 'game-overlay';
        overlay.innerHTML = `
          <div class="game-overlay__card">
            <div class="game-overlay__head">
              <span class="game-overlay__pill">ルール ドリル けっか</span>
            </div>
            <p class="game-overlay__prompt">
              ${state.correctInSet >= 4 ? 'すごい！ ルール はかせ に ちかづいたよ！' : 'ナイス チャレンジ！ アニメを みて おぼえよう！'}
            </p>
            <div class="summary-stats-grid">
              <div class="summary-stat">
                <span class="summary-stat__label">このセット せいかい</span>
                <span class="summary-stat__val">${state.correctInSet} / ${state.deck.length}もん</span>
              </div>
              <div class="summary-stat">
                <span class="summary-stat__label">クリア ごうけい</span>
                <span class="summary-stat__val">${cleared} / ${RULE_QUESTIONS.length}もん</span>
              </div>
            </div>
            <button type="button" class="btn btn--primary btn--full" id="rule-again-btn">もう 5もん ちょうせん！</button>
            <button type="button" class="btn btn--secondary btn--full" id="rule-back-btn">やきゅうのう へ もどる</button>
          </div>
        `;
        stageEl.appendChild(overlay);

        overlay.querySelector('#rule-again-btn').addEventListener('click', () => {
          sound.tap();
          startSet(state.mode);
        });
        overlay.querySelector('#rule-back-btn').addEventListener('click', () => {
          sound.back();
          goBack();
        });
      };

      const renderAll = () => {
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
