// A panel that rebuilds its content from state on every render. Enough for greybox screens.
import type { RunState } from 'horror-kit';
import { h, type Child } from '../shell/dom.ts';
import type { Panel, PanelCtx } from '../shell/panel.ts';
import type { Slot } from '../shell/registry.ts';

/** `refresh()` re-renders with the last state (after a panel-local input changed). */
export type Build = (ctx: PanelCtx, state: RunState, refresh: () => void) => Child[];

export function simplePanel(slot: Slot, id: string, build: Build): Panel {
  let container: HTMLElement | null = null;
  let ctx: PanelCtx | null = null;
  let last: RunState | null = null;
  const render = (state: RunState): void => {
    last = state;
    if (!container || !ctx) return;
    const children = build(ctx, state, () => last && render(last)).filter((c): c is Node | string => c !== null && c !== undefined && c !== false);
    container.replaceChildren(...children);
  };
  return {
    slot,
    id,
    mount(el, c) {
      container = el;
      ctx = c;
    },
    render,
    unmount() {
      container?.replaceChildren();
      container = null;
      ctx = null;
      last = null;
    },
  };
}

/** A dashed card naming the spec that replaces this stub. */
export function placeholder(text: string): HTMLElement {
  return h('div', { class: 'card placeholder', 'data-placeholder': 'true' }, text);
}

export function title(text: string, sub?: string): HTMLElement {
  return h('h1', { class: 'phase-title' }, text, sub ? h('span', { class: 'dim' }, ` · ${sub}`) : null);
}

/** A labelled number input whose value lives in the panel (changes call `onChange`, then the panel refreshes). */
export function numberField(label: string, value: number, onChange: (v: number) => void, testId: string): HTMLElement {
  const input = h('input', { type: 'number', min: '0', step: 'any', value: String(value), 'data-testid': testId });
  input.addEventListener('change', () => {
    const v = Number(input.value);
    if (Number.isFinite(v)) onChange(v);
  });
  return h('label', { class: 'field' }, `${label} `, input);
}

export function selectField(label: string, value: string, options: [string, string][], onChange: (v: string) => void, testId: string): HTMLElement {
  const select = h('select', { 'data-testid': testId }, ...options.map(([v, text]) => h('option', { value: v, selected: v === value }, text)));
  select.addEventListener('change', () => onChange(select.value));
  return h('label', { class: 'field' }, `${label} `, select);
}
