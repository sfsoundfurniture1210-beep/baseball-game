import { getActivePlayer, subscribe } from '../core/state.js';
import { sound } from '../core/audio.js';
import {
  GLOSSARY_CATEGORIES,
  GLOSSARY_TERMS,
} from '../data/glossaryData.js';
import { openGlossaryModal } from './glossaryModal.js';

export function createGlossaryScreen() {
  let unsubscribe = null;

  return {
    mount(container) {
      let activeCategory = 'all';

      const root = document.createElement('section');
      root.className = 'screen screen--scroll hub-stack';
      container.appendChild(root);

      const getCatLabel = (catId) =>
        GLOSSARY_CATEGORIES.find((c) => c.id === catId)?.label || '';

      const render = () => {
        const player = getActivePlayer();
        const readSet = new Set(player.counters?.glossaryReadIds || []);
        const filtered =
          activeCategory === 'all'
            ? GLOSSARY_TERMS
            : GLOSSARY_TERMS.filter((t) => t.category === activeCategory);

        root.innerHTML = `
          <div class="training-hud">
            <div class="training-hud__left">
              <span class="hud-pill hud-pill--blue">ことば ずかん</span>
              <span class="hud-pill hud-pill--gold">よんだよ！ ${readSet.size} / ${GLOSSARY_TERMS.length}ご</span>
            </div>
          </div>

          <div class="cat-scroll-row" role="tablist" aria-label="ずかん カテゴリ">
            ${GLOSSARY_CATEGORIES.map(
              (c) => `
                <button type="button" class="cat-pill ${activeCategory === c.id ? 'is-active' : ''}" data-gcat="${c.id}">
                  ${c.label}
                </button>
              `
            ).join('')}
          </div>

          <div class="glossary-grid">
            ${filtered
              .map((term) => {
                const isRead = readSet.has(term.id);
                return `
                  <button type="button" class="glossary-card ${isRead ? 'is-read' : ''}" data-term="${term.id}">
                    <div>
                      <div class="glossary-card__title">${term.title}</div>
                      <div class="glossary-card__cat">${getCatLabel(term.category)}</div>
                    </div>
                    ${
                      isRead
                        ? '<span class="glossary-read-badge">よんだよ！ ★</span>'
                        : '<span class="glossary-unread-badge">みてみる ›</span>'
                    }
                  </button>
                `;
              })
              .join('')}
          </div>
        `;

        root.querySelectorAll('[data-gcat]').forEach((btn) => {
          btn.addEventListener('click', () => {
            sound.switch();
            activeCategory = btn.dataset.gcat;
            render();
          });
        });

        root.querySelectorAll('[data-term]').forEach((card) => {
          card.addEventListener('click', () => {
            sound.tap();
            openGlossaryModal(card.dataset.term, {
              onClose: render,
            });
          });
        });
      };

      render();
      unsubscribe = subscribe(render);
    },

    unmount() {
      if (unsubscribe) {
        unsubscribe();
        unsubscribe = null;
      }
    },
  };
}
