export const PITCH_TYPES = {
  fast: {
    id: 'fast',
    label: 'ストレート',
    shortLabel: 'ストレート',
    desc: 'まっすぐ はやい たま',
    travelEasy: 1.05,
    travelChallenge: 0.72,
    drop: 0.04,
    curve: 0,
  },
  slow: {
    id: 'slow',
    label: 'ゆるいたま',
    shortLabel: 'ゆるいたま',
    desc: 'ゆっくり おちる たま',
    travelEasy: 1.48,
    travelChallenge: 1.12,
    drop: 0.34,
    curve: 0.14,
  },
};

export const ZONE_CELLS = Array.from({ length: 25 }, (_, id) => {
  const row = Math.floor(id / 5);
  const col = id % 5;
  const isCorner = (row === 0 || row === 4) && (col === 0 || col === 4);
  const isStrike = row >= 1 && row <= 3 && col >= 1 && col <= 3;
  const strikeIndex = isStrike ? (row - 1) * 3 + (col - 1) : -1;
  const rowNames = ['たかめ ボール', 'たかめ', 'まんなか', 'ひくめ', 'ひくめ ボール'];
  return {
    id,
    row,
    col,
    isCorner,
    isStrike,
    strikeIndex,
    rowLabel: rowNames[row],
  };
});

export function getCourseBucket(col, batterHand = 'right') {
  const isRight = batterHand !== 'left';
  if (col === 2) return 'mid';
  if (isRight) {
    return col < 2 ? 'in' : 'out';
  }
  return col > 2 ? 'in' : 'out';
}

export function getCourseLabel(col, batterHand = 'right') {
  const bucket = getCourseBucket(col, batterHand);
  if (bucket === 'in') return 'インコース';
  if (bucket === 'out') return 'アウトコース';
  return 'まんなか';
}

export function getZoneDescription(cellId, batterHand = 'right') {
  const cell = ZONE_CELLS[cellId] || ZONE_CELLS[12];
  const h = getCourseLabel(cell.col, batterHand);
  const v =
    cell.row <= 1 ? 'たかめ' : cell.row >= 3 ? 'ひくめ' : 'まんなか';
  if (cell.isStrike) {
    return h === 'まんなか' && v === 'まんなか' ? 'どまんなか' : `${h}・${v}`;
  }
  return `${h}・${v}（ボール）`;
}

export const GLOSSARY_LABELS = {
  force_out: 'フォースアウト',
  get_two: 'ゲッツー',
  touch_out: 'タッチアウト',
  cut_relay: 'カット・ちゅうけい',
  backup: 'バックアップ',
  okuri_bunt: 'おくりバント',
  overrun: 'かけぬけ・2アウトGO',
  touch_up: 'タッチアップ',
  coacher: '3るい コーチャー',
};

export function getPitchingHint({ balls, strikes, runners, level }) {
  const hasRunner = runners.some(Boolean);
  if (strikes === 2 && balls < 3) {
    return level === 'challenge'
      ? 'コーチ「2ストライク！ ひくめの ボールだま で さそってみよう！」'
      : 'コーチ「あと 1きゅうで さんしん！ ひくめを ねらって なげよう！」';
  }
  if (balls >= 3 && strikes < 2) {
    return 'コーチ「ボールが おおいよ！ まんなか あたりの ストライクで しょうぶだ！」';
  }
  if (balls === 0 && strikes === 0) {
    return 'コーチ「しょきゅうは まず ストライクを とって ゆうりに しよう！」';
  }
  if (hasRunner && level === 'challenge') {
    return 'コーチ「ランナーが いるときは ゆるいたま も まぜて ゴロを うたせよう！」';
  }
  return 'コーチ「ストレート と ゆるいたま を こうごに つかうと うちにくいよ！」';
}

