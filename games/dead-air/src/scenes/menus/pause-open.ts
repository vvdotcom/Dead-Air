// Opens the VHS pause frame over a playing scene (spec menus Req 3): the scene pauses (no update, its last picture
// stays as the frozen frame), the sound pauses, and the Pause scene runs over it. `home`: the scene is the motel at
// Dusk, where tapes are recorded (the pause frame says so; anywhere else it says HOME ONLY).
import type Phaser from 'phaser';

export const PAUSE_SCENE = 'pause';

export interface PauseInit {
  from: string;
  home: boolean;
}

export function openPause(scene: Phaser.Scene, home: boolean): void {
  const init: PauseInit = { from: scene.sys.settings.key, home };
  scene.scene.launch(PAUSE_SCENE, init);
  scene.scene.pause();
  scene.sound.pauseAll();
}
