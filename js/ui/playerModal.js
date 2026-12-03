import { MAX_PLAYERS, TEAM_COLORS, PRESET_NAMES, LEVELS } from '../data/config.js';
import {
  getPlayers,
  getActivePlayer,
  getTeamColor,
  setActivePlayer,
  addPlayer,
  updatePlayer,
  deletePlayer,
} from '../core/state.js';
import { sound } from '../core/audio.js';
import { getCurrentRoute, navigate } from '../core/router.js';
import { iconCap } from './svgIcons.js';
import { openModal, closeModal, showToast } from './modal.js';

const ACTIVE_SESSION_ROUTES = new Set([
  'shiai-cpu',
  'shiai-oyako',
  'tokkun-batting',
  'tokkun-catcher',
  'tokkun-running',
  'tokkun-bunt',
  'yakyuno-rules',
  'yakyuno-defense',
]);

function exitActiveSessionIfNeeded() {
  if (ACTIVE_SESSION_ROUTES.has(getCurrentRoute())) {
    navigate('home', {}, { replace: true });
  }
}

export function openPlayerModal() {
  let mode = 'list'; // 'list' | 'form'
  let editingId = null;
  let confirmDeleteId = null;

  const wrapper = document.createElement('div');

  const renderList = () => {
    const players = getPlayers();
    const active = getActivePlayer();

    const slotsHtml = players
      .map((p) => {
        const team = getTeamColor(p.teamColorId);
        const isActive = p.id === active.id;
        const levelLabel = LEVELS[p.level]?.label || 'かんたん';
        const isConfirmingDelete = confirmDeleteId === p.id;

        return `
          <div class="player-slot ${isActive ? 'is-active' : ''}">
            <button type="button" class="player-slot__select" data-select="${p.id}">
              <span class="player-chip__cap" style="width:36px;height:30px;">${iconCap(team.primary, team.capVisor)}</span>
              <div>
                <div style="font-weight:900;font-size:1rem;">${escapeHtml(p.name)} ${isActive ? '★' : ''}</div>
                <div style="font-size:0.75rem;color:var(--ink-soft);font-weight:700;">
                  ${levelLabel} ・ バッジ ${p.badges.length}こ
                </div>
              </div>
            </button>
            <div class="player-slot__actions">
              <button type="button" class="btn btn--secondary btn--sm" data-edit="${p.id}">かえる</button>
              ${
                players.length > 1
                  ? isConfirmingDelete
                    ? `<button type="button" class="btn btn--danger btn--sm" data-delete-confirm="${p.id}">けす！</button>`
                    : `<button type="button" class="btn btn--secondary btn--sm" data-delete="${p.id}">けす</button>`
                  : ''
              }
            </div>
          </div>
        `;
      })
      .join('');

    const canAdd = players.length < MAX_PLAYERS;
    wrapper.innerHTML = `
      <p style="margin:0 0 10px;font-size:0.86rem;font-weight:700;color:var(--ink-soft);">
        プレイヤーを えらぶと きろくや バッジが べつべつに ほぞんされるよ（さいだい 4にん）
      </p>
      <div class="player-slot-list">${slotsHtml}</div>
      ${
        canAdd
          ? `<button type="button" class="btn btn--primary btn--full" data-add="1">＋ あたらしい プレイヤーを つくる</button>`
          : `<p style="margin:0;text-align:center;font-size:0.8rem;font-weight:700;color:var(--ink-soft);">4にん とうろくずみ だよ</p>`
      }
    `;

    wrapper.querySelectorAll('[data-select]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.correct();
        setActivePlayer(btn.dataset.select);
        closeModal(true);
        exitActiveSessionIfNeeded();
        showToast('プレイヤーを きりかえたよ！', { type: 'success' });
      });
    });

    wrapper.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.tap();
        editingId = btn.dataset.edit;
        mode = 'form';
        render();
      });
    });

    wrapper.querySelectorAll('[data-delete]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.switch();
        confirmDeleteId = btn.dataset.delete;
        render();
      });
    });

    wrapper.querySelectorAll('[data-delete-confirm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.back();
        deletePlayer(btn.dataset.deleteConfirm);
        confirmDeleteId = null;
        showToast('プレイヤーを けしたよ');
        render();
      });
    });

    const addBtn = wrapper.querySelector('[data-add]');
    if (addBtn) {
      addBtn.addEventListener('click', () => {
        sound.tap();
        editingId = null;
        mode = 'form';
        render();
      });
    }
  };

  const renderForm = () => {
    const players = getPlayers();
    const existing = editingId ? players.find((p) => p.id === editingId) : null;
    const usedColorIds = new Set(players.map((p) => p.teamColorId));
    const unusedColor = TEAM_COLORS.find((c) => !usedColorIds.has(c.id))?.id || 'blue';
    let draftName = existing ? existing.name : '';
    let draftColor = existing ? existing.teamColorId : unusedColor;
    let draftLevel = existing ? existing.level : 'easy';

    const updatePreview = () => {
      const team = getTeamColor(draftColor);
      const previewEl = wrapper.querySelector('#player-form-preview');
      if (previewEl) previewEl.innerHTML = iconCap(team.primary, team.capVisor);
      wrapper.querySelectorAll('[data-color]').forEach((sw) => {
        sw.classList.toggle('is-selected', sw.dataset.color === draftColor);
      });
      wrapper.querySelectorAll('[data-level]').forEach((lv) => {
        const isSel = lv.dataset.level === draftLevel;
        lv.classList.toggle('level-pill--active', isSel);
      });
    };

    wrapper.innerHTML = `
      <form class="player-form" id="player-edit-form">
        <div style="display:flex;align-items:center;gap:12px;">
          <div id="player-form-preview" style="width:52px;height:42px;flex:0 0 auto;"></div>
          <div style="flex:1;">
            <label class="form-label" for="player-name-input">なまえ（ひらがな・カタカナ）</label>
            <input id="player-name-input" class="form-input" type="text" maxlength="8"
                   placeholder="なまえを いれてね" value="${escapeHtml(draftName)}" />
            <p id="player-name-error" role="alert"
               style="display:none;margin:6px 0 0;font-size:0.78rem;font-weight:800;color:#dc2626;"></p>
          </div>
        </div>

        <div>
          <span class="form-label">タップで えらべる なまえ</span>
          <div class="chip-wrap">
            ${PRESET_NAMES.map(
              (n) => `<button type="button" class="name-chip" data-preset="${n}">${n}</button>`
            ).join('')}
          </div>
        </div>

        <div>
          <span class="form-label">チーム カラー</span>
          <div class="swatch-row">
            ${TEAM_COLORS.map(
              (c) => `
                <button type="button" class="color-swatch" data-color="${c.id}"
                        style="background:${c.primary};" aria-label="${c.label}">
                  ${c.id === draftColor ? '✓' : ''}
                </button>
              `
            ).join('')}
          </div>
        </div>

        <div>
          <span class="form-label">レベル</span>
          <div class="level-switch">
            <button type="button" class="level-pill is-easy" data-level="easy">
              <span class="level-pill__main">かんたん</span>
              <span class="level-pill__sub">1・2ねんせい</span>
            </button>
            <button type="button" class="level-pill is-challenge" data-level="challenge">
              <span class="level-pill__main">チャレンジ</span>
              <span class="level-pill__sub">3・4ねんせい</span>
            </button>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <button type="button" class="btn btn--secondary" data-cancel="1">やめる</button>
          <button type="submit" class="btn btn--success">けってい</button>
        </div>
      </form>
    `;

    const inputEl = wrapper.querySelector('#player-name-input');
    const errorEl = wrapper.querySelector('#player-name-error');
    const clearNameError = () => {
      if (errorEl) {
        errorEl.style.display = 'none';
        errorEl.textContent = '';
      }
    };
    inputEl.addEventListener('input', () => {
      draftName = inputEl.value;
      clearNameError();
    });

    wrapper.querySelectorAll('[data-preset]').forEach((chip) => {
      chip.addEventListener('click', () => {
        sound.tap();
        draftName = chip.dataset.preset;
        inputEl.value = draftName;
        clearNameError();
      });
    });

    wrapper.querySelectorAll('[data-color]').forEach((sw) => {
      sw.addEventListener('click', () => {
        sound.switch();
        draftColor = sw.dataset.color;
        wrapper.querySelectorAll('[data-color]').forEach((el) => {
          el.textContent = el.dataset.color === draftColor ? '✓' : '';
        });
        updatePreview();
      });
    });

    wrapper.querySelectorAll('[data-level]').forEach((lv) => {
      lv.addEventListener('click', () => {
        sound.switch();
        draftLevel = lv.dataset.level;
        updatePreview();
      });
    });

    wrapper.querySelector('[data-cancel]').addEventListener('click', () => {
      sound.back();
      mode = 'list';
      render();
    });

    wrapper.querySelector('#player-edit-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const rawName = inputEl.value.trim();
      if (/[\u4e00-\u9faf\u3400-\u4dbf]/.test(rawName)) {
        sound.wrong();
        if (errorEl) {
          errorEl.textContent = 'ひらがな か カタカナ で いれてね！';
          errorEl.style.display = 'block';
        }
        inputEl.focus();
        return;
      }
      const finalName = rawName || 'はるき';
      if (existing) {
        updatePlayer(existing.id, {
          name: finalName,
          teamColorId: draftColor,
          level: draftLevel,
        });
        sound.correct();
        showToast('プレイヤーを こうしん したよ！', { type: 'success' });
        mode = 'list';
        render();
      } else {
        addPlayer({
          name: finalName,
          teamColorId: draftColor,
          level: draftLevel,
        });
        sound.fanfare();
        closeModal(true);
        exitActiveSessionIfNeeded();
        showToast(`${finalName} せんしゅ とうじょう！`, { type: 'success' });
      }
    });

    updatePreview();
  };

  const render = () => {
    if (mode === 'list') renderList();
    else renderForm();
  };

  render();
  openModal({
    title: 'プレイヤー きりかえ',
    content: wrapper,
  });
}

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
