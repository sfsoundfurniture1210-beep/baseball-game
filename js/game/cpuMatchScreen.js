import {
  getActivePlayer,
  getLevelConfig,
  getTeamColor,
  updatePlayerProgress,
} from '../core/state.js';
import { navigate, goBack } from '../core/router.js';
import { sound } from '../core/audio.js';
import { CanvasManager } from '../engine/canvasManager.js';
import {
  drawStadiumView,
  drawTopDownField,
  getTopDownMetrics,
} from '../engine/fieldRenderer.js';
import {
  drawBaseball,
  drawChibiPlayer,
  drawImpactBurst,
} from '../engine/characterRenderer.js';
import {
  PITCH_TYPES,
  ZONE_CELLS,
  getPitchingHint,
  pickPrePitchCheck,
  pickDecisionScenario,
} from '../data/gameScenarios.js';
import {
  createPitch,
  pickCpuPitch,
  resolveTake,
  resolveSwing,
  resolveCpuAtBat,
  applyPlayOutcome,
  notifyNewBadges,
} from './baseballLogic.js';
import {
  renderScoreboardHTML,
  renderZoneGridHTML,
  showPrePitchOverlay,
  showDecisionOverlay,
} from './gameOverlays.js';

const CPU_TEAM = {
  primary: '#ef4444',
  secondary: '#f87171',
  dark: '#b91c1c',
  light: '#fee2e2',
  capVisor: '#7f1d1d',
};

