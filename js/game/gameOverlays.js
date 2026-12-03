import { ZONE_CELLS, getCourseBucket } from '../data/gameScenarios.js';
import { sound } from '../core/audio.js';
import { CanvasManager } from '../engine/canvasManager.js';
import { drawChibiPlayer } from '../engine/characterRenderer.js';
import { renderGlossaryLinksHTML, bindGlossaryLinks } from '../drills/glossaryModal.js';

function shuffleList(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function renderMiniBasesSVG(runners = [false, false, false]) {
  const on1 = runners[0] ? '#facc15' : '#e2e8f0';
  const on2 = runners[1] ? '#facc15' : '#e2e8f0';
  const on3 = runners[2] ? '#facc15' : '#e2e8f0';
  return `
    <svg class="bases-mini" viewBox="0 0 40 34" aria-label="ランナー">
      <polygon points="20,3 27,10 20,17 13,10" fill="${on2}" stroke="#64748b" stroke-width="1.5" />
      <polygon points="30,13 37,20 30,27 23,20" fill="${on1}" stroke="#64748b" stroke-width="1.5" />
      <polygon points="10,13 17,20 10,27 3,20" fill="${on3}" stroke="#64748b" stroke-width="1.5" />
      <polygon points="20,24 24,28 20,32 16,28" fill="#ffffff" stroke="#94a3b8" stroke-width="1.2" />
    </svg>
  `;
}

export function renderScoreboardHTML(state) {
  const bDots = [0, 1, 2]
    .map((i) => `<span class="bso-dot ${i < state.balls ? 'is-b' : ''}"></span>`)
    .join('');
  const sDots = [0, 1]
    .map((i) => `<span class="bso-dot ${i < state.strikes ? 'is-s' : ''}"></span>`)
    .join('');
  const oDots = [0, 1]
    .map((i) => `<span class="bso-dot ${i < state.outs ? 'is-o' : ''}"></span>`)
    .join('');

  const halfLabel = state.half === 'top' ? 'おもて' : 'うら';
  const roleLabel = state.half === 'top' ? 'こうげき' : 'しゅび';

  return `
    <div class="scoreboard">
      <div class="scoreboard__inning">
        <span class="scoreboard__inning-text">${state.inning}かい ${halfLabel}</span>
        <span class="scoreboard__role-pill ${state.half === 'bottom' ? 'is-defense' : ''}">${roleLabel}</span>
      </div>
      <div class="scoreboard__score-box">
        <span class="scoreboard__team">あなた <span class="scoreboard__num">${state.playerScore}</span></span>
        <span style="color:var(--ink-soft);font-size:0.8rem;">-</span>
        <span class="scoreboard__team"><span class="scoreboard__num">${state.cpuScore}</span> CPU</span>
      </div>
      <div class="scoreboard__right">
        <div class="bso-lamp" aria-label="ボール ${state.balls} ストライク ${state.strikes} アウト ${state.outs}">
          <div class="bso-row"><span class="bso-label">B</span>${bDots}</div>
          <div class="bso-row"><span class="bso-label">S</span>${sDots}</div>
          <div class="bso-row"><span class="bso-label">O</span>${oDots}</div>
        </div>
        ${renderMiniBasesSVG(state.runners)}
      </div>
      ${
        state.hasKoedashiBuff
          ? `<div class="buff-pill">ナイス こえだし！ この だせき しゅび UP</div>`
          : ''
      }
    </div>
  `;
}

export function renderZoneGridHTML({
  selectedCellId = null,
  batterHand = 'right',
  interactive = true,
  pitchedCellId = null,
  guessCourse = null,
  historyPitches = null,
}) {
  const historyMap = new Map();
  if (Array.isArray(historyPitches)) {
    historyPitches.forEach((p, idx) => {
      const prev = historyMap.get(p.cellId) || [];
      prev.push({ num: idx + 1, isStrike: p.isStrike });
      historyMap.set(p.cellId, prev);
    });
  }

  return `
    <div class="zone-grid-5x5" role="${interactive ? 'grid' : 'img'}" aria-label="コース ゾーン">
      ${ZONE_CELLS.map((cell) => {
        const classes = ['zone-cell'];
        classes.push(cell.isStrike ? 'zone-cell--strike' : 'zone-cell--ball');
        if (cell.isCorner) classes.push('zone-cell--corner');
        if (selectedCellId === cell.id) classes.push('is-selected');

        const bucket = getCourseBucket(cell.col, batterHand);
        if (guessCourse && guessCourse !== 'take' && guessCourse === bucket) {
          classes.push('is-guess-band');
        }
        if (pitchedCellId === cell.id) {
          classes.push('zone-cell--pitched');
        }

        const hist = historyMap.get(cell.id);
        let content = '';
        if (pitchedCellId === cell.id) {
          content = '<span class="zone-cell__tag">★</span>';
        } else if (hist && hist.length > 0) {
          classes.push(hist[hist.length - 1].isStrike ? 'zone-cell--history' : 'zone-cell--history-ball');
          content = `<span class="zone-cell__tag">${hist.map((h) => h.num).join(',')}</span>`;
        } else if (selectedCellId === cell.id) {
          content = '<span class="zone-cell__tag">◎</span>';
        }

        if (!interactive) {
          return `<div class="${classes.join(' ')}">${content}</div>`;
        }
        return `
          <button type="button" class="${classes.join(' ')}" data-zone-cell="${cell.id}"
                  aria-label="コース ${cell.row + 1}-${cell.col + 1}">
            ${content}
          </button>
        `;
      }).join('')}
    </div>
  `;
}

export function showPrePitchOverlay(hostEl, { scenario, ctx, level, onComplete }) {
  const limitSec = level === 'easy' ? 6 : 4;
  let remaining = limitSec;
  let finished = false;

  const rawChoices = scenario.getChoices(ctx);
  const choices = scenario.fixedOrder ? rawChoices : shuffleList(rawChoices);
  const letters = ['A', 'B', 'C'];

  const overlay = document.createElement('div');
  overlay.className = 'game-overlay';
  overlay.innerHTML = `
    <div class="game-overlay__card">
      <div class="game-overlay__head">
        <span class="game-overlay__pill">1きゅうまえ こえだし チェック</span>
        <span class="game-overlay__timer-num" id="pre-timer-num">${limitSec}びょう</span>
      </div>
      <div class="timer-track"><div class="timer-fill" id="pre-timer-fill" style="width:100%;"></div></div>
      <p class="game-overlay__prompt">${scenario.prompt}</p>
      <div class="choice-stack" id="pre-choice-stack">
        ${choices
          .map(
            (c, idx) => `
              <button type="button" class="choice-btn" data-choice-idx="${idx}">
                <span>${letters[idx] || idx + 1}.</span>
                <span>${c.label}</span>
              </button>
            `
          )
          .join('')}
      </div>
      <div id="pre-feedback" style="display:none;"></div>
    </div>
  `;
  hostEl.appendChild(overlay);

  const timerNumEl = overlay.querySelector('#pre-timer-num');
  const timerFillEl = overlay.querySelector('#pre-timer-fill');
  const feedbackEl = overlay.querySelector('#pre-feedback');
  const buttons = overlay.querySelectorAll('[data-choice-idx]');

  let intervalId = null;
  let closeTimeoutId = null;

  const finish = (isCorrect, isTimeout = false) => {
    if (finished) return;
    finished = true;
    clearInterval(intervalId);

    buttons.forEach((btn, idx) => {
      btn.disabled = true;
      if (choices[idx].isCorrect) {
        btn.classList.add('choice-btn--correct');
      }
    });

    if (isCorrect) {
      sound.correct();
    } else {
      sound.wrong();
    }

    feedbackEl.style.display = 'block';
    feedbackEl.innerHTML = `
      <div class="game-overlay__hint" style="background:${isCorrect ? '#dcfce7' : '#fef2f2'};border-color:${isCorrect ? '#22c55e' : '#fca5a5'};color:${isCorrect ? '#14532d' : '#7f1d1d'};">
        <div style="font-size:0.92rem;margin-bottom:3px;">
          ${isCorrect ? 'ナイス こえだし！ しゅびりょく UP！' : isTimeout ? 'じかんぎれ！ つぎは こえを だそう！' : 'おしい！'}
        </div>
        <div style="font-weight:700;">${scenario.explanation}</div>
      </div>
      <button type="button" class="btn btn--primary btn--sm btn--full" id="pre-next-btn" style="margin-top:8px;">
        つぎへ
      </button>
    `;

    const closeNow = () => {
      clearTimeout(closeTimeoutId);
      overlay.remove();
      onComplete({ isCorrect, scenarioId: scenario.id });
    };

    feedbackEl.querySelector('#pre-next-btn').addEventListener('click', () => {
      sound.tap();
      closeNow();
    });
    closeTimeoutId = window.setTimeout(closeNow, 2600);
  };

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.choiceIdx);
      const picked = choices[idx];
      if (!picked.isCorrect) {
        btn.classList.add('choice-btn--wrong');
      }
      finish(picked.isCorrect, false);
    });
  });

  const startedAt = performance.now();
  intervalId = window.setInterval(() => {
    const elapsed = (performance.now() - startedAt) / 1000;
    remaining = Math.max(0, limitSec - elapsed);
    const pct = Math.max(0, (remaining / limitSec) * 100);
    if (timerNumEl) timerNumEl.textContent = `${Math.ceil(remaining)}びょう`;
    if (timerFillEl) timerFillEl.style.width = `${pct}%`;
    if (remaining <= 0) {
      finish(false, true);
    }
  }, 80);

  return () => {
    clearInterval(intervalId);
    clearTimeout(closeTimeoutId);
    overlay.remove();
  };
}

