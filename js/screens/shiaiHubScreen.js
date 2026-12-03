import { getLevelConfig, subscribe } from '../core/state.js';
import { navigate } from '../core/router.js';
import { sound } from '../core/audio.js';
import { renderCoachBubbleHTML } from '../ui/coachBubble.js';
import { iconShiai } from '../ui/svgIcons.js';

export function createShiaiHubScreen() {
  let unsubscribe = null;

  return {
    mount(container) {
      const root = document.createElement('section');
      root.className = 'screen screen--scroll hub-stack';

      const render = () => {
        const lvl = getLevelConfig();
        const coachText =
          lvl.id === 'easy'
            ? 'かんたん モード！ ストライクゾーン が ひかるから ボールを よく みて うってみよう！'
            : 'チャレンジ モード！ はやい たまや へんかきゅう、しゅびの はんだんタイム に ちょうせん だ！';

        root.innerHTML = `
          ${renderCoachBubbleHTML({ text: coachText })}
          <div class="hub-list">
            <button type="button" class="submode-card" data-mode="cpu">
              <div class="submode-card__icon" style="background:linear-gradient(135deg,#ff6b4a,#ef4444);">
                ${iconShiai()}
              </div>
              <div class="submode-card__body">
                <div class="submode-card__top">
                  <span class="submode-card__title">3イニング CPUせん</span>
                  <span class="submode-card__tag submode-card__tag--ready">あそべるよ！</span>
                </div>
                <p class="submode-card__desc">
                  うって・なげて・まもる！ 1きゅうまえ チェック と やきゅうのう タイム つき
                </p>
              </div>
              <span class="submode-card__arrow">›</span>
            </button>

            <button type="button" class="submode-card" data-mode="oyako">
              <div class="submode-card__icon" style="background:linear-gradient(135deg,#fb7185,#e11d48);">
                ${iconShiai()}
              </div>
              <div class="submode-card__body">
                <div class="submode-card__top">
                  <span class="submode-card__title">おやこ 1だせき よみあい たいけつ</span>
                  <span class="submode-card__tag submode-card__tag--ready">あそべるよ！</span>
                </div>
                <p class="submode-card__desc">
                  1だいの スマホで 2にん たいせん！ ピッチャー と バッター で かくしあい
                </p>
              </div>
              <span class="submode-card__arrow">›</span>
            </button>
          </div>
        `;

        root.querySelectorAll('[data-mode]').forEach((btn) => {
          btn.addEventListener('click', () => {
            sound.tap();
            if (btn.dataset.mode === 'cpu') {
              navigate('shiai-cpu');
            } else {
              navigate('shiai-oyako');
            }
          });
        });
      };

      container.appendChild(root);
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
