// The tool table: name, one-sentence description (when to use it), input shape (zod; the SDK publishes it as JSON
// Schema) and the handler. Handlers are plain functions of the repo, so tests call them without the SDK.
import * as z from 'zod/v4';
import { findAsset, getPalette, listAnims } from './assets.ts';
import { assetGaps, validateData } from './checks.ts';
import { getArea, getEntity, listEntities } from './content.ts';
import { getGddSection } from './gdd.ts';
import { loadPlan } from './load-plan.ts';
import type { Repo } from './repo.ts';
import { listSaves, readSave } from './saves.ts';

export interface ToolDef {
  name: string;
  description: string;
  input: z.ZodRawShape;
  run(repo: Repo, args: Record<string, unknown>): unknown;
}

function tool<S extends z.ZodRawShape>(name: string, description: string, input: S, run: (repo: Repo, args: z.infer<z.ZodObject<S>>) => unknown): ToolDef {
  const schema = z.object(input).strict();
  return { name, description, input, run: (repo, args) => run(repo, schema.parse(args)) };
}

const opt = (d: string) => z.string().min(1).optional().describe(d);
const req = (d: string) => z.string().min(1).describe(d);

export const TOOLS: readonly ToolDef[] = [
  tool('list_entities', 'List every entity (id, name, tier, areas, one-line rule) before naming one in code or a spec.', { tier: opt('Only this tier, e.g. main or lesser.') }, (r, a) => listEntities(r, a)),
  tool('get_entity', "Get one entity's full data with its sprite sheet, anims (frame counts), standoff scenes and sounds resolved.", { id: req('Entity id.') }, (r, a) => getEntity(r, a)),
  tool('get_area', 'Get an area (or one room of it) with its backgrounds resolved to files and sizes, its signal spots and the puzzles that use it.', { id: req('Area id.'), room: opt('Room id inside the area.') }, (r, a) => getArea(r, a)),
  tool('get_gdd_section', 'Read one section of docs/GDD.md by number ("5", "§3a", "8 A") or heading fragment instead of the whole file.', { section: req('Section number or heading text.') }, (r, a) => getGddSection(r, a)),
  tool('find_asset', 'Find an asset by key or file name fragment and get its kind, path, size or duration and the data files that use it.', { query: req('Case-insensitive fragment of a key or file name.') }, (r, a) => findAsset(r, a)),
  tool('list_anims', 'List sprite sheets with frame size, origin and their anims (frames, frame rate, repeat) before writing animation code.', { sheet: opt('Only this sheet key.') }, (r, a) => listAnims(r, a)),
  tool('get_palette', "Get a theme's colour keys with hex values and its light ramps, to pick colours without guessing.", { theme: opt("Theme id (default: the game's theme).") }, (r, a) => getPalette(r, a)),
  tool('load_plan', 'List what a scene or area loads with its GPU and decoded-audio memory and the total, to check the performance budget.', { scene: opt('A section of the game data, e.g. boot or dawn.'), area: opt('Area id.') }, (r, a) => loadPlan(r, a)),
  tool('validate_data', 'Validate one or all data files against the kit schemas (and kit cross-references for the full set) before finishing a task.', { file: opt('One data file name, e.g. areas.json.') }, (r, a) => validateData(r, a)),
  tool('asset_gaps', 'List references from data to assets that do not exist, and asset files nothing references; empty lists when clean.', {}, (r) => assetGaps(r)),
  tool('list_saves', 'List the save slots in a save folder with label, versions, time and whether each passes the load checks (read-only).', { dir: opt('Save folder (default: the --saves folder).') }, (r, a) => listSaves(r, a)),
  tool('read_save', 'Read one save slot (envelope and state, thumbnail replaced by its size) to see what it holds or why it fails to load.', { slot: req('auto, slot-1, slot-2 or slot-3.'), dir: opt('Save folder (default: the --saves folder).'), backup: z.boolean().optional().describe('Read the .bak copy instead.') }, (r, a) => readSave(r, a)),
];
