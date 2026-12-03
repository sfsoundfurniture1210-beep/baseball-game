export const BADGES = [
  {
    id: 'B01',
    title: 'はじめての 1しょう',
    desc: 'しあいモード（3イニングCPUせん）で 1かい かつ',
    icon: 'trophy',
    color: '#ef4444',
    check: (p) => (p.counters?.cpuGamesWon || 0) >= 1,
  },
  {
    id: 'B02',
    title: 'こえだし リーダー',
    desc: 'しあいの「1きゅうまえ チェック」に るいけい 5かい せいかい',
    icon: 'megaphone',
    color: '#0ea5e9',
    check: (p) => (p.counters?.prePitchCorrect || 0) >= 5,
  },
  {
    id: 'B03',
    title: 'おやこ たいけつ',
    desc: '「おやこ 1だせき よみあい たいけつ」を 1かい プレイ',
    icon: 'hearts',
    color: '#f43f5e',
    check: (p) => (p.counters?.oyakoMatches || 0) >= 1,
  },
  {
    id: 'B04',
    title: 'ナイセン マスター',
    desc: 'ボールだまを るいけい 10きゅう みきわめる',
    icon: 'eye',
    color: '#2563eb',
    check: (p) => (p.counters?.goodTakes || 0) >= 10,
  },
  {
    id: 'B05',
    title: 'ながしうち めいじん',
    desc: 'アウトコースの パーフェクト ながしうちを るいけい 5かい',
    icon: 'batRight',
    color: '#10b981',
    check: (p) => (p.counters?.oppositeHits || 0) >= 5,
  },
  {
    id: 'B06',
    title: 'ひっぱり パワー',
    desc: 'インコースの パーフェクト ひっぱりを るいけい 5かい',
    icon: 'batLeft',
    color: '#f97316',
    check: (p) => (p.counters?.pullHits || 0) >= 5,
  },
  {
    id: 'B07',
    title: 'はいきゅう はかせ',
    desc: 'はいきゅうとっくんで へいきん 80てん いじょう',
    icon: 'mitt',
    color: '#8b5cf6',
    check: (p) => (p.counters?.catcherHighScore || 0) >= 80,
  },
  {
    id: 'B08',
    title: 'バント しょくにん',
    desc: 'バントころがしとっくんで おうごんゾーン（100てん）に るいけい 5かい',
    icon: 'bunt',
    color: '#ec4899',
    check: (p) => (p.counters?.buntPerfectZones || 0) >= 5,
  },
  {
    id: 'B09',
    title: 'コーチャーの め',
    desc: 'そうるい＆コーチャーとっくんで 10もんちゅう 8もん いじょう せいかい',
    icon: 'bolt',
    color: '#f59e0b',
    check: (p) => (p.counters?.runningHighScore || 0) >= 8,
  },
  {
    id: 'B10',
    title: 'カットまん',
    desc: 'ポジションべつ しゅびドリルの 20もんのうち 16もん いじょう せいかい',
    icon: 'glove',
    color: '#14b8a6',
    check: (p) => (p.counters?.defenseCorrectIds?.length || 0) >= 16,
  },
  {
    id: 'B11',
    title: 'ルール＆ことば はかせ',
    desc: 'ルールドリル 15もんちゅう 12もん せいかい ＆ ことばずかん 20ごを ぜんぶ ひらく',
    icon: 'book',
    color: '#6366f1',
    check: (p) =>
      (p.counters?.ruleCorrectIds?.length || 0) >= 12 &&
      (p.counters?.glossaryReadIds?.length || 0) >= 20,
  },
  {
    id: 'B12',
    title: 'やきゅうのう キング',
    desc: 'じょうたつノートの 6のうりょく すべてで ★4（60てん）いじょう',
    icon: 'crown',
    color: '#d97706',
    check: (p) => {
      const vals = Object.values(p.stats || {});
      return vals.length >= 6 && vals.every((v) => v >= 60);
    },
  },
];

export const VALID_BADGE_IDS = new Set(BADGES.map((b) => b.id));

function formatTodayDate() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}/${m}/${day}`;
}

export function evaluateNewBadges(player) {
  const existing = new Set((player.badges || []).filter((id) => VALID_BADGE_IDS.has(id)));
  if (!player.badgeDates || typeof player.badgeDates !== 'object') {
    player.badgeDates = {};
  }

  const newlyUnlocked = [];
  const today = formatTodayDate();

  for (const badge of BADGES) {
    if (existing.has(badge.id)) {
      if (!player.badgeDates[badge.id]) {
        player.badgeDates[badge.id] = today;
      }
      continue;
    }
    if (badge.check(player)) {
      existing.add(badge.id);
      player.badgeDates[badge.id] = today;
      newlyUnlocked.push(badge);
    }
  }

  player.badges = Array.from(existing);
  return newlyUnlocked;
}