export const PRE_PITCH_CHECKS = [
  {
    id: 'P1',
    level: 'easy',
    fixedOrder: true,
    match: () => true,
    prompt: 'いま なんアウト？ みんなで こえを だそう！',
    getChoices: (ctx) => [
      { id: '0', label: '0アウト', isCorrect: ctx.outs === 0 },
      { id: '1', label: '1アウト', isCorrect: ctx.outs === 1 },
      { id: '2', label: '2アウト', isCorrect: ctx.outs === 2 },
    ],
    explanation: 'プレイの まえに アウトカウントを かくにんするのが やきゅうの きほんだよ！',
    glossaryIds: [],
  },
  {
    id: 'P2',
    level: 'easy',
    match: (ctx) => ctx.outs < 2 && !ctx.runners[0] && !ctx.runners[1] && !ctx.runners[2],
    prompt: 'ランナーなし！ゴロが きたら どこへ なげる？',
    getChoices: () => [
      { id: 'a', label: '1るい', isCorrect: true },
      { id: 'b', label: '2るい', isCorrect: false },
      { id: 'c', label: 'ホーム', isCorrect: false },
    ],
    explanation: 'ランナーが いないときは、まず 1るいで かくじつに アウトを とろう！',
    glossaryIds: ['force_out'],
  },
  {
    id: 'P3',
    level: 'easy',
    match: (ctx) => ctx.outs < 2 && ctx.runners[0] && !ctx.runners[1],
    prompt: 'ランナー1るい！ゴロが きたら まず どこを ねらう？',
    getChoices: () => [
      { id: 'a', label: '2るい（フォースアウト）', isCorrect: true },
      { id: 'b', label: '3るい', isCorrect: false },
      { id: 'c', label: 'ホーム', isCorrect: false },
    ],
    explanation: '2るいへ なげれば ベースを ふむだけで アウト！ゲッツーも ねらえるよ。',
    glossaryIds: ['force_out', 'get_two'],
  },
  {
    id: 'P4',
    level: 'easy',
    match: (ctx) => ctx.outs === 2 && ctx.runners.some(Boolean),
    prompt: '2アウト！ゴロが きたら いちばん かくじつに チェンジに するには？',
    getChoices: () => [
      { id: 'a', label: 'ちかい フォースの ベース（や 1るい）', isCorrect: true },
      { id: 'b', label: 'とおくへ おおきく なげる', isCorrect: false },
    ],
    explanation: '2アウトだから、むりせず いちばん とりやすい ベースで 3アウトに しよう！',
    glossaryIds: ['force_out'],
  },
  {
    id: 'P5',
    level: 'challenge',
    match: (ctx) => ctx.outs < 2 && ctx.runners[0] && ctx.runners[1] && !ctx.runners[2],
    prompt: 'ランナー1・2るい！ゴロが きたら ふむだけで アウトに できる ベースは？',
    getChoices: () => [
      { id: 'a', label: '1・2・3るい ぜんぶ', isCorrect: true },
      { id: 'b', label: '1るいだけ', isCorrect: false },
      { id: 'c', label: 'ホームだけ', isCorrect: false },
    ],
    explanation: 'うしろが つまっているから、1るい・2るい・3るい どこでも ふむだけで アウトだよ！',
    glossaryIds: ['force_out'],
  },
  {
    id: 'P6',
    level: 'challenge',
    match: (ctx) => ctx.outs < 2 && !ctx.runners[0] && ctx.runners[1],
    prompt: 'ランナー2るい（1るいあき）！3るいへ はしってきたら どうやって アウトにする？',
    getChoices: () => [
      { id: 'a', label: 'タッチする', isCorrect: true },
      { id: 'b', label: 'ベースを ふむだけ', isCorrect: false },
    ],
    explanation: '1るいが あいているときは タッチアウト！グローブで からだに タッチしよう。',
    glossaryIds: ['touch_out'],
  },
  {
    id: 'P7',
    level: 'challenge',
    match: (ctx) => ctx.outs < 2 && ctx.runners[0] && ctx.runners[1] && ctx.runners[2],
    prompt: 'ランナーまんるい！ゴロが きたら ホームは ふむだけで アウト？',
    getChoices: () => [
      { id: 'a', label: 'ふむだけで アウト！', isCorrect: true },
      { id: 'b', label: 'タッチが ひつよう', isCorrect: false },
    ],
    explanation: 'まんるいの ときは ホームも フォースアウト！キャッチャーは ベースを ふもう。',
    glossaryIds: ['force_out'],
  },
  {
    id: 'P8',
    level: 'challenge',
    match: (ctx) => ctx.outs < 2 && ctx.runners[0] && ctx.cpuBuntStance,
    prompt: 'バッターが バントの かまえ！しゅびは なにを じゅんびする？',
    getChoices: () => [
      { id: 'a', label: 'まえへ ダッシュする じゅんび', isCorrect: true },
      { id: 'b', label: 'うしろへ さがる じゅんび', isCorrect: false },
    ],
    explanation: 'バントは まえに よわく ころがるよ！ピッチャー・1るい・3るいは すぐ まえへ でよう。',
    glossaryIds: ['okuri_bunt'],
  },
];

