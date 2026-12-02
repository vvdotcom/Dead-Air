// window.__playtest: lets the UI test drive the page (Req 2.5). Installed only under the Vite dev server.
import type { Command, DataError, LogEntry, Preview, RunState } from 'horror-kit';
import type { DispatchResult, Panel } from './panel.ts';
import type { Shell } from './shell.ts';

export interface PlaytestApi {
  ready: boolean;
  errors(): DataError[];
  getState(): RunState | null;
  getLog(): LogEntry[];
  getInputs(): Command[];
  dispatch(cmd: Command): DispatchResult;
  preview(cmd: Command): Preview;
  restart(seed: number): void;
  registerPanel(panel: Panel): void;
  exportRun(): unknown;
  replay(file: unknown): { log: LogEntry[]; warnings: string[] } | { error: string };
  getSpeed(): number;
}

declare global {
  interface Window {
    __playtest?: PlaytestApi;
  }
}

export function installDevApi(shell: Shell): void {
  if (!import.meta.env.DEV) return;
  window.__playtest = {
    ready: true,
    errors: () => shell.errors,
    getState: () => shell.run?.state ?? null,
    getLog: () => shell.run?.log ?? [],
    getInputs: () => shell.run?.inputs ?? [],
    dispatch: (cmd) => shell.dispatch(cmd),
    preview: (cmd) => shell.preview(cmd),
    restart: (seed) => shell.restart(seed),
    registerPanel: (panel) => shell.register(panel),
    getSpeed: () => shell.ticks.speed,
    exportRun: () => shell.exportRun(),
    replay: (file) => shell.replay(file),
  };
}
