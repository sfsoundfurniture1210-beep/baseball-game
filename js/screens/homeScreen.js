import {
  getActivePlayer,
  getLevelConfig,
  getTeamColor,
  setLevel,
  subscribe,
} from '../core/state.js';
import { navigate } from '../core/router.js';
import { sound } from '../core/audio.js';
import { CanvasManager } from '../engine/canvasManager.js';
import { drawStadiumView } from '../engine/fieldRenderer.js';
import {
  drawBaseball,
  drawChibiPlayer,
  drawImpactBurst,
} from '../engine/characterRenderer.js';
import {
  iconShiai,
  iconTokkun,
  iconYakyuno,
  iconKiroku,
} from '../ui/svgIcons.js';

export function createHomeScreen() {
  let canvasMgr = null;
  let unsubscribe = null;
  let swingTimer = 0;
  let burstTimer = 0;
  let flyBall = null;
  let cheerTimeoutId = null;

  return {
    mount(container) {
      const root = document.createElement('section');
      root.className = 'screen screen--fit home-screen';

      root.innerHTML = `
        <div class="home-hero" id="home-hero" role="button" tabindex="0" aria-label="ボールを うってみよう">
          <canvas class="home-hero__canvas" id="home-hero-canvas"></canvas>
          <div class="home-hero__badge">やきゅうのう マスター！</div>
          <div class="home-hero__tap-hint">タップで スイング！</div>
          <div class="home-hero__caption" id="home-hero-caption"></div>
        </div>

        <div class="home-level-row">
          <div class="level-switch" role="group" aria-label="レベルを えらぶ">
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

        <div class="home-grid">
          <button type="button" class="entry-card entry-card--shiai" data-route="shiai">
            <div class="entry-card__icon">${iconShiai()}</div>
            <div class="entry-card__title">しあい</div>
            <div class="entry-card__sub">CPUせん ／ おやこ たいけつ</div>
          </button>

          <button type="button" class="entry-card entry-card--tokkun" data-route="tokkun">
            <div class="entry-card__icon">${iconTokkun()}</div>
            <div class="entry-card__title">とっくん</div>
            <div class="entry-card__sub">4つの せんもん とっくん</div>
          </button>

          <button type="button" class="entry-card entry-card--yakyuno" data-route="yakyuno">
            <div class="entry-card__icon">${iconYakyuno()}</div>
            <div class="entry-card__title">やきゅうのう</div>
            <div class="entry-card__sub">ドリル ／ ことば ずかん</div>
          </button>

          <button type="button" class="entry-card entry-card--kiroku" data-route="kiroku">
            <div class="entry-card__icon">${iconKiroku()}</div>
            <div class="entry-card__title">きろく</div>
            <div class="entry-card__sub">ノート・バッジ・プレイヤー</div>
          </button>
        </div>
      `;

      container.appendChild(root);

      const syncLevelUI = () => {
        const player = getActivePlayer();
        const lvl = getLevelConfig(player.level);
        const caption = root.querySelector('#home-hero-caption');
        if (caption) {
          caption.textContent = `コーチ「${lvl.coachGreeting}」`;
        }
        root.querySelectorAll('[data-level]').forEach((btn) => {
          btn.classList.toggle('level-pill--active', btn.dataset.level === player.level);
        });
      };

      const triggerSwing = () => {
        swingTimer = 0.42;
        burstTimer = 0.65;
        flyBall = { t: 0 };
        sound.batCrack();
        if (cheerTimeoutId !== null) {
          clearTimeout(cheerTimeoutId);
        }
        cheerTimeoutId = window.setTimeout(() => {
          cheerTimeoutId = null;
          sound.cheer();
        }, 220);
      };

      const heroEl = root.querySelector('#home-hero');
      heroEl.addEventListener('click', triggerSwing);
      heroEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          triggerSwing();
        }
      });

      root.querySelectorAll('[data-level]').forEach((btn) => {
        btn.addEventListener('click', () => {
          sound.switch();
          setLevel(btn.dataset.level);
          syncLevelUI();
        });
      });

      root.querySelectorAll('[data-route]').forEach((card) => {
        card.addEventListener('click', () => {
          sound.tap();
          navigate(card.dataset.route);
        });
      });

      const canvasEl = root.querySelector('#home-hero-canvas');
      canvasMgr = new CanvasManager(canvasEl);
      canvasMgr.startLoop((ctx, { width, height, dt, elapsed }) => {
        const player = getActivePlayer();
        const team = getTeamColor(player.teamColorId);
        const lvl = getLevelConfig(player.level);

        if (swingTimer > 0) swingTimer = Math.max(0, swingTimer - dt);
        if (burstTimer > 0) burstTimer = Math.max(0, burstTimer - dt);

        drawStadiumView(ctx, width, height, {
          time: elapsed,
          scoreboard: '0 - 0',
          strikeZone: {
            visible: lvl.showZoneGuide,
            targetCell: lvl.showZoneGuide ? 4 : null,
            showEasyGuide: true,
          },
        });

        // Pitcher in background
        drawChibiPlayer(ctx, width * 0.5, height * 0.66, {
          scale: Math.min(0.62, width / 560),
          teamColor: {
            primary: '#ef4444',
            secondary: '#f87171',
            dark: '#b91c1c',
            capVisor: '#7f1d1d',
          },
          role: 'pitcher',
          pose: 'idle',
          time: elapsed,
        });

        // Batter in active player's team color
        const batterX = width * 0.34;
        const batterY = height * 0.84;
        const swingProgress = swingTimer > 0 ? 1 - swingTimer / 0.42 : 0;

        drawChibiPlayer(ctx, batterX, batterY, {
          scale: Math.min(0.95, Math.max(0.72, height / 215)),
          teamColor: team,
          role: 'batter',
          pose: swingTimer > 0 ? 'swing' : 'ready',
          swingProgress,
          time: elapsed,
        });

        // Ambient tossed/pitched ball or flying hit ball
        if (flyBall) {
          flyBall.t += dt;
          const p = flyBall.t / 0.9;
          if (p >= 1) {
            flyBall = null;
          } else {
            const bx = width * 0.5 + p * width * 0.28;
            const by = height * 0.62 - Math.sin(p * Math.PI) * height * 0.48;
            const r = Math.max(3.5, 9 * (1 - p * 0.65));
            drawBaseball(ctx, bx, by, r, { spin: p * 18, shadow: false });
          }
        } else {
          const bobY = height * 0.61 + Math.sin(elapsed * 3.4) * 5;
          drawBaseball(ctx, width * 0.5 + 18, bobY, 6.5, {
            spin: elapsed * 3,
            height: 8,
          });
        }

        if (burstTimer > 0) {
          const p = 1 - burstTimer / 0.65;
          drawImpactBurst(ctx, width * 0.47, height * 0.62, p, {
            color: '#fde047',
            label: 'カキーン！',
          });
        }
      });

      syncLevelUI();
      unsubscribe = subscribe(syncLevelUI);
    },

    unmount() {
      if (cheerTimeoutId !== null) {
        clearTimeout(cheerTimeoutId);
        cheerTimeoutId = null;
      }
      if (canvasMgr) {
        canvasMgr.destroy();
        canvasMgr = null;
      }
      if (unsubscribe) {
        unsubscribe();
        unsubscribe = null;
      }
    },
  };
}
