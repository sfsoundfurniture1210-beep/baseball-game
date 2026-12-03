import { LEVELS } from '../data/config.js';
import { BADGES } from '../data/badges.js';
import {
  getActivePlayer,
  getTeamColor,
  getPlayerTitle,
  getRecommendedPractice,
  subscribe,
} from '../core/state.js';
import { navigate } from '../core/router.js';
import { sound } from '../core/audio.js';
import { iconCap, iconBadge } from '../ui/svgIcons.js';
import { renderRadarChartSVG, renderSkillBarsHTML } from '../ui/radarChart.js';
import { openPlayerModal } from '../ui/playerModal.js';

export function createKirokuScreen() {
  let unsubscribe = null;

  return {
    mount(container) {
      const root = document.createElement('section');
      root.className = 'screen screen--scroll kiroku-stack';
      container.appendChild(root);

      const render = () => {
        const player = getActivePlayer();
        const team = getTeamColor(player.teamColorId);
        const levelLabel = LEVELS[player.level]?.shortLabel || LEVELS.easy.shortLabel;
        const unlockedSet = new Set(player.badges || []);
        const badgeDates = player.badgeDates || {};
        const { avg, title } = getPlayerTitle(player.stats);
        const rec = getRecommendedPractice(player.stats);

        root.innerHTML = `
          <div class="kiroku-player-banner">
            <div class="kiroku-player-info">
              <div style="width:48px;height:40px;flex:0 0 auto;">
                ${iconCap(team.primary, team.capVisor)}
              </div>
              <div>
                <div class="kiroku-player-name">${escapeHtml(player.name)}</div>
                <div class="kiroku-player-meta">
                  ${levelLabel} ・ バッジ ${unlockedSet.size} / ${BADGES.length}
                </div>
                <span class="title-rank-pill">★ しょうごう：${title}（へいきん ${avg}てん）</span>
              </div>
            </div>
            <button type="button" class="btn btn--primary btn--sm" id="kiroku-switch-player">
              プレイヤー きりかえ
            </button>
          </div>

          <div class="recommend-card">
            <div style="flex:1;min-width:180px;">
              <div style="font-size:0.74rem;font-weight:900;color:#0369a1;">つぎの おすすめ れんしゅう</div>
              <div style="font-size:0.95rem;font-weight:900;color:var(--ink);">
                「${rec.skill.label}（${rec.score}てん）」を のばそう！
              </div>
            </div>
            <button type="button" class="btn btn--primary btn--sm" id="kiroku-rec-btn">
              ${rec.actionLabel}
            </button>
          </div>

          <div class="section-card">
            <h2 class="section-card__title">
              <span>じょうたつ ノート</span>
              <span style="font-size:0.78rem;color:var(--ink-soft);">6つの のうりょく</span>
            </h2>
            <div class="radar-layout">
              <div class="radar-wrap">
                ${renderRadarChartSVG(player.stats, team)}
              </div>
              <div>
                ${renderSkillBarsHTML(player.stats)}
              </div>
            </div>
          </div>

          <div class="section-card">
            <h2 class="section-card__title">
              <span>バッジ コレクション</span>
              <span style="font-size:0.8rem;color:#d97706;">${unlockedSet.size} / ${BADGES.length}</span>
            </h2>
            <div class="badge-grid">
              ${BADGES.map((b) => {
                const unlocked = unlockedSet.has(b.id);
                const gotDate = badgeDates[b.id];
                return `
                  <div class="badge-card ${unlocked ? 'badge-card--unlocked' : 'badge-card--locked'}">
                    ${iconBadge(b.icon, unlocked, b.color)}
                    <div class="badge-card__title">${b.title}</div>
                    <div class="badge-card__desc">${b.desc}</div>
                    ${
                      unlocked && gotDate
                        ? `<div class="badge-card__date">${gotDate} ゲット！</div>`
                        : ''
                    }
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div class="section-card" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <div>
              <div style="font-weight:900;font-size:0.92rem;">おと の テスト</div>
              <div style="font-size:0.76rem;color:var(--ink-soft);font-weight:700;">
                タップ すると こうかおん が なるよ
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn--secondary btn--sm" id="test-bat-sfx">カキーン！</button>
              <button type="button" class="btn btn--primary btn--sm" id="test-cheer-sfx">かんせい！</button>
              <button type="button" class="btn btn--success btn--sm" id="test-fanfare-sfx">ファンファーレ</button>
            </div>
          </div>
        `;

        root.querySelector('#kiroku-switch-player').addEventListener('click', () => {
          sound.tap();
          openPlayerModal();
        });
        root.querySelector('#kiroku-rec-btn').addEventListener('click', () => {
          sound.tap();
          navigate(rec.route);
        });
        root.querySelector('#test-bat-sfx').addEventListener('click', () => {
          sound.batCrack();
        });
        root.querySelector('#test-cheer-sfx').addEventListener('click', () => {
          sound.cheer();
        });
        root.querySelector('#test-fanfare-sfx').addEventListener('click', () => {
          sound.fanfare();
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

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
