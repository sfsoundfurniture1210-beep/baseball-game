import { getLevelConfig, getActivePlayer, subscribe } from '../core/state.js';
import { navigate } from '../core/router.js';
import { sound } from '../core/audio.js';
import { renderCoachBubbleHTML } from '../ui/coachBubble.js';
import { iconTokkun } from '../ui/svgIcons.js';

const TOKKUN_MODES = [
  {
    id: 'batting',
    route: 'tokkun-batting',
    title: 'バッティング とっくん',
    desc: '10きゅう しょうぶ！ せんきゅうがん と ひっぱり・ながしうちを みがこう',
    color: 'linear-gradient(135deg,#fbbf24,#f59e0b)',
    bestLabel: (c) => (c?.battingHighScore ? `ベスト ${c.battingHighScore}てん` : ''),
  },
  {
    id: 'catcher',
    route: 'tokkun-catcher',
    title: 'キャッチャー はいきゅう とっくん',
    desc: 'カウントに あわせて きゅうしゅ と コースを くみたてよう（10ばめん）',
    color: 'linear-gradient(135deg,#a78bfa,#7c3aed)',
    bestLabel: (c) => (c?.catcherHighScore ? `ベスト ${c.catcherHighScore}てん` : ''),
  },
  {
    id: 'running',
    route: 'tokkun-running',
    title: 'そうるい＆コーチャー とっくん',
    desc: '3るい コーチャーの あいず と サインを みて すばやく はんだん（10もん）',
    color: 'linear-gradient(135deg,#fb923c,#ea580c)',
    bestLabel: (c) => (c?.runningHighScore ? `ベスト ${c.runningHighScore}/10もん` : ''),
  },
  {
    id: 'bunt',
    route: 'tokkun-bunt',
    title: 'バント ころがし とっくん',
    desc: '1るいせん・3るいせんの こうとくてん ゾーンへ やさしく ころがそう（6きゅう）',
    color: 'linear-gradient(135deg,#f472b6,#db2777)',
    bestLabel: (c) => (c?.buntHighScore ? `ベスト ${c.buntHighScore}てん` : ''),
  },
];

export function createTokkunHubScreen() {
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
            ? 'にがてな わざを ひとつずつ れんしゅう しよう！ 10きゅう ごとに じょうたつ するよ！'
            : 'チャレンジ モードの とっくんは ほんかく は！ コース うちわけ や はいきゅう で こうとくてん を めざせ！';

        root.innerHTML = `
          ${renderCoachBubbleHTML({ text: coachText })}
          <div class="hub-list">
            ${TOKKUN_MODES.map((m) => {
              const best = m.bestLabel(player.counters);
              return `
                <button type="button" class="submode-card" data-route-target="${m.route}">
                  <div class="submode-card__icon" style="background:${m.color};">
                    ${iconTokkun()}
                  </div>
                  <div class="submode-card__body">
                    <div class="submode-card__top">
                      <span class="submode-card__title">${m.title}</span>
                      <span class="submode-card__tag submode-card__tag--ready">あそべるよ！</span>
                      ${best ? `<span class="submode-card__tag" style="background:#fef3c7;color:#92400e;">${best}</span>` : ''}
                    </div>
                    <p class="submode-card__desc">${m.desc}</p>
                  </div>
                  <span class="submode-card__arrow">›</span>
                </button>
              `;
            }).join('')}
          </div>
        `;

        root.querySelectorAll('[data-route-target]').forEach((btn) => {
          btn.addEventListener('click', () => {
            sound.tap();
            navigate(btn.dataset.routeTarget);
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