export const DEFENSE_DECISIONS = [
  {
    id: 'D1',
    level: 'easy',
    match: (ctx) => ctx.outs < 2 && ctx.runners[0] && ctx.ballType === 'infield_grounder',
    prompt: 'ショートゴロだ！どこへ なげる？',
    hint: '1るいランナーが 2るいへ はしってくるよ！',
    explanation: '2るいは ベースを ふむだけで アウト（フォースアウト）！そのまま 1るいで ゲッツーだ！',
    glossaryIds: ['force_out', 'get_two'],
    choices: [
      {
        id: 'a',
        label: '2るい',
        isCorrect: true,
        outcome: {
          headline: 'ゲッツー！ 2アウト！',
          outsAdded: 2,
          computeRunners: (r) => ({ runners: [false, false, r[2]], runs: 0 }),
          anim: {
            hitTarget: 'ss',
            fielderNum: 6,
            throwTargets: ['second', 'first'],
            highlightBases: ['second', 'first'],
          },
        },
      },
      {
        id: 'b',
        label: '1るい',
        isCorrect: false,
        outcome: {
          headline: '1るい だけ アウト（2るいは セーフ）',
          outsAdded: 1,
          computeRunners: (r) => ({ runners: [false, true, r[2]], runs: 0 }),
          anim: {
            hitTarget: 'ss',
            fielderNum: 6,
            throwTargets: ['first'],
            highlightBases: ['first'],
          },
        },
      },
      {
        id: 'c',
        label: 'ホーム',
        isCorrect: false,
        outcome: {
          headline: 'おしい！ とおい ホームへ なげて オールセーフ…',
          outsAdded: 0,
          computeRunners: (r) => ({ runners: [true, true, r[1]], runs: r[2] ? 1 : 0 }),
          anim: {
            hitTarget: 'ss',
            fielderNum: 6,
            throwTargets: ['home'],
            highlightBases: ['home'],
          },
        },
      },
    ],
  },
  {
    id: 'D2',
    level: 'easy',
    match: (ctx) => ctx.outs === 2 && ctx.runners[1] && ctx.ballType === 'infield_grounder',
    prompt: '2アウト！ショートゴロを とったよ！どこへ なげる？',
    hint: '2アウト だから 1るいで チェンジに なるよ！',
    explanation: '2アウトだから 1るいで アウトに すれば チェンジ！てんすうは はいらないよ。',
    glossaryIds: ['force_out'],
    choices: [
      {
        id: 'a',
        label: '1るい',
        isCorrect: true,
        outcome: {
          headline: '1るい アウト！ チェンジ！',
          outsAdded: 1,
          computeRunners: (r) => ({ runners: [...r], runs: 0 }),
          anim: {
            hitTarget: 'ss',
            fielderNum: 6,
            throwTargets: ['first'],
            highlightBases: ['first'],
          },
        },
      },
      {
        id: 'b',
        label: '3るい',
        isCorrect: false,
        outcome: {
          headline: '3るいは タッチが まにあわず セーフ…',
          outsAdded: 0,
          computeRunners: (r) => ({ runners: [true, r[0], true], runs: r[2] ? 1 : 0 }),
          anim: {
            hitTarget: 'ss',
            fielderNum: 6,
            throwTargets: ['third'],
            highlightBases: ['third'],
          },
        },
      },
      {
        id: 'c',
        label: 'ホーム',
        isCorrect: false,
        outcome: {
          headline: 'バッターも はしって オールセーフ！',
          outsAdded: 0,
          computeRunners: (r) => ({ runners: [true, r[0], true], runs: r[2] ? 1 : 0 }),
          anim: {
            hitTarget: 'ss',
            fielderNum: 6,
            throwTargets: ['home'],
            highlightBases: ['home'],
          },
        },
      },
    ],
  },
  {
    id: 'D3',
    level: 'easy',
    match: (ctx) => ctx.outs < 2 && ctx.runners[0] && ctx.runners[1] && !ctx.runners[2] && ctx.ballType === 'infield_grounder',
    prompt: 'サードゴロだ！いちばん ちかい フォースアウトは？',
    hint: 'とった サードの すぐ そばに ベースが あるよ！',
    explanation: '1・2るいの ときは 3るいも ふむだけで アウト！とった サードが そのまま ふもう。',
    glossaryIds: ['force_out'],
    choices: [
      {
        id: 'a',
        label: '3るいベースを ふむ',
        isCorrect: true,
        outcome: {
          headline: '3るい フォースアウト！ ナイス！',
          outsAdded: 1,
          computeRunners: () => ({ runners: [true, true, false], runs: 0 }),
          anim: {
            hitTarget: '3b',
            fielderNum: 5,
            throwTargets: ['third'],
            highlightBases: ['third'],
          },
        },
      },
      {
        id: 'b',
        label: '2るいへ なげる',
        isCorrect: false,
        outcome: {
          headline: '1るい ランナーが さきに 2るいへ セーフ…',
          outsAdded: 0,
          computeRunners: () => ({ runners: [true, true, true], runs: 0 }),
          anim: {
            hitTarget: '3b',
            fielderNum: 5,
            throwTargets: ['second'],
            highlightBases: ['second'],
          },
        },
      },
      {
        id: 'c',
        label: 'ホームへ なげる',
        isCorrect: false,
        outcome: {
          headline: '3るい ランナーが いないから オールセーフ！',
          outsAdded: 0,
          computeRunners: () => ({ runners: [true, true, true], runs: 0 }),
          anim: {
            hitTarget: '3b',
            fielderNum: 5,
            throwTargets: ['home'],
            highlightBases: ['home'],
          },
        },
      },
    ],
  },
  {
    id: 'D4',
    level: 'challenge',
    match: (ctx) => ctx.outs < 2 && !ctx.runners[0] && ctx.runners[1] && ctx.ballType === 'infield_grounder',
    prompt: 'サードゴロを とった！すぐ 1るいに なげて いい？',
    hint: '2るいランナーが 3るいへ とびださないか みてから！',
    explanation: '2るいランナーを ちらっと みて とめてから 1るいで アウトに しよう！',
    glossaryIds: ['touch_out'],
    choices: [
      {
        id: 'a',
        label: '2るいを ちらっと みてから 1るい',
        isCorrect: true,
        outcome: {
          headline: 'けんせい して 1るい アウト！',
          outsAdded: 1,
          computeRunners: (r) => ({ runners: [false, true, r[2]], runs: 0 }),
          anim: {
            hitTarget: '3b',
            fielderNum: 5,
            throwTargets: ['first'],
            highlightBases: ['second', 'first'],
          },
        },
      },
      {
        id: 'b',
        label: 'すぐ 2るいへ なげる',
        isCorrect: false,
        outcome: {
          headline: '2るいベースに もどられて バッターも セーフ！',
          outsAdded: 0,
          computeRunners: (r) => ({ runners: [true, true, r[2]], runs: 0 }),
          anim: {
            hitTarget: '3b',
            fielderNum: 5,
            throwTargets: ['second'],
            highlightBases: ['second'],
          },
        },
      },
      {
        id: 'c',
        label: 'ホームへ なげる',
        isCorrect: false,
        outcome: {
          headline: 'ランナーは 3るいへ すすんで 1・3るい！',
          outsAdded: 0,
          computeRunners: () => ({ runners: [true, false, true], runs: 0 }),
          anim: {
            hitTarget: '3b',
            fielderNum: 5,
            throwTargets: ['home'],
            highlightBases: ['home'],
          },
        },
      },
    ],
  },
  {
    id: 'D5',
    level: 'challenge',
    match: (ctx) => ctx.outs < 2 && ctx.runners[0] && ctx.runners[1] && ctx.runners[2] && ctx.ballType === 'infield_grounder',
    prompt: 'まんるいで ピッチャーゴロ！1てんも やりたくない！どこへ なげる？',
    hint: 'まんるいの ときは ホームも ふむだけで アウト！',
    explanation: 'まんるいは ホームも フォースアウト！キャッチャーへ なげて てんすうを ふせごう！',
    glossaryIds: ['force_out'],
    choices: [
      {
        id: 'a',
        label: 'ホーム（ふむだけ）',
        isCorrect: true,
        outcome: {
          headline: 'ホーム フォースアウト！ 0てん！',
          outsAdded: 1,
          computeRunners: () => ({ runners: [true, true, true], runs: 0 }),
          anim: {
            hitTarget: 'p',
            fielderNum: 1,
            throwTargets: ['home'],
            highlightBases: ['home'],
          },
        },
      },
      {
        id: 'b',
        label: '1るい',
        isCorrect: false,
        outcome: {
          headline: '1るいは アウト だけど 1てん はいった…',
          outsAdded: 1,
          computeRunners: () => ({ runners: [false, true, true], runs: 1 }),
          anim: {
            hitTarget: 'p',
            fielderNum: 1,
            throwTargets: ['first'],
            highlightBases: ['first'],
          },
        },
      },
      {
        id: 'c',
        label: '3るい',
        isCorrect: false,
        outcome: {
          headline: '3るいに なげている あいだに ホームイン…',
          outsAdded: 1,
          computeRunners: () => ({ runners: [true, true, false], runs: 1 }),
          anim: {
            hitTarget: 'p',
            fielderNum: 1,
            throwTargets: ['third'],
            highlightBases: ['third'],
          },
        },
      },
    ],
  },
  {
    id: 'D6',
    level: 'challenge',
    match: (ctx) => ctx.outs === 1 && ctx.runners[1] && ctx.ballType === 'outfield_hit',
    prompt: 'ライトまえ ヒット！ランナーが ホームへ はしる！どう なげる？',
    hint: 'とおい ときは ちゅうけいの せんしゅを つかおう！',
    explanation: 'カットマン（ファースト）めがけて ひくく つよく なげれば ホームで アウトを ねらえるよ！',
    glossaryIds: ['cut_relay', 'backup'],
    choices: [
      {
        id: 'a',
        label: 'カットマンへ ひくく つよく なげる',
        isCorrect: true,
        outcome: {
          headline: 'ちゅうけい ばっちり！ ホーム タッチアウト！',
          outsAdded: 1,
          computeRunners: () => ({ runners: [true, false, false], runs: 0 }),
          anim: {
            hitTarget: 'rf',
            fielderNum: 9,
            throwTargets: ['cut_rf', 'home'],
            highlightBases: ['home'],
          },
        },
      },
      {
        id: 'b',
        label: 'そら たかく やまなりに なげる',
        isCorrect: false,
        outcome: {
          headline: 'たかい たまに なって ホームイン された…',
          outsAdded: 0,
          computeRunners: () => ({ runners: [true, false, false], runs: 1 }),
          anim: {
            hitTarget: 'rf',
            fielderNum: 9,
            throwTargets: ['home'],
            highlightBases: ['home'],
          },
        },
      },
      {
        id: 'c',
        label: '1るいへ なげる',
        isCorrect: false,
        outcome: {
          headline: 'ホームが あいて 1てん とられた…',
          outsAdded: 0,
          computeRunners: () => ({ runners: [true, false, false], runs: 1 }),
          anim: {
            hitTarget: 'rf',
            fielderNum: 9,
            throwTargets: ['first'],
            highlightBases: ['first'],
          },
        },
      },
    ],
  },
  {
    id: 'D7',
    level: 'challenge',
    match: (ctx) => ctx.outs === 0 && ctx.runners[0] && ctx.ballType === 'bunt',
    prompt: 'バントを とった！2るいは まにあいそうに ない…どうする？',
    hint: 'むりを すると ぜんいん セーフに なっちゃうよ！',
    explanation: '2るいが むりなときは あわてず 1るいで 1アウト！ぜんいん セーフを ふせごう。',
    glossaryIds: ['okuri_bunt'],
    choices: [
      {
        id: 'a',
        label: 'あんぜんに 1るいへ なげる',
        isCorrect: true,
        outcome: {
          headline: 'おちついて 1るい アウト！ ナイス！',
          outsAdded: 1,
          computeRunners: (r) => ({ runners: [false, true, r[2]], runs: 0 }),
          anim: {
            hitTarget: 'p',
            fielderNum: 1,
            throwTargets: ['first'],
            highlightBases: ['first'],
          },
        },
      },
      {
        id: 'b',
        label: 'むりやり 2るいへ なげる',
        isCorrect: false,
        outcome: {
          headline: 'まにあわず オールセーフ…！',
          outsAdded: 0,
          computeRunners: (r) => ({ runners: [true, true, r[2]], runs: 0 }),
          anim: {
            hitTarget: 'p',
            fielderNum: 1,
            throwTargets: ['second'],
            highlightBases: ['second'],
          },
        },
      },
      {
        id: 'c',
        label: 'そのまま もっておく',
        isCorrect: false,
        outcome: {
          headline: 'なげずに オールセーフに なった…',
          outsAdded: 0,
          computeRunners: (r) => ({ runners: [true, true, r[2]], runs: 0 }),
          anim: {
            hitTarget: 'p',
            fielderNum: 1,
            throwTargets: [],
            highlightBases: ['first'],
          },
        },
      },
    ],
  },
];

