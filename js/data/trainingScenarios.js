import { ZONE_CELLS } from './gameScenarios.js';

export const TRAINING_GLOSSARY_LABELS = {
  haikyu: 'はいきゅう',
  full_count: 'フルカウント',
  in_out_course: 'インコース・アウトコース',
  okuri_bunt: 'おくりバント',
  tourui: 'とうるい',
  get_two: 'ゲッツー',
  touch_up: 'タッチアップ',
  coacher: '3るい コーチャー',
  overrun: 'かけぬけ・2アウトGO',
  touch_out: 'タッチアウト',
  senkyugan: 'せんきゅうがん',
  hippari_nagashi: 'ひっぱり・ながしうち',
};

function makeEvalResult(grade, reactionBanner) {
  if (grade === 'double') {
    return {
      grade: 'double',
      score: 100,
      gradeLabel: '◎ だいせいかい！ 100てん',
      reactionBanner,
    };
  }
  if (grade === 'circle') {
    return {
      grade: 'circle',
      score: 70,
      gradeLabel: '○ まあまあ！ 70てん',
      reactionBanner,
    };
  }
  return {
    grade: 'cross',
    score: 0,
    gradeLabel: '× おしい！ 0てん',
    reactionBanner,
  };
}

export const CATCHER_SCENARIOS = [
  {
    id: 'S1',
    level: 'easy',
    count: { balls: 0, strikes: 0, outs: 0 },
    runners: [false, false, false],
    batterBunt: false,
    scene:
      '0ボール 0ストライク（しょきゅう）ランナーなし。ふつうの バッターだよ。さいしょの 1きゅう、どこに なげる？',
    explanation:
      'まずは ストライクを とって ピッチャーが ゆうりに なるのが きほん！ひくめに なげると おおきな ヒットに されにくいよ。',
    glossaryIds: ['haikyu', 'in_out_course'],
    evaluate(typeId, cellId) {
      const c = ZONE_CELLS[cellId];
      if (typeId === 'fast' && c.row === 3 && c.col === 3) {
        return makeEvalResult('double', 'ナイス ストライク！ ひくめ ばっちり！');
      }
      if (c.isStrike && c.row === 3) {
        return makeEvalResult('circle', 'ストライク！ ひくめで ナイス！');
      }
      if (c.isStrike) {
        return makeEvalResult('cross', 'ストライク だけど たかくて うちごろ…');
      }
      return makeEvalResult('cross', 'ボールだ！ しょきゅうは ストライクを とろう！');
    },
  },
  {
    id: 'S2',
    level: 'easy',
    count: { balls: 0, strikes: 2, outs: 1 },
    runners: [false, false, false],
    batterBunt: false,
    scene:
      '0ボール 2ストライク（おいこんだ！）ランナーなし。バッターは なんでも うちたがっているよ！',
    explanation:
      '2ストライクと おいこんだら、あわてて どまんなかに なげなくて OK！ボールだまで さそって からぶりを ねらおう。',
    glossaryIds: ['haikyu'],
    evaluate(typeId, cellId) {
      const c = ZONE_CELLS[cellId];
      if (typeId === 'fast' && !c.isStrike && (c.row === 0 || c.col === 4)) {
        return makeEvalResult('double', 'からぶり さんしん！ さいこうの さそいだま！');
      }
      if (!c.isStrike) {
        return makeEvalResult('circle', 'ボールだまに てが でて からぶり！');
      }
      return makeEvalResult('cross', 'ストライクは バッターに うたれちゃう…！');
    },
  },
  {
    id: 'S3',
    level: 'easy',
    count: { balls: 1, strikes: 2, outs: 1 },
    runners: [false, false, false],
    batterBunt: false,
    scene:
      '1ボール 2ストライク。まえの たまは「はやい ストレート」。バッターの タイミングが あっていたよ！',
    explanation:
      'はやい たまの つぎに ゆるい たまを なげると、バッターの タイミングが くるって うちにくくなるよ！（かんきゅう）',
    glossaryIds: ['haikyu'],
    evaluate(typeId, cellId) {
      const c = ZONE_CELLS[cellId];
      if (typeId === 'slow' && c.row >= 3) {
        return makeEvalResult('double', 'タイミング ばっちり くるった！ さんしん！');
      }
      if (typeId === 'slow' && c.row >= 2) {
        return makeEvalResult('circle', 'ゆるいたまで タイミングを はずしたよ！');
      }
      if (typeId === 'fast') {
        return makeEvalResult('cross', 'おなじ はやさ だから タイミングが あっちゃうよ！');
      }
      return makeEvalResult('cross', 'たかめの ゆるいたまは ねらわれやすいよ！');
    },
  },
  {
    id: 'S4',
    level: 'easy',
    count: { balls: 3, strikes: 0, outs: 1 },
    runners: [true, false, false],
    batterBunt: false,
    scene:
      '3ボール 0ストライク。ランナー1るい。ボールが つづいて ピンチ！つぎの 1きゅうは？',
    explanation:
      'もう ボールに なると フォアボールだ！ストライクが いちばん とりやすい ストレートで、しっかり ゾーンに なげよう。',
    glossaryIds: ['haikyu', 'full_count'],
    evaluate(typeId, cellId) {
      const c = ZONE_CELLS[cellId];
      if (typeId === 'fast' && c.row === 2 && c.col === 2) {
        return makeEvalResult('double', 'どまんなか ストライク！ おちついたね！');
      }
      if (typeId === 'fast' && c.isStrike) {
        return makeEvalResult('circle', 'ストライク！ カウントを もどしたよ！');
      }
      if (!c.isStrike) {
        return makeEvalResult('cross', 'ボールで フォアボール に なっちゃった…');
      }
      return makeEvalResult('cross', 'ゆるいたまは コントロールが むずかしいよ！');
    },
  },
  {
    id: 'S5',
    level: 'challenge',
    count: { balls: 1, strikes: 1, outs: 0 },
    runners: [true, false, false],
    batterBunt: true,
    scene:
      '1ボール 1ストライク。ノーアウト ランナー1るい。バッターが「おくりバント」の かまえを したよ！',
    explanation:
      'たかめの たまは バントしても フライに なりやすいよ！インコース たかめで バントしにくく させよう。',
    glossaryIds: ['okuri_bunt', 'in_out_course'],
    evaluate(typeId, cellId) {
      const c = ZONE_CELLS[cellId];
      if (typeId === 'fast' && c.col <= 1 && c.row <= 1) {
        return makeEvalResult('double', 'バントが こフライ！ ばっちり ふせいだ！');
      }
      if (typeId === 'fast' && c.row <= 1) {
        return makeEvalResult('circle', 'たかめで バント しにくそう！');
      }
      return makeEvalResult('cross', 'ひくめや ゆるいたまは バント されやすいよ！');
    },
  },
  {
    id: 'S6',
    level: 'challenge',
    count: { balls: 0, strikes: 1, outs: 1 },
    runners: [true, false, false],
    batterBunt: false,
    scene:
      '0ボール 1ストライク。1アウト ランナー1るい。1るいランナーの あしが はやくて、とうるい しそうだよ！',
    explanation:
      'ゆるい たまや ひくい たまは、キャッチャーが 2るいへ なげるのが おくれちゃうよ！ストレートで すばやく とって 2るいへ なげよう。',
    glossaryIds: ['tourui', 'haikyu'],
    evaluate(typeId, cellId) {
      const c = ZONE_CELLS[cellId];
      if (typeId === 'fast' && c.col >= 3 && c.row <= 1) {
        return makeEvalResult('double', 'すばやく とって 2るい アウト！ とうるい そし！');
      }
      if (typeId === 'fast' && c.row <= 2) {
        return makeEvalResult('circle', 'ストレートで とりやすかった！ 2るいへ なげよう！');
      }
      return makeEvalResult('cross', 'ゆるいたまや ひくめは 2るいに なげにくいよ！');
    },
  },
  {
    id: 'S7',
    level: 'challenge',
    count: { balls: 1, strikes: 2, outs: 1 },
    runners: [false, false, true],
    batterBunt: false,
    scene:
      '1ボール 2ストライク。1アウト ランナー3るい。1てん あらそう ピンチ！なにに きをつける？',
    explanation:
      '3るいに ランナーが いるときは、ボールを うしろに そらすのが いちばん こわいよ！ひくすぎない たまで しっかり キャッチしよう。',
    glossaryIds: ['haikyu', 'in_out_course'],
    evaluate(typeId, cellId) {
      const c = ZONE_CELLS[cellId];
      if (c.row === 4 || (c.row === 3 && !c.isStrike) || (typeId === 'slow' && c.row >= 3)) {
        return makeEvalResult('cross', 'あぶない！ うしろに そらして 1てん とられた…');
      }
      if (typeId === 'fast' && c.col >= 3 && c.row >= 1 && c.row <= 2) {
        return makeEvalResult('double', 'しっかり キャッチ！ 3るいランナーを くぎづけ！');
      }
      if (c.row <= 2) {
        return makeEvalResult('circle', 'たかめ〜まんなかで あんぜんに とれたよ！');
      }
      return makeEvalResult('cross', 'ひくめの たまは そらしやすくて キケン！');
    },
  },
  {
    id: 'S8',
    level: 'challenge',
    count: { balls: 2, strikes: 2, outs: 1 },
    runners: [true, false, false],
    batterBunt: false,
    scene:
      '2ボール 2ストライク。1アウト ランナー1るい。ないやゴロを うたせて「ゲッツー」を ねらいたい！',
    explanation:
      'ひくめの たまは ゴロに なりやすいよ！アウトコース ひくめで ゴロを うたせて、2るい→1るいの ゲッツーを ねらおう。',
    glossaryIds: ['get_two', 'in_out_course'],
    evaluate(typeId, cellId) {
      const c = ZONE_CELLS[cellId];
      if (c.col === 3 && c.row === 3) {
        return makeEvalResult('double', 'ないやゴロ ゲッツー！ 2るい→1るい チェンジ！');
      }
      if ((c.isStrike && c.row === 3) || (c.col >= 3 && c.row >= 3)) {
        return makeEvalResult('circle', 'ひくめで ゴロを うたせたよ！');
      }
      return makeEvalResult('cross', 'たかめの たまは フライや おおきな ヒットに なりやすいよ！');
    },
  },
  {
    id: 'S9',
    level: 'challenge',
    count: { balls: 2, strikes: 1, outs: 2 },
    runners: [false, true, false],
    batterBunt: false,
    scene:
      '2ボール 1ストライク。2アウト ランナー2るい。バッターは「インコースの ひっぱり」が とくいな パワーヒッター！',
    explanation:
      'インコースは バッターの とくいな ばしょだから きけん！からだの とおい アウトコース ひくめで つよい だきゅうを ふせごう。',
    glossaryIds: ['in_out_course', 'haikyu'],
    evaluate(typeId, cellId) {
      const c = ZONE_CELLS[cellId];
      if (c.col <= 1) {
        return makeEvalResult('cross', 'インコースは とくいコース！ ながく うたれた…！');
      }
      if (c.col >= 3 && c.row >= 3) {
        return makeEvalResult('double', 'アウトコース ひくめで ぼてぼて ゴロ！ ナイス！');
      }
      if (c.col >= 3 || (c.col === 2 && c.row >= 3)) {
        return makeEvalResult('circle', 'とおい コースで つよい だきゅうを ふせいだよ！');
      }
      return makeEvalResult('cross', 'まんなか たかめは パワーヒッターに うちごろだよ！');
    },
  },
  {
    id: 'S10',
    level: 'challenge',
    count: { balls: 3, strikes: 2, outs: 2 },
    runners: [true, true, true],
    batterBunt: false,
    scene:
      '3ボール 2ストライク（フルカウント）。2アウト まんるい！さいごの 1きゅう、なにで しょうぶする？',
    explanation:
      'ボールに なると おしだしで 1てん はいっちゃう！コントロールしやすい ストレートで、しっかり ストライクゾーンで しょうぶだ！',
    glossaryIds: ['full_count', 'haikyu'],
    evaluate(typeId, cellId) {
      const c = ZONE_CELLS[cellId];
      if (!c.isStrike) {
        return makeEvalResult('cross', 'ボール… おしだし フォアボールで 1てん はいった…');
      }
      if (typeId === 'fast' && c.col === 3) {
        return makeEvalResult('double', 'アウトコース ストライク！ みごと チェンジ！');
      }
      if (typeId === 'fast' && c.isStrike) {
        return makeEvalResult('circle', 'ストライクで しょうぶ！ うちとったよ！');
      }
      return makeEvalResult('cross', 'フルカウントは ストレートで しっかり コントロールしよう！');
    },
  },
];

