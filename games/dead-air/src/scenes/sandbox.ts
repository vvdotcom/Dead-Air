// Sandbox: a thin viewer for the art under the camcorder view (workspace Req 5, camcorder-view Req 8). The player walks
// (A/D, ←/→), turns and records (R) on the kit walker; the camcorder filter draws the scene live or tape (T); B cycles
// the Sandbox backgrounds; F9 switches the scale mode. Every key and number comes from game.json and anims.json.
import Phaser from 'phaser';
import {
  animOf,
  animSeconds,
  fileStem,
  newWalker,
  newWalkerView,
  sheetOf,
  stepWalker,
  walkerView,
  type Facing,
  type WalkerConfig,
  type WalkerInput,
  type WalkerRole,
  type WalkerState,
  type WalkerView,
} from 'horror-kit';
import gameData from '../../data/game.json';
import { getManifests } from '../assets/manifests.ts';
import { setSceneReader } from '../dev/test-hook.ts';
import { meterValue } from 'horror-kit';
import { mountCamcorder, type Camcorder } from '../stage/camcorder.ts';
import { getStage } from '../stage/current-stage.ts';
import { loadTheme } from '../stage/theme.ts';
import { addSandboxKeys, DEV_CODES, onDevKeys, SCALE_MODE_CODE, SCENE_SWITCH_CODE, type SandboxKeys } from './keys.ts';
import { SandboxBackgrounds } from './sandbox-backgrounds.ts';
import { camcorderConfig, sandboxBackgrounds } from './sandbox-data.ts';
import { SandboxRun } from './sandbox-run.ts';
import { gameContext } from '../data/game-data.ts';

const { player, sandbox } = gameData;
const ROLE_ANIMS: Readonly<Record<WalkerRole, string>> = player.anims;

export class SandboxScene extends Phaser.Scene {
  private hero: Phaser.GameObjects.Sprite | null = null;
  private keys: SandboxKeys | null = null;
  private walker: WalkerState = newWalker(0, 'right');
  /** Reused every frame (no allocation in update). */
  private readonly held: WalkerInput = { left: false, right: false, record: false };
  private readonly view: WalkerView = newWalkerView();
  private cfg: WalkerConfig | null = null;
  private lastRole: WalkerRole | null = null;
  private lastReverse = false;
  private camcorder: Camcorder | null = null;
  private backgrounds: SandboxBackgrounds | null = null;
  private run: SandboxRun | null = null;
  private thresholdsSeen = 0;
  private lastBackground: string | null = null;
  private lastSpot: string | null = null;

  constructor() {
    super('sandbox');
  }

  /** The Sandbox loads its own ambience (performance.md rule 1); it plays after the first key press. */
  preload(): void {
    this.backgrounds = new SandboxBackgrounds(this, {
      view: () => this.camcorder?.view() ?? 'live',
      setPools: (pools, name) => this.camcorder?.setPools(pools, name),
    });
    this.backgrounds.preload();
  }