export const RUNNING_DECISIONS = [
  {
    id: 'O1',
    level: 'easy',
    match: (ctx) => ctx.outs === 2 && ctx.runners.some(Boolean) && ctx.ballType === 'hit_play',
    prompt: '2アウトで バッターが うった！ランナーは どうする？',
    hint: '2アウトだから フライでも 3アウトで チェンジに なるだけだよ！',
    explanation: '2アウトは フライでも チェンジに なるだけ！うったら まよわず ぜんりょくで GO！',
    glossaryIds: ['overrun'],
    choices: [
      {
        id: 'a',
        label: 'すぐ ぜんりょくで はしる！',
        isCorrect: true,
        outcome: {
          headline: 'ぜんりょく そうるいで いっきに しんるい！',
          outsAdded: 0,
          computeRunners: (r) => {
            const runs = (r[2] ? 1 : 0) + (r[1] ? 1 : 0);
            return { runners: [true, false, r[0]], runs };
          },
          anim: {
            hitTarget: 'rcf',
            fielderNum: 9,
            throwTargets: ['cut_rf'],
            highlightBases: ['third', 'home'],
          },
        },
      },
      {
        id: 'b',
        label: 'だきゅうを みて ベースで まつ',
        isCorrect: false,
        outcome: {
          headline: 'スタートが おくれて 1つしか すすめない…',
          outsAdded: 0,
          computeRunners: (r) => ({
            runners: [true, r[0], r[1]],
            runs: r[2] ? 1 : 0,
          }),
          anim: {
            hitTarget: 'rcf',
            fielderNum: 9,
            throwTargets: ['second'],
            highlightBases: ['second'],
          },
        },
      },
    ],
  },
  {
    id: 'O2',
    level: 'easy',
    match: (ctx) => ctx.outs < 2 && ctx.runners[0] && ctx.ballType === 'outfield_fly',
    prompt: 'ライトへ たかい フライ！1るいランナーは どうする？',
    hint: 'キャッチされたら 1るいに もどらないと アウトに なるよ！',
    explanation: 'とられたら もどらないと アウト！まんなか（ハーフウェイ）で おちるか とられるか みよう。',
    glossaryIds: ['touch_up'],
    choices: [
      {
        id: 'a',
        label: '1・2るいの まんなかで まつ',
        isCorrect: true,
        outcome: {
          headline: 'ナイス ハーフウェイ！ とられたけど もどって セーフ！',
          outsAdded: 1,
          computeRunners: (r) => ({ runners: [true, r[1], r[2]], runs: 0 }),
          anim: {
            hitTarget: 'rf',
            fielderNum: 9,
            throwTargets: ['first'],
            highlightBases: ['first'],
          },
        },
      },
      {
        id: 'b',
        label: '2るいへ ぜんりょくで はしる',
        isCorrect: false,
        outcome: {
          headline: 'キャッチされて もどれず ゲッツー…！',
          outsAdded: 2,
          computeRunners: (r) => ({ runners: [false, r[1], r[2]], runs: 0 }),
          anim: {
            hitTarget: 'rf',
            fielderNum: 9,
            throwTargets: ['first'],
            highlightBases: ['first'],
          },
        },
      },
    ],
  },
  {
    id: 'O3',
    level: 'easy',
    match: (ctx) => ctx.outs < 2 && ctx.runners[0] && ctx.runners[1] && ctx.ballType === 'infield_liner',
    prompt: 'ないやへ つよい ライナー！ランナーは どうする？',
    hint: 'ライナーは すぐ とられちゃうかも！ベースへ もどろう！',
    explanation: 'ライナーは とられると すぐ ゲッツーに なっちゃうよ！まず ベースへ もどろう！',
    glossaryIds: ['get_two'],
    choices: [
      {
        id: 'a',
        label: 'すぐ もとの ベースへ もどる',
        isCorrect: true,
        outcome: {
          headline: 'すばやく きるい セーフ！ ゲッツーを ふせいだよ！',
          outsAdded: 1,
          computeRunners: (r) => ({ runners: [...r], runs: 0 }),
          anim: {
            hitTarget: 'ss',
            fielderNum: 6,
            throwTargets: ['second'],
            highlightBases: ['second'],
          },
        },
      },
      {
        id: 'b',
        label: 'つぎの ベースへ とびだす',
        isCorrect: false,
        outcome: {
          headline: 'ライナー キャッチから ゲッツー…！',
          outsAdded: 2,
          computeRunners: (r) => ({ runners: [r[0], false, r[2]], runs: 0 }),
          anim: {
            hitTarget: 'ss',
            fielderNum: 6,
            throwTargets: ['second'],
            highlightBases: ['second'],
          },
        },
      },
    ],
  },
  {
    id: 'O4',
    level: 'challenge',
    match: (ctx) => ctx.outs < 2 && ctx.runners[2] && ctx.ballType === 'outfield_fly',
    prompt: 'センターへ おおきな フライ！3るいランナーは どうする？',
    hint: 'ベースを ふんで キャッチを まってから スタート！',
    explanation: 'ベースを ふんで まって、キャッチの しゅんかんに スタートすれば ホームインできるよ！',
    glossaryIds: ['touch_up'],
    choices: [
      {
        id: 'a',
        label: 'ベースを ふんで タッチアップ！',
        isCorrect: true,
        outcome: {
          headline: 'ナイス タッチアップ！ 1てん ついか！',
          outsAdded: 1,
          computeRunners: (r) => ({ runners: [r[0], r[1], false], runs: 1 }),
          anim: {
            hitTarget: 'cf',
            fielderNum: 8,
            throwTargets: ['home'],
            highlightBases: ['third', 'home'],
          },
        },
      },
      {
        id: 'b',
        label: 'うった しゅんかんに はしる',
        isCorrect: false,
        outcome: {
          headline: 'りるい アウト（はやく はなれて ゲッツー）…',
          outsAdded: 2,
          computeRunners: (r) => ({ runners: [r[0], r[1], false], runs: 0 }),
          anim: {
            hitTarget: 'cf',
            fielderNum: 8,
            throwTargets: ['third'],
            highlightBases: ['third'],
          },
        },
      },
      {
        id: 'c',
        label: 'ずっと 3るいに とまる',
        isCorrect: false,
        outcome: {
          headline: 'アウトだけ ふえて 1てん とれなかった…',
          outsAdded: 1,
          computeRunners: (r) => ({ runners: [...r], runs: 0 }),
          anim: {
            hitTarget: 'cf',
            fielderNum: 8,
            throwTargets: [],
            highlightBases: ['third'],
          },
        },
      },
    ],
  },
  {
    id: 'O5',
    level: 'challenge',
    match: (ctx) => ctx.outs < 2 && !ctx.runners[0] && ctx.runners[1] && ctx.ballType === 'infield_grounder',
    prompt: 'サードへ つよい ゴロ！2るいランナーは どうする？',
    hint: 'はしる さきに サードが ボールを もっているよ！',
    explanation: 'めのまえの ゴロで はしると かんたんに タッチアウト！1るいが あいているから とまろう。',
    glossaryIds: ['touch_out'],
    choices: [
      {
        id: 'a',
        label: '2るいで とまって ようすを みる',
        isCorrect: true,
        outcome: {
          headline: '2るい とどまって セーフ！（1るいは アウト）',
          outsAdded: 1,
          computeRunners: (r) => ({ runners: [false, true, r[2]], runs: 0 }),
          anim: {
            hitTarget: '3b',
            fielderNum: 5,
            throwTargets: ['first'],
            highlightBases: ['second'],
          },
        },
      },
      {
        id: 'b',
        label: '3るいへ すぐ はしる',
        isCorrect: false,
        outcome: {
          headline: 'サードの めのまえで タッチアウト…',
          outsAdded: 1,
          computeRunners: (r) => ({ runners: [true, false, r[2]], runs: 0 }),
          anim: {
            hitTarget: '3b',
            fielderNum: 5,
            throwTargets: ['third'],
            highlightBases: ['third'],
          },
        },
      },
    ],
  },
  {
    id: 'O6',
    level: 'challenge',
    fixedOrder: true,
    hasCoachSignal: true,
    match: (ctx) => ctx.outs === 1 && ctx.runners[0] && ctx.ballType === 'hit_play',
    prompt: 'うちゅうかん ヒット！3るいコーチャーの あいずを みて はんだんしよう！',
    hint: 'うでを ぐるぐる＝GO！ りょうてを ひろげる＝ストップ！',
    glossaryIds: ['coacher'],
    getDynamic: (signal) => {
      const isWave = signal === 'wave';
      return {
        explanation: isWave
          ? 'コーチャーが うでを まわしたら「まわれ！」の あいず！ぜんりょくで ホームへ はしろう！'
          : 'りょうてを ひろげたら「ストップ！」の あいず！3るいで しっかり とまろう。',
        choices: [
          {
            id: 'a',
            label: 'ホームへ GO！',
            isCorrect: isWave,
            outcome: isWave
              ? {
                  headline: 'あいず ぴったり！ 1るいから ホームイン！',
                  outsAdded: 0,
                  computeRunners: (r) => ({ runners: [false, true, r[2]], runs: 1 + (r[2] ? 1 : 0) }),
                  anim: {
                    hitTarget: 'rcf',
                    fielderNum: 8,
                    throwTargets: ['cut_rf', 'home'],
                    highlightBases: ['home'],
                    coachSignal: 'wave',
                  },
                }
              : {
                  headline: 'ストップを むしして ホーム タッチアウト…',
                  outsAdded: 1,
                  computeRunners: () => ({ runners: [false, true, false], runs: 0 }),
                  anim: {
                    hitTarget: 'rcf',
                    fielderNum: 8,
                    throwTargets: ['home'],
                    highlightBases: ['home'],
                    coachSignal: 'stop',
                  },
                },
          },
          {
            id: 'b',
            label: '3るいで ストップ！',
            isCorrect: !isWave,
            outcome: !isWave
              ? {
                  headline: 'ナイス ストップ！ 3るいで しっかり セーフ！',
                  outsAdded: 0,
                  computeRunners: () => ({ runners: [false, true, true], runs: 0 }),
                  anim: {
                    hitTarget: 'rcf',
                    fielderNum: 8,
                    throwTargets: ['third'],
                    highlightBases: ['third'],
                    coachSignal: 'stop',
                  },
                }
              : {
                  headline: 'まわれの あいず だったよ（3るいどまり）',
                  outsAdded: 0,
                  computeRunners: () => ({ runners: [false, true, true], runs: 0 }),
                  anim: {
                    hitTarget: 'rcf',
                    fielderNum: 8,
                    throwTargets: ['cut_rf'],
                    highlightBases: ['third'],
                    coachSignal: 'wave',
                  },
                },
          },
        ],
      };
    },
  },
];

