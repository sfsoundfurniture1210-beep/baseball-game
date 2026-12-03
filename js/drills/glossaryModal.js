import {
  getActivePlayer,
  getTeamColor,
  updatePlayerProgress,
} from '../core/state.js';
import { sound } from '../core/audio.js';
import { openModal, closeModal } from '../ui/modal.js';
import { CanvasManager } from '../engine/canvasManager.js';
import { getGlossaryTerm, getGlossaryLabel } from '../data/glossaryData.js';
import { drawDiagramFrame } from './diagramAnimator.js';

export function openGlossaryModal(termId, { onClose = null } = {}) {
  const term = getGlossaryTerm(termId);
  if (!term) return;

  updatePlayerProgress({ addGlossaryIds: [term.id] });

  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
      <span class="glossary-read-badge">よんだよ！ ★</span>
      <button type="button" class="btn btn--secondary btn--sm" id="glossary-replay-btn">
        もういちど みる
      </button>
    </div>
    <div class="preview-canvas-wrap" style="height:220px;">
      <canvas id="glossary-modal-canvas"></canvas>
    </div>
    <p class="preview-note" style="margin-bottom:14px;">${term.desc}</p>
    <button type="button" class="btn btn--primary btn--full" id="glossary-close-btn">
      とじる（もどる）
    </button>
  `;

  let canvasMgr = null;
  let animEpoch = performance.now();

  openModal({
    title: `📖 ${term.title}`,
    content: wrap,
    onClose: () => {
      if (canvasMgr) {
        canvasMgr.destroy();
        canvasMgr = null;
      }
      if (typeof onClose === 'function') onClose();
    },
  });

  wrap.querySelector('#glossary-replay-btn').addEventListener('click', () => {
    sound.tap();
    animEpoch = performance.now();
  });

  wrap.querySelector('#glossary-close-btn').addEventListener('click', () => {
    sound.back();
    closeModal();
  });

  const canvasEl = wrap.querySelector('#glossary-modal-canvas');
  canvasMgr = new CanvasManager(canvasEl);
  canvasMgr.startLoop((ctx, { width, height }) => {
    const team = getTeamColor(getActivePlayer().teamColorId);
    const localElapsed = (performance.now() - animEpoch) / 1000;
    drawDiagramFrame(ctx, {
      width,
      height,
      elapsed: localElapsed,
      animId: term.animId,
      teamColor: team,
      animate: true,
    });
  });
}

export function renderGlossaryLinksHTML(glossaryIds = []) {
  if (!Array.isArray(glossaryIds) || glossaryIds.length === 0) return '';
  const unique = Array.from(new Set(glossaryIds));
  return `
    <div class="glossary-chip-row">
      ${unique
        .map((id) => {
          const label = getGlossaryLabel(id);
          return `
            <button type="button" class="glossary-link-btn" data-glossary-id="${id}">
              <span>📖</span>
              <span>${label}を ずかんで みる</span>
            </button>
          `;
        })
        .join('')}
    </div>
  `;
}

export function bindGlossaryLinks(containerEl) {
  if (!containerEl) return;
  containerEl.querySelectorAll('[data-glossary-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.tap();
      openGlossaryModal(btn.dataset.glossaryId);
    });
  });
}
