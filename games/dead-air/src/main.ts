// Game page entry: theme, Phaser game, stage (fit and scale mode), test hook.
import Phaser from 'phaser';
import { themeColour, type ScaleMode } from 'horror-kit';
import gameData from '../data/game.json';
import { installTestHook } from './dev/test-hook.ts';
import { AreaScene } from './scenes/area.ts';
import { BootScene } from './scenes/boot.ts';
import { SandboxScene } from './scenes/sandbox.ts';
import { StandoffScene } from './scenes/standoff.ts';
import { FightScene } from './scenes/fight.ts';
import { SaleScene } from './scenes/sale.ts';
import { DuskScene } from './scenes/dusk.ts';
import { DriveScene } from './scenes/drive.ts';
import { OptionsScene } from './scenes/menus/options.ts';
import { PauseScene } from './scenes/menus/pause.ts';
import { ShelfScene } from './scenes/menus/shelf.ts';
import { TitleScene } from './scenes/menus/title.ts';
import { openPause, PAUSE_SCENE } from './scenes/menus/pause-open.ts';
import { settings } from './save/settings.ts';
import { showBootError, webglAvailable } from './stage/boot-error.ts';
import { setStage } from './stage/current-stage.ts';
import { createStage, currentFit } from './stage/fit-canvas.ts';
import { buildGameConfig } from './stage/game-config.ts';
import { loadTheme } from './stage/theme.ts';

function start(): void {
  const host = document.getElementById('game');
  if (!host) throw new Error('#game missing');
  if (!webglAvailable()) {
    showBootError(['WebGL is not available in this browser.']);
    return;
  }

  const theme = loadTheme(gameData.theme);
  if (theme.ramps === null) {
    showBootError([`packages/horror-kit/themes/${theme.name}.json: the theme has no "ramps"; the camcorder view needs them.`]);
    return;
  }
  const { width, height } = gameData.resolution;
  const mode = gameData.display.scaleMode as ScaleMode;
  const first = currentFit(width, height, mode);

  const game = new Phaser.Game(
    buildGameConfig({
      width,
      height,
      background: themeColour(theme, gameData.boot.background),
      parent: host,
      zoom: first.cssWidth / width,
      scenes: [BootScene, AreaScene, SandboxScene, StandoffScene, FightScene, SaleScene, DuskScene, DriveScene, TitleScene, PauseScene, OptionsScene, ShelfScene],
    }),
  );
  // Spec menus Req 3.4: the window loses focus during play: the pause frame (when "Pause when unfocused" is on).
  game.events.on(Phaser.Core.Events.BLUR, () => {
    if (!settings().pauseWhenUnfocused) return;
    for (const key of ['area', 'dusk', 'drive']) {
      const scene = game.scene.getScene(key);
      if (scene?.sys.isActive() && !game.scene.isActive(PAUSE_SCENE)) openPause(scene, key === 'dusk');
    }
  });
  const stage = createStage(game, host, width, height, mode);
  setStage(stage);
  installTestHook(game);

  import.meta.hot?.dispose(() => {
    stage.dispose();
    setStage(null);
    game.destroy(true);
  });
}

start();
