import {
  PITCH_TYPES,
  ZONE_CELLS,
  getCourseBucket,
  getZoneDescription,
} from '../data/gameScenarios.js';
import { sound } from '../core/audio.js';
import { showToast } from '../ui/modal.js';

export function createPitch({
  typeId = 'fast',
  cellId = 12,
  level = 'easy',
  accuracy = 'perfect',
  batterHand = 'right',
}) {
  const type = PITCH_TYPES[typeId] || PITCH_TYPES.fast;
  const baseCell = ZONE_CELLS[cellId] || ZONE_CELLS[12];
  let row = baseCell.row;
  let col = baseCell.col;

  if (accuracy === 'good' && Math.random() < 0.35) {
    const dr = Math.random() < 0.5 ? -1 : 1;
    row = Math.max(0, Math.min(4, row + dr));
  } else if (accuracy === 'miss') {
    const dr = Math.random() < 0.5 ? -1 : 1;
    const dc = Math.random() < 0.5 ? -1 : 1;
    row = Math.max(0, Math.min(4, row + dr));
    col = Math.max(0, Math.min(4, col + dc));
  }

  const finalCell = ZONE_CELLS[row * 5 + col];
  const travelDuration =
    level === 'easy' ? type.travelEasy : type.travelChallenge;

  return {
    typeId: type.id,
    typeLabel: type.label,
    cellId: finalCell.id,
    row: finalCell.row,
    col: finalCell.col,
    isStrike: finalCell.isStrike,
    strikeIndex: finalCell.strikeIndex,
    courseBucket: getCourseBucket(finalCell.col, batterHand),
    zoneLabel: getZoneDescription(finalCell.id, batterHand),
    travelDuration,
    drop: type.drop,
    curve: type.curve * (batterHand === 'left' ? -1 : 1),
  };
}

export function pickCpuPitch({ balls, strikes, level, batterHand = 'right' }) {
  const strikeChance =
    level === 'easy'
      ? balls >= 2
        ? 0.85
        : 0.72
      : strikes === 2 && balls < 3
      ? 0.38
      : balls >= 3
      ? 0.78
      : 0.6;

  const isStrikeTarget = Math.random() < strikeChance;
  const strikeCells = ZONE_CELLS.filter((c) => c.isStrike);
  const ballCells = ZONE_CELLS.filter((c) => !c.isStrike && !c.isCorner);
  const lowBallCells = ballCells.filter((c) => c.row >= 3);

  let chosenCell;
  if (isStrikeTarget) {
    if (level === 'easy') {
      // Easy mode favors middle & belt-high strikes
      const easyPreferred = strikeCells.filter((c) => c.row >= 1 && c.row <= 2);
      chosenCell =
        easyPreferred[Math.floor(Math.random() * easyPreferred.length)];
    } else {
      chosenCell = strikeCells[Math.floor(Math.random() * strikeCells.length)];
    }
  } else if (strikes === 2 && lowBallCells.length > 0) {
    chosenCell = lowBallCells[Math.floor(Math.random() * lowBallCells.length)];
  } else {
    chosenCell = ballCells[Math.floor(Math.random() * ballCells.length)];
  }

  const slowChance =
    level === 'easy'
      ? 0.25
      : strikes === 2
      ? 0.55
      : 0.42;
  const typeId = Math.random() < slowChance ? 'slow' : 'fast';

  return createPitch({
    typeId,
    cellId: chosenCell.id,
    level,
    accuracy: 'perfect',
    batterHand,
  });
}

export function resolveTake({ pitch, guessCourse = null }) {
  const guessMatched =
    guessCourse === 'take' && !pitch.isStrike;

  if (!pitch.isStrike) {
    return {
      outcome: 'ball',
      isNaisen: true,
      guessMatched,
      headline: guessMatched ? 'よみあたり！ ナイセン！' : 'ナイセン！（ボール）',
      coachNote: 'ボールだまを よく みきわめたね！',
    };
  }
  return {
    outcome: 'called_strike',
    isNaisen: false,
    guessMatched: false,
    headline: 'みのがし ストライク！',
    coachNote: 'ストライク ゾーンは ねらって うっていこう！',
  };
}