  create(): void {
    const { sprites } = getManifests();
    const backgrounds = this.backgrounds as SandboxBackgrounds;
    this.lastRole = null;
    const camcorder = mountCamcorder(this, {
      theme: loadTheme(gameData.theme),
      cfg: camcorderConfig,
      sprites,
      // Until the menus (row 9a) own settings, the default is the setting (design D10).
      reduceFlashing: gameData.save.settingsDefaults.reduceFlashing,
      // ?fx=off hides the tape FX overlays so pixel tests can compare the filter alone (camcorder-view task 9).
      tapeFx: new URLSearchParams(window.location.search).get('fx') !== 'off',
    });
    this.camcorder = camcorder;
    const world = camcorder.world;
    const first = backgrounds.current();
    const image = this.add.image(0, 0, fileStem(first.live)).setOrigin(0, 0);
    world.add(image);

    const vanEntry = sandboxBackgrounds.find((b) => b.van !== null)?.van ?? null;
    let van: Phaser.GameObjects.Sprite | null = null;
    if (vanEntry) {
      const vanSheet = sheetOf(sprites, vanEntry.sheet);
      animOf(sprites, vanEntry.anim);
      van = this.add.sprite(vanEntry.x, first.groundY, vanSheet.key).setOrigin(vanSheet.origin.x, vanSheet.origin.y).play(vanEntry.anim);
      world.add(van);
    }

    const heroSheet = sheetOf(sprites, player.sheet);
    for (const key of Object.values(ROLE_ANIMS)) animOf(sprites, key);
    const facing = player.facing as Facing;
    this.cfg = {
      speed: player.walkPxPerSecond,
      minX: heroSheet.frameWidth / 2,
      maxX: this.scale.width - heroSheet.frameWidth / 2,
      turnSeconds: animSeconds(animOf(sprites, player.anims.turn)),
      sheetFacing: facing,
    };
    this.walker = newWalker(sandbox.playerStartX, facing);
    const hero = this.add.sprite(sandbox.playerStartX, first.groundY, heroSheet.key).setOrigin(heroSheet.origin.x, heroSheet.origin.y);
    this.hero = hero;
    world.add(hero);
    this.applyView();
    backgrounds.attach({ image, van, hero });

    const keyboard = this.input.keyboard;
    if (keyboard) {
      this.keys = addSandboxKeys(keyboard);
      keyboard.once(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, () => backgrounds.startAmbience());
    } else {
      console.error('NIGHT STRINGER: no keyboard input in the Sandbox');
    }

    const run = new SandboxRun(gameContext(), {
      seed: sandbox.seed,
      call: sandbox.call,
      heldFraction: camcorderConfig.recordHeldFraction,
      staticStep: sandbox.debug.staticStep,
      nerveStep: sandbox.debug.nerveStep,
    });
    this.run = run;
    this.thresholdsSeen = 0;
    run.onThreshold(() => {
      this.thresholdsSeen++;
      camcorder.burst();
    });
    run.onChange(() => this.refreshOsd());
    this.lastBackground = null;
    this.refreshOsd();

    this.cameras.main.roundPixels = true;
    setSceneReader({
      player: () => {
        const h = this.hero;
        return h ? { x: h.x, y: h.y, anim: h.anims.currentAnim?.key ?? null, flipX: h.flipX } : null;
      },
      ambience: () => backgrounds.ambience,
      camcorder: () => ({
        view: camcorder.view(),
        background: backgrounds.current().id,
        pools: camcorder.poolCount(),
        loading: backgrounds.busy(),
        recording: run.recLit(),
        staticLevel: run.staticLevel(),
        osd: { ...camcorder.osd() },
        burst: camcorder.fx().burst,
        fx: { staticAlpha: camcorder.fx().staticAlpha, trackingVisible: camcorder.fx().trackingVisible },
        osdBounds: camcorder.osdBounds().map((r) => [...r] as [number, number, number, number]),
        osdHidden: [...camcorder.osdHidden()],
      }),
      run: () => {
        const s = run.state();
        return {
          phase: s.phase,
          clockSec: s.clockSec,
          battery: meterValue(s, 'battery'),
          tape: meterValue(s, 'tape'),
          nerve: s.meters.nerve,
          static: s.meters.static,
          clips: s.clips.length,
          deckRecording: s.tape.recording !== null,
          staticThresholds: this.thresholdsSeen,
        };
      },
      textureExists: (key) => this.textures.exists(key),
    });
    // F9 and the dev keys from the native keydown: Phaser's keyboard queue can replay a quick second press (workspace
    // task 12 finding), and JustDown misses presses whose down and up land in one frame.
    const removeKeys = onDevKeys({
      [SCALE_MODE_CODE]: () => getStage().toggleMode(),
      // Phaser keeps a scene's last start data when none is given: say "no run" (the Area's quick start).
      [SCENE_SWITCH_CODE]: () => this.scene.start('area', { run: null }),
      [DEV_CODES.view]: () => {
        if (backgrounds.busy()) return;
        camcorder.setView(camcorder.view() === 'live' ? 'tape' : 'live');
        backgrounds.applyView(camcorder.view());
        this.refreshOsd();
      },
      [DEV_CODES.background]: () => backgrounds.next(),
      [DEV_CODES.staticUp]: () => run.debug('static'),
      [DEV_CODES.nerveDown]: () => run.debug('nerve'),
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      removeKeys();
      backgrounds.destroy();
      camcorder.destroy();
      setSceneReader(null);
    });
  }

  update(_time: number, delta: number): void {
    const k = this.keys;
    const cfg = this.cfg;
    if (!k || !cfg) return;
    const input = this.held;
    input.left = k.a.isDown || k.left.isDown;
    input.right = k.d.isDown || k.right.isDown;
    input.record = k.record.isDown;
    stepWalker(this.walker, input, delta / 1000, cfg);
    this.applyView();
    this.run?.update(delta / 1000, input.record);
    // The OSD follows the background and the signal spot under the player; both checks allocate nothing.
    const backgrounds = this.backgrounds;
    const hero = this.hero;
    if (backgrounds && hero && this.run) {
      const entry = backgrounds.current();
      const spot = this.run.spotUnder(entry, hero.x);
      if (entry.id !== this.lastBackground || spot !== this.lastSpot) this.refreshOsd();
    }
    this.camcorder?.update(delta / 1000);
  }

  private refreshOsd(): void {
    const run = this.run;
    const backgrounds = this.backgrounds;
    const camcorder = this.camcorder;
    const hero = this.hero;
    if (!run || !backgrounds || !camcorder || !hero) return;
    const entry = backgrounds.current();
    this.lastBackground = entry.id;
    this.lastSpot = run.spotUnder(entry, hero.x);
    camcorder.setStaticLevel(run.staticLevel());
    camcorder.setOsd(run.osdAt(entry, hero.x, camcorder.view()));
  }

  private applyView(): void {
    const hero = this.hero;
    const cfg = this.cfg;
    if (!hero || !cfg) return;
    const v = walkerView(this.walker, cfg, this.view);
    if (v.role !== this.lastRole || v.reverse !== this.lastReverse) {
      const key = ROLE_ANIMS[v.role];
      if (v.reverse) hero.playReverse(key);
      else hero.play(key);
      this.lastRole = v.role;
      this.lastReverse = v.reverse;
    }
    hero.setFlipX(v.flipX);
    hero.x = Math.round(this.walker.x);
  }
}
