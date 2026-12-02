// The MCP server: every tool in the table, read-only, answers as JSON text; a ToolError becomes an isError result.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { ToolError } from './closest.ts';
import type { Repo } from './repo.ts';
import { TOOLS } from './tools.ts';

export const SERVER_NAME = 'horror-kit';
export const SERVER_VERSION = '0.1.0';

export async function callTool(repo: Repo, name: string, args: Record<string, unknown>): Promise<{ text: string; isError: boolean }> {
  const def = TOOLS.find((t) => t.name === name);
  if (!def) return { text: `no tool "${name}"`, isError: true };
  try {
    return { text: JSON.stringify(await def.run(repo, args), null, 1), isError: false };
  } catch (e) {
    if (e instanceof ToolError) return { text: e.message, isError: true };
    if (e instanceof Error && e.name === 'ZodError') return { text: `bad arguments: ${e.message}`, isError: true };
    throw e;
  }
}

export function createServer(repo: Repo): McpServer {
  const server = new McpServer({ name: SERVER_NAME, version: SERVER_VERSION });
  for (const def of TOOLS) {
    server.registerTool(def.name, { description: def.description, inputSchema: def.input, annotations: { readOnlyHint: true } }, async (args: Record<string, unknown>) => {
      const r = await callTool(repo, def.name, args);
      return { content: [{ type: 'text' as const, text: r.text }], ...(r.isError ? { isError: true } : {}) };
    });
  }
  return server;
}