export function resolveSwing({
  pitch,
  action = 'hit',
  timingOffsetMs = 0,
  level = 'easy',
  batterHand = 'right',
  guessCourse = null,
}) {
  const baseWindow = level === 'easy' ? 245 : 170;
  const guessMatched =
    guessCourse &&
    guessCourse !== 'take' &&
    guessCourse === pitch.courseBucket;
  const windowMs = guessMatched ? baseWindow * 1.3 : baseWindow;

  if (action === 'bunt') {
    const absErr = Math.abs(timingOffsetMs);
    if (absErr <= windowMs * 0.9) {
      const side = Math.random() < 0.5 ? 'third' : 'first';
      return {
        resultType: 'bunt_ok',
        direction: side === 'third' ? 'pull' : 'opposite',
        timingLabel: 'ばっちり',
        fieldZone: side === 'third' ? '3b' : '1b',
        hitLabel: 'おくりバント せいこう！',
        coachNote: 'バッチリ ころがしたね！ ランナーが すすんだよ！',
        guessMatched,
        isPullBonus: false,
        isOppositeBonus: false,
      };
    }
    if (absErr <= windowMs * 1.45) {
      return {
        resultType: 'foul',
        direction: 'center',
        timingLabel: 'おしい',
        fieldZone: 'foul',
        hitLabel: 'ファウル！',
        coachNote: 'バットに いきおいを あわせて やさしく とめよう！',
        guessMatched,
        isPullBonus: false,
        isOppositeBonus: false,
      };
    }
    return {
      resultType: 'miss',
      direction: 'center',
      timingLabel: 'タイミング ずれ',
      fieldZone: 'home',
      hitLabel: 'からぶり！',
      coachNote: 'ボールの まえに バットを しっかり だそう！',
      guessMatched: false,
      isPullBonus: false,
      isOppositeBonus: false,
    };
  }

  // Normal hitting
  const absErr = Math.abs(timingOffsetMs);
  const missThreshold = pitch.isStrike ? windowMs * 1.32 : windowMs * 0.85;

  if (absErr > missThreshold) {
    return {
      resultType: 'miss',
      direction: timingOffsetMs < 0 ? 'pull' : 'opposite',
      timingLabel: timingOffsetMs < 0 ? 'はやい' : 'おそい',
      fieldZone: 'home',
      hitLabel: 'からぶり！',
      coachNote: pitch.isStrike
        ? 'タイミングを あわせて ボールを よく みよう！'
        : 'ボールだまに てが でちゃった！ みのがせば ナイセンだよ。',
      guessMatched: false,
      isPullBonus: false,
      isOppositeBonus: false,
    };
  }

  // Direction based on timing + course
  let direction = 'center';
  let timingLabel = 'ジャスト！';
  if (timingOffsetMs < -windowMs * 0.34) {
    direction = 'pull';
    timingLabel = 'はやい（ひっぱり）';
  } else if (timingOffsetMs > windowMs * 0.34) {
    direction = 'opposite';
    timingLabel = 'おそい（ながしうち）';
  }

  const isInCourse = pitch.courseBucket === 'in';
  const isOutCourse = pitch.courseBucket === 'out';
  const isPullBonus = direction === 'pull' && isInCourse;
  const isOppositeBonus = direction === 'opposite' && isOutCourse;

  // Compute quality score (0..1+)
  let quality = 1 - absErr / (windowMs * 1.25);
  if (!pitch.isStrike) quality -= 0.32;
  if (guessMatched) quality += 0.16;
  if (isPullBonus || isOppositeBonus) quality += 0.14;
  if (pitch.typeId === 'slow' && Math.abs(timingOffsetMs) < windowMs * 0.4) {
    quality += 0.05;
  }

  const fieldZone = pickFieldZone(direction, batterHand, quality);

  if (quality < 0.28) {
    return {
      resultType: 'foul',
      direction,
      timingLabel,
      fieldZone: 'foul',
      hitLabel: 'ファウル！',
      coachNote: 'もう すこし まんなかで とらえよう！',
      guessMatched,
      isPullBonus: false,
      isOppositeBonus: false,
    };
  }

  if (quality < 0.48) {
    const isGrounder = Math.random() < 0.65;
    return {
      resultType: isGrounder ? 'grounder' : 'fly',
      direction,
      timingLabel,
      fieldZone,
      hitLabel: isGrounder ? 'ないや ゴロ！' : 'がいや フライ！',
      coachNote: isGrounder
        ? 'ゴロに なった！ もう すこし つよく うちかえそう！'
        : 'たかい フライ！ タイミングは おしいぞ！',
      guessMatched,
      isPullBonus: false,
      isOppositeBonus: false,
    };
  }

  if (quality >= 0.94 && pitch.isStrike && Math.random() < 0.45) {
    return {
      resultType: 'homerun',
      direction,
      timingLabel,
      fieldZone: direction === 'pull' ? 'lf' : direction === 'opposite' ? 'rf' : 'cf',
      hitLabel: guessMatched ? 'よみあたり ホームラン！' : 'ホームラン！！',
      coachNote: 'すごい！ かんぺきな スイングで スタンドへ ぶちこんだ！',
      guessMatched,
      isPullBonus,
      isOppositeBonus,
    };
  }

  if (quality >= 0.78) {
    const isTriple = Math.random() < 0.22;
    return {
      resultType: isTriple ? 'triple' : 'double',
      direction,
      timingLabel,
      fieldZone,
      hitLabel: isTriple ? 'スリーベース ヒット！' : 'ツーベース ヒット！',
      coachNote: isOppositeBonus
        ? 'アウトコースを しっかり ひきつけて ながしうち！'
        : isPullBonus
        ? 'インコースを つよく ひっぱった ちょうだ だ！'
        : 'ナイス バッティング！ おおきな ちょうだ だ！',
      guessMatched,
      isPullBonus,
      isOppositeBonus,
    };
  }

  return {
    resultType: 'single',
    direction,
    timingLabel,
    fieldZone,
    hitLabel: isOppositeBonus
      ? 'ナイス ながしうち ヒット！'
      : isPullBonus
      ? 'ナイス ひっぱり ヒット！'
      : 'ヒット！',
    coachNote: isOppositeBonus
      ? 'ひきつけて ながしうち！ とても うまいよ！'
      : isPullBonus
      ? 'インコースを はやめに ひっぱって ヒット！'
      : 'センターがえしの きれいな ヒットだ！',
    guessMatched,
    isPullBonus,
    isOppositeBonus,
  };
}

