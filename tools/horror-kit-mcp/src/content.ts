// Content lookups: entities and areas, with their asset references resolved.
import { notFound, ToolError } from './closest.ts';
import { collectRefs, resolveImage, resolveRefs } from './refs.ts';
import { arr, dataOfRole, rec, str, type Json, type Obj, type Repo } from './repo.ts';

export async function entities(repo: Repo): Promise<Obj[]> {
  const { json } = await dataOfRole(repo, 'entity');
  return arr(json['entities']).flatMap((e) => (rec(e) ? [rec(e) as Obj] : []));
}

export async function areas(repo: Repo): Promise<Obj[]> {
  const { json } = await dataOfRole(repo, 'area');
  return arr(json['areas']).flatMap((a) => (rec(a) ? [rec(a) as Obj] : []));
}

const idOf = (o: Obj): string => str(o['id']) ?? '';

export async function listEntities(repo: Repo, args: { tier?: string | undefined }): Promise<unknown> {
  const all = await entities(repo);
  const tiers = [...new Set(all.map((e) => str(e['kind']) ?? ''))].filter(Boolean);
  if (args.tier !== undefined && !tiers.includes(args.tier)) throw notFound('tier', args.tier, tiers);
  return all
    .filter((e) => args.tier === undefined || e['kind'] === args.tier)
    .map((e) => ({
      id: idOf(e),
      name: str(e['name']),
      tier: str(e['kind']),
      areas: arr(e['areas']),
      rule: str(rec(e['fieldGuide'])?.['rule']) ?? str(rec(e['rule'])?.['type']),
    }));
}

export async function getEntity(repo: Repo, args: { id: string }): Promise<unknown> {
  const all = await entities(repo);
  const entity = all.find((e) => idOf(e) === args.id);
  if (!entity) throw notFound('entity', args.id, all.map(idOf));
  const resolved = resolveRefs(repo, collectRefs(entity));
  // Per-entity part art lives in a folder named after the entity, with a parts.json beside it.
  const partFiles = repo.assetFiles().filter((f) => f.endsWith(`/${args.id}/parts.json`));
  return { entity, resolved, partSheets: partFiles.map((f) => `assets/${f}`) };
}

function inRoom(list: Json | undefined, room: string): Json[] {
  return arr(list).filter((x) => rec(x)?.['room'] === room);
}

export async function getArea(repo: Repo, args: { id: string; room?: string | undefined }): Promise<unknown> {
  const all = await areas(repo);
  const area = all.find((a) => idOf(a) === args.id);
  if (!area) throw notFound('area', args.id, all.map(idOf));

  const bgNames = [...collectRefs(area['background'] ?? null).images];
  const backgrounds = bgNames.map((n) => resolveImage(repo, n));
  const chainId = str(area['chain']);
  const stepIds = new Set(arr(area['interactables']).flatMap((i) => (str(rec(i)?.['step']) ? [str(rec(i)?.['step']) as string] : [])));
  let puzzles: Json[] = [];
  try {
    const { json } = await dataOfRole(repo, 'puzzle');
    puzzles = arr(json['chains']).filter((c) => {
      const chain = rec(c);
      return chain !== null && (idOf(chain) === chainId || arr(chain['steps']).some((s) => stepIds.has(str(rec(s)?.['id']) ?? '')));
    });
  } catch (e) {
    if (!(e instanceof ToolError)) throw e;
  }

  if (args.room === undefined) return { area, backgrounds, signal: arr(area['signal']), puzzles };
  const rooms = arr(area['rooms']).flatMap((r) => (rec(r) ? [rec(r) as Obj] : []));
  const room = rooms.find((r) => idOf(r) === args.room);
  if (!room) throw notFound(`room in ${args.id}`, args.room, rooms.map(idOf));
  return {
    area: idOf(area),
    room,
    interactables: inRoom(area['interactables'], args.room),
    placements: inRoom(area['placements'], args.room),
    signal: inRoom(area['signal'], args.room),
    backgrounds,
    puzzles,
  };
}