export function showDecisionOverlay(
  hostEl,
  { scenario, level, coachSignal = null, onChoose, onContinue }
) {
  const limitSec = level === 'easy' ? 6 : 4;
  let remaining = limitSec;
  let chosen = false;

  const dynamic =
    scenario.hasCoachSignal && typeof scenario.getDynamic === 'function'
      ? scenario.getDynamic(coachSignal)
      : { explanation: scenario.explanation, choices: scenario.choices };

  const choices = scenario.fixedOrder
    ? dynamic.choices
    : shuffleList(dynamic.choices);
  const letters = ['A', 'B', 'C'];

  const overlay = document.createElement('div');
  overlay.className = 'game-overlay';
  overlay.innerHTML = `
    <div class="game-overlay__card" id="decision-card">
      <div class="game-overlay__head">
        <span class="game-overlay__pill game-overlay__pill--blue">やきゅうのう タイム！</span>
        <span class="game-overlay__timer-num" id="dec-timer-num">${limitSec}びょう</span>
      </div>
      <div class="timer-track"><div class="timer-fill" id="dec-timer-fill" style="width:100%;"></div></div>
      <p class="game-overlay__prompt">${scenario.prompt}</p>
      ${
        level === 'easy' && scenario.hint
          ? `<div class="game-overlay__hint">ヒント：${scenario.hint}</div>`
          : ''
      }
      ${
        scenario.hasCoachSignal
          ? `<div style="display:flex;align-items:center;gap:10px;padding:6px 10px;border-radius:14px;background:#ecfdf5;border:2px solid #34d399;">
              <canvas id="dec-coach-canvas" style="width:92px;height:84px;flex:0 0 auto;border-radius:10px;background:#3bb952;"></canvas>
              <div style="font-size:0.82rem;font-weight:900;color:#065f46;line-height:1.35;">
                3るい コーチャーの<br/>うごきを みよう！
              </div>
            </div>`
          : ''
      }
      <div class="choice-stack" id="dec-choice-stack">
        ${choices
          .map(
            (c, idx) => `
              <button type="button" class="choice-btn" data-dec-idx="${idx}">
                <span>${letters[idx] || idx + 1}.</span>
                <span>${c.label}</span>
              </button>
            `
          )
          .join('')}
      </div>
    </div>
  `;
  hostEl.appendChild(overlay);

  const timerNumEl = overlay.querySelector('#dec-timer-num');
  const timerFillEl = overlay.querySelector('#dec-timer-fill');
  const coachCanvasEl = overlay.querySelector('#dec-coach-canvas');
  let coachMgr = null;
  if (coachCanvasEl) {
    coachMgr = new CanvasManager(coachCanvasEl);
    coachMgr.startLoop((ctx, { width, height, elapsed }) => {
      ctx.fillStyle = '#3bb952';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#e7b97c';
      ctx.fillRect(0, height * 0.78, width, height * 0.22);
      drawChibiPlayer(ctx, width * 0.5, height * 0.88, {
        scale: 0.72,
        role: 'fielder',
        pose: coachSignal === 'wave' ? 'coachWave' : 'coachStop',
        time: elapsed,
      });
    });
  }
  let intervalId = null;

  const pickChoice = (choice, isTimeout = false) => {
    if (chosen) return;
    chosen = true;
    clearInterval(intervalId);
    if (coachMgr) {
      coachMgr.destroy();
      coachMgr = null;
    }

    if (choice.isCorrect) {
      sound.correct();
    } else {
      sound.wrong();
    }

    // Hide overlay while top-down play animation runs, then show explanation card
    overlay.style.display = 'none';

    const showResultCard = () => {
      overlay.style.display = 'flex';
      const glossaryHtml = renderGlossaryLinksHTML(scenario.glossaryIds);

      overlay.innerHTML = `
        <div class="game-overlay__card">
          <div class="game-overlay__head">
            <span class="game-overlay__pill" style="background:${choice.isCorrect ? '#dcfce7' : '#fee2e2'};color:${choice.isCorrect ? '#15803d' : '#b91c1c'};">
              ${choice.isCorrect ? 'ナイス はんだん！' : isTimeout ? 'じかんぎれ！' : 'おしい！'}
            </span>
          </div>
          <p class="game-overlay__prompt">${choice.outcome.headline}</p>
          <div class="game-overlay__hint">${dynamic.explanation}</div>
          ${glossaryHtml}
          <button type="button" class="btn btn--primary btn--full" id="dec-continue-btn">
            しあいを つづける
          </button>
        </div>
      `;

      bindGlossaryLinks(overlay);
      overlay.querySelector('#dec-continue-btn').addEventListener('click', () => {
        sound.tap();
        overlay.remove();
        onContinue({ isCorrect: choice.isCorrect, scenarioId: scenario.id });
      });
    };

    onChoose({ choice, isTimeout, showResultCard });
  };

  overlay.querySelectorAll('[data-dec-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.decIdx);
      pickChoice(choices[idx], false);
    });
  });

  const startedAt = performance.now();
  intervalId = window.setInterval(() => {
    const elapsed = (performance.now() - startedAt) / 1000;
    remaining = Math.max(0, limitSec - elapsed);
    const pct = Math.max(0, (remaining / limitSec) * 100);
    if (timerNumEl) timerNumEl.textContent = `${Math.ceil(remaining)}びょう`;
    if (timerFillEl) timerFillEl.style.width = `${pct}%`;
    if (remaining <= 0) {
      // On timeout, pick the first wrong choice (or last choice) to demonstrate consequence
      const fallback = choices.find((c) => !c.isCorrect) || choices[0];
      pickChoice(fallback, true);
    }
  }, 80);

  return () => {
    clearInterval(intervalId);
    if (coachMgr) {
      coachMgr.destroy();
      coachMgr = null;
    }
    overlay.remove();
  };
}