export function pickPrePitchCheck(ctx, level, usedIds = new Set()) {
  const candidates = PRE_PITCH_CHECKS.filter((item) => {
    if (level === 'easy' && item.level !== 'easy') return false;
    return item.match(ctx);
  });
  if (candidates.length === 0) return null;

  const unused = candidates.filter((c) => !usedIds.has(c.id));
  const pool = unused.length > 0 ? unused : candidates;

  if (level === 'challenge') {
    const challengePool = pool.filter((c) => c.level === 'challenge');
    if (challengePool.length > 0) {
      return challengePool[Math.floor(Math.random() * challengePool.length)];
    }
  }
  return pool[Math.floor(Math.random() * pool.length)];
}

export function pickDecisionScenario(kind, ctx, level, usedIds = new Set()) {
  const source = kind === 'defense' ? DEFENSE_DECISIONS : RUNNING_DECISIONS;
  const candidates = source.filter((item) => {
    if (level === 'easy' && item.level !== 'easy') return false;
    return item.match(ctx);
  });
  if (candidates.length === 0) return null;

  const unused = candidates.filter((c) => !usedIds.has(c.id));
  const pool = unused.length > 0 ? unused : candidates;

  if (level === 'challenge') {
    const challengePool = pool.filter((c) => c.level === 'challenge');
    if (challengePool.length > 0) {
      return challengePool[Math.floor(Math.random() * challengePool.length)];
    }
  }
  return pool[Math.floor(Math.random() * pool.length)];
}
