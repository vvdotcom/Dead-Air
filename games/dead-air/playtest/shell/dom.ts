// Tiny DOM helpers and the action button that shows its cost from a Preview before it is pressed.
import type { Command } from 'horror-kit';
import { costLabel } from './cost-label.ts';
import type { PanelCtx } from './panel.ts';

export type Child = Node | string | null | undefined | false;
type Attrs = Record<string, string | number | boolean | null | undefined>;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c);
  }
  return el;
}

export interface ActionOptions {
  /** Shown instead of the Preview cost (for Commands that use the RNG). */
  costText?: string;
  testId?: string;
}

/** A button that dispatches `cmd`; its label shows the Preview cost, and it is disabled with the reason when refused. */
export function actionButton(ctx: PanelCtx, label: string, cmd: Command, opts: ActionOptions = {}): HTMLButtonElement {
  const p = ctx.preview(cmd);
  const cost = opts.costText ?? (p.accepted ? costLabel(p.delta) : '');
  const button = h(
    'button',
    { type: 'button', class: 'action', 'data-action': cmd.type, 'data-testid': opts.testId ?? null, title: p.accepted ? null : p.reason },
    h('span', { class: 'label' }, label),
    cost ? h('span', { class: 'cost' }, cost) : null,
    p.accepted ? null : h('span', { class: 'reason' }, p.reason ?? 'not allowed'),
  );
  button.disabled = !p.accepted;
  button.addEventListener('click', () => ctx.dispatch(cmd));
  return button;
}

export function section(title: string, ...children: Child[]): HTMLElement {
  return h('section', { class: 'card' }, h('h2', {}, title), ...children);
}

export function kv(rows: [string, string | number | null][]): HTMLElement {
  return h('dl', { class: 'kv' }, ...rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v === null ? '-' : String(v))]));
}
