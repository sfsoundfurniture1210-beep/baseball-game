import {
  STORAGE_KEY,
  MAX_PLAYERS,
  TEAM_COLORS,
  LEVELS,
  SKILLS,
} from '../data/config.js';
import { evaluateNewBadges, VALID_BADGE_IDS } from '../data/badges.js';

const listeners = new Set();
const badgeListeners = new Set();

function createDefaultCounters() {
  return {
    goodTakes: 0,
    recentBallTakes: [],
    oppositeHits: 0,
    pullHits: 0,
    homeRuns: 0,
    catcherHighScore: 0,
    catcherAvgScore: 0,
    catcherPlays: 0,
    battingHighScore: 0,
    battingPlays: 0,
    prePitchCorrect: 0,
    prePitchTotal: 0,
    decisionCorrect: 0,
    decisionTotal: 0,
    defenseCorrectIds: [],
    defenseAttempts: 0,
    defenseCorrectTotal: 0,
    buntHighScore: 0,
    buntBestTotal: 0,
    buntPlays: 0,
    buntPerfectZones: 0,
    runningHighScore: 0,
    runningPlays: 0,
    runningCorrectTotal: 0,
    ruleCorrectIds: [],
    ruleAttempts: 0,
    ruleCorrectTotal: 0,
    glossaryReadIds: [],
    oyakoMatches: 0,
    cpuGamesPlayed: 0,
    cpuGamesWon: 0,
  };
}

function createDefaultStats() {
  const stats = {};
  for (const skill of SKILLS) {
    stats[skill.id] = 0;
  }
  return stats;
}

export function computePlayerSkills(player) {
  const c = player.counters || createDefaultCounters();

  // 1) senkyugan: recent 20 ball take ratio * 80 + min(20, goodTakes * 1)
  const recent = Array.isArray(c.recentBallTakes) ? c.recentBallTakes : [];
  let eyeSkill = 0;
  if (recent.length > 0) {
    const okCount = recent.filter(Boolean).length;
    eyeSkill = (okCount / recent.length) * 80;
  } else if (c.goodTakes > 0) {
    eyeSkill = 40;
  }
  const eyeBonus = Math.min(20, (c.goodTakes || 0) * 1);

  // 2) contact: battingHighScore / 1000 * 80 + min(20, battingPlays * 4)
  const contactSkill = (Math.min(1000, c.battingHighScore || 0) / 1000) * 80;
  const contactBonus = Math.min(20, (c.battingPlays || 0) * 4);

  // 3) pitching: catcherHighScore / 100 * 80 + min(20, catcherPlays * 2)
  const pitchSkill = (Math.min(100, c.catcherHighScore || 0) / 100) * 80;
  const pitchBonus = Math.min(20, (c.catcherPlays || 0) * 2);

  // 4) defense: avg(defenseRate, ruleRate, decisionRate) * 80 + min(20, totalCorrect * 0.5)
  const defTotal = Math.max(c.defenseCorrectTotal || 0, c.defenseCorrectIds?.length || 0);
  const defAtt = Math.max(c.defenseAttempts || 0, defTotal);
  const defRate = defAtt > 0 ? Math.min(1, defTotal / defAtt) : 0;

  const ruleTotal = Math.max(c.ruleCorrectTotal || 0, c.ruleCorrectIds?.length || 0);
  const ruleAtt = Math.max(c.ruleAttempts || 0, ruleTotal);
  const ruleRate = ruleAtt > 0 ? Math.min(1, ruleTotal / ruleAtt) : 0;

  const decTotal = c.decisionCorrect || 0;
  const decAtt = Math.max(c.decisionTotal || 0, decTotal);
  const decRate = decAtt > 0 ? Math.min(1, decTotal / decAtt) : 0;

  const defSkill = ((defRate + ruleRate + decRate) / 3) * 80;
  const defBonus = Math.min(20, (defTotal + ruleTotal + decTotal) * 0.5);

  // 5) running: (runningHighScore / 10) * 80 + min(20, runningCorrectTotal * 1)
  const runSkill = (Math.min(10, c.runningHighScore || 0) / 10) * 80;
  const runBonus = Math.min(20, (c.runningCorrectTotal || 0) * 1);

  // 6) bunt: (buntBestTotal / 600) * 80 + min(20, buntPlays * 4)
  const buntTotalBest = Math.max(c.buntBestTotal || 0, (c.buntHighScore || 0) * 6);
  const buntSkill = (Math.min(600, buntTotalBest) / 600) * 80;
  const buntBonus = Math.min(20, (c.buntPlays || 0) * 4);

  const clamp = (v) => Math.max(0, Math.min(100, Math.round(v)));
  player.stats = {
    eye: clamp(eyeSkill + eyeBonus),
    contact: clamp(contactSkill + contactBonus),
    pitching: clamp(pitchSkill + pitchBonus),
    defense: clamp(defSkill + defBonus),
    running: clamp(runSkill + runBonus),
    bunt: clamp(buntSkill + buntBonus),
  };
  return player.stats;
}

