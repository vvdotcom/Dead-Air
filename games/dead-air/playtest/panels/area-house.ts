// House power in the area panel (spec farmhouse-v2 Req 11.2): the panel's fuse (with the slot), the main breaker, one
// button per room switch, and the state (fuse, breaker, lit rooms, house power). Every button is a kit Command at the
// hotspot it uses (the pose moves there), so the costs and refusals come from the kit.
import { areaPower, hotspotById, type Area, type Command, type Pose, type RunState } from 'horror-kit';
import { actionButton, h, kv, section, type Child } from '../shell/dom.ts';
import type { PanelCtx } from '../shell/panel.ts';
import { selectField } from './simple.ts';

// Panel-local input (which fuse slot to try); not a tuning number.
const input = { slot: 1 };

/** A pose at the centre of a hotspot, facing as the player does now. */
function atHotspot(area: Area, id: string, pose: Pose): Pose | null {
  const hs = hotspotById(area, id);
  if (!hs) return null;
  return { room: hs.room, x: Math.round(hs.bounds[0] + hs.bounds[2] / 2), facing: pose.facing, gait: 'still' };
}

export function houseSections(ctx: PanelCtx, state: RunState, refresh: () => void, area: Area, pose: Pose): Child[] {
  const power = areaPower(area);
  if (!power) return [];
  const p = state.explore.power;
  const panelAt = atHotspot(area, power.panel, pose);
  const slots: [string, string][] = Array.from({ length: power.fuse.slots }, (_, i) => [String(i + 1), `fuse ${i + 1}`]);
  const fuse: Command | null = panelAt ? { type: 'useItem', itemId: power.fuse.item, on: power.panel, at: panelAt, slot: input.slot } : null;
  const switches = (area.interactables ?? []).filter((it) => typeof it['light'] === 'string');
  return [
    section(
      'house power',
      kv([
        ['fuse', p.fuseFixed ? 'replaced' : 'blown'],
        ['main breaker', p.breakerOn ? 'on' : 'off'],
        ['lit rooms', p.lit.join(', ') || null],
        ['house power', String(state.meters.power)],
      ]),
      h(
        'div',
        { class: 'row' },
        selectField('slot', String(input.slot), slots, (v) => ((input.slot = Number(v)), refresh()), 'house-slot'),
        fuse ? actionButton(ctx, `put the spare in fuse ${input.slot}`, fuse, { testId: 'house-fuse' }) : null,
        panelAt ? actionButton(ctx, 'throw the main breaker', { type: 'throwBreaker', at: panelAt }, { testId: 'house-breaker' }) : null,
      ),
      h(
        'div',
        { class: 'row' },
        ...switches.map((it) => {
          const swAt = atHotspot(area, it.id, pose);
          const room = String(it['light']);
          return swAt ? actionButton(ctx, `${p.lit.includes(room) ? 'off' : 'on'}: ${room}`, { type: 'interact', id: it.id, at: swAt }, { testId: `house-switch-${room}` }) : null;
        }),
      ),
    ),
  ];
}