function pickFieldZone(direction, batterHand, quality) {
  const isRight = batterHand !== 'left';
  const deep = quality >= 0.65;
  if (direction === 'center') {
    return deep ? 'cf' : Math.random() < 0.5 ? 'ss' : '2b';
  }
  if (direction === 'pull') {
    if (isRight) return deep ? 'lf' : Math.random() < 0.5 ? '3b' : 'ss';
    return deep ? 'rf' : Math.random() < 0.5 ? '1b' : '2b';
  }
  // opposite
  if (isRight) return deep ? 'rf' : Math.random() < 0.5 ? '1b' : '2b';
  return deep ? 'lf' : Math.random() < 0.5 ? '3b' : 'ss';
}

export function resolveCpuAtBat({
  pitch,
  accuracy = 'perfect',
  level = 'easy',
  hasKoedashiBuff = false,
  cpuBuntStance = false,
}) {
  // CPU swing decision
  const swingProb = pitch.isStrike
    ? level === 'easy'
      ? 0.78
      : 0.84
    : pitch.typeId === 'slow' && pitch.row >= 3
    ? 0.38
    : 0.24;

  if (!cpuBuntStance && Math.random() > swingProb) {
    if (pitch.isStrike) {
      return {
        resultType: 'called_strike',
        hitLabel: 'みのがし ストライク！',
        fieldZone: 'home',
        ballType: null,
      };
    }
    return {
      resultType: 'ball',
      hitLabel: 'ボール',
      fieldZone: 'home',
      ballType: null,
    };
  }

  if (cpuBuntStance) {
    return {
      resultType: 'bunt_play',
      hitLabel: 'CPUが バント した！',
      fieldZone: 'p',
      ballType: 'bunt',
    };
  }

  // Contact chance lowered when accuracy is perfect or koedashi buff is active
  let hitBonus = accuracy === 'miss' ? 0.24 : accuracy === 'good' ? 0.08 : -0.05;
  if (hasKoedashiBuff) hitBonus -= 0.14;
  if (!pitch.isStrike) hitBonus -= 0.22;

  const roll = Math.random() + hitBonus;
  if (roll < 0.26) {
    return {
      resultType: 'miss',
      hitLabel: 'からぶり ストライク！',
      fieldZone: 'home',
      ballType: null,
    };
  }
  if (roll < 0.42) {
    return {
      resultType: 'foul',
      hitLabel: 'ファウル！',
      fieldZone: 'foul',
      ballType: null,
    };
  }
  if (roll < 0.72) {
    const zones = ['ss', '3b', 'p'];
    return {
      resultType: 'grounder',
      hitLabel: 'ゴロ！',
      fieldZone: zones[Math.floor(Math.random() * zones.length)],
      ballType: 'infield_grounder',
    };
  }
  if (roll < 0.86) {
    return {
      resultType: 'fly',
      hitLabel: 'がいや フライ！',
      fieldZone: Math.random() < 0.5 ? 'cf' : 'rf',
      ballType: 'outfield_fly',
    };
  }
  if (roll < 0.99) {
    return {
      resultType: 'single',
      hitLabel: 'ヒット！',
      fieldZone: Math.random() < 0.5 ? 'rf' : 'lf',
      ballType: 'outfield_hit',
    };
  }
  return {
    resultType: 'double',
    hitLabel: 'ちょうだ！ ツーベース！',
    fieldZone: 'rcf',
    ballType: 'outfield_hit',
  };
}