export function getPlayerTitle(stats = {}) {
  const vals = SKILLS.map((s) => Number(stats[s.id]) || 0);
  const avg = vals.length > 0 ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
  if (avg >= 80) return { avg, title: 'やきゅうのう マスター' };
  if (avg >= 65) return { avg, title: 'エース ＆ 4ばん' };
  if (avg >= 45) return { avg, title: 'レギュラー' };
  if (avg >= 25) return { avg, title: 'ジュニア せんしゅ' };
  return { avg, title: 'ルーキー' };
}

export function getRecommendedPractice(stats = {}) {
  let lowest = SKILLS[0];
  let minVal = Infinity;
  for (const s of SKILLS) {
    const v = Number(stats[s.id]) || 0;
    if (v < minVal) {
      minVal = v;
      lowest = s;
    }
  }
  const routeMap = {
    eye: { route: 'tokkun-batting', actionLabel: 'バッティング とっくん へ' },
    contact: { route: 'tokkun-batting', actionLabel: 'バッティング とっくん へ' },
    pitching: { route: 'tokkun-catcher', actionLabel: 'はいきゅう とっくん へ' },
    defense: { route: 'yakyuno-defense', actionLabel: 'しゅび ドリル へ' },
    running: { route: 'tokkun-running', actionLabel: 'そうるい とっくん へ' },
    bunt: { route: 'tokkun-bunt', actionLabel: 'バント とっくん へ' },
  };
  return {
    skill: lowest,
    score: minVal,
    ...(routeMap[lowest.id] || routeMap.eye),
  };
}

