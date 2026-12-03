export const GLOSSARY_CATEGORIES = [
  { id: 'all', label: 'ぜんぶ (20)' },
  { id: 'batting', label: 'バッティング・カウント' },
  { id: 'offense', label: 'こうげき・そうるい' },
  { id: 'rules', label: 'ルール・アウト' },
  { id: 'defense', label: 'しゅび・チームプレー' },
];

export const GLOSSARY_TERMS = [
  {
    id: 'senkyugan',
    category: 'batting',
    title: 'せんきゅうがん',
    desc: 'ストライクか ボールかを よく みわける ちからだよ！ボールだまに てを ださない バッターは ピッチャーが いちばん いやがるよ。',
    animId: 'g_senkyugan',
  },
  {
    id: 'four_ball',
    category: 'batting',
    title: 'フォアボール',
    desc: 'ボールが 4つ たまると、バットを ふらなくても あんぜんに 1るいへ あるいて いけるよ！ヒットと おなじくらい チームを たすける プレーだ。',
    animId: 'r_q1',
  },
  {
    id: 'full_count',
    category: 'batting',
    title: 'フルカウント',
    desc: '3ボール・2ストライクの ことだよ！つぎの 1きゅうで「フォアボール」か「さんしん」か「ヒット」が きまる、いちばん ドキドキする ばめんだ。',
    animId: 'g_full_count',
  },
  {
    id: 'in_out_course',
    category: 'batting',
    title: 'インコース / アウトコース',
    desc: 'バッターの からだに ちかい ほうが「インコース（うちかく）」、とおい ほうが「アウトコース（そとかく）」だよ！',
    animId: 'g_in_out',
  },
  {
    id: 'hippari_nagashi',
    category: 'batting',
    title: 'ひっぱり / ながしうち',
    desc: 'みぎバッターなら、レフトへ うつのが「ひっぱり」、ライトへ うつのが「ながしうち」だよ！インコースは はやめに ひっぱり、アウトコースは ひきつけて ながしうち しよう。',
    animId: 'g_hippari_nagashi',
  },
  {
    id: 'okuri_bunt',
    category: 'offense',
    title: 'おくりバント',
    desc: 'バットを まえに だして ボールの いきおいを ころし、ランナーを つぎの ベースへ すすめる さくせんだよ！1るいせん・3るいせんに よわく ころがそう。',
    animId: 'g_okuri_bunt',
  },
  {
    id: 'overrun',
    category: 'offense',
    title: 'オーバーラン',
    desc: '1るいベースだけは、ぜんりょくで はしって ベースを かけぬけても アウトに ならないよ！2るい・3るいは とまらないと タッチされちゃうから ちゅうい。',
    animId: 'r_q8',
  },
  {
    id: 'touch_up',
    category: 'offense',
    title: 'タッチアップ',
    desc: 'がいやフライを とられたあと、ベースを ふみなおして つぎの ベースへ はしる わざだよ！がいやしゅが ボールに さわった しゅんかんに スタートしよう。',
    animId: 'r_q12',
  },
  {
    id: 'tourui',
    category: 'offense',
    title: 'とうるい',
    desc: 'ピッチャーが ボールを なげる タイミングで、つぎの ベースを ねらって はしることだよ！キャッチャーの そうきゅうより はやく ベースに すべりこもう。',
    animId: 'g_tourui',
  },
  {
    id: 'coacher',
    category: 'offense',
    title: 'コーチャー',
    desc: '1るい・3るいの そとに たって、ランナーに「まわれ！」「とまれ！」と あいずを だす なかまだよ！2るいを まわったら 3るいコーチャーを しっかり みよう。',
    animId: 'g_coacher',
  },
  {
    id: 'fair_foul',
    category: 'rules',
    title: 'フェア / ファウル',
    desc: 'しろい ラインの うちがわが「フェア」、そとがわが「ファウル」だよ！ゴロは 1るい・3るいを こえるまえに そとへ でたら ファウル、がいやの フライは さいしょに おちた ばしょで きまるよ。',
    animId: 'g_fair_foul',
  },
  {
    id: 'force_out',
    category: 'rules',
    title: 'フォースアウト',
    desc: 'うしろから つぎの ランナーが くるため、ぜったいに すすまないといけない ランナーを、ベースを ふむだけで アウトに する ルールだよ！',
    animId: 'r_q9',
  },
  {
    id: 'touch_out',
    category: 'rules',
    title: 'タッチアウト',
    desc: 'ランナーの からだに、ボールを もった グローブで さわって アウトに することだよ！うしろの ベースが あいている ときは タッチが ひつようだよ。',
    animId: 'r_q10',
  },
  {
    id: 'get_two',
    category: 'rules',
    title: 'ゲッツー',
    desc: '1かいの プレーで 2つの アウトを とる スーパープレーだよ！（ダブルプレーとも いうよ）ないやゴロを 2るい→1るい へ すばやく なげて ねらおう。',
    animId: 'd_q12',
  },
  {
    id: 'infield_fly',
    category: 'rules',
    title: 'インフィールドフライ',
    desc: '0・1アウトで ランナーが 1・2るい（または まんるい）のとき、ないやに たかい フライが あがると、おとしても バッターが アウトに なる とくべつルールだよ。',
    animId: 'r_q13',
  },
  {
    id: 'base_cover',
    category: 'defense',
    title: 'ベースカバー',
    desc: 'ベースを まもる ひとが ボールを とりに いったとき、べつの なかまが かわりに ベースへ はいる うごきだよ！1るいへ はしる ピッチャーの うごきが だいひょうだよ。',
    animId: 'd_q1',
  },
  {
    id: 'backup',
    category: 'defense',
    title: 'バックアップ',
    desc: 'そうきゅうが それたときに そなえて、うける ひとの うしろへ はしって おく ことだよ！ボールが こなくても ぜんりょくで うごくのが かっこいい せんしゅだ。',
    animId: 'd_q6',
  },
  {
    id: 'cut_relay',
    category: 'defense',
    title: 'カット（ちゅうけい）',
    desc: 'がいやの とおくから ホームや 3るいへ なげるとき、あいだに ないやしゅが はいって ボールを つなぐ ことだよ！キャッチャーの こえを きいて うごこう。',
    animId: 'd_q20',
  },
  {
    id: 'outfield_cover',
    category: 'defense',
    title: 'がいやカバー',
    desc: 'となりの がいやしゅの ほうへ ヒットが とんだとき、もし そらしても とめられるように うしろへ はしる ことだよ！フライの ときは センターが こえを だそう。',
    animId: 'd_q19',
  },
  {
    id: 'haikyu',
    category: 'defense',
    title: 'はいきゅう',
    desc: 'バッターが うちにくいように、ボールの はやさ（ストレート・ゆるいたま）や コース（たかめ・ひくめ）を くみあわせて なげる さくせんだよ！',
    animId: 'g_haikyu',
  },
];

export function getGlossaryTerm(id) {
  return GLOSSARY_TERMS.find((t) => t.id === id) || null;
}

export function getGlossaryLabel(id) {
  const found = getGlossaryTerm(id);
  return found ? found.title : id;
}