export function advanceRunners(runners, basesToAdvance, includeBatter = true) {
  let runs = 0;
  const next = [false, false, false];

  for (let idx = 2; idx >= 0; idx--) {
    if (!runners[idx]) continue;
    const dest = idx + basesToAdvance;
    if (dest >= 3) {
      runs += 1;
    } else {
      next[dest] = true;
    }
  }

  if (includeBatter) {
    if (basesToAdvance >= 4) {
      runs += 1;
    } else if (basesToAdvance >= 1) {
      next[basesToAdvance - 1] = true;
    }
  }

  return { runners: next, runs };
}

export function walkRunners(runners) {
  let runs = 0;
  const next = [...runners];
  if (!next[0]) {
    next[0] = true;
  } else if (!next[1]) {
    next[1] = true;
    next[0] = true;
  } else if (!next[2]) {
    next[2] = true;
    next[1] = true;
    next[0] = true;
  } else {
    runs = 1;
  }
  return { runners: next, runs };
}

export function applyPlayOutcome(matchState, resultType, customOutcome = null) {
  let runsScored = 0;
  let atBatFinished = false;

  if (customOutcome) {
    const res = customOutcome.computeRunners(matchState.runners);
    matchState.runners = res.runners;
    runsScored = res.runs;
    matchState.outs += customOutcome.outsAdded;
    atBatFinished = true;
  } else {
    switch (resultType) {
      case 'ball': {
        matchState.balls += 1;
        if (matchState.balls >= 4) {
          const w = walkRunners(matchState.runners);
          matchState.runners = w.runners;
          runsScored = w.runs;
          atBatFinished = true;
        }
        break;
      }
      case 'called_strike':
      case 'miss': {
        matchState.strikes += 1;
        if (matchState.strikes >= 3) {
          matchState.outs += 1;
          atBatFinished = true;
        }
        break;
      }
      case 'foul': {
        if (matchState.strikes < 2) {
          matchState.strikes += 1;
        }
        break;
      }
      case 'bunt_ok': {
        const adv = advanceRunners(matchState.runners, 1, false);
        matchState.runners = adv.runners;
        runsScored = adv.runs;
        matchState.outs += 1;
        atBatFinished = true;
        break;
      }
      case 'grounder':
      case 'fly':
      case 'liner': {
        matchState.outs += 1;
        atBatFinished = true;
        break;
      }
      case 'single': {
        const adv = advanceRunners(matchState.runners, 1, true);
        matchState.runners = adv.runners;
        runsScored = adv.runs;
        atBatFinished = true;
        break;
      }
      case 'double': {
        const adv = advanceRunners(matchState.runners, 2, true);
        matchState.runners = adv.runners;
        runsScored = adv.runs;
        atBatFinished = true;
        break;
      }
      case 'triple': {
        const adv = advanceRunners(matchState.runners, 3, true);
        matchState.runners = adv.runners;
        runsScored = adv.runs;
        atBatFinished = true;
        break;
      }
      case 'homerun': {
        const adv = advanceRunners(matchState.runners, 4, true);
        matchState.runners = adv.runners;
        runsScored = adv.runs;
        atBatFinished = true;
        break;
      }
      default:
        break;
    }
  }

  if (runsScored > 0) {
    if (matchState.half === 'top') {
      matchState.playerScore += runsScored;
    } else {
      matchState.cpuScore += runsScored;
    }
  }

  if (atBatFinished) {
    matchState.balls = 0;
    matchState.strikes = 0;
  }

  return { runsScored, atBatFinished };
}

export function notifyNewBadges() {
  // Handled globally via state.js onBadgesUnlocked in main.js
}
