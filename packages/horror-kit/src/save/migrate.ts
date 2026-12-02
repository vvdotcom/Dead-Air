// State migrations (spec save-load Req 4.3): one function per version step, run in order; the game registers them.

/** `migrations[n]` turns a version-n state into a version n+1 state. */
export type Migrations = Readonly<Record<number, (state: unknown) => unknown>>;

export function migrateState(state: unknown, from: number, to: number, migrations: Migrations): unknown {
  let s = state;
  for (let v = from; v < to; v++) {
    const step = migrations[v];
    if (!step) throw new Error(`no migration from state version ${v} to ${v + 1}`);
    s = step(s);
  }
  return s;
}
