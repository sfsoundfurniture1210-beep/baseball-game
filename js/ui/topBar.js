import {
  getActivePlayer,
  getTeamColor,
  isSoundEnabled,
  toggleSound,
  subscribe,
} from '../core/state.js';
import {
  getCurrentRoute,
  getCurrentRouteConfig,
  goBack,
  onRouteChange,
} from '../core/router.js';
import { sound } from '../core/audio.js';
import { iconCap, iconSoundOn, iconSoundOff, iconBack } from './svgIcons.js';
import { openPlayerModal } from './playerModal.js';

let barEl = null;

function renderTopBar() {
  if (!barEl) return;

  const routeName = getCurrentRoute();
  const routeCfg = getCurrentRouteConfig();
  const player = getActivePlayer();
  const team = getTeamColor(player.teamColorId);
  const soundOn = isSoundEnabled();

  const leftHtml =
    routeName === 'home'
      ? `
        <div class="brand-badge">
          <img class="brand-badge__icon" src="./icon.svg" alt="" />
          <span>やきゅうのう</span>
        </div>
      `
      : `
        <button type="button" class="back-btn" data-action="back" aria-label="まえの がめんへ もどる">
          ${iconBack()}
          <span>もどる</span>
        </button>
        <span class="top-bar__title">${routeCfg?.title || ''}</span>
      `;

  barEl.innerHTML = `
    <div class="top-bar__left">${leftHtml}</div>
    <div class="top-bar__right">
      <button type="button" class="player-chip" data-action="player" aria-label="プレイヤーを きりかえる">
        <span class="player-chip__cap">${iconCap(team.primary, team.capVisor)}</span>
        <span class="player-chip__name">${escapeHtml(player.name)}</span>
        <span class="player-chip__caret">▼</span>
      </button>
      <button type="button" class="icon-btn ${soundOn ? '' : 'is-muted'}" data-action="sound"
              aria-label="${soundOn ? 'おと オン' : 'おと オフ'}">
        ${soundOn ? iconSoundOn() : iconSoundOff()}
      </button>
    </div>
  `;
}

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function initTopBar(containerEl) {
  barEl = containerEl;

  barEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    if (action === 'back') {
      sound.back();
      goBack();
    } else if (action === 'player') {
      sound.tap();
      openPlayerModal();
    } else if (action === 'sound') {
      const next = toggleSound();
      if (next) sound.switch();
    }
  });

  subscribe(renderTopBar);
  onRouteChange(renderTopBar);
  renderTopBar();
}
