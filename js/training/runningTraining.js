import {
  getActivePlayer,
  getTeamColor,
  updatePlayerProgress,
} from '../core/state.js';
import { goBack } from '../core/router.js';
import { sound } from '../core/audio.js';
import { CanvasManager } from '../engine/canvasManager.js';
import { drawTopDownField, getTopDownMetrics } from '../engine/fieldRenderer.js';
import {
  drawChibiPlayer,
  drawManagerSign,
} from '../engine/characterRenderer.js';
import { RUNNING_SCENARIOS } from '../data/trainingScenarios.js';
import { notifyNewBadges } from '../game/baseballLogic.js';
import { renderGlossaryLinksHTML, bindGlossaryLinks } from '../drills/glossaryModal.js';

export function createRunningTrainingScreen() {
  let canvasMgr = null;
  let unmounted = false;
  let timerIntervalId = null;
  const timers = new Set();

  const setTimer = (fn, ms) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      if (!unmounted) fn();
    }, ms);
    timers.add(id);
    return id;
  };

  const clearAllTimers = () => {
    if (timerIntervalId !== null) {
      clearInterval(timerIntervalId);
      timerIntervalId = null;
    }
    for (const id of timers) clearTimeout(id);
    timers.clear();
  };

  return {
    mount(container) {
      unmounted = false;
      const player = getActivePlayer();
      const level = player.level || 'easy';
      const teamColor = getTeamColor(player.teamColorId);
      const limitSec = level === 'easy' ? 6 : 3.5;

      const state = {
        index: 0,
        correctCount: 0,
        phase: 'question', // 'sign_memo' | 'sign_play' | 'question' | 'feedback' | 'summary'
        remainingSec: limitSec,
        pickedChoiceId: null,
        isCorrect: false,
        isTimeout: false,
        animElapsed: 0,
        signStepIdx: 0,
        signPulse: 0,
        saved: false,
      };

      const root = document.createElement('section');
      root.className = 'training-screen';
      root.innerHTML = `
        <div class="training-hud" id="run-hud"></div>
        <div class="scene-card" id="run-scene"></div>
        <div class="training-stage" id="run-stage">
          <canvas id="run-canvas"></canvas>
          <div class="stage-banner" id="run-banner" style="display:none;"></div>
        </div>
        <div class="training-panel" id="run-panel"></div>
      `;
      container.appendChild(root);

      const hudEl = root.querySelector('#run-hud');
      const sceneEl = root.querySelector('#run-scene');
      const stageEl = root.querySelector('#run-stage');
      const canvasEl = root.querySelector('#run-canvas');
      const bannerEl = root.querySelector('#run-banner');
      const panelEl = root.querySelector('#run-panel');

      const currentQ = () => RUNNING_SCENARIOS[state.index] || RUNNING_SCENARIOS[0];

      const setBanner = (text = '', tone = '') => {
        if (!text) {
          bannerEl.style.display = 'none';
          return;
        }
        bannerEl.style.display = 'block';
        bannerEl.className = `stage-banner${tone ? ` stage-banner--${tone}` : ''}`;
        bannerEl.textContent = text;
      };

      const stopCountdown = () => {
        if (timerIntervalId !== null) {
          clearInterval(timerIntervalId);
          timerIntervalId = null;
        }
      };

      const startCountdown = () => {
        stopCountdown();
        state.remainingSec = limitSec;
        const started = performance.now();
        timerIntervalId = window.setInterval(() => {
          if (unmounted || state.phase !== 'question') {
            stopCountdown();
            return;
          }
          const el = (performance.now() - started) / 1000;
          state.remainingSec = Math.max(0, limitSec - el);
          const numEl = panelEl.querySelector('#run-timer-num');
          const fillEl = panelEl.querySelector('#run-timer-fill');
          if (numEl) numEl.textContent = `${state.remainingSec.toFixed(1)}びょう`;
          if (fillEl) fillEl.style.width = `${Math.max(0, (state.remainingSec / limitSec) * 100)}%`;
          if (state.remainingSec <= 0) {
            stopCountdown();
            handleAnswer(null, true);
          }
        }, 70);
      };

      const playManagerSequence = () => {
        clearAllTimers();
        const q = currentQ();
        state.phase = 'sign_play';
        state.signStepIdx = 0;
        state.signPulse = 0;
        setBanner('かんとくの サインを よく みよう！', 'blue');
        renderPanel();

        const stepDurMs = 900;
        q.sequence.forEach((_, idx) => {
          setTimer(() => {
            state.signStepIdx = idx;
            state.signPulse = 0;
            sound.tap();
          }, idx * stepDurMs);
        });

        setTimer(() => {
          setBanner('さあ、どの さくせん だった？', 'gold');
          state.phase = 'question';
          renderPanel();
          startCountdown();
        }, q.sequence.length * stepDurMs + 250);
      };

      const startQuestion = () => {
        clearAllTimers();
        const q = currentQ();
        state.pickedChoiceId = null;
        state.isCorrect = false;
        state.isTimeout = false;
        state.animElapsed = 0;
        setBanner('');

        if (q.part === 'C') {
          state.phase = 'sign_memo';
          renderAll();
        } else {
          state.phase = 'question';
          renderAll();
          startCountdown();
        }
      };

      const handleAnswer = (choice, isTimeout = false) => {
        if (state.phase !== 'question') return;
        stopCountdown();
        const q = currentQ();
        state.phase = 'feedback';
        state.animElapsed = 0;
        state.isTimeout = isTimeout;
        state.pickedChoiceId = choice ? choice.id : null;
        state.isCorrect = Boolean(choice && choice.isCorrect);

        if (state.isCorrect) {
          state.correctCount += 1;
          sound.correct();
          setBanner('ナイス はんだん！', 'good');
        } else {
          sound.wrong();
          setBanner(isTimeout ? 'じかんぎれ！' : 'おしい！', 'alert');
        }
        renderHud();
        renderPanel();
      };

      const renderHud = () => {
        const q = currentQ();
        const partLabel =
          q.part === 'A'
            ? 'じょうきょう はんだん'
            : q.part === 'B'
            ? '3るい コーチャー'
            : 'サイン プレー';
        hudEl.innerHTML = `
          <div class="training-hud__left">
            <span class="hud-pill hud-pill--blue">${state.index + 1} / ${RUNNING_SCENARIOS.length}もん</span>
            <span class="hud-pill">${partLabel}</span>
          </div>
          <div class="training-hud__right">
            <span class="hud-pill hud-pill--gold">せいかい ${state.correctCount}もん</span>
          </div>
        `;
      };

      const renderScene = () => {
        const q = currentQ();
        sceneEl.innerHTML = `
          <span style="display:inline-block;padding:1px 8px;border-radius:999px;background:#ffedd5;color:#c2410c;font-size:0.72rem;font-weight:900;margin-right:6px;">
            ${q.id}
          </span>
          <span>${q.prompt}</span>
        `;
      };

      const renderPanel = () => {
        const q = currentQ();

        if (state.phase === 'sign_memo') {
          panelEl.innerHTML = `
            <div class="sign-card">
              <div style="font-size:0.84rem;font-weight:900;color:#92400e;">
                サインひょうを おぼえよう！
              </div>
              <div class="sign-card__grid">
                ${q.signTable
                  .map(
                    (s) => `
                      <div class="sign-item">
                        <span class="sign-item__part">${s.part}</span>
                        <span class="sign-item__action">${s.action}</span>
                      </div>
                    `
                  )
                  .join('')}
              </div>
              ${
                q.keyRule
                  ? `<div style="font-size:0.8rem;font-weight:900;color:#b91c1c;text-align:center;">
                      ★ ${q.keyRule}
                    </div>`
                  : ''
              }
            </div>
            <button type="button" class="btn btn--primary btn--full" id="run-sign-go-btn">
              おぼえた！ サインを みる！
            </button>
          `;
          panelEl.querySelector('#run-sign-go-btn').addEventListener('click', () => {
            sound.tap();
            playManagerSequence();
          });
          return;
        }

        if (state.phase === 'sign_play') {
          panelEl.innerHTML = `
            <div style="text-align:center;padding:14px;font-weight:900;color:var(--team-dark);">
              かんとくの ての うごきを よく みてね！
            </div>
          `;
          return;
        }

        if (state.phase === 'question') {
          const letters = ['A', 'B', 'C'];
          panelEl.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <span style="font-size:0.76rem;font-weight:900;color:var(--ink-soft);">はやく こたえよう！</span>
              <span class="game-overlay__timer-num" id="run-timer-num">${state.remainingSec.toFixed(1)}びょう</span>
            </div>
            <div class="timer-track">
              <div class="timer-fill" id="run-timer-fill" style="width:${(state.remainingSec / limitSec) * 100}%;"></div>
            </div>
            <div class="choice-stack">
              ${q.choices
                .map(
                  (c, idx) => `
                    <button type="button" class="choice-btn" data-run-choice="${c.id}">
                      <span>${letters[idx]}.</span>
                      <span>${c.label}</span>
                    </button>
                  `
                )
                .join('')}
            </div>
          `;
          panelEl.querySelectorAll('[data-run-choice]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const found = q.choices.find((c) => c.id === btn.dataset.runChoice);
              handleAnswer(found, false);
            });
          });
          return;
        }

        if (state.phase === 'feedback') {
          const glossaryHtml = renderGlossaryLinksHTML(q.glossaryIds);
          const correctChoice = q.choices.find((c) => c.isCorrect);

          panelEl.innerHTML = `
            <div class="grade-row">
              <span class="grade-badge ${state.isCorrect ? 'grade-badge--circle' : 'grade-badge--cross'}">
                ${state.isCorrect ? '◎ せいかい！' : state.isTimeout ? 'じかんぎれ！' : '× おしい！'}
              </span>
              <span style="font-size:0.76rem;font-weight:900;color:#15803d;">
                こたえ：${correctChoice ? correctChoice.label : ''}
              </span>
            </div>
            <p class="training-feedback-text">${q.explanation}</p>
            ${glossaryHtml}
            <button type="button" class="btn btn--primary btn--full" id="run-next-btn">
              ${state.index + 1 >= RUNNING_SCENARIOS.length ? 'けっかを みる！' : 'つぎの もんだいへ'}
            </button>
          `;
          bindGlossaryLinks(panelEl);
          panelEl.querySelector('#run-next-btn').addEventListener('click', () => {
            sound.tap();
            if (state.index + 1 >= RUNNING_SCENARIOS.length) {
              showSummary();
            } else {
              state.index += 1;
              startQuestion();
            }
          });
        }
      };

      const showSummary = () => {
        state.phase = 'summary';
        stopCountdown();
        panelEl.style.display = 'none';
        setBanner('');

        if (!state.saved) {
          state.saved = true;
          const { newlyUnlockedBadges } = updatePlayerProgress({
            skillDeltas: {
              running: state.correctCount >= 8 ? 10 : state.correctCount >= 5 ? 6 : 3,
            },
            counterDeltas: {
              runningPlays: 1,
              runningCorrectTotal: state.correctCount,
            },
            highScores: {
              runningHighScore: state.correctCount,
            },
          });
          notifyNewBadges(newlyUnlockedBadges);
        }

        if (state.correctCount >= 8) sound.fanfare();
        else sound.correct();

        const overlay = document.createElement('div');
        overlay.className = 'game-overlay';
        overlay.innerHTML = `
          <div class="game-overlay__card">
            <div class="game-overlay__head">
              <span class="game-overlay__pill">そうるい とっくん けっか</span>
            </div>
            <p class="game-overlay__prompt">
              ${state.correctCount >= 8 ? 'スピード スター！ コーチャーも サインも ばっちり！' : 'ナイス ラン！ もんだいの うごきを イメージ しよう！'}
            </p>
            <div class="summary-stats-grid">
              <div class="summary-stat">
                <span class="summary-stat__label">せいかい すう</span>
                <span class="summary-stat__val">${state.correctCount} / ${RUNNING_SCENARIOS.length}もん</span>
              </div>
              <div class="summary-stat">
                <span class="summary-stat__label">せいとうりつ</span>
                <span class="summary-stat__val">${Math.round((state.correctCount / RUNNING_SCENARIOS.length) * 100)}%</span>
              </div>
            </div>
            <button type="button" class="btn btn--primary btn--full" id="run-again-btn">もう 1かい とっくん！</button>
            <button type="button" class="btn btn--secondary btn--full" id="run-back-btn">とっくん めにゅー へ</button>
          </div>
        `;
        stageEl.appendChild(overlay);
        overlay.querySelector('#run-again-btn').addEventListener('click', () => {
          sound.tap();
          overlay.remove();
          panelEl.style.display = '';
          state.index = 0;
          state.correctCount = 0;
          state.saved = false;
          startQuestion();
        });
        overlay.querySelector('#run-back-btn').addEventListener('click', () => {
          sound.back();
          goBack();
        });
      };

      const renderAll = () => {
        renderHud();
        renderScene();
        renderPanel();
      };

      const lerp = (a, b, t) => ({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
      });

      canvasMgr = new CanvasManager(canvasEl);
      canvasMgr.startLoop((ctx, { width, height, dt, elapsed }) => {
        const q = currentQ();
        state.animElapsed += dt;

        if (q.part === 'B') {
          // Draw 3rd base coach zoomed scene
          ctx.fillStyle = '#3bb952';
          ctx.fillRect(0, 0, width, height);
          ctx.fillStyle = '#e7b97c';
          ctx.fillRect(0, height * 0.66, width, height * 0.34);

          // 3rd base square
          ctx.save();
          ctx.translate(width * 0.72, height * 0.74);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-10, -10, 20, 20);
          ctx.restore();

          drawChibiPlayer(ctx, width * 0.44, height * 0.84, {
            scale: Math.min(1.45, Math.max(1.05, height / 165)),
            teamColor,
            role: 'fielder',
            pose: q.coachPose,
            time: elapsed,
          });
          return;
        }

        if (q.part === 'C') {
          // Manager sign scene
          const grad = ctx.createLinearGradient(0, 0, 0, height);
          grad.addColorStop(0, '#93c5fd');
          grad.addColorStop(0.55, '#dbeafe');
          grad.addColorStop(0.56, '#4cc45d');
          grad.addColorStop(1, '#2f9e44');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, width, height);

          ctx.fillStyle = '#d39a55';
          ctx.fillRect(0, height * 0.76, width, height * 0.24);

          let touchTarget = null;
          if (state.phase === 'sign_play') {
            state.signPulse = (state.signPulse + dt * 1.6) % 1;
            touchTarget = q.sequence[state.signStepIdx] || null;
          }
          drawManagerSign(ctx, width * 0.5, height * 0.86, {
            scale: Math.min(1.38, Math.max(0.95, height / 175)),
            teamColor,
            touchTarget,
            pulse: state.signPulse,
            time: elapsed,
          });
          return;
        }

        // Part A: Top-down field with dynamic runners & ball
        const m = getTopDownMetrics(width, height);
        const p = Math.min(1, (state.animElapsed % 2.4) / 1.5);
        const isFeedback = state.phase === 'feedback';

        const runners = [];
        let ball = null;
        const arrows = [];
        let highlightBases = [];

        if (q.animSpec === 'all_go') {
          ball = lerp(m.home, m.fielders[8], isFeedback ? Math.min(1, p * 1.2) : p * 0.5);
          const t = isFeedback ? p : 0.15;
          runners.push({ ...lerp(m.first, m.second, t), label: '1' });
          runners.push({ ...lerp(m.second, m.third, t), label: '2' });
          highlightBases = ['second', 'third'];
          if (isFeedback) {
            arrows.push({ from: m.first, to: m.second, color: '#fde047' });
            arrows.push({ from: m.second, to: m.third, color: '#fde047' });
          }
        } else if (q.animSpec === 'halfway') {
          ball = lerp(m.home, m.fielders[9], p);
          const mid = lerp(m.first, m.second, 0.48);
          runners.push({ ...(isFeedback ? mid : lerp(m.first, mid, p * 0.5)), label: '1' });
          if (isFeedback) arrows.push({ from: m.first, to: mid, color: '#fde047' });
          highlightBases = ['first', 'second'];
        } else if (q.animSpec === 'liner_back') {
          ball = lerp(m.home, m.mound, Math.min(1, p * 1.3));
          const lead = lerp(m.second, m.third, 0.28);
          runners.push({
            ...(isFeedback ? lerp(lead, m.second, Math.min(1, p * 1.4)) : lead),
            label: '2',
          });
          if (isFeedback) arrows.push({ from: lead, to: m.second, color: '#fde047' });
          highlightBases = ['second'];
        } else if (q.animSpec === 'touch_up') {
          const catchP = Math.min(1, p * 1.6);
          ball =
            p < 0.55
              ? lerp(m.home, m.fielders[8], catchP)
              : lerp(m.fielders[8], m.home, (p - 0.55) / 0.45);
          const runT = isFeedback && p >= 0.5 ? (p - 0.5) / 0.5 : 0;
          runners.push({ ...lerp(m.third, m.home, runT), label: '3' });
          if (isFeedback) arrows.push({ from: m.third, to: m.home, color: '#fde047' });
          highlightBases = ['third', 'home'];
        } else if (q.animSpec === 'hold_2b') {
          ball =
            p < 0.5
              ? lerp(m.home, m.fielders[5], p * 2)
              : lerp(m.fielders[5], m.first, (p - 0.5) * 2);
          runners.push({ x: m.second.x, y: m.second.y, label: '2' });
          if (isFeedback) arrows.push({ from: m.fielders[5], to: m.first, color: '#38bdf8' });
          highlightBases = ['second'];
        }

        drawTopDownField(ctx, width, height, {
          teamColor,
          runners,
          ball,
          arrows,
          highlightBases,
          time: elapsed,
        });
      });

      startQuestion();
    },

    unmount() {
      unmounted = true;
      clearAllTimers();
      if (canvasMgr) {
        canvasMgr.destroy();
        canvasMgr = null;
      }
    },
  };
}