export function createCpuMatchScreen() {
  let canvasMgr = null;
  let unmounted = false;
  let cleanupOverlay = null;
  let rafMeterId = null;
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
    if (rafMeterId !== null) {
      cancelAnimationFrame(rafMeterId);
      rafMeterId = null;
    }
    if (cleanupOverlay) {
      cleanupOverlay();
      cleanupOverlay = null;
    }
  };

  return {
    mount(container) {
      unmounted = false;
      const player = getActivePlayer();
      const level = player.level || 'easy';
      const levelCfg = getLevelConfig(level);
      const teamColor = getTeamColor(player.teamColorId);

      const state = {
        inning: 1,
        half: 'top', // 'top' = player bats, 'bottom' = player pitches
        playerScore: 0,
        cpuScore: 0,
        outs: 0,
        balls: 0,
        strikes: 0,
        runners: [false, false, false],
        hasKoedashiBuff: false,
        cpuBuntStance: false,
        prePitchCountInInning: 0,
        decisionCountInInning: 0,
        usedPrePitchIds: new Set(),
        usedDecisionIds: new Set(),

        phase: 'bat_ready',
        batterAction: 'hit', // 'hit' | 'bunt' | 'take'
        selectedPitchType: 'fast',
        selectedCellId: 12,
        meterPos: 50,
        meterDir: 1,

        activePitch: null,
        pitchElapsed: 0,
        swingDone: false,
        swingAnimTimer: 0,
        burstAnimTimer: 0,
        burstLabel: '',
        burstColor: '#fde047',
        pitchAnimTimer: 0,

        viewMode: 'stadium', // 'stadium' | 'topdown'
        topDownAnim: null,
        bannerText: '',
        bannerTone: '', // '' | 'gold' | 'good' | 'alert'

        stats: {
          hits: 0,
          homeRuns: 0,
          goodTakes: 0,
          pullHits: 0,
          oppositeHits: 0,
          buntSuccess: 0,
          prePitchCorrect: 0,
          prePitchTotal: 0,
          decisionCorrect: 0,
          decisionTotal: 0,
          strikeoutsThrown: 0,
          ballJudgments: [],
        },
        savedProgress: false,
      };

      const root = document.createElement('section');
      root.className = 'match-screen';
      root.innerHTML = `
        <div id="cpu-scoreboard"></div>
        <div class="match-stage" id="cpu-stage">
          <canvas id="cpu-canvas"></canvas>
          <div class="stage-banner" id="cpu-banner" style="display:none;"></div>
          <div class="stage-coach-hint" id="cpu-coach-hint" style="display:none;"></div>
        </div>
        <div class="match-panel" id="cpu-panel"></div>
      `;
      container.appendChild(root);

      const scoreboardEl = root.querySelector('#cpu-scoreboard');
      const stageEl = root.querySelector('#cpu-stage');
      const canvasEl = root.querySelector('#cpu-canvas');
      const bannerEl = root.querySelector('#cpu-banner');
      const coachHintEl = root.querySelector('#cpu-coach-hint');
      const panelEl = root.querySelector('#cpu-panel');

      const updateBanner = (text = '', tone = '') => {
        state.bannerText = text;
        state.bannerTone = tone;
        if (!text) {
          bannerEl.style.display = 'none';
          return;
        }
        bannerEl.style.display = 'block';
        bannerEl.className = `stage-banner${tone ? ` stage-banner--${tone}` : ''}`;
        bannerEl.textContent = text;
      };

      const updateCoachHint = (text = '') => {
        if (!text) {
          coachHintEl.style.display = 'none';
          return;
        }
        coachHintEl.style.display = 'block';
        coachHintEl.textContent = text;
      };

      const renderScoreboard = () => {
        scoreboardEl.innerHTML = renderScoreboardHTML(state);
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

      const getFieldPoint = (m, key) => {
        const map = {
          home: m.home,
          first: m.first,
          second: m.second,
          third: m.third,
          p: m.mound,
          '1b': m.fielders[3],
          '2b': m.fielders[4],
          '3b': m.fielders[5],
          ss: m.fielders[6],
          lf: m.fielders[7],
          cf: m.fielders[8],
          rf: m.fielders[9],
          rcf: {
            x: (m.fielders[8].x + m.fielders[9].x) * 0.5,
            y: (m.fielders[8].y + m.fielders[9].y) * 0.5,
          },
          cut_rf: {
            x: (m.fielders[9].x + m.home.x) * 0.45,
            y: (m.fielders[9].y + m.home.y) * 0.45,
          },
          foul: { x: m.home.x + 56, y: m.home.y - 16 },
        };
        return map[key] || m.second;
      };

      const playTopDownAnim = ({ hitTarget, throwTargets = [], highlightBases = [] }, onDone) => {
        state.viewMode = 'topdown';
        state.topDownAnim = {
          t: 0,
          duration: throwTargets.length > 0 ? 1.35 : 0.95,
          hitTarget: hitTarget || 'cf',
          throwTargets,
          highlightBases,
        };
        setTimer(() => {
          state.viewMode = 'stadium';
          state.topDownAnim = null;
          onDone();
        }, (state.topDownAnim.duration + 0.1) * 1000);
      };

      const checkGameEndOrSwitch = () => {
        // Walk-off check in bottom of 3rd
        if (state.inning === 3 && state.half === 'bottom' && state.cpuScore > state.playerScore) {
          finishMatch();
          return;
        }
        if (state.outs >= 3) {
          state.outs = 0;
          state.balls = 0;
          state.strikes = 0;
          state.runners = [false, false, false];
          state.hasKoedashiBuff = false;
          state.prePitchCountInInning = 0;
          state.decisionCountInInning = 0;

          if (state.half === 'top') {
            if (state.inning === 3 && state.cpuScore > state.playerScore) {
              finishMatch();
              return;
            }
            state.half = 'bottom';
            updateBanner('3アウト チェンジ！ あなたは しゅび だ！', 'gold');
            sound.whistle();
            renderScoreboard();
            setTimer(startDefenseAtBat, 1200);
          } else {
            if (state.inning >= 3) {
              finishMatch();
              return;
            }
            state.inning += 1;
            state.half = 'top';
            updateBanner(`${state.inning}かい おもて！ あなたの こうげき！`, 'gold');
            sound.whistle();
            renderScoreboard();
            setTimer(startBatReady, 1200);
          }
          return;
        }

        if (state.half === 'top') {
          startBatReady();
        } else if (state.balls === 0 && state.strikes === 0) {
          startDefenseAtBat();
        } else {
          startPitchReady();
        }
      };

      const startBatReady = () => {
        state.phase = 'bat_ready';
        state.activePitch = null;
        state.swingDone = false;
        updateCoachHint(
          level === 'easy'
            ? 'コーチ「ストライク ゾーンが ひかった ところに タイミングを あわせよう！」'
            : 'コーチ「はやめは ひっぱり、ひきつけは ながしうち！ ボールだまは ナイセン！」'
        );
        renderScoreboard();
        renderPanel();
      };

      const startBatPitch = () => {
        if (state.phase !== 'bat_ready') return;
        state.phase = 'bat_pitching';
        state.activePitch = pickCpuPitch({
          balls: state.balls,
          strikes: state.strikes,
          level,
          batterHand: 'right',
        });
        state.pitchElapsed = 0;
        state.swingDone = false;
        updateBanner('');
        updateCoachHint('');
        sound.pitchWhoosh();
        renderPanel();
      };

      const triggerBatterSwing = () => {
        if (state.phase !== 'bat_pitching' || state.swingDone || !state.activePitch) return;
        state.swingDone = true;
        if (!state.activePitch.isStrike) {
          state.stats.ballJudgments.push(false);
          const { newlyUnlockedBadges } = updatePlayerProgress({ addBallJudgments: [false] });
          notifyNewBadges(newlyUnlockedBadges);
        }
        const idealT = state.activePitch.travelDuration * 0.92;
        const timingOffsetMs = (state.pitchElapsed - idealT) * 1000;
        const res = resolveSwing({
          pitch: state.activePitch,
          action: state.batterAction === 'bunt' ? 'bunt' : 'hit',
          timingOffsetMs,
          level,
          batterHand: 'right',
        });

        state.phase = 'bat_resolve';
        state.swingAnimTimer = 0.36;

        if (res.resultType === 'miss') {
          sound.swingMiss();
          updateBanner(res.hitLabel, 'alert');
          updateCoachHint(`コーチ「${res.coachNote}」`);
          applyPlayOutcome(state, 'miss');
          renderScoreboard();
          renderPanel();
          setTimer(checkGameEndOrSwitch, 1200);
          return;
        }

        if (res.resultType === 'bunt_ok') {
          sound.batBunt();
          state.burstLabel = 'コツン！';
          state.burstColor = '#fde047';
          state.burstAnimTimer = 0.55;
          state.stats.buntSuccess += 1;
        } else if (res.resultType === 'foul') {
          sound.batDull();
          state.burstLabel = 'ファウル！';
          state.burstColor = '#cbd5e1';
          state.burstAnimTimer = 0.45;
        } else if (res.resultType === 'grounder' || res.resultType === 'fly') {
          sound.batDull();
          state.burstLabel = 'カッ！';
          state.burstColor = '#fde047';
          state.burstAnimTimer = 0.45;
        } else {
          sound.batCrack();
          state.burstLabel = res.resultType === 'homerun' ? 'ホームラン！' : 'カキーン！';
          state.burstColor = res.resultType === 'homerun' ? '#f59e0b' : '#fde047';
          state.burstAnimTimer = 0.65;
          state.stats.hits += 1;
          const hitDeltas = {};
          if (res.resultType === 'homerun') {
            state.stats.homeRuns += 1;
            hitDeltas.homeRuns = 1;
          }
          if (res.isPullBonus) {
            state.stats.pullHits += 1;
            hitDeltas.pullHits = 1;
          }
          if (res.isOppositeBonus) {
            state.stats.oppositeHits += 1;
            hitDeltas.oppositeHits = 1;
          }
          if (Object.keys(hitDeltas).length > 0) {
            const { newlyUnlockedBadges } = updatePlayerProgress({ counterDeltas: hitDeltas });
            notifyNewBadges(newlyUnlockedBadges);
          }
        }

        if (res.resultType === 'foul') {
          updateBanner(res.hitLabel, '');
          updateCoachHint(`コーチ「${res.coachNote}」`);
          applyPlayOutcome(state, 'foul');
          renderScoreboard();
          renderPanel();
          setTimer(checkGameEndOrSwitch, 1150);
          return;
        }

        // Check if a running decision scenario (O1..O6) triggers on this live ball
        let ballType = null;
        if (['single', 'double', 'triple'].includes(res.resultType)) ballType = 'hit_play';
        else if (res.resultType === 'fly') ballType = 'outfield_fly';
        else if (res.resultType === 'grounder') ballType = 'infield_grounder';
        else if (res.resultType === 'liner') ballType = 'infield_liner';

        const decScenario =
          ballType && state.decisionCountInInning < 2
            ? pickDecisionScenario(
                'running',
                { outs: state.outs, runners: state.runners, ballType },
                level,
                state.usedDecisionIds
              )
            : null;

        if (decScenario) {
          state.decisionCountInInning += 1;
          state.usedDecisionIds.add(decScenario.id);
          const coachSignal = decScenario.hasCoachSignal
            ? Math.random() < 0.5
              ? 'wave'
              : 'stop'
            : null;

          updateBanner('やきゅうのう タイム！', 'gold');
          sound.whistle();
          renderPanel();

          setTimer(() => {
            cleanupOverlay = showDecisionOverlay(root, {
              scenario: decScenario,
              level,
              coachSignal,
              onChoose: ({ choice, showResultCard }) => {
                playTopDownAnim(choice.outcome.anim, () => {
                  applyPlayOutcome(state, null, choice.outcome);
                  renderScoreboard();
                  showResultCard();
                });
              },
              onContinue: ({ isCorrect }) => {
                cleanupOverlay = null;
                state.stats.decisionTotal += 1;
                if (isCorrect) state.stats.decisionCorrect += 1;
                const { newlyUnlockedBadges } = updatePlayerProgress({
                  counterDeltas: {
                    decisionTotal: 1,
                    decisionCorrect: isCorrect ? 1 : 0,
                  },
                });
                notifyNewBadges(newlyUnlockedBadges);
                updateBanner('');
                checkGameEndOrSwitch();
              },
            });
          }, 350);
          return;
        }

        // Standard top-down play animation
        const bannerTone = ['single', 'double', 'triple', 'homerun', 'bunt_ok'].includes(res.resultType)
          ? 'good'
          : '';
        updateBanner(res.hitLabel, bannerTone);
        updateCoachHint(`コーチ「${res.coachNote}」`);

        if (res.resultType === 'homerun') {
          setTimer(() => sound.fanfare(), 200);
        } else if (bannerTone === 'good') {
          setTimer(() => sound.cheer(), 200);
        }

        const isOutBall = res.resultType === 'grounder' || res.resultType === 'fly';
        playTopDownAnim(
          {
            hitTarget: res.fieldZone,
            throwTargets: isOutBall ? ['first'] : [],
            highlightBases: isOutBall ? ['first'] : [],
          },
          () => {
            applyPlayOutcome(state, res.resultType);
            renderScoreboard();
            checkGameEndOrSwitch();
          }
        );
      };

      const finishBatterPitchTake = () => {
        if (state.phase !== 'bat_pitching' || state.swingDone) return;
        state.swingDone = true;
        state.phase = 'bat_resolve';
        const res = resolveTake({ pitch: state.activePitch });
        sound.mittPop();

        if (res.isNaisen) {
          state.stats.goodTakes += 1;
          state.stats.ballJudgments.push(true);
          const { newlyUnlockedBadges } = updatePlayerProgress({
            counterDeltas: { goodTakes: 1 },
            addBallJudgments: [true],
          });
          notifyNewBadges(newlyUnlockedBadges);
          sound.correct();
          updateBanner(res.headline, 'good');
        } else {
          updateBanner(res.headline, 'alert');
        }
        updateCoachHint(`コーチ「${res.coachNote}」`);

        applyPlayOutcome(state, res.outcome);
        renderScoreboard();
        renderPanel();
        setTimer(checkGameEndOrSwitch, 1250);
      };

      const startDefenseAtBat = () => {
        state.hasKoedashiBuff = false;
        state.cpuBuntStance =
          state.outs < 2 &&
          state.runners[0] &&
          Math.random() < (level === 'challenge' ? 0.45 : 0.22);

        const canTriggerPrePitch =
          state.prePitchCountInInning < 2 && state.balls === 0 && state.strikes === 0;

        if (canTriggerPrePitch) {
          const checkScenario = pickPrePitchCheck(
            {
              outs: state.outs,
              runners: state.runners,
              cpuBuntStance: state.cpuBuntStance,
            },
            level,
            state.usedPrePitchIds
          );

          if (checkScenario) {
            state.phase = 'pitch_precheck';
            state.prePitchCountInInning += 1;
            state.usedPrePitchIds.add(checkScenario.id);
            updateBanner('');
            updateCoachHint('');
            renderScoreboard();
            renderPanel();

            cleanupOverlay = showPrePitchOverlay(root, {
              scenario: checkScenario,
              ctx: {
                outs: state.outs,
                runners: state.runners,
                cpuBuntStance: state.cpuBuntStance,
              },
              level,
              onComplete: ({ isCorrect }) => {
                cleanupOverlay = null;
                state.stats.prePitchTotal += 1;
                if (isCorrect) {
                  state.stats.prePitchCorrect += 1;
                  state.hasKoedashiBuff = true;
                }
                const { newlyUnlockedBadges } = updatePlayerProgress({
                  counterDeltas: {
                    prePitchTotal: 1,
                    prePitchCorrect: isCorrect ? 1 : 0,
                  },
                });
                notifyNewBadges(newlyUnlockedBadges);
                renderScoreboard();
                startPitchReady();
              },
            });
            return;
          }
        }

        startPitchReady();
      };

      const startPitchReady = () => {
        state.phase = 'pitch_ready';
        state.activePitch = null;
        updateBanner(state.cpuBuntStance ? 'バッターが バントの かまえ！' : '');
        updateCoachHint(getPitchingHint({ ...state, level }));
        renderScoreboard();
        renderPanel();
      };

      const startPitchMeter = () => {
        if (state.phase !== 'pitch_ready') return;
        state.phase = 'pitch_meter';
        state.meterPos = 15;
        state.meterDir = 1;
        updateCoachHint('まんなかの みどりに あわせて リリース！');
        renderPanel();

        let lastTs = performance.now();
        const speed = level === 'easy' ? 95 : 145;
        const stepMeter = (now) => {
          if (unmounted || state.phase !== 'pitch_meter') return;
          const dt = Math.min(0.05, (now - lastTs) / 1000);
          lastTs = now;
          state.meterPos += state.meterDir * speed * dt;
          if (state.meterPos >= 98) {
            state.meterPos = 98;
            state.meterDir = -1;
          } else if (state.meterPos <= 2) {
            state.meterPos = 2;
            state.meterDir = 1;
          }
          const cursorEl = panelEl.querySelector('#pitch-meter-cursor');
          if (cursorEl) cursorEl.style.left = `${state.meterPos}%`;
          rafMeterId = requestAnimationFrame(stepMeter);
        };
        rafMeterId = requestAnimationFrame(stepMeter);
      };

      const releasePitch = () => {
        if (state.phase !== 'pitch_meter') return;
        if (rafMeterId !== null) {
          cancelAnimationFrame(rafMeterId);
          rafMeterId = null;
        }
        const dist = Math.abs(state.meterPos - 50);
        const accuracy = dist <= 12 ? 'perfect' : dist <= 28 ? 'good' : 'miss';

        state.phase = 'pitch_anim';
        state.pitchAnimTimer = 0.55;
        state.activePitch = createPitch({
          typeId: state.selectedPitchType,
          cellId: state.selectedCellId,
          level,
          accuracy,
          batterHand: 'right',
        });
        state.pitchElapsed = 0;
        sound.pitchWhoosh();
        updateCoachHint(
          accuracy === 'perfect'
            ? 'ナイス コントロール！ ぴったりの ばしょだ！'
            : accuracy === 'good'
            ? 'いい たま！'
            : 'あわてず まんなかを ねらおう！'
        );
        renderPanel();
      };

      const finishCpuPitchResult = () => {
        if (state.phase !== 'pitch_anim' || !state.activePitch) return;
        state.phase = 'pitch_resolve';
        const res = resolveCpuAtBat({
          pitch: state.activePitch,
          accuracy: 'perfect',
          level,
          hasKoedashiBuff: state.hasKoedashiBuff,
          cpuBuntStance: state.cpuBuntStance,
        });

        if (res.resultType === 'ball' || res.resultType === 'called_strike' || res.resultType === 'miss') {
          sound.mittPop();
          const willStrikeout =
            (res.resultType === 'called_strike' || res.resultType === 'miss') &&
            state.strikes >= 2;
          if (willStrikeout) {
            state.stats.strikeoutsThrown += 1;
            sound.outCall();
            updateBanner('さんしん アウト！', 'good');
          } else {
            updateBanner(res.hitLabel, res.resultType === 'ball' ? '' : 'good');
          }
          applyPlayOutcome(state, res.resultType);
          renderScoreboard();
          setTimer(checkGameEndOrSwitch, 1100);
          return;
        }

        if (res.resultType === 'foul') {
          sound.batDull();
          updateBanner(res.hitLabel, '');
          applyPlayOutcome(state, 'foul');
          renderScoreboard();
          setTimer(checkGameEndOrSwitch, 1050);
          return;
        }

        sound.batCrack();
        // Check if defense decision scenario (D1..D7) matches
        const decScenario =
          res.ballType && state.decisionCountInInning < 2
            ? pickDecisionScenario(
                'defense',
                { outs: state.outs, runners: state.runners, ballType: res.ballType },
                level,
                state.usedDecisionIds
              )
            : null;

        if (decScenario) {
          state.decisionCountInInning += 1;
          state.usedDecisionIds.add(decScenario.id);
          updateBanner('やきゅうのう タイム！', 'gold');
          sound.whistle();
          renderPanel();

          setTimer(() => {
            cleanupOverlay = showDecisionOverlay(root, {
              scenario: decScenario,
              level,
              onChoose: ({ choice, showResultCard }) => {
                playTopDownAnim(choice.outcome.anim, () => {
                  applyPlayOutcome(state, null, choice.outcome);
                  renderScoreboard();
                  showResultCard();
                });
              },
              onContinue: ({ isCorrect }) => {
                cleanupOverlay = null;
                state.stats.decisionTotal += 1;
                if (isCorrect) state.stats.decisionCorrect += 1;
                const { newlyUnlockedBadges } = updatePlayerProgress({
                  counterDeltas: {
                    decisionTotal: 1,
                    decisionCorrect: isCorrect ? 1 : 0,
                  },
                });
                notifyNewBadges(newlyUnlockedBadges);
                updateBanner('');
                checkGameEndOrSwitch();
              },
            });
          }, 320);
          return;
        }

        // Standard CPU hit or out
        const isOut = res.resultType === 'grounder' || res.resultType === 'fly';
        updateBanner(res.hitLabel, isOut ? 'good' : 'alert');
        if (isOut) sound.outCall();

        playTopDownAnim(
          {
            hitTarget: res.fieldZone,
            throwTargets: isOut ? ['first'] : [],
            highlightBases: isOut ? ['first'] : [],
          },
          () => {
            applyPlayOutcome(state, res.resultType);
            renderScoreboard();
            checkGameEndOrSwitch();
          }
        );
      };

      const finishMatch = () => {
        state.phase = 'game_over';
        updateBanner('');
        updateCoachHint('');

        const playerWon = state.playerScore > state.cpuScore;
        const isDraw = state.playerScore === state.cpuScore;
        if (playerWon) sound.fanfare();
        else sound.whistle();

        if (!state.savedProgress) {
          state.savedProgress = true;
          const { newlyUnlockedBadges } = updatePlayerProgress({
            skillDeltas: {
              eye: state.stats.goodTakes * 3,
              contact: state.stats.hits * 3 + state.stats.pullHits * 2 + state.stats.oppositeHits * 2,
              pitching: state.stats.strikeoutsThrown * 3 + 2,
              defense: state.stats.prePitchCorrect * 3 + state.stats.decisionCorrect * 3 + 2,
              running: state.stats.decisionCorrect * 2 + 1,
              bunt: state.stats.buntSuccess * 4,
            },
            counterDeltas: {
              cpuGamesPlayed: 1,
              cpuGamesWon: playerWon ? 1 : 0,
            },
          });
          notifyNewBadges(newlyUnlockedBadges);
        }

        const headline = playerWon
          ? 'やったね！ あなたの かち！'
          : isDraw
          ? 'いい しょうぶ！ ひきわけ だ！'
          : 'おつかれさま！ つぎは かとう！';

        const overlay = document.createElement('div');
        overlay.className = 'game-overlay';
        overlay.innerHTML = `
          <div class="game-overlay__card">
            <div class="game-overlay__head">
              <span class="game-overlay__pill" style="background:${playerWon ? '#fef08a' : '#dbeafe'};color:${playerWon ? '#92400e' : '#1d4ed8'};">
                しあい しゅうりょう！
              </span>
            </div>
            <p class="game-overlay__prompt">${headline}</p>
            <div style="text-align:center;font-size:1.5rem;font-weight:900;color:var(--ink);">
              あなた ${state.playerScore} - ${state.cpuScore} CPU
            </div>
            <div class="summary-stats-grid">
              <div class="summary-stat">
                <span class="summary-stat__label">ヒット（ホームラン）</span>
                <span class="summary-stat__val">${state.stats.hits}ほん（${state.stats.homeRuns}）</span>
              </div>
              <div class="summary-stat">
                <span class="summary-stat__label">ナイセン（みきわめ）</span>
                <span class="summary-stat__val">${state.stats.goodTakes}かい</span>
              </div>
              <div class="summary-stat">
                <span class="summary-stat__label">こえだし チェック</span>
                <span class="summary-stat__val">${state.stats.prePitchCorrect} / ${state.stats.prePitchTotal}</span>
              </div>
              <div class="summary-stat">
                <span class="summary-stat__label">やきゅうのう タイム</span>
                <span class="summary-stat__val">${state.stats.decisionCorrect} / ${state.stats.decisionTotal}</span>
              </div>
            </div>
            <button type="button" class="btn btn--primary btn--full" id="cpu-replay-btn">
              もう 1かい あそぶ
            </button>
            <button type="button" class="btn btn--secondary btn--full" id="cpu-exit-btn">
              しあい めにゅー へ もどる
            </button>
          </div>
        `;
        root.appendChild(overlay);

        overlay.querySelector('#cpu-replay-btn').addEventListener('click', () => {
          sound.tap();
          navigate('shiai-cpu', {}, { replace: true });
        });
        overlay.querySelector('#cpu-exit-btn').addEventListener('click', () => {
          sound.back();
          goBack();
        });
        renderPanel();
      };

      const renderPanel = () => {
        if (state.half === 'top') {
          if (state.phase === 'bat_ready') {
            panelEl.innerHTML = `
              <div class="action-seg" role="group" aria-label="バッティング さくせん">
                <button type="button" class="seg-btn ${state.batterAction === 'hit' ? 'is-active' : ''}" data-bat-action="hit">
                  <span>ヒッティング</span>
                  <span class="seg-btn__sub">しっかり うつ</span>
                </button>
                <button type="button" class="seg-btn ${state.batterAction === 'bunt' ? 'is-active' : ''}" data-bat-action="bunt">
                  <span>おくりバント</span>
                  <span class="seg-btn__sub">ころがす</span>
                </button>
                <button type="button" class="seg-btn ${state.batterAction === 'take' ? 'is-active' : ''}" data-bat-action="take">
                  <span>まて</span>
                  <span class="seg-btn__sub">ボールを みる</span>
                </button>
              </div>
              <button type="button" class="btn btn--primary btn--full" id="cpu-bat-start-btn">
                ピッチャー なげて！
              </button>
            `;
            panelEl.querySelectorAll('[data-bat-action]').forEach((b) => {
              b.addEventListener('click', () => {
                sound.switch();
                state.batterAction = b.dataset.batAction;
                renderPanel();
              });
            });
            panelEl.querySelector('#cpu-bat-start-btn').addEventListener('click', startBatPitch);
          } else if (state.phase === 'bat_pitching') {
            if (state.batterAction === 'take') {
              panelEl.innerHTML = `
                <button type="button" class="btn btn--secondary btn--full" disabled>
                  ボールを よく みて まっている…（ナイセン ねらい）
                </button>
              `;
            } else {
              panelEl.innerHTML = `
                <button type="button" class="btn btn--danger btn--full" id="cpu-swing-btn"
                        style="min-height:58px;font-size:1.18rem;">
                  ${state.batterAction === 'bunt' ? 'バント する！' : 'スイング！！'}
                </button>
              `;
              panelEl.querySelector('#cpu-swing-btn').addEventListener('click', triggerBatterSwing);
            }
          } else {
            panelEl.innerHTML = `
              <div style="text-align:center;padding:10px;font-weight:900;color:var(--ink-soft);font-size:0.88rem;">
                プレイ しんこうちゅう…
              </div>
            `;
          }
          return;
        }

        // Bottom half (player pitches)
        if (state.phase === 'pitch_ready') {
          panelEl.innerHTML = `
            <div class="action-seg action-seg--2">
              <button type="button" class="seg-btn ${state.selectedPitchType === 'fast' ? 'is-active' : ''}" data-ptype="fast">
                <span>${PITCH_TYPES.fast.label}</span>
                <span class="seg-btn__sub">${PITCH_TYPES.fast.desc}</span>
              </button>
              <button type="button" class="seg-btn ${state.selectedPitchType === 'slow' ? 'is-active' : ''}" data-ptype="slow">
                <span>${PITCH_TYPES.slow.label}</span>
                <span class="seg-btn__sub">${PITCH_TYPES.slow.desc}</span>
              </button>
            </div>
            <div class="pitch-controls-row">
              ${renderZoneGridHTML({ selectedCellId: state.selectedCellId })}
              <button type="button" class="btn btn--primary" id="cpu-pitch-go-btn" style="flex:1;min-height:64px;">
                なげる！
              </button>
            </div>
          `;
          panelEl.querySelectorAll('[data-ptype]').forEach((b) => {
            b.addEventListener('click', () => {
              sound.switch();
              state.selectedPitchType = b.dataset.ptype;
              renderPanel();
            });
          });
          panelEl.querySelectorAll('[data-zone-cell]').forEach((cellBtn) => {
            cellBtn.addEventListener('click', () => {
              sound.tap();
              state.selectedCellId = Number(cellBtn.dataset.zoneCell);
              renderPanel();
            });
          });
          panelEl.querySelector('#cpu-pitch-go-btn').addEventListener('click', startPitchMeter);
        } else if (state.phase === 'pitch_meter') {
          panelEl.innerHTML = `
            <div class="timing-box">
              <div class="timing-bar">
                <div class="timing-bar__sweet"></div>
                <div class="timing-bar__cursor" id="pitch-meter-cursor" style="left:${state.meterPos}%;"></div>
              </div>
              <button type="button" class="btn btn--success btn--full" id="cpu-release-btn" style="min-height:52px;font-size:1.08rem;">
                いま リリース！
              </button>
            </div>
          `;
          panelEl.querySelector('#cpu-release-btn').addEventListener('click', releasePitch);
        } else {
          panelEl.innerHTML = `
            <div style="text-align:center;padding:10px;font-weight:900;color:var(--ink-soft);font-size:0.88rem;">
              ${state.phase === 'pitch_precheck' ? '1きゅうまえ チェックちゅう！' : 'プレイ しんこうちゅう…'}
            </div>
          `;
        }
      };

      canvasEl.addEventListener('click', () => {
        if (state.phase === 'bat_pitching' && state.batterAction !== 'take') {
          triggerBatterSwing();
        } else if (state.phase === 'pitch_meter') {
          releasePitch();
        }
      });

      canvasMgr = new CanvasManager(canvasEl);
      canvasMgr.startLoop((ctx, { width, height, dt, elapsed }) => {
        if (state.swingAnimTimer > 0) state.swingAnimTimer = Math.max(0, state.swingAnimTimer - dt);
        if (state.burstAnimTimer > 0) state.burstAnimTimer = Math.max(0, state.burstAnimTimer - dt);

        if (state.viewMode === 'topdown' && state.topDownAnim) {
          state.topDownAnim.t += dt;
          const anim = state.topDownAnim;
          const m = getTopDownMetrics(width, height);
          const p = Math.min(1, anim.t / anim.duration);
          const targetPt = getFieldPoint(m, anim.hitTarget);

          let ballPt;
          const arrows = [];
          if (anim.throwTargets.length === 0 || p < 0.45) {
            const subP = anim.throwTargets.length === 0 ? Math.min(1, p / 0.8) : p / 0.45;
            ballPt = {
              x: m.home.x + (targetPt.x - m.home.x) * subP,
              y: m.home.y + (targetPt.y - m.home.y) * subP,
            };
          } else {
            const chain = [targetPt, ...anim.throwTargets.map((t) => getFieldPoint(m, t))];
            const segCount = chain.length - 1;
            const throwP = (p - 0.45) / 0.55;
            const segIdx = Math.min(segCount - 1, Math.floor(throwP * segCount));
            const localP = throwP * segCount - segIdx;
            const from = chain[segIdx];
            const to = chain[segIdx + 1];
            ballPt = {
              x: from.x + (to.x - from.x) * localP,
              y: from.y + (to.y - from.y) * localP,
            };
            for (let i = 0; i < segCount; i++) {
              arrows.push({ from: chain[i], to: chain[i + 1], color: '#fde047' });
            }
          }

          const runnersToDraw = [];
          if (state.runners[0]) runnersToDraw.push({ x: m.first.x - 8, y: m.first.y - 8, label: '1' });
          if (state.runners[1]) runnersToDraw.push({ x: m.second.x - 10, y: m.second.y + 8, label: '2' });
          if (state.runners[2]) runnersToDraw.push({ x: m.third.x + 8, y: m.third.y + 8, label: '3' });

          drawTopDownField(ctx, width, height, {
            teamColor: state.half === 'top' ? CPU_TEAM : teamColor,
            highlightBases: anim.highlightBases || [],
            runners: runnersToDraw,
            arrows,
            ball: ballPt,
            time: elapsed,
          });
          return;
        }

        // Stadium perspective view
        const isTop = state.half === 'top';
        const showZone = isTop ? levelCfg.showZoneGuide : true;
        const targetStrikeCell =
          isTop && levelCfg.showZoneGuide && state.activePitch && state.activePitch.isStrike
            ? state.activePitch.strikeIndex
            : !isTop && state.selectedCellId !== null && ZONE_CELLS[state.selectedCellId]?.isStrike
            ? ZONE_CELLS[state.selectedCellId].strikeIndex
            : null;

        drawStadiumView(ctx, width, height, {
          time: elapsed,
          scoreboard: `${state.playerScore} - ${state.cpuScore}`,
          strikeZone: {
            visible: showZone,
            targetCell: targetStrikeCell,
            showEasyGuide: levelCfg.showZoneGuide,
          },
        });

        // Pitcher
        const pitchAnimActive = state.phase === 'pitch_anim' && state.pitchAnimTimer > 0;
        if (pitchAnimActive) state.pitchAnimTimer = Math.max(0, state.pitchAnimTimer - dt);

        drawChibiPlayer(ctx, width * 0.5, height * 0.65, {
          scale: Math.min(0.62, width / 560),
          teamColor: isTop ? CPU_TEAM : teamColor,
          role: 'pitcher',
          pose: pitchAnimActive ? 'pitch' : 'idle',
          pitchProgress: pitchAnimActive ? 1 - state.pitchAnimTimer / 0.55 : 0,
          time: elapsed,
        });

        // Batter
        const batterPose =
          state.swingAnimTimer > 0
            ? 'swing'
            : (isTop && state.batterAction === 'bunt') || (!isTop && state.cpuBuntStance)
            ? 'bunt'
            : 'ready';
        drawChibiPlayer(ctx, width * 0.34, height * 0.87, {
          scale: Math.min(0.92, Math.max(0.68, height / 235)),
          teamColor: isTop ? teamColor : CPU_TEAM,
          role: 'batter',
          pose: batterPose,
          swingProgress: state.swingAnimTimer > 0 ? 1 - state.swingAnimTimer / 0.36 : 0,
          time: elapsed,
        });

        // Pitch flight animation
        if (state.phase === 'bat_pitching' && state.activePitch) {
          state.pitchElapsed += dt;
          const p = Math.min(1, state.pitchElapsed / state.activePitch.travelDuration);
          const targetPt = getZoneScreenPoint(state.activePitch, width, height);
          const startX = width * 0.5;
          const startY = height * 0.58;
          const arcY = -Math.sin(p * Math.PI) * (state.activePitch.typeId === 'slow' ? 28 : 10);
          const curveX = Math.sin(p * Math.PI) * state.activePitch.curve * 42;
          const bx = startX + (targetPt.x - startX) * p + curveX;
          const by = startY + (targetPt.y - startY) * p + arcY;
          const r = 4 + p * 8;

          if (isTop && levelCfg.showZoneGuide && p > 0.55 && state.batterAction !== 'take') {
            const idealP = 0.92;
            const ringR = Math.max(10, 12 + Math.abs(p - idealP) * 55);
            ctx.save();
            ctx.strokeStyle = Math.abs(p - idealP) < 0.14 ? '#facc15' : 'rgba(255,255,255,0.75)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(targetPt.x, targetPt.y, ringR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          drawBaseball(ctx, bx, by, r, { spin: p * 22, shadow: false });
          if (p >= 1) {
            finishBatterPitchTake();
          }
        } else if (state.phase === 'pitch_anim' && state.activePitch) {
          state.pitchElapsed += dt;
          const p = Math.min(1, state.pitchElapsed / 0.55);
          const targetPt = getZoneScreenPoint(state.activePitch, width, height);
          const bx = width * 0.5 + (targetPt.x - width * 0.5) * p;
          const by = height * 0.58 + (targetPt.y - height * 0.58) * p;
          drawBaseball(ctx, bx, by, 4 + p * 7, { spin: p * 18, shadow: false });
          if (p >= 1) {
            finishCpuPitchResult();
          }
        }

        if (state.burstAnimTimer > 0) {
          const p = 1 - state.burstAnimTimer / 0.65;
          drawImpactBurst(ctx, width * 0.48, height * 0.62, p, {
            color: state.burstColor,
            label: state.burstLabel,
          });
        }
      });

      startBatReady();
    },

    unmount() {
      unmounted = true;
      clearAllTimers();
      if (canvasMgr) {
        canvasMgr.destroy();
        canvasMgr = null;
      }
    },
  };
}
