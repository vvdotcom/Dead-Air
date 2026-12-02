// The server over stdio, as Kiro starts it: initialize, list the tools, call one, and the start-up errors.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { makeFixture, realRoot, type Fixture } from './fixture-repo.ts';

const entry = join(realRoot, 'tools', 'horror-kit-mcp', 'src', 'index.ts');
let fx: Fixture;
let client: Client;

beforeAll(async () => {
  fx = await makeFixture();
  client = new Client({ name: 'horror-kit-mcp-test', version: '0.0.0' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [entry, '--root', fx.root], stderr: 'pipe' }));
}, 20_000);

afterAll(async () => {
  await client.close();
});

describe('stdio server', () => {
  it('lists the 12 tools with JSON Schema inputs and read-only hints', async () => {
    const { tools } = await client.listTools();
    expect(tools).toHaveLength(12);
    const getEntity = tools.find((t) => t.name === 'get_entity');
    expect(getEntity?.inputSchema).toMatchObject({ type: 'object', properties: { id: { type: 'string' } }, required: ['id'] });
    expect(tools.every((t) => t.annotations?.readOnlyHint === true)).toBe(true);
  });

  it('answers a call, and a lookup that finds nothing is an isError result', async () => {
    const hit = await client.callTool({ name: 'get_entity', arguments: { id: 'shade' } });
    const content = hit.content as { type: string; text: string }[];
    expect(JSON.parse(content[0]?.text ?? '{}').entity.id).toBe('shade');
    const miss = await client.callTool({ name: 'get_entity', arguments: { id: 'nobody' } });
    expect(miss.isError).toBe(true);
  });

  it('exits 1 with a one-line error on a bad root, and starts in under a second', () => {
    const bad = spawnSync(process.execPath, [entry, '--root', join(fx.root, 'docs')], { encoding: 'utf8', input: '' });
    expect(bad.status).toBe(1);
    expect(bad.stdout).toBe('');
    expect(bad.stderr.trim().split('\n')).toHaveLength(1);
    const good = spawnSync(process.execPath, [entry, '--root', realRoot, '--game', 'dead-air'], { encoding: 'utf8', input: '' });
    const ms = Number(/ready in (\d+) ms/.exec(good.stderr)?.[1] ?? 'NaN');
    expect(good.stdout).toBe('');
    expect(ms).toBeLessThan(1000);
  }, 20_000);
});
