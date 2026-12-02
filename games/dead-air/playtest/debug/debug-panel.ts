// Debug panel, always visible (Req 10): state, controls (seed, jump, grant item, riders leave), the event log.
import { parseSeed, PHASES, type Phase, type RunState } from 'horror-kit';
import { h } from '../shell/dom.ts';
import type { Shell } from '../shell/shell.ts';
import { downloadRunFile } from '../shell/export.ts';
import { SPEEDS, type Speed } from '../shell/tick-loop.ts';
import { LogView } from './log-view.ts';
import { metersView } from './meters-view.ts';

export class DebugPanel {
  private readonly shell: Shell;
  private readonly status: HTMLElement;
  private readonly controls: HTMLElement;
  private readonly extra: HTMLElement;
  private readonly logView = new LogView();
  private built = false;
  private riderButtons: HTMLButtonElement[] = [];
  private speedButtons: { speed: Speed; button: HTMLButtonElement }[] = [];
  private seedInput: HTMLInputElement | null = null;

  constructor(root: HTMLElement, shell: Shell) {
    this.shell = shell;
    this.status = h('div', { id: 'debug-status' });
    this.controls = h('div', { id: 'debug-controls' });
    this.extra = h('div', { id: 'debug-extra' });
    root.replaceChildren(h('h2', {}, 'debug'), this.status, this.controls, this.extra, h('h3', {}, 'event log'), this.logView.element);
  }

  /** A restart starts a new log. */
  reset(): void {
    this.logView.clear();
  }

  /** Extra controls added by later tasks (clock speed, export) go here. */
  get extraControls(): HTMLElement {
    return this.extra;
  }

  render(): void {
    const run = this.shell.run;
    const ctx = this.shell.ctx;
    if (!run || !ctx) {
      this.status.replaceChildren(h('p', { class: 'dim' }, 'no run (data errors)'));
      this.controls.hidden = true;
      this.extra.hidden = true;
      this.logView.clear();
      return;
    }
    this.controls.hidden = false;
    this.extra.hidden = false;
    this.status.replaceChildren(metersView(run.state, ctx, this.shell.clock()));
    if (!this.built) this.build();
    this.update(run.state);
    this.logView.render(run.log, (src) => this.shell.srcText(src));
  }

  private build(): void {
    const ctx = this.shell.ctx;
    if (!ctx) return;
    this.built = true;
    const seed = h('input', { type: 'text', size: 10, 'data-testid': 'debug-seed', value: String(this.shell.run?.seed ?? '') });
    this.seedInput = seed;
    const restart = h('button', { type: 'button', 'data-testid': 'debug-restart' }, 'restart with seed');
    restart.addEventListener('click', () => {
      const s = parseSeed(seed.value);
      seed.classList.toggle('invalid', s === null);
      if (s !== null) this.shell.restart(s);
    });

    const phase = h('select', { 'data-testid': 'debug-jump-phase' }, ...PHASES.map((p) => h('option', { value: p }, p)));
    const jump = h('button', { type: 'button', 'data-testid': 'debug-jump' }, 'jump');
    jump.addEventListener('click', () => this.shell.dispatch({ type: 'debugJump', phase: phase.value as Phase }));

    const item = h('select', { 'data-testid': 'debug-grant-item' }, ...ctx.data.items.items.map((i) => h('option', { value: i.id }, i.id)));
    const qty = h('input', { type: 'number', min: '1', step: '1', value: '1', 'data-testid': 'debug-grant-qty' });
    const grant = h('button', { type: 'button', 'data-testid': 'debug-grant' }, 'grant');
    grant.addEventListener('click', () => this.shell.dispatch({ type: 'debugGrantItem', itemId: item.value, qty: Number(qty.value) }));

    this.riderButtons = ctx.data.riders.riders.map((r) => {
      const b = h('button', { type: 'button', 'data-testid': `debug-leaves-${r.id}`, title: `${r.name} leaves (${r.leavesIf})` }, `${r.id}: ${r.leavesIf}`);
      b.addEventListener('click', () => this.shell.dispatch({ type: 'debugRiderLeaves', riderId: r.id }));
      return b;
    });

    this.speedButtons = SPEEDS.map((speed) => {
      const button = h('button', { type: 'button', 'data-testid': `speed-${speed}` }, speed === 0 ? 'paused' : `×${speed}`);
      button.addEventListener('click', () => {
        this.shell.ticks.setSpeed(speed);
        this.update(this.shell.run?.state ?? null);
      });
      return { speed, button };
    });

    // Held recording on the live clock (camcorder-view Req 6.8): ticks carry record: true while checked.
    const recHeld = h('input', { type: 'checkbox', 'data-testid': 'debug-rec-held' });
    recHeld.checked = this.shell.ticks.recordHeld;
    recHeld.addEventListener('change', () => {
      this.shell.ticks.recordHeld = recHeld.checked;
      this.shell.render();
    });
    const recLabel = h('label', { title: 'Live ticks record (Area only); release to close the clip' }, recHeld, ' REC held');
    // The camera light on the live clock (exploration Req 13.1): Area ticks carry light: true while checked.
    const lightOn = h('input', { type: 'checkbox', 'data-testid': 'debug-light-on' });
    lightOn.checked = this.shell.ticks.lightOn;
    lightOn.addEventListener('change', () => {
      this.shell.ticks.lightOn = lightOn.checked;
      this.shell.render();
    });
    const lightLabel = h('label', { title: 'Live ticks have the camera light on (Area only): battery drainPerSecond.light per step' }, lightOn, ' light on');

    const exportButton = h('button', { type: 'button', 'data-testid': 'debug-export' }, 'Export run log');
    exportButton.addEventListener('click', () => {
      const file = this.shell.exportRun();
      if (file) downloadRunFile(file);
    });

    this.controls.replaceChildren(
      h('div', { class: 'row' }, 'clock ', ...this.speedButtons.map((s) => s.button), recLabel, lightLabel, h('span', { class: 'dim' }, 'Area / Van only')),
      h('div', { class: 'row' }, 'seed ', seed, restart, exportButton),
      h('div', { class: 'row' }, 'jump to ', phase, jump),
      h('div', { class: 'row' }, 'grant ', item, qty, grant),
      h('div', { class: 'row' }, 'leaves: ', ...this.riderButtons),
    );
  }

  private update(state: RunState | null): void {
    for (const { speed, button } of this.speedButtons) {
      button.classList.toggle('pressed', this.shell.ticks.speed === speed);
      button.setAttribute('aria-pressed', String(this.shell.ticks.speed === speed));
    }
    if (!state) return;
    this.riderButtons.forEach((b, i) => {
      b.disabled = state.rider?.id !== this.shell.ctx?.data.riders.riders[i]?.id;
    });
    if (this.seedInput && document.activeElement !== this.seedInput && this.shell.run) {
      if (this.seedInput.dataset['seed'] !== String(this.shell.run.seed)) {
        this.seedInput.value = String(this.shell.run.seed);
        this.seedInput.dataset['seed'] = String(this.shell.run.seed);
      }
    }
  }
}
