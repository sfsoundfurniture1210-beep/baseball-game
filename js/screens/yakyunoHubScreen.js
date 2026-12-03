import { getLevelConfig, getActivePlayer, subscribe } from '../core/state.js';
import { navigate } from '../core/router.js';
import { sound } from '../core/audio.js';
import { renderCoachBubbleHTML } from '../ui/coachBubble.js';
import { iconYakyuno } from '../ui/svgIcons.js';

const YAKYUNO_MODES = [
  {
    id: 'rules',
    route: 'yakyuno-rules',
    title: 'ルール きほん ドリル',
    desc: 'グラウンドを みながら 5もん 1セットで ルールを マスター！（15もん）',
    color: 'linear-gradient(135deg,#34d399,#10b981)',
    progressText: (c) => `${c?.ruleCorrectIds?.length || 0} / 15 クリア`,
  },
  {
    id: 'defense',
    route: 'yakyuno-defense',
    title: 'ポジションべつ しゅび ドリル',
    desc: 'ピッチャー・キャッチャー・ないや・がいや（20もん） カバーリング と ちゅうけい！',
    color: 'linear-gradient(135deg,#2dd4bf,#0d9488)',
    progressText: (c) => `${c?.defenseCorrectIds?.length || 0} / 20 クリア`,
  },
  {
    id: 'glossary',
    route: 'yakyuno-glossary',
    title: 'うごいて わかる「やきゅう ことば ずかん」',
    desc: 'しょうねん やきゅうの ことば 20ご！ ドリルの かいせつ からも すぐ ひらけるよ',
    color: 'linear-gradient(135deg,#38bdf8,#0284c7)',
    progressText: (c) => `${c?.glossaryReadIds?.length || 0} / 20 よんだよ`,
  },
];

export function createYakyunoHubScreen() {
  let unsubscribe = null;

  return {
    mount(container) {
      const root = document.createElement('section');
      root.className = 'screen screen--scroll hub-stack';

      const render = () => {
        const player = getActivePlayer();
        const lvl = getLevelConfig(player.level);
        const coachText =
          lvl.id === 'easy'
            ? 'ルールを しると やきゅうが もっと たのしく なるよ！ わからない ことばは ずかんで しらべよう！'
            : 'チャレンジ モードは カバーリング や ちゅうけい カット が かぎ！ まいプレイ じぶんの うごきを イメージ しよう！';

        root.innerHTML = `
          ${renderCoachBubbleHTML({ text: coachText })}
          <div class="hub-list">
            ${YAKYUNO_MODES.map((m) => {
              const prog = m.progressText(player.counters);
              return `
                <button type="button" class="submode-card" data-yakyuno-route="${m.route}">
                  <div class="submode-card__icon" style="background:${m.color};">
                    ${iconYakyuno()}
                  </div>
                  <div class="submode-card__body">
                    <div class="submode-card__top">
                      <span class="submode-card__title">${m.title}</span>
                      <span class="submode-card__tag submode-card__tag--ready">あそべるよ！</span>
                      <span class="submode-card__tag" style="background:#fef3c7;color:#92400e;">${prog}</span>
                    </div>
                    <p class="submode-card__desc">${m.desc}</p>
                  </div>
                  <span class="submode-card__arrow">›</span>
                </button>
              `;
            }).join('')}
          </div>
        `;

        root.querySelectorAll('[data-yakyuno-route]').forEach((btn) => {
          btn.addEventListener('click', () => {
            sound.tap();
            navigate(btn.dataset.yakyunoRoute);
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
