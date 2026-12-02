// The Area scene (spec exploration): the play scene. The player walks the area's rooms under the camcorder view, takes
// stairs and ladders, and walks to the van and back, on a real kit run. Thin: rules are kit functions; the parts live in
// area-screens.ts, area-player.ts, area-hud.ts, area-exits.ts, area-keys.ts, live-run.ts.
import Phaser from 'phaser';
import { bagConfig, carriedWeight, exitInReach, meterValue, loadOf, lockedExitInReach, type ExitGeom, type Load, type RunContext, type WalkerInput } from 'horror-kit';
import gameData from '../../data/game.json';
import { getManifests } from '../assets/manifests.ts';
import { areaSetup, type AreaSetup } from '../data/area-data.ts';
import { gameContext } from '../data/game-data.ts';
import { setSceneReader } from '../dev/test-hook.ts';
import { showBootError } from '../stage/boot-error.ts';
import { mountCamcorder, type Camcorder } from '../stage/camcorder.ts';
import { getStage } from '../stage/current-stage.ts';
import { loadTheme } from '../stage/theme.ts';
import { AreaCamera } from './area-camera.ts';
import { AreaEvents, setAreaEvents } from './area-events.ts';
import { exitPrompt, exitWay, lockedPrompt, pressTakes, vanExit } from './area-exits.ts';
import { AreaHide } from './area-hide.ts';
import { Brownout } from '../stage/brownout.ts';
import { GhostRec } from './ghost-rec.ts';
import { preloadItemImages, unloadItemImages } from './area-bag.ts';
import { AreaHud } from './area-hud.ts';
import { AreaInteract } from './area-interact.ts';
import { AreaElevator } from './area-elevator.ts';
import { AreaFlicker } from './area-flicker.ts';
import { AreaRoamers } from './area-roamers.ts';
import { AreaEyes, AreaShelf, preloadShelf } from './area-shelf.ts';
import { queueSfx } from '../stage/sfx.ts';
import { quietRooms, TOWER } from './tower.ts';
import { AreaOsd } from './area-osd.ts';
import { AreaPowerView } from './area-power.ts';
import { KEY_LABELS, addHeldKeys, pressQueue, type HeldKeys, type PressAction } from './area-keys.ts';
import { AreaPlayer } from './area-player.ts';
import { areaReader } from './area-reader.ts';
import { AreaScreens } from './area-screens.ts';
import { AreaVisits } from './area-visits.ts';
import { DEV_CODES, onDevKeys, SCALE_MODE_CODE, SCENE_SWITCH_CODE } from './keys.ts';
import type { LiveRun } from './live-run.ts';
import { newNightRun, type NightInit } from './night-run.ts';
import { settings } from '../save/settings.ts';
import { openPause } from './menus/pause-open.ts';
import { camcorderConfig } from './sandbox-data.ts';

export interface AreaParts {
  setup: AreaSetup;
  ctx: RunContext;
  camcorder: Camcorder;
  screens: AreaScreens;
  player: AreaPlayer;
  hud: AreaHud;
  run: LiveRun;
  events: AreaEvents;
  thresholds: { seen: number };
}

export class AreaScene extends Phaser.Scene {
  private setup: AreaSetup | null = null;
  private ctx: RunContext | null = null;
  private screens: AreaScreens | null = null;
  private parts: AreaParts | null = null;
  private camera: AreaCamera | null = null;
  private interact: AreaInteract | null = null;
  /** The tower (spec tower): the elevator panel and the dying lights; null in other areas. */
  private elevator: AreaElevator | null = null;
  private flicker: AreaFlicker | null = null;
  private roamers: AreaRoamers | null = null;
  /** The tower's lab shelf (sell or play a tape) and a played tape's eyes on the OSD. */
  private shelf: AreaShelf | null = null;
  private eyes: AreaEyes | null = null;
  private visits: AreaVisits | null = null;
  private power: AreaPowerView | null = null;
  private hide: AreaHide | null = null;
  private readonly brownout = new Brownout();
  private readonly ghostRec = new GhostRec();
  private osd: AreaOsd | null = null;
  private held: HeldKeys | null = null;
  private presses: { queue: PressAction[]; remove: () => void } | null = null;
  private readonly walk: WalkerInput = { left: false, right: false, record: false, run: false, turn: false };
  private exit: ExitGeom | null = null;
  /** A locked exit with a key in reach (spec farmhouse-v2 D10), when no open exit is. */
  private locked: ExitGeom | null = null;
  private lastPhase = '';
  private lastBagUp = false;
  /** Carry load (spec inventory-loot A.1): over the limit the player walks slower and can't run. */
  private carryLoad: Load = 'light';

