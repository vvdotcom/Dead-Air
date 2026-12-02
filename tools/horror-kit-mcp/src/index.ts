#!/usr/bin/env node
// `node tools/horror-kit-mcp/src/index.ts --root <repo> [--game <id>] [--saves <dir>]`: the horror-kit MCP server on
// stdio. stdout carries only the protocol; every log line goes to stderr.
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { parseArgs, StartError, type Options } from './args.ts';
import { openRepo } from './repo.ts';
import { createServer } from './server.ts';
import { TOOLS } from './tools.ts';

const t0 = performance.now();
const log = (line: string): void => {
  process.stderr.write(`horror-kit-mcp: ${line}\n`);
};

let opts: Options;
try {
  opts = parseArgs(process.argv.slice(2), process.cwd());
} catch (e) {
  log(e instanceof StartError ? e.message : `cannot start: ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
}

const repo = openRepo(opts);
await createServer(repo).connect(new StdioServerTransport());
const data = Object.keys(repo.dataFiles().files).length;
log(`game "${opts.game}" in ${opts.root}: ${data} data files, ${repo.assetFiles().length} asset files, ${TOOLS.length} tools; ready in ${Math.round(performance.now() - t0)} ms`);