function createPlayer({ id, name, teamColorId = 'blue', level = 'easy' }) {
  const cleanName = String(name || '').trim().slice(0, 8) || 'はるき';
  const validColor = TEAM_COLORS.some((c) => c.id === teamColorId) ? teamColorId : 'blue';
  const validLevel = LEVELS[level] ? level : 'easy';

  return {
    id: id || `player_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    teamColorId: validColor,
    level: validLevel,
    stats: createDefaultStats(),
    counters: createDefaultCounters(),
    badges: [],
    badgeDates: {},
    createdAt: Date.now(),
  };
}

function createInitialState() {
  const first = createPlayer({
    id: 'player_1',
    name: 'はるき',
    teamColorId: 'blue',
    level: 'easy',
  });
  return {
    version: 1,
    soundEnabled: true,
    activePlayerId: first.id,
    players: [first],
  };
}

let appState = createInitialState();

function normalizePlayer(raw, idx) {
  const base = createPlayer({
    id: raw?.id || `player_${idx + 1}`,
    name: raw?.name || 'はるき',
    teamColorId: raw?.teamColorId || 'blue',
    level: raw?.level || 'easy',
  });

  if (raw?.counters) {
    const c = base.counters;
    c.goodTakes = Number(raw.counters.goodTakes) || 0;
    c.recentBallTakes = Array.isArray(raw.counters.recentBallTakes)
      ? raw.counters.recentBallTakes.slice(-20).map(Boolean)
      : [];
    c.oppositeHits = Number(raw.counters.oppositeHits) || 0;
    c.pullHits = Number(raw.counters.pullHits) || 0;
    c.homeRuns = Number(raw.counters.homeRuns) || 0;
    c.catcherHighScore = Number(raw.counters.catcherHighScore) || 0;
    c.catcherAvgScore = Number(raw.counters.catcherAvgScore) || 0;
    c.catcherPlays = Number(raw.counters.catcherPlays) || 0;
    c.battingHighScore = Number(raw.counters.battingHighScore) || 0;
    c.battingPlays = Number(raw.counters.battingPlays) || 0;
    c.prePitchCorrect = Number(raw.counters.prePitchCorrect) || 0;
    c.prePitchTotal = Number(raw.counters.prePitchTotal) || 0;
    c.decisionCorrect = Number(raw.counters.decisionCorrect) || 0;
    c.decisionTotal = Number(raw.counters.decisionTotal) || 0;
    c.buntHighScore = Number(raw.counters.buntHighScore) || 0;
    c.buntBestTotal = Number(raw.counters.buntBestTotal) || 0;
    c.buntPlays = Number(raw.counters.buntPlays) || 0;
    c.buntPerfectZones = Number(raw.counters.buntPerfectZones) || 0;
    c.runningHighScore = Number(raw.counters.runningHighScore) || 0;
    c.runningPlays = Number(raw.counters.runningPlays) || 0;
    c.runningCorrectTotal = Number(raw.counters.runningCorrectTotal) || 0;
    c.defenseAttempts = Number(raw.counters.defenseAttempts) || 0;
    c.defenseCorrectTotal = Number(raw.counters.defenseCorrectTotal) || 0;
    c.ruleAttempts = Number(raw.counters.ruleAttempts) || 0;
    c.ruleCorrectTotal = Number(raw.counters.ruleCorrectTotal) || 0;
    c.oyakoMatches = Number(raw.counters.oyakoMatches) || 0;
    c.cpuGamesPlayed = Number(raw.counters.cpuGamesPlayed) || 0;
    c.cpuGamesWon = Number(raw.counters.cpuGamesWon) || 0;
    c.defenseCorrectIds = Array.isArray(raw.counters.defenseCorrectIds)
      ? Array.from(new Set(raw.counters.defenseCorrectIds))
      : [];
    c.ruleCorrectIds = Array.isArray(raw.counters.ruleCorrectIds)
      ? Array.from(new Set(raw.counters.ruleCorrectIds))
      : [];
    c.glossaryReadIds = Array.isArray(raw.counters.glossaryReadIds)
      ? Array.from(new Set(raw.counters.glossaryReadIds))
      : [];
  }

  if (Array.isArray(raw?.badges)) {
    base.badges = Array.from(new Set(raw.badges.filter((id) => VALID_BADGE_IDS.has(id))));
  }
  if (raw?.badgeDates && typeof raw.badgeDates === 'object') {
    for (const [k, v] of Object.entries(raw.badgeDates)) {
      if (VALID_BADGE_IDS.has(k) && typeof v === 'string') {
        base.badgeDates[k] = v;
      }
    }
  }
  base.createdAt = Number(raw?.createdAt) || base.createdAt;
  computePlayerSkills(base);
  evaluateNewBadges(base);
  return base;
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
  } catch {
    // Ignore storage quota or private-mode failures gracefully.
  }
}

function applyTeamTheme() {
  const player = getActivePlayer();
  const color = getTeamColor(player.teamColorId);
  const root = document.documentElement.style;
  root.setProperty('--team-primary', color.primary);
  root.setProperty('--team-secondary', color.secondary);
  root.setProperty('--team-dark', color.dark);
  root.setProperty('--team-light', color.light);
}

function notify() {
  applyTeamTheme();
  saveState();
  for (const fn of listeners) {
    try {
      fn(appState);
    } catch {
      // Keep other subscribers healthy.
    }
  }
}

export function initState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.players) && parsed.players.length > 0) {
        const players = parsed.players
          .slice(0, MAX_PLAYERS)
          .map((p, idx) => normalizePlayer(p, idx));
        const hasActive = players.some((p) => p.id === parsed.activePlayerId);
        appState = {
          version: 1,
          soundEnabled: parsed.soundEnabled !== false,
          activePlayerId: hasActive ? parsed.activePlayerId : players[0].id,
          players,
        };
      }
    }
  } catch {
    appState = createInitialState();
  }

  applyTeamTheme();
  saveState();
  return appState;
}

export function getState() {
  return appState;
}

export function getPlayers() {
  return appState.players;
}

export function getActivePlayer() {
  return (
    appState.players.find((p) => p.id === appState.activePlayerId) ||
    appState.players[0]
  );
}

export function getTeamColor(colorId) {
  return TEAM_COLORS.find((c) => c.id === colorId) || TEAM_COLORS[0];
}

export function getLevelConfig(levelId) {
  const target = levelId || getActivePlayer().level;
  return LEVELS[target] || LEVELS.easy;
}

export function isSoundEnabled() {
  return appState.soundEnabled !== false;
}

export function setSoundEnabled(enabled) {
  appState.soundEnabled = Boolean(enabled);
  notify();
}

export function toggleSound() {
  appState.soundEnabled = !appState.soundEnabled;
  notify();
  return appState.soundEnabled;
}

export function setLevel(levelId) {
  if (!LEVELS[levelId]) return;
  const player = getActivePlayer();
  if (player.level === levelId) return;
  player.level = levelId;
  notify();
}

export function setActivePlayer(playerId) {
  if (!appState.players.some((p) => p.id === playerId)) return false;
  appState.activePlayerId = playerId;
  notify();
  return true;
}

export function addPlayer({ name, teamColorId, level }) {
  if (appState.players.length >= MAX_PLAYERS) return null;
  const player = createPlayer({ name, teamColorId, level });
  computePlayerSkills(player);
  evaluateNewBadges(player);
  appState.players.push(player);
  appState.activePlayerId = player.id;
  notify();
  return player;
}

export function updatePlayer(playerId, { name, teamColorId, level }) {
  const player = appState.players.find((p) => p.id === playerId);
  if (!player) return null;
  if (typeof name === 'string') {
    const trimmed = name.trim().slice(0, 8);
    if (trimmed) player.name = trimmed;
  }
  if (TEAM_COLORS.some((c) => c.id === teamColorId)) {
    player.teamColorId = teamColorId;
  }
  if (LEVELS[level]) {
    player.level = level;
  }
  notify();
  return player;
}

export function deletePlayer(playerId) {
  if (appState.players.length <= 1) return false;
  const idx = appState.players.findIndex((p) => p.id === playerId);
  if (idx === -1) return false;
  appState.players.splice(idx, 1);
  if (appState.activePlayerId === playerId) {
    appState.activePlayerId = appState.players[0].id;
  }
  notify();
  return true;
}

export function updatePlayerProgress({
  counterDeltas = {},
  setCounters = {},
  addRuleIds = [],
  addDefenseIds = [],
  addGlossaryIds = [],
  addBallJudgments = [],
  highScores = {},
} = {}) {
  const player = getActivePlayer();

  for (const [key, delta] of Object.entries(counterDeltas)) {
    if (typeof player.counters[key] === 'number' && Number.isFinite(delta)) {
      player.counters[key] = Math.max(0, player.counters[key] + delta);
    }
  }

  if (addRuleIds.length > 0) {
    player.counters.ruleCorrectIds = Array.from(
      new Set([...player.counters.ruleCorrectIds, ...addRuleIds])
    );
  }
  if (addDefenseIds.length > 0) {
    player.counters.defenseCorrectIds = Array.from(
      new Set([...player.counters.defenseCorrectIds, ...addDefenseIds])
    );
  }
  if (addGlossaryIds.length > 0) {
    player.counters.glossaryReadIds = Array.from(
      new Set([...player.counters.glossaryReadIds, ...addGlossaryIds])
    );
  }
  if (addBallJudgments.length > 0) {
    const combined = [
      ...(Array.isArray(player.counters.recentBallTakes) ? player.counters.recentBallTakes : []),
      ...addBallJudgments.map(Boolean),
    ];
    player.counters.recentBallTakes = combined.slice(-20);
  }

  for (const [scoreKey, scoreVal] of Object.entries(highScores)) {
    if (typeof player.counters[scoreKey] === 'number' && Number.isFinite(scoreVal)) {
      player.counters[scoreKey] = Math.max(player.counters[scoreKey], scoreVal);
    }
  }

  for (const [setKey, setVal] of Object.entries(setCounters)) {
    if (typeof player.counters[setKey] === 'number' && Number.isFinite(setVal)) {
      player.counters[setKey] = Math.max(0, Math.round(setVal));
    }
  }

  computePlayerSkills(player);
  const newlyUnlockedBadges = evaluateNewBadges(player);
  notify();

  if (newlyUnlockedBadges.length > 0) {
    for (const fn of badgeListeners) {
      try {
        fn(newlyUnlockedBadges);
      } catch {
        // Keep other listeners healthy.
      }
    }
  }

  return { newlyUnlockedBadges };
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function onBadgesUnlocked(listener) {
  badgeListeners.add(listener);
  return () => badgeListeners.delete(listener);
}
