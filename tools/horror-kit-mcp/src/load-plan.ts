// load_plan: what a scene or area loads and what it costs in memory, to check the budget before writing a loader.
// GPU memory of an image = width × height × 4; decoded audio = seconds × 48 000 × 4 × channels (spec Req 3.5).
import { notFound, ToolError } from './closest.ts';
import { areas, entities } from './content.ts';
import { allStrings, audioChannels, collectRefs, emptyRefs, resolveRefs } from './refs.ts';
import { dataOfRole, rec, str, type Repo } from './repo.ts';

const BYTES_PER_PIXEL = 4;
const DECODE_RATE = 48_000;
const BYTES_PER_SAMPLE = 4;
const MB = 1024 * 1024;

const mb = (bytes: number): number => Math.round((bytes / MB) * 100) / 100;

export async function loadPlan(repo: Repo, args: { scene?: string | undefined; area?: string | undefined }): Promise<unknown> {
  if ((args.scene === undefined) === (args.area === undefined)) throw new ToolError('give exactly one of scene or area');
  const refs = emptyRefs();
  let what: string;
  if (args.area !== undefined) {
    const all = await areas(repo);
    const area = all.find((a) => a['id'] === args.area);
    if (!area) throw notFound('area', args.area, all.map((a) => str(a['id']) ?? ''));
    collectRefs(area, refs);
    // Every entity the area names (main, lesser, placements, ...) comes with its sheets, scenes and sounds.
    const named = allStrings(area);
    for (const e of await entities(repo)) if (named.has(str(e['id']) ?? '')) collectRefs(e, refs);
    what = `area ${args.area}`;
  } else {
    const scene = args.scene ?? '';
    const { json } = await dataOfRole(repo, 'game');
    const scenes = Object.keys(json).filter((k) => rec(json[k]) !== null);
    if (!scenes.includes(scene)) throw notFound('scene (a section of the game data)', scene, scenes);
    collectRefs(json[scene], refs);
    what = `scene ${scene}`;
  }

  const r = resolveRefs(repo, refs);
  const channels = audioChannels(repo);
  const seen = new Set<string>();
  const textures: { name: string; file: string; size: [number, number]; bytes: number }[] = [];
  const addTexture = (name: string, file: string | null, size: [number, number] | null): void => {
    if (!file || !size || seen.has(file)) return;
    seen.add(file);
    textures.push({ name, file, size, bytes: size[0] * size[1] * BYTES_PER_PIXEL });
  };
  for (const img of r.images) addTexture(img.name, img.file, img.size);
  for (const s of r.sheets) if (s.image) addTexture(s.key, s.image.file, s.image.size);
  const sounds = r.sounds.map((s) => ({ ...s, bytes: Math.round(s.seconds * DECODE_RATE * BYTES_PER_SAMPLE * channels) }));
  const textureBytes = textures.reduce((t, x) => t + x.bytes, 0);
  const audioBytes = sounds.reduce((t, x) => t + x.bytes, 0);
  return {
    for: what,
    textures,
    sounds,
    missing: r.missing,
    total: { textureBytes, textureMB: mb(textureBytes), audioBytes, audioMB: mb(audioBytes), MB: mb(textureBytes + audioBytes) },
    formula: { texture: 'width × height × 4', audio: `seconds × ${DECODE_RATE} × ${BYTES_PER_SAMPLE} × ${channels} channel(s)` },
  };
}
