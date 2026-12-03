import { initState, onBadgesUnlocked } from './core/state.js';
import { initAudioUnlock, sound } from './core/audio.js';
import { registerRoutes, navigate } from './core/router.js';
import { initTopBar } from './ui/topBar.js';
import { showToast } from './ui/modal.js';
import { createHomeScreen } from './screens/homeScreen.js';
import { createShiaiHubScreen } from './screens/shiaiHubScreen.js';
import { createTokkunHubScreen } from './screens/tokkunHubScreen.js';
import { createYakyunoHubScreen } from './screens/yakyunoHubScreen.js';
import { createKirokuScreen } from './screens/kirokuScreen.js';
import { createCpuMatchScreen } from './game/cpuMatchScreen.js';
import { createOyakoMatchScreen } from './game/oyakoMatchScreen.js';
import { createBattingTrainingScreen } from './training/battingTraining.js';
import { createCatcherTrainingScreen } from './training/catcherTraining.js';
import { createRunningTrainingScreen } from './training/runningTraining.js';
import { createBuntTrainingScreen } from './training/buntTraining.js';
import { createRuleDrillScreen } from './drills/ruleDrillScreen.js';
import { createDefenseDrillScreen } from './drills/defenseDrillScreen.js';
import { createGlossaryScreen } from './drills/glossaryScreen.js';

function bootstrap() {
  initState();
  initAudioUnlock();

  onBadgesUnlocked((badges) => {
    sound.fanfare();
    badges.forEach((b, idx) => {
      window.setTimeout(() => {
        showToast(`🏆 バッジを ゲットしたよ！「${b.title}」`, {
          type: 'badge',
          duration: 3400,
        });
      }, idx * 550);
    });
  });

  const topBarEl = document.getElementById('top-bar');
  const screenContainerEl = document.getElementById('screen-container');

  registerRoutes(
    {
      home: {
        title: 'やきゅうのう マスター！',
        createScreen: createHomeScreen,
      },
      shiai: {
        title: 'しあい モード',
        createScreen: createShiaiHubScreen,
      },
      'shiai-cpu': {
        title: 'CPUせん',
        createScreen: createCpuMatchScreen,
      },
      'shiai-oyako': {
        title: 'おやこ たいけつ',
        createScreen: createOyakoMatchScreen,
      },
      tokkun: {
        title: 'とっくん モード',
        createScreen: createTokkunHubScreen,
      },
      'tokkun-batting': {
        title: 'バッティング',
        createScreen: createBattingTrainingScreen,
      },
      'tokkun-catcher': {
        title: 'はいきゅう',
        createScreen: createCatcherTrainingScreen,
      },
      'tokkun-running': {
        title: 'そうるい',
        createScreen: createRunningTrainingScreen,
      },
      'tokkun-bunt': {
        title: 'バント',
        createScreen: createBuntTrainingScreen,
      },
      yakyuno: {
        title: 'やきゅうのう',
        createScreen: createYakyunoHubScreen,
      },
      'yakyuno-rules': {
        title: 'ルール ドリル',
        createScreen: createRuleDrillScreen,
      },
      'yakyuno-defense': {
        title: 'しゅび ドリル',
        createScreen: createDefenseDrillScreen,
      },
      'yakyuno-glossary': {
        title: 'ことば ずかん',
        createScreen: createGlossaryScreen,
      },
      kiroku: {
        title: 'きろく',
        createScreen: createKirokuScreen,
      },
    },
    screenContainerEl
  );

  initTopBar(topBarEl);
  navigate('home', {}, { replace: true });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
