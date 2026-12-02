// Shape of a Command handler: mutate the cloned state and log, or return why the Command is refused.
import type { CommandOf, CommandType } from './commands.ts';
import type { Log, RunContext, RunState } from './state.ts';

export type Handler<T extends CommandType> = (state: RunState, cmd: CommandOf<T>, ctx: RunContext, log: Log) => string | null;

export type Handlers = { [T in CommandType]?: Handler<T> };
