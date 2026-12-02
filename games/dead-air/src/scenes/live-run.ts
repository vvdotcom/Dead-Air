// A kit run on the live clock (camcorder-view design 9.3, exploration design 6): real seconds become `tick` Commands
// carrying Record, the camera light and the player's pose; the threshold and log watches; the OSD input. Shared by the
// Area scene and the Sandbox. Every rule is the kit's.
import {
  canRecord,
  dispatch,
  heldEnough,
  newLiveClock,
  newLiveStep,
  newOsdInput,
  newRun,
  osdInput,
  staticLevel,
  stepLiveClock,
  type Command,
  type CommandOf,
  type Location,
  type LogEntry,
  type OsdInput,
  type Pose,
  type Run,
  type RunContext,
  type View,
} from 'horror-kit';

export interface LiveRunConfig {
  seed: number;
  /** Commands that set the run up (pickCall, debugJump, park ...). */
  setup: readonly Command[];
  heldFraction: number;
  /** The camera light's held fraction (exploration D8); the Sandbox has no light. */
  lightFraction?: number;
}

const LIVE_PHASES = new Set(['area', 'van']);

function listen<T>(list: T[], cb: T): () => void {
  list.push(cb);
  return () => {
    const i = list.indexOf(cb);
    if (i >= 0) list.splice(i, 1);
  };
}

export class LiveRun {
  readonly ctx: RunContext;
  private readonly cfg: LiveRunConfig;
  private run: Run;
  private readonly clock = newLiveClock();
  private readonly lightClock = newLiveClock();
  private readonly step = newLiveStep();
  private readonly lightStep = newLiveStep();
  private readonly input: OsdInput = newOsdInput();
  private readonly thresholdListeners: ((entry: LogEntry) => void)[] = [];
  private readonly logListeners: ((entry: LogEntry) => void)[] = [];
  private readonly changeListeners: (() => void)[] = [];
  private pending = false;

  /** Real seconds played on this run (the tape label's play time, spec save-load Req 1.3). */
  playSeconds = 0;

  /** A new run from the seed and the setup Commands, or (spec save-load) a run resumed from a saved state. */
  constructor(ctx: RunContext, cfg: LiveRunConfig, saved?: { state: Run['state']; playSeconds: number }) {
    this.ctx = ctx;
    this.cfg = cfg;
    if (saved) {
      const state = JSON.parse(JSON.stringify(saved.state)) as Run['state'];
      this.run = { seed: state.seed, state, log: [], inputs: [], snapshots: [] };
      this.playSeconds = saved.playSeconds;
    } else {
      this.run = newRun(cfg.seed, ctx);
      for (const cmd of cfg.setup) this.send(cmd);
    }
  }

  state(): Run['state'] {
    return this.run.state;
  }

  log(): readonly LogEntry[] {
    return this.run.log;
  }

  /** Each returns its remover (the Standoff scene listens to the Area's run while it is open). */
  onThreshold(cb: (entry: LogEntry) => void): () => void {
    return listen(this.thresholdListeners, cb);
  }

  /** Every new log entry, after a dispatch. */
  onLog(cb: (entry: LogEntry) => void): () => void {
    return listen(this.logListeners, cb);
  }

  /** Called after every dispatch and when the REC light changes. */
  onChange(cb: () => void): () => void {
    return listen(this.changeListeners, cb);
  }

  /** Is REC lit: the deck is recording, or R is down and this step will record (review answer 2). */
  recLit(): boolean {
    return this.run.state.tape.recording !== null || this.pending;
  }

  staticLevel(): number {
    return staticLevel(this.run.state.meters.static, this.ctx.data.game.meters.static.thresholds);
  }

  /**
   * One frame: the live clock, and a `tick` when a step is due, with Record, the light and the pose (null: none, as
   * in the Sandbox). Allocates nothing unless a Command is sent.
   */
  update(dtReal: number, recordHeld: boolean, lightOn = false, at: Pose | null = null, hide: string | null = null): void {
    this.playSeconds += dtReal;
    const state = this.run.state;
    if (!LIVE_PHASES.has(state.phase) || state.pendingStandoff) {
      this.setPending(false);
      return;
    }
    const can = recordHeld && canRecord(state, this.ctx) === null;
    const s = stepLiveClock(this.clock, dtReal, recordHeld, this.cfg.heldFraction, this.step);
    const l = stepLiveClock(this.lightClock, dtReal, lightOn, this.cfg.lightFraction ?? 1, this.lightStep);
    if (s.step) {
      const inArea = state.phase === 'area';
      const cmd: CommandOf<'tick'> = { type: 'tick', steps: 1 };
      if (s.record && can) cmd.record = true;
      if (l.record && inArea && this.cfg.lightFraction !== undefined) cmd.light = true;
      if (at !== null && inArea) cmd.at = { room: at.room, x: at.x, facing: at.facing, gait: at.gait };
      // Hidden (spec farmhouse-v2 D12): no recording, no light.
      if (hide !== null && inArea && cmd.at !== undefined) {
        cmd.hide = hide;
        delete cmd.record;
        delete cmd.light;
      }
      this.send(cmd);
    }
    // REC shows at once while R is down; a release before half a step turns it off (nothing was recorded).
    this.setPending(can && (recordHeld || heldEnough(this.clock, this.cfg.heldFraction)));
  }

  /** Dispatches a Command; true when the kit accepted it. */
  send(cmd: Command): boolean {
    const from = this.run.log.length;
    this.run = dispatch(this.run, cmd, this.ctx);
    const log = this.run.log;
    let accepted = false;
    for (let i = from; i < log.length; i++) {
      const e = log[i] as LogEntry;
      if (e.kind === 'input') accepted = true;
      if (e.kind === 'threshold' && e.numbers['meter'] === 'static') for (const cb of this.thresholdListeners) cb(e);
      for (const cb of this.logListeners) cb(e);
    }
    for (const cb of this.changeListeners) cb();
    return accepted;
  }

  /** The reason of the last refusal, if the last Command was refused. */
  lastRefusal(): string | null {
    const e = this.run.log[this.run.log.length - 1];
    return e?.kind === 'error' && typeof e.numbers['reason'] === 'string' ? e.numbers['reason'] : null;
  }

  /** The OSD input at a location (the scene passes the spot under the player at once; the run moves once per step). */
  osd(location: Location, view: View): OsdInput {
    return osdInput(this.run.state, this.ctx, location, view, this.pending, this.input);
  }

  private setPending(value: boolean): void {
    if (value === this.pending) return;
    this.pending = value;
    for (const cb of this.changeListeners) cb();
  }
}