  constructor() {
    super('area');
  }

  /** The run handed over by the Drive scene (spec night-loop Req 1.2), or null: the slice quick start (Req 1.3). */
  private incoming: LiveRun | null = null;

  init(data: NightInit): void {
    this.incoming = data?.run ?? null;
  }

  preload(): void {
    this.parts = null;
    this.setup = null;
    const ctx = this.incoming?.ctx ?? gameContext();
    const result = areaSetup(ctx.data, getManifests().sprites, this.incoming?.state().call ?? undefined);
    if (Array.isArray(result)) {
      showBootError(result);
      return;
    }
    this.ctx = ctx;
    this.setup = result;
    this.screens = new AreaScreens(this, result, ctx.data, getManifests());
    this.screens.preload();
    if (result.area.id === TOWER.start.call) {
      for (const key of AreaRoamers.sounds()) queueSfx(this, getManifests().audio, key);
      preloadShelf(this);
    }
    preloadItemImages(this, ctx.data.items.items);
  }

  create(): void {
    const setup = this.setup;
    const ctx = this.ctx;
    const screens = this.screens;
    if (!setup || !ctx || !screens) return;
    const { sprites } = getManifests();
    const theme = loadTheme(gameData.theme);
    const camcorder = mountCamcorder(this, {
      theme,
      cfg: camcorderConfig,
      sprites,
      reduceFlashing: settings().reduceFlashing,
      tapeFx: new URLSearchParams(window.location.search).get('fx') !== 'off',
    });
    screens.create(camcorder.world, []);
    const player = new AreaPlayer(this, camcorder.world, setup, sprites);
    const hud = new AreaHud(this, camcorder.overlay, theme, setup.explore, camcorderConfig.osd);
    const { start } = setup.explore;
    // The slice quick start buys its standoff items at dusk prices (spec standoff D22), then picks the call and parks.
    const run =
      this.incoming ??
      newNightRun([...(start.buy ?? []).map((b) => ({ type: 'buy' as const, ...b })), { type: 'pickCall', areaId: start.call }, { type: 'debugJump', phase: 'park' }, { type: 'park', spotId: start.parking }]);
    const events = new AreaEvents();
    setAreaEvents(events);
    const thresholds = { seen: 0 };
    // The run outlives this scene (spec night-loop Req 1.2): its listeners go when the scene shuts down.
    const removers: (() => void)[] = [];
    removers.push(run.onThreshold(() => {
      thresholds.seen++;
      camcorder.burst();
    }));
    removers.push(run.onChange(() => {
      if (this.osd) this.osd.dirty = true;
      const bag = bagConfig(ctx.data);
      const load = bag ? loadOf(carriedWeight(run.state(), ctx.data), bag) : 'light';
      if (load !== this.carryLoad) {
        this.carryLoad = load;
        player.setSlow(load === 'light' ? 1 : (bag?.carry.slowFactor ?? 1));
      }
    }));
    removers.push(run.onLog((e) => {
      if (e.numbers['firstSeen'] === true) {
        events.emit({ type: 'entitySeenOnTape', entity: String(e.numbers['entity']), clip: String(e.numbers['tape']), sample: Number(e.numbers['sample']) });
      }
    }));
    this.parts = { setup, ctx, camcorder, screens, player, hud, run, events, thresholds };
    const camera = new AreaCamera(this.parts, Object.keys(theme.palette));
    this.camera = camera;
    const interact = new AreaInteract(this, this.parts, theme, () => this.showScreen());
    this.interact = interact;
    this.osd = new AreaOsd(this.parts);
    this.hide = new AreaHide(this.parts);
    const power = new AreaPowerView(this, this.parts, camera);
    this.power = power;
    interact.beforeUse = (h) => power.use(h);
    interact.onSwitch = (h, accepted) => power.switched(h, accepted);
    const visits = new AreaVisits(this, this.parts, () => {
      if (this.presses) this.presses.queue.length = 0;
      interact.syncCarried();
      this.lastPhase = '';
      this.showScreen();
    });
    this.visits = visits;
    interact.promptLabel = (id) => visits.promptLabel(id) ?? power.promptLabel(id);
    this.lastPhase = '';
    if (setup.area.id === TOWER.start.call) {
      this.flicker = new AreaFlicker(this, camcorder.world, theme);
      const elevator = new AreaElevator(this, this.parts, theme);
      elevator.onGo = (room) => this.takeExitTo(room);
      this.elevator = elevator;
      screens.isGone = (entity) => visits.gone(entity);
      this.roamers = new AreaRoamers(this, this.parts, (e) => screens.spriteOf(e));
      this.shelf = new AreaShelf(this, this.parts, theme);
      this.eyes = new AreaEyes(this, this.parts, theme);
      this.showScreen();
    }

    const keyboard = this.input.keyboard;
    if (keyboard) {
      this.held = addHeldKeys(keyboard);
      keyboard.once(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, () => screens.startAmbience());
    } else {
      console.error('NIGHT STRINGER: no keyboard input in the Area scene');
    }
    this.presses = pressQueue();
    // Back from the pause frame: the keys pressed there were the pause menu's.
    const resumed = (): void => {
      if (this.presses) this.presses.queue.length = 0;
      this.input.keyboard?.resetKeys();
    };
    this.events.on(Phaser.Scenes.Events.RESUME, resumed);
    removers.push(() => this.events.off(Phaser.Scenes.Events.RESUME, resumed));
    // While a standoff runs over the sleeping Area, only the Standoff scene's keys act (design D15); F9 is global.
    const awake = (f: () => void) => () => !visits.sleeping() && f();
    const removeDev = onDevKeys({
      [SCALE_MODE_CODE]: () => getStage().toggleMode(),
      [SCENE_SWITCH_CODE]: awake(() => this.scene.start('sandbox')),
      [DEV_CODES.view]: awake(() => {
        camcorder.setView(camcorder.view() === 'live' ? 'tape' : 'live');
        this.showScreen();
      }),
    });
    this.cameras.main.roundPixels = true;
    setSceneReader(
      areaReader(this.parts, {
        viewfinder: () => [...camera.rect] as [number, number, number, number],
        viewfinderFrame: () => [...camera.frame] as [number, number, number, number],
        light: () => camera.lightVisible(),
        inspect: () => interact.inspect.file(),
        inspectText: () => interact.inspect.caption(),
        bag: () => interact.bag.view(),
        carriedVisible: () => interact.strip.visible(),
        framed: () => camera.framedNow(),
        armed: () => visits.armedDoors(),
        humming: () => power.humming(),
      }),
    );

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const r of removers) r();
      this.incoming = null;
      removeDev();
      this.presses?.remove();
      this.presses = null;
      visits.destroy();
      this.elevator?.destroy();
      this.elevator = null;
      this.flicker?.destroy();
      this.flicker = null;
      this.roamers = null;
      this.shelf?.destroy();
      this.shelf = null;
      this.eyes?.destroy();
      this.eyes = null;
      power.destroy();
      this.power = null;
      this.osd = null;
      events.clear();
      setAreaEvents(null);
      interact.destroy();
      unloadItemImages(this, ctx.data.items.items);
      hud.destroy();
      screens.destroy();
      camcorder.destroy();
      setSceneReader(null);
      this.parts = null;
      this.camera = null;
      this.interact = null;
    });
  }

  update(_time: number, delta: number): void {
    const parts = this.parts;
    if (!parts) return;
    const dt = delta / 1000;
    const { run, player, hud, setup } = parts;
    const phase = run.state().phase;
    const inArea = phase === 'area';
    const queue = this.presses?.queue ?? [];

    const interact = this.interact;
    const k = this.held;
    // Hiding (spec farmhouse-v2 Req 9.2): E held at a hide spot blocks walking, recording and the light.
    const hidden = this.hide?.frame(k?.interact.isDown ?? false, interact?.hotspotInReach() ?? null, inArea && !(interact?.blocking() ?? false)) ?? null;
    const panel = (this.elevator?.isOpen() ?? false) || (this.shelf?.isOpen() ?? false);
    const blocked = (interact?.blocking() ?? false) || hidden !== null || panel;
    if (hidden !== null && this.camera) this.camera.lightOn = false;
    if (inArea) {
      const input = this.walk;
      input.left = k && !blocked ? k.a.isDown || k.left.isDown : false;
      input.right = k && !blocked ? k.d.isDown || k.right.isDown : false;
      // At very high Static the recorder starts by itself (docs/UI_HAUNTING.md).
      const ghost = this.ghostRec.step(dt, run.state().meters.static);
      input.record = k && !blocked ? k.record.isDown || ghost : false;
      input.run = k ? k.shift.isDown && this.carryLoad === 'light' : false;
      input.turn = !blocked && queue.includes('turn');
      const from = player.pose.room;
      if (player.step(input, dt)) parts.events.emit({ type: 'roomEntered', room: player.pose.room, from });
      const unlocked = run.state().explore.unlocked;
      this.exit = exitInReach(setup.map, player.pose.room, player.pose.x, setup.explore.reachPx, unlocked);
      this.locked = this.exit ? null : lockedExitInReach(setup.map, player.pose.room, player.pose.x, setup.explore.reachPx, unlocked);
      for (const press of queue) {
        if (this.shelf?.press(press)) continue;
        if (this.elevator?.press(press)) continue;
        if (hidden === null && !interact?.press(press)) this.handlePress(press);
      }
      if (this.flicker) {
        this.flicker.raise(parts.camcorder.world);
        // A floor whose horror's tape was sold has gone quiet: steady lights, no scares.
        const quiet = quietRooms(run.state(), run.ctx.data, setup.area.id).has(player.pose.room);
        const dark = this.flicker.step(dt, player.pose.room, (this.roamers?.blackout ?? 0) > 0, quiet);
        const open = this.roamers?.update(dt, dark, quiet) ?? null;
        if (open) this.visits?.openEncounter(open.entity, open.fight?.where ?? open.room);
      }
      this.shelf?.step(dt, k ? k.a.isDown || k.left.isDown : false, k ? k.d.isDown || k.right.isDown : false);
      if (interact?.blocking()) hud.setExitPrompt(null, 0, 0);
      else this.placeExitPrompt();
    } else {
      this.exit = null;
      this.locked = null;
      if (this.camera) this.camera.lightOn = false;
      hud.setExitPrompt(null, 0, 0);
      // In the van: I opens the bag with the stash (spec inventory-loot A.4); Tab walks back unless the bag is open;
      // Enter ends the night (spec slice-check Req 1.1): the Sale scene opens over the Area (area-visits.ts).
      for (const press of queue) {
        if (interact?.blocking() || interact?.bag.swallowing()) break;
        if (press === 'bag' && phase === 'van') interact?.bag.openWith('van');
        else if (press === 'van' && phase === 'van') this.backFromVan();
        else if (press === 'endNight' && phase === 'van') run.send({ type: 'endNight' });
        else if (press === 'close') openPause(this, false);
      }
    }
    this.eyes?.step(dt);
    queue.length = 0;
    // The van card hides while the bag is open over it (it would sit across the stash).
    const bagUp = interact?.bag.isOpen() ?? false;
    if (phase !== this.lastPhase || bagUp !== this.lastBagUp) {
      this.lastPhase = phase;
      this.lastBagUp = bagUp;
      hud.setCard(phase === 'area' || bagUp ? null : phase === 'van' ? (setup.explore.labels['inVan'] ?? '') : (setup.explore.labels['nightOver'] ?? ''));
      player.sprite.setVisible(phase === 'area' && this.hide?.hiding() == null);
      if (this.osd) this.osd.dirty = true;
    }
    const camera = this.camera;
    run.update(dt, inArea && this.walk.record, inArea && camera !== null && camera.lightOn, inArea ? player.pose : null, inArea ? hidden : null);
    interact?.frame(dt, this.held?.carried.isDown ?? false, inArea);
    if (camera) {
      const wv = this.cameras.main.worldView;
      camera.screen = [Math.round(wv.x), Math.round(wv.y), Math.round(wv.width), Math.round(wv.height)];
      camera.update(run.recLit(), inArea, interact?.blocking() ?? false);
      // The fixed frame shows only while recording (what you are filming), red while an entity is in shot.
      const rec = run.recLit();
      hud.setViewfinder(camera.frame, rec, rec && inArea && hidden === null && !(interact?.blocking() ?? false) && parts.camcorder.view() === 'live', camera.framing());
    }
    this.osd?.refresh();
    parts.camcorder.filter.brownout = this.brownout.step(dt, meterValue(run.state(), 'battery'), settings().reduceFlashing);
    parts.camcorder.update(dt);
    hud.update(dt);
    this.visits?.update();
  }

  private handlePress(press: PressAction): void {
    const parts = this.parts;
    // Esc with nothing open: the VHS pause frame (spec menus Req 3).
    if (press === 'close') return openPause(this, false);
    if (press === 'light' && this.camera) {
      this.camera.lightOn = !this.camera.lightOn;
      return;
    }
    // A horror that waits for you to start it (a television, a man in a chair): the interact key under its prompt.
    const near = this.roamers?.near ?? null;
    if (parts && near && press === 'interact') {
      if (this.roamers?.begin(near)) this.visits?.openEncounter(near.entity, near.fight?.where ?? near.room);
      return;
    }
    const exit = this.exit;
    if (parts && !exit && this.locked && press === 'interact') {
      this.unlock(parts, this.locked);
      return;
    }
    if (!parts || !exit) return;
    // The lab door: the shelf (sell or play a tape).
    if (exit.label === 'lab' && this.shelf) {
      if (press === 'interact') this.shelf.open();
      return;
    }
    // The tower's car: the floor exits are the panel's buttons (spec tower).
    if (exit.label === 'panel' && this.elevator) {
      if (press === 'interact') this.elevator.open();
      return;
    }
    const way = exitWay(parts.setup.map, exit);
    if (!pressTakes(way, press)) return;
    const { run, player } = parts;
    if (way === 'van') {
      run.send({ type: 'walkToVan' });
      return;
    }
    if (exit.to === null) return;
    this.takeExitTo(exit.to);
  }

  /** Takes the exit to `to` from where the player stands (an exit in reach, or the elevator panel's floor). */
  private takeExitTo(to: string): void {
    const parts = this.parts;
    if (!parts) return;
    const { run, player } = parts;
    const before = parts.setup.map.rooms.get(player.pose.room)?.screen;
    const from = player.pose.room;
    if (!run.send({ type: 'takeExit', to, at: { ...player.pose } })) return;
    const at = run.state().explore.at;
    if (!at) return;
    player.placeAt(at.room, at.x, at.facing);
    if (this.elevator && at.room === TOWER.elevator.room) this.elevator.from = from;
    parts.events.emit({ type: 'roomEntered', room: at.room, from });
    if (parts.setup.map.rooms.get(at.room)?.screen !== before) this.showScreen();
    this.exit = null;
  }

  /** E at a locked exit with its key: `unlockExit`; the exit then works as an open one (spec farmhouse-v2 Req 8.5). */
  private unlock(parts: AreaParts, locked: ExitGeom): void {
    if (locked.to === null || !parts.run.send({ type: 'unlockExit', to: locked.to, at: { ...parts.player.pose } })) return;
    parts.events.emit({ type: 'exitUnlocked', to: locked.to });
    this.locked = null;
  }

  private backFromVan(): void {
    const parts = this.parts;
    if (!parts || !parts.run.send({ type: 'walkToArea' })) return;
    const exit = vanExit(parts.setup.map);
    if (exit && exit.x !== null) {
      const from = parts.player.pose.room;
      parts.player.placeAt(exit.from, exit.x, parts.player.pose.facing);
      if (from !== exit.from) parts.events.emit({ type: 'roomEntered', room: exit.from, from });
      this.showScreen();
    }
  }

  private showScreen(): void {
    const parts = this.parts;
    if (!parts) return;
    const room = parts.setup.map.rooms.get(parts.player.pose.room);
    parts.screens.show(room?.screen ?? parts.screens.currentScreen(), parts.camcorder.view(), parts.run.state().explore.taken);
    this.camera?.screenChanged();
    if (this.osd) this.osd.dirty = true;
  }

  private placeExitPrompt(): void {
    const parts = this.parts;
    if (!parts) return;
    const { player, hud, setup } = parts;
    const floor0 = setup.map.rooms.get(player.pose.room)?.floor ?? 0;
    const locked = this.locked;
    if (locked && locked.x !== null && locked.key !== null) {
      hud.setExitPrompt(lockedPrompt(setup.explore.labels, (parts.run.state().inventory[locked.key] ?? 0) > 0), locked.x, floor0 + (setup.player.figure[1] ?? 0));
      return;
    }
    const near = this.roamers?.near ?? null;
    if (near) {
      hud.setExitPrompt(`${KEY_LABELS.interact} ${near.fight?.prompt ?? ''}`, near.x, floor0 + (setup.player.figure[1] ?? 0));
      return;
    }
    const exit = this.exit;
    if (!exit || exit.x === null) {
      hud.setExitPrompt(null, 0, 0);
      return;
    }
    const floor = setup.map.rooms.get(player.pose.room)?.floor ?? 0;
    // The lab door opens the shelf with E (the tape decision), not the old van.
    const text = exit.label === 'lab' ? `${KEY_LABELS.interact} ${setup.explore.labels['lab'] ?? ''}` : exitPrompt(exitWay(setup.map, exit), setup.explore.labels, exit.label);
    hud.setExitPrompt(text, exit.x, floor + (setup.player.figure[1] ?? 0));
  }

}