export const RUNNING_SCENARIOS = [
  // Part A: Out count & batted-ball decisions (R1..R5)
  {
    id: 'R1',
    part: 'A',
    level: 'easy',
    outs: 2,
    runners: [true, true, false],
    prompt: '2アウト ランナー1・2るい。バッターが ボールを うった！どうする？',
    choices: [
      { id: 'a', label: 'うった しゅんかんに ぜんりょくで はしる', isCorrect: true },
      { id: 'b', label: 'だきゅうを みてから はしる', isCorrect: false },
    ],
    explanation:
      '2アウトだから、フライを とられても チェンジに なるだけ！うったら まよわず ぜんりょくで はしりだそう！',
    glossaryIds: ['overrun'],
    animSpec: 'all_go',
  },
  {
    id: 'R2',
    part: 'A',
    level: 'easy',
    outs: 0,
    runners: [true, false, false],
    prompt: '0アウト ランナー1るい。バッターが ライトへ たかい フライを うった！どうする？',
    choices: [
      { id: 'a', label: '2るいへ ぜんりょくで はしる', isCorrect: false },
      { id: 'b', label: '1るいと 2るいの まんなかで まつ', isCorrect: true },
    ],
    explanation:
      'とられたら 1るいへ もどらないと アウト！おちたら 2るいへ いけるように、まんなか（ハーフウェイ）で ボールを みて まとう。',
    glossaryIds: ['touch_up'],
    animSpec: 'halfway',
  },
  {
    id: 'R3',
    part: 'A',
    level: 'easy',
    outs: 1,
    runners: [false, true, false],
    prompt: '1アウト ランナー2るい。ピッチャーの よこへ つよい ライナーが とんだ！どうする？',
    choices: [
      { id: 'a', label: 'すぐ 2るいベースへ もどる', isCorrect: true },
      { id: 'b', label: '3るいへ とびだす', isCorrect: false },
    ],
    explanation:
      'ライナーは とられると すぐ ベースに なげられて ダブルプレーに なっちゃうよ！ライナーが でたら まず ベースへ もどろう！',
    glossaryIds: ['get_two'],
    animSpec: 'liner_back',
  },
  {
    id: 'R4',
    part: 'A',
    level: 'challenge',
    outs: 1,
    runners: [false, false, true],
    prompt: '1アウト ランナー3るい。センターへ おおきな フライが あがった！どうする？',
    choices: [
      {
        id: 'a',
        label: 'ベースを ふんで まって、キャッチの しゅんかんに ホームへ GO！',
        isCorrect: true,
      },
      { id: 'b', label: 'うった しゅんかんに ホームへ はしる', isCorrect: false },
    ],
    explanation:
      'これが「タッチアップ」！はやく とびだすと アウトに なるよ。がいやしゅが ボールに さわった しゅんかんに スタートしよう！',
    glossaryIds: ['touch_up'],
    animSpec: 'touch_up',
  },
  {
    id: 'R5',
    part: 'A',
    level: 'challenge',
    outs: 0,
    runners: [false, true, false],
    prompt: '0アウト ランナー2るい（1るいは いないよ）。サードへ つよい ゴロが とんだ！どうする？',
    choices: [
      { id: 'a', label: '3るいへ すぐ はしる', isCorrect: false },
      { id: 'b', label: '2るいベースで ストップする', isCorrect: true },
    ],
    explanation:
      'めのまえの サードに ゴロが とんだときに はしると、かんたんに タッチアウトに なっちゃうよ！うしろが あいているときは むりせず とまろう。',
    glossaryIds: ['touch_out'],
    animSpec: 'hold_2b',
  },

  // Part B: 3rd-base coach gestures (R6..R8) - NO movement description in prompt!
  {
    id: 'R6',
    part: 'B',
    level: 'easy',
    outs: 1,
    runners: [true, false, false],
    prompt: '1アウト ランナー1るい。うちゅうかんへ おおきな ヒット！2るいを まわったとき、3るいコーチャーを みよう！',
    coachPose: 'coachWave',
    choices: [
      { id: 'a', label: '3るいを けって ホームへ GO！', isCorrect: true },
      { id: 'b', label: '3るいで ストップ！', isCorrect: false },
    ],
    explanation:
      'うでを ぐるぐる まわすのは「まわれ！つぎの ベースへ いけ！」の あいずだよ！ボールを ふりかえらず ぜんりょくで はしろう！',
    glossaryIds: ['coacher'],
  },
  {
    id: 'R7',
    part: 'B',
    level: 'easy',
    outs: 1,
    runners: [false, true, false],
    prompt: '1アウト ランナー2るい。センターまえ ヒット！3るいへ むかうとき、3るいコーチャーを みよう！',
    coachPose: 'coachStop',
    choices: [
      { id: 'a', label: 'そのまま ホームへ GO！', isCorrect: false },
      { id: 'b', label: '3るいベースで ストップ！', isCorrect: true },
    ],
    explanation:
      'りょうてを ひらいて とめる ポーズは「ストップ！」の あいずだよ！コーチャーを しんじて 3るいで しっかり とまろう。',
    glossaryIds: ['coacher'],
  },
  {
    id: 'R8',
    part: 'B',
    level: 'challenge',
    outs: 1,
    runners: [true, false, false],
    prompt: '1アウト ランナー1るい。さちゅうかんへ おおきな ヒット！3るいへ ちかづいたとき、3るいコーチャーを みよう！',
    coachPose: 'coachSlide',
    choices: [
      { id: 'a', label: '3るいへ スライディングする！', isCorrect: true },
      { id: 'b', label: 'たったまま ゆっくり あるく', isCorrect: false },
    ],
    explanation:
      'じめんを さすのは「スライディングしろ！」の あいずだよ！タッチを よけて あんぜんに ベースへ すべりこもう。',
    glossaryIds: ['coacher', 'touch_out'],
  },

  // Part C: Simple sign plays (R9..R10)
  {
    id: 'R9',
    part: 'C',
    level: 'easy',
    outs: 0,
    runners: [true, false, false],
    prompt: 'かんとくの サインを みて さくせんを あてよう！',
    signTable: [
      { part: 'ぼうし', action: 'おくりバント' },
      { part: 'むね', action: 'まて' },
      { part: 'かた', action: 'ヒッティング' },
    ],
    keyRule: '',
    sequence: ['cap', 'cap'],
    choices: [
      { id: 'a', label: 'おくりバント', isCorrect: true },
      { id: 'b', label: 'まて', isCorrect: false },
      { id: 'c', label: 'ヒッティング', isCorrect: false },
    ],
    explanation:
      'ナイス サイン かくにん！かんとくの サインを しっかり おぼえて、チームみんなで さくせんを せいこうさせよう！',
    glossaryIds: ['okuri_bunt'],
  },
  {
    id: 'R10',
    part: 'C',
    level: 'challenge',
    outs: 1,
    runners: [false, true, false],
    prompt: 'キーサインを おぼえて、ホンモノの さくせんを あてよう！',
    signTable: [
      { part: 'ぼうし', action: 'おくりバント' },
      { part: 'ひざ', action: 'まて' },
      { part: 'かた', action: 'ヒッティング' },
    ],
    keyRule: '「むね」を さわった つぎの うごきが ホンモノ！',
    sequence: ['cap', 'chest', 'knee', 'shoulder'],
    choices: [
      { id: 'a', label: 'おくりバント', isCorrect: false },
      { id: 'b', label: 'まて', isCorrect: true },
      { id: 'c', label: 'ヒッティング', isCorrect: false },
    ],
    explanation:
      '「むね（キー）」の つぎに さわった「ひざ（まて）」が ホンモノ！あいてに ばれないための ダミーに だまされなかったね！',
    glossaryIds: ['haikyu'],
  },
];
