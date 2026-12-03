import {
  getPlayers,
  getActivePlayer,
  getTeamColor,
  updatePlayerProgress,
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
  PITCH_TYPES,
  getZoneDescription,
} from '../data/gameScenarios.js';
import {
  createPitch,
  resolveTake,
  resolveSwing,
  notifyNewBadges,
} from './baseballLogic.js';
import { renderZoneGridHTML } from './gameOverlays.js';

const PITCHER_TEAM = {
  primary: '#ef4444',
  secondary: '#f87171',
  dark: '#b91c1c',
  capVisor: '#7f1d1d',
};

export function createOyakoMatchScreen() {
  let canvasMgr = null;
  let unmounted = false;
  const timers = new Set();

  const setTimer = (fn, ms) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      if (!unmounted) fn();
    }, ms);
    timers.add(id);
    return id;
  };

  const clearAllTimers = () => {
    for (const id of timers) clearTimeout(id);
    timers.clear();
    if (canvasMgr) {
      canvasMgr.destroy();
      canvasMgr = null;
    }
  };

  return {
    mount(container) {
      unmounted = false;
      const players = getPlayers();
      const active = getActivePlayer();

      const rosterOptions = [
        ...players.map((p) => ({
          id: p.id,
          name: p.name,
          teamColorId: p.teamColorId,
        })),
        { id: 'guest_papa', name: 'パパ・ママ', teamColorId: 'orange' },
        { id: 'guest_friend', name: 'ゲスト', teamColorId: 'green' },
      ];

      const duel = {
        step: 'setup', // 'setup' | 'pitcher_pick' | 'shield' | 'batter_ready' | 'batter_pitching' | 'reveal' | 'result'
        pitcherId: rosterOptions.length > 1 ? rosterOptions[1].id : 'guest_papa',
        batterId: active.id,
        batterHand: 'right',
        level: active.level || 'easy',

        balls: 0,
        strikes: 0,
        selectedPitchType: 'fast',
        selectedCellId: 12,
        guessCourse: null, // 'in' | 'mid' | 'out' | 'take' | null

        activePitch: null,
        pitchElapsed: 0,
        swingDone: false,
        swingAnimTimer: 0,
        burstAnimTimer: 0,
        burstLabel: '',
        burstColor: '#fde047',

        lastReveal: null,
        pitchHistory: [],
        finalWinner: null, // 'batter' | 'pitcher'
        finalHeadline: '',
      };

      const findPerson = (id) =>
        rosterOptions.find((r) => r.id === id) || rosterOptions[0];

      const root = document.createElement('section');
      root.className = 'match-screen match-screen--scroll';
      container.appendChild(root);

      const destroyCanvas = () => {
        if (canvasMgr) {
          canvasMgr.destroy();
          canvasMgr = null;
        }
      };

      const resetAtBat = () => {
        duel.balls = 0;
        duel.strikes = 0;
        duel.selectedPitchType = 'fast';
        duel.selectedCellId = 12;
        duel.guessCourse = null;
        duel.activePitch = null;
        duel.lastReveal = null;
        duel.pitchHistory = [];
        duel.finalWinner = null;
        duel.finalHeadline = '';
      };

      const getZoneScreenPoint = (pitch, width, height) => {
        const zw = Math.min(width * 0.32, 126);
        const zh = Math.min(height * 0.3, 108);
        const zx = width * 0.5 - zw * 0.5;
        const zy = height * 0.54 - zh * 0.5;
        const cellW = zw / 3;
        const cellH = zh / 3;
        return {
          x: zx + (pitch.col - 1 + 0.5) * cellW,
          y: zy + (pitch.row - 1 + 0.5) * cellH,
        };
      };

      const render = () => {
        clearAllTimers();

        if (duel.step === 'setup') {
          root.className = 'match-screen match-screen--scroll';
          root.innerHTML = `
            <div class="oyako-setup-card">
              <div style="font-size:1.05rem;font-weight:900;color:var(--ink);">
                おやこ 1だせき よみあい たいけつ
              </div>
              <p style="margin:0;font-size:0.82rem;font-weight:700;color:var(--ink-soft);">
                1だいの スマホを こうごに わたして、1だせき しょうぶ！
              </p>

              <div>
                <span class="form-label">ピッチャー（なげる ひと）</span>
                <div class="oyako-player-grid">
                  ${rosterOptions
                    .map(
                      (r) => `
                        <button type="button" class="oyako-pill ${duel.pitcherId === r.id ? 'is-active' : ''}" data-pick-pitcher="${r.id}">
                          ${r.name}
                        </button>
                      `
                    )
                    .join('')}
                </div>
              </div>

              <div>
                <span class="form-label">バッター（うつ ひと）</span>
                <div class="oyako-player-grid">
                  ${rosterOptions
                    .map(
                      (r) => `
                        <button type="button" class="oyako-pill ${duel.batterId === r.id ? 'is-active' : ''}" data-pick-batter="${r.id}">
                          ${r.name}
                        </button>
                      `
                    )
                    .join('')}
                </div>
              </div>

              <div>
                <span class="form-label">バッターの だせき</span>
                <div class="action-seg action-seg--2">
                  <button type="button" class="seg-btn ${duel.batterHand === 'right' ? 'is-active' : ''}" data-hand="right">
                    <span>みぎうち</span>
                  </button>
                  <button type="button" class="seg-btn ${duel.batterHand === 'left' ? 'is-active' : ''}" data-hand="left">
                    <span>ひだりうち</span>
                  </button>
                </div>
              </div>

              <div>
                <span class="form-label">レベル</span>
                <div class="action-seg action-seg--2">
                  <button type="button" class="seg-btn ${duel.level === 'easy' ? 'is-active' : ''}" data-duel-level="easy">
                    <span>かんたん</span>
                    <span class="seg-btn__sub">1・2ねんせい</span>
                  </button>
                  <button type="button" class="seg-btn ${duel.level === 'challenge' ? 'is-active' : ''}" data-duel-level="challenge">
                    <span>チャレンジ</span>
                    <span class="seg-btn__sub">3・4ねんせい</span>
                  </button>
                </div>
              </div>

              <button type="button" class="btn btn--primary btn--full" id="oyako-playball-btn">
                プレーボール！
              </button>
            </div>
          `;

          root.querySelectorAll('[data-pick-pitcher]').forEach((b) => {
            b.addEventListener('click', () => {
              sound.tap();
              duel.pitcherId = b.dataset.pickPitcher;
              render();
            });
          });
          root.querySelectorAll('[data-pick-batter]').forEach((b) => {
            b.addEventListener('click', () => {
              sound.tap();
              duel.batterId = b.dataset.pickBatter;
              render();
            });
          });
          root.querySelectorAll('[data-hand]').forEach((b) => {
            b.addEventListener('click', () => {
              sound.switch();
              duel.batterHand = b.dataset.hand;
              render();
            });
          });
          root.querySelectorAll('[data-duel-level]').forEach((b) => {
            b.addEventListener('click', () => {
              sound.switch();
              duel.level = b.dataset.duelLevel;
              render();
            });
          });
          root.querySelector('#oyako-playball-btn').addEventListener('click', () => {
            sound.whistle();
            resetAtBat();
            duel.step = 'pitcher_pick';
            render();
          });
          return;
        }

        const pitcher = findPerson(duel.pitcherId);
        const batter = findPerson(duel.batterId);

        if (duel.step === 'pitcher_pick') {
          root.className = 'match-screen match-screen--scroll';
          const bDots = [0, 1, 2]
            .map((i) => `<span class="bso-dot ${i < duel.balls ? 'is-b' : ''}"></span>`)
            .join('');
          const sDots = [0, 1]
            .map((i) => `<span class="bso-dot ${i < duel.strikes ? 'is-s' : ''}"></span>`)
            .join('');

          root.innerHTML = `
            <div class="oyako-banner--secret">バッターは みないでね！</div>

            <div class="oyako-setup-card" style="gap:10px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <span style="font-weight:900;font-size:0.96rem;">ピッチャー：${pitcher.name}</span>
                <div class="bso-lamp" style="flex-direction:row;gap:10px;font-size:0.78rem;">
                  <div class="bso-row"><span class="bso-label">B</span>${bDots}</div>
                  <div class="bso-row"><span class="bso-label">S</span>${sDots}</div>
                </div>
              </div>

              ${
                duel.pitchHistory.length > 0
                  ? `<div class="history-list">
                      ${duel.pitchHistory
                        .map(
                          (h) =>
                            `<span class="history-tag">${h.num}きゅうめ：${h.typeLabel}・${h.zoneLabel}（${h.resultLabel}）</span>`
                        )
                        .join('')}
                    </div>`
                  : `<div style="font-size:0.78rem;font-weight:700;color:var(--ink-soft);">
                      1きゅうめ！ きゅうしゅ と コースを えらぼう（${duel.batterHand === 'left' ? 'ひだりだしゃ' : 'みぎだしゃ'}）
                    </div>`
              }

              <div class="action-seg action-seg--2">
                <button type="button" class="seg-btn ${duel.selectedPitchType === 'fast' ? 'is-active' : ''}" data-oyako-ptype="fast">
                  <span>${PITCH_TYPES.fast.label}</span>
                  <span class="seg-btn__sub">${PITCH_TYPES.fast.desc}</span>
                </button>
                <button type="button" class="seg-btn ${duel.selectedPitchType === 'slow' ? 'is-active' : ''}" data-oyako-ptype="slow">
                  <span>${PITCH_TYPES.slow.label}</span>
                  <span class="seg-btn__sub">${PITCH_TYPES.slow.desc}</span>
                </button>
              </div>

              <div>
                <div style="text-align:center;font-size:0.76rem;font-weight:800;color:var(--ink-soft);margin-bottom:4px;">
                  ${duel.batterHand === 'left' ? '← アウトコース ｜ インコース →' : '← インコース ｜ アウトコース →'}
                </div>
                ${renderZoneGridHTML({
                  selectedCellId: duel.selectedCellId,
                  batterHand: duel.batterHand,
                  historyPitches: duel.pitchHistory,
                })}
                <div style="text-align:center;font-size:0.8rem;font-weight:900;color:var(--team-dark);margin-top:4px;">
                  えらんだ コース：${getZoneDescription(duel.selectedCellId, duel.batterHand)}
                </div>
              </div>

              <button type="button" class="btn btn--danger btn--full" id="oyako-lock-pitch-btn">
                これに きめた！
              </button>
            </div>
          `;

          root.querySelectorAll('[data-oyako-ptype]').forEach((b) => {
            b.addEventListener('click', () => {
              sound.switch();
              duel.selectedPitchType = b.dataset.oyakoPtype;
              render();
            });
          });
          root.querySelectorAll('[data-zone-cell]').forEach((b) => {
            b.addEventListener('click', () => {
              sound.tap();
              duel.selectedCellId = Number(b.dataset.zoneCell);
              render();
            });
          });
          root.querySelector('#oyako-lock-pitch-btn').addEventListener('click', () => {
            sound.correct();
            duel.activePitch = createPitch({
              typeId: duel.selectedPitchType,
              cellId: duel.selectedCellId,
              level: duel.level,
              accuracy: 'perfect',
              batterHand: duel.batterHand,
            });
            duel.guessCourse = null;
            duel.step = 'shield';
            render();
          });
          return;
        }

        if (duel.step === 'shield') {
          root.className = 'match-screen';
          root.innerHTML = `
            <div class="oyako-shield">
              <div style="font-size:0.9rem;font-weight:900;padding:5px 14px;border-radius:999px;background:rgba(255,255,255,0.2);">
                のぞきみ ぼうし カバー
              </div>
              <h2 class="oyako-shield__title">バッターに わたしてね！</h2>
              <p class="oyako-shield__sub">
                つぎは バッター「${batter.name}」の ばんだよ！
              </p>
              <button type="button" class="btn btn--success" id="oyako-shield-ok-btn"
                      style="min-width:220px;min-height:56px;font-size:1.15rem;">
                じゅんび OK！
              </button>
            </div>
          `;
          root.querySelector('#oyako-shield-ok-btn').addEventListener('click', () => {
            sound.tap();
            duel.step = 'batter_ready';
            render();
          });
          return;
        }

        if (duel.step === 'batter_ready' || duel.step === 'batter_pitching') {
          root.className = 'match-screen';
          const bDots = [0, 1, 2]
            .map((i) => `<span class="bso-dot ${i < duel.balls ? 'is-b' : ''}"></span>`)
            .join('');
          const sDots = [0, 1]
            .map((i) => `<span class="bso-dot ${i < duel.strikes ? 'is-s' : ''}"></span>`)
            .join('');

          root.innerHTML = `
            <div class="scoreboard" style="grid-template-columns:1fr auto;">
              <div style="font-weight:900;font-size:0.92rem;">
                バッター：${batter.name}（${duel.batterHand === 'left' ? 'ひだり' : 'みぎ'}）
              </div>
              <div class="bso-lamp" style="flex-direction:row;gap:10px;font-size:0.78rem;">
                <div class="bso-row"><span class="bso-label">B</span>${bDots}</div>
                <div class="bso-row"><span class="bso-label">S</span>${sDots}</div>
              </div>
            </div>
            <div class="match-stage" id="oyako-stage">
              <canvas id="oyako-canvas"></canvas>
              <div class="stage-banner" id="oyako-banner" style="display:none;"></div>
            </div>
            <div class="match-panel" id="oyako-panel"></div>
          `;

          const canvasEl = root.querySelector('#oyako-canvas');
          const panelEl = root.querySelector('#oyako-panel');
          const bannerEl = root.querySelector('#oyako-banner');

          const resolveAtBatOrContinue = ({
            resultType,
            resultLabel,
            guessMatched,
            headline,
          }) => {
            const pitch = duel.activePitch;
            duel.pitchHistory.push({
              num: duel.pitchHistory.length + 1,
              typeId: pitch.typeId,
              typeLabel: pitch.typeLabel,
              cellId: pitch.cellId,
              isStrike: pitch.isStrike,
              zoneLabel: pitch.zoneLabel,
              guessCourse: duel.guessCourse,
              guessMatched,
              resultLabel,
            });

            if (resultType === 'ball') {
              duel.balls += 1;
            } else if (resultType === 'called_strike' || resultType === 'miss') {
              duel.strikes += 1;
            } else if (resultType === 'foul' && duel.strikes < 2) {
              duel.strikes += 1;
            }

            let decided = false;
            if (duel.balls >= 4) {
              decided = true;
              duel.finalWinner = 'batter';
              duel.finalHeadline = 'フォアボール！ バッターの かち！';
            } else if (duel.strikes >= 3) {
              decided = true;
              duel.finalWinner = 'pitcher';
              duel.finalHeadline = 'さんしん！ ピッチャーの かち！';
            } else if (['single', 'double', 'triple', 'homerun'].includes(resultType)) {
              decided = true;
              duel.finalWinner = 'batter';
              duel.finalHeadline = `${resultLabel} バッターの かち！`;
            } else if (resultType === 'grounder' || resultType === 'fly') {
              decided = true;
              duel.finalWinner = 'pitcher';
              duel.finalHeadline = `${resultLabel} ピッチャーの かち！`;
            }

            duel.lastReveal = {
              pitch,
              guessCourse: duel.guessCourse,
              guessMatched,
              headline,
              decided,
              resultType,
            };

            if (decided) {
              const goodTakes = duel.pitchHistory.filter((h) => h.resultLabel.includes('ナイセン')).length;
              const judgments = duel.pitchHistory
                .filter((h) => !h.isStrike)
                .map((h) => h.resultLabel.includes('ナイセン'));
              const { newlyUnlockedBadges } = updatePlayerProgress({
                counterDeltas: {
                  oyakoMatches: 1,
                  homeRuns: resultType === 'homerun' ? 1 : 0,
                  goodTakes,
                },
                addBallJudgments: judgments,
              });
              notifyNewBadges(newlyUnlockedBadges);
            }

            setTimer(() => {
              duel.step = 'reveal';
              render();
            }, 650);
          };

          const handleSwing = () => {
            if (duel.step !== 'batter_pitching' || duel.swingDone || !duel.activePitch) return;
            duel.swingDone = true;
            const idealT = duel.activePitch.travelDuration * 0.92;
            const timingOffsetMs = (duel.pitchElapsed - idealT) * 1000;
            const res = resolveSwing({
              pitch: duel.activePitch,
              action: 'hit',
              timingOffsetMs,
              level: duel.level,
              batterHand: duel.batterHand,
              guessCourse: duel.guessCourse,
            });
            duel.swingAnimTimer = 0.36;

            if (res.resultType === 'miss') {
              sound.swingMiss();
              bannerEl.style.display = 'block';
              bannerEl.className = 'stage-banner stage-banner--alert';
              bannerEl.textContent = res.hitLabel;
            } else if (res.resultType === 'foul' || res.resultType === 'grounder' || res.resultType === 'fly') {
              sound.batDull();
              duel.burstLabel = res.guessMatched ? 'よみあたり！' : 'カッ！';
              duel.burstColor = res.guessMatched ? '#f59e0b' : '#fde047';
              duel.burstAnimTimer = 0.55;
              bannerEl.style.display = 'block';
              bannerEl.className = `stage-banner${res.guessMatched ? ' stage-banner--gold' : ''}`;
              bannerEl.textContent = res.guessMatched ? `よみあたり！ ${res.hitLabel}` : res.hitLabel;
            } else {
              sound.batCrack();
              duel.burstLabel = res.guessMatched ? 'よみあたり！' : 'カキーン！';
              duel.burstColor = res.guessMatched ? '#f59e0b' : '#fde047';
              duel.burstAnimTimer = 0.65;
              bannerEl.style.display = 'block';
              bannerEl.className = `stage-banner ${res.guessMatched ? 'stage-banner--gold' : 'stage-banner--good'}`;
              bannerEl.textContent = res.hitLabel;
              setTimer(() => sound.cheer(), 180);
            }

            resolveAtBatOrContinue({
              resultType: res.resultType,
              resultLabel: res.hitLabel,
              guessMatched: res.guessMatched,
              headline: res.guessMatched ? `よみあたり！ ${res.hitLabel}` : res.hitLabel,
            });
          };

          const handleTakeFinish = () => {
            if (duel.step !== 'batter_pitching' || duel.swingDone || !duel.activePitch) return;
            duel.swingDone = true;
            const res = resolveTake({
              pitch: duel.activePitch,
              guessCourse: duel.guessCourse,
            });
            sound.mittPop();
            if (res.isNaisen) sound.correct();
            bannerEl.style.display = 'block';
            bannerEl.className = `stage-banner ${res.isNaisen ? 'stage-banner--good' : 'stage-banner--alert'}`;
            bannerEl.textContent = res.headline;

            resolveAtBatOrContinue({
              resultType: res.outcome,
              resultLabel: res.headline,
              guessMatched: res.guessMatched,
              headline: res.headline,
            });
          };

          const renderBatterPanel = () => {
            if (duel.step === 'batter_ready') {
              const guesses = [
                { id: 'in', label: 'インコース' },
                { id: 'mid', label: 'まんなか' },
                { id: 'out', label: 'アウトコース' },
                { id: 'take', label: 'みのがしねらい' },
              ];
              panelEl.innerHTML = `
                <div style="font-size:0.76rem;font-weight:800;color:var(--ink-soft);text-align:center;">
                  よそうを えらぶと ミートばいりつ UP！（えらばなくても OK）
                </div>
                <div class="action-seg action-seg--4">
                  ${guesses
                    .map(
                      (g) => `
                        <button type="button" class="seg-btn ${duel.guessCourse === g.id ? 'is-active' : ''}" data-guess="${g.id}">
                          <span>${g.label}</span>
                        </button>
                      `
                    )
                    .join('')}
                </div>
                <button type="button" class="btn btn--primary btn--full" id="oyako-throw-btn">
                  ピッチャー なげて！
                </button>
              `;
              panelEl.querySelectorAll('[data-guess]').forEach((b) => {
                b.addEventListener('click', () => {
                  sound.switch();
                  const val = b.dataset.guess;
                  duel.guessCourse = duel.guessCourse === val ? null : val;
                  renderBatterPanel();
                });
              });
              panelEl.querySelector('#oyako-throw-btn').addEventListener('click', () => {
                sound.pitchWhoosh();
                duel.step = 'batter_pitching';
                duel.pitchElapsed = 0;
                duel.swingDone = false;
                renderBatterPanel();
              });
            } else {
              panelEl.innerHTML = `
                <button type="button" class="btn btn--danger btn--full" id="oyako-swing-btn"
                        style="min-height:56px;font-size:1.15rem;">
                  スイング！！（みのがす ときは そのまま）
                </button>
              `;
              panelEl.querySelector('#oyako-swing-btn').addEventListener('click', handleSwing);
            }
          };

          renderBatterPanel();

          canvasEl.addEventListener('click', () => {
            if (duel.step === 'batter_pitching' && !duel.swingDone) {
              handleSwing();
            }
          });

          const pitcherTeam = getTeamColor(pitcher.teamColorId);
          const batterTeam = getTeamColor(batter.teamColorId);

          canvasMgr = new CanvasManager(canvasEl);
          canvasMgr.startLoop((ctx, { width, height, dt, elapsed }) => {
            if (duel.swingAnimTimer > 0) duel.swingAnimTimer = Math.max(0, duel.swingAnimTimer - dt);
            if (duel.burstAnimTimer > 0) duel.burstAnimTimer = Math.max(0, duel.burstAnimTimer - dt);

            drawStadiumView(ctx, width, height, {
              time: elapsed,
              scoreboard: `B${duel.balls} S${duel.strikes}`,
              strikeZone: {
                visible: duel.level === 'easy',
                showEasyGuide: duel.level === 'easy',
              },
            });

            drawChibiPlayer(ctx, width * 0.5, height * 0.65, {
              scale: Math.min(0.62, width / 560),
              teamColor: pitcherTeam || PITCHER_TEAM,
              role: 'pitcher',
              pose: duel.step === 'batter_pitching' && duel.pitchElapsed < 0.35 ? 'pitch' : 'idle',
              pitchProgress: Math.min(1, duel.pitchElapsed / 0.35),
              time: elapsed,
            });

            const isLeft = duel.batterHand === 'left';
            drawChibiPlayer(ctx, isLeft ? width * 0.66 : width * 0.34, height * 0.87, {
              scale: Math.min(0.92, Math.max(0.68, height / 235)),
              teamColor: batterTeam,
              role: 'batter',
              facing: isLeft ? -1 : 1,
              pose: duel.swingAnimTimer > 0 ? 'swing' : 'ready',
              swingProgress: duel.swingAnimTimer > 0 ? 1 - duel.swingAnimTimer / 0.36 : 0,
              time: elapsed,
            });

            if (duel.step === 'batter_pitching' && duel.activePitch && !duel.swingDone) {
              duel.pitchElapsed += dt;
              const p = Math.min(1, duel.pitchElapsed / duel.activePitch.travelDuration);
              const targetPt = getZoneScreenPoint(duel.activePitch, width, height);
              const startX = width * 0.5;
              const startY = height * 0.58;
              const arcY = -Math.sin(p * Math.PI) * (duel.activePitch.typeId === 'slow' ? 28 : 10);
              const curveX = Math.sin(p * Math.PI) * duel.activePitch.curve * 42;
              const bx = startX + (targetPt.x - startX) * p + curveX;
              const by = startY + (targetPt.y - startY) * p + arcY;
              drawBaseball(ctx, bx, by, 4 + p * 8, { spin: p * 22, shadow: false });
              if (p >= 1) {
                handleTakeFinish();
              }
            }

            if (duel.burstAnimTimer > 0) {
              const p = 1 - duel.burstAnimTimer / 0.65;
              drawImpactBurst(ctx, width * 0.5, height * 0.6, p, {
                color: duel.burstColor,
                label: duel.burstLabel,
              });
            }
          });
          return;
        }

        if (duel.step === 'reveal' && duel.lastReveal) {
          root.className = 'match-screen match-screen--scroll';
          const rev = duel.lastReveal;
          const guessText =
            rev.guessCourse === 'in'
              ? 'インコース'
              : rev.guessCourse === 'mid'
              ? 'まんなか'
              : rev.guessCourse === 'out'
              ? 'アウトコース'
              : rev.guessCourse === 'take'
              ? 'みのがしねらい'
              : 'よそう なし';

          root.innerHTML = `
            <div class="oyako-setup-card">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <span class="game-overlay__pill" style="background:${rev.guessMatched ? '#fef08a' : '#dbeafe'};color:${rev.guessMatched ? '#92400e' : '#1d4ed8'};">
                  たねあかし タイム！
                </span>
                <span style="font-size:0.8rem;font-weight:900;color:var(--ink-soft);">
                  B ${duel.balls} / S ${duel.strikes}
                </span>
              </div>

              <div style="font-size:1.18rem;font-weight:900;color:var(--ink);text-align:center;">
                ${rev.headline}
              </div>

              ${renderZoneGridHTML({
                interactive: false,
                batterHand: duel.batterHand,
                pitchedCellId: rev.pitch.cellId,
                guessCourse: rev.guessCourse,
              })}

              <div style="display:flex;justify-content:center;gap:14px;flex-wrap:wrap;font-size:0.78rem;font-weight:800;">
                <span><strong style="color:#dc2626;">★</strong> なげた ばしょ（${rev.pitch.typeLabel}・${rev.pitch.zoneLabel}）</span>
                <span><strong style="color:#0284c7;">■</strong> バッターの よそう（${guessText}）</span>
              </div>

              <button type="button" class="btn btn--primary btn--full" id="oyako-reveal-next-btn">
                ${rev.decided ? 'けっかを みる！' : 'つぎの たまへ'}
              </button>
            </div>
          `;

          const goNext = () => {
            duel.step = rev.decided ? 'result' : 'pitcher_pick';
            render();
          };
          root.querySelector('#oyako-reveal-next-btn').addEventListener('click', () => {
            sound.tap();
            goNext();
          });
          setTimer(goNext, 2200);
          return;
        }

        // Step 6: result & numbered pitch chart
        root.className = 'match-screen match-screen--scroll';
        const isBatterWin = duel.finalWinner === 'batter';
        if (isBatterWin) sound.fanfare();
        else sound.correct();

        root.innerHTML = `
          <div class="oyako-setup-card">
            <div style="text-align:center;">
              <span class="game-overlay__pill" style="background:${isBatterWin ? '#fef08a' : '#dbeafe'};color:${isBatterWin ? '#92400e' : '#1d4ed8'};">
                1だせき けっちゃく！
              </span>
              <h2 style="margin:8px 0 4px;font-size:1.25rem;font-weight:900;color:var(--ink);">
                ${duel.finalHeadline}
              </h2>
              <div style="font-size:0.84rem;font-weight:800;color:var(--ink-soft);">
                ピッチャー ${pitcher.name} vs バッター ${batter.name}
              </div>
            </div>

            <div>
              <div style="text-align:center;font-size:0.82rem;font-weight:900;color:var(--ink);margin-bottom:6px;">
                ぜんとうきゅう チャート（ばんごう じゅん）
              </div>
              ${renderZoneGridHTML({
                interactive: false,
                batterHand: duel.batterHand,
                historyPitches: duel.pitchHistory,
              })}
              <div style="text-align:center;font-size:0.72rem;font-weight:700;color:var(--ink-soft);margin-top:4px;">
                あお＝ストライク ／ みどり＝ボール
              </div>
            </div>

            <div class="history-list">
              ${duel.pitchHistory
                .map(
                  (h) =>
                    `<span class="history-tag">${h.num}. ${h.typeLabel}（${h.zoneLabel}）→ ${h.resultLabel}${h.guessMatched ? ' ★よみあたり' : ''}</span>`
                )
                .join('')}
            </div>

            <button type="button" class="btn btn--success btn--full" id="oyako-swap-btn">
              こうしゅ こうたいして もう1かい！
            </button>
            <button type="button" class="btn btn--secondary btn--full" id="oyako-setup-btn">
              せっていを かえる
            </button>
          </div>
        `;

        root.querySelector('#oyako-swap-btn').addEventListener('click', () => {
          sound.whistle();
          const prevPitcher = duel.pitcherId;
          duel.pitcherId = duel.batterId;
          duel.batterId = prevPitcher;
          resetAtBat();
          duel.step = 'pitcher_pick';
          render();
        });
        root.querySelector('#oyako-setup-btn').addEventListener('click', () => {
          sound.tap();
          resetAtBat();
          duel.step = 'setup';
          render();
        });
      };

      render();
    },

    unmount() {
      unmounted = true;
      clearAllTimers();
    },
  };
}
