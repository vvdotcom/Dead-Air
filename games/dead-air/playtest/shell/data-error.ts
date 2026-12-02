// Shown instead of a run when data fails validation (Req 3.3).
import type { DataError } from 'horror-kit';
import { h } from './dom.ts';

export function renderDataErrors(container: HTMLElement, errors: readonly DataError[]): void {
  const byFile = new Map<string, DataError[]>();
  for (const e of errors) byFile.set(e.file, [...(byFile.get(e.file) ?? []), e]);
  container.replaceChildren(
    h(
      'div',
      { id: 'data-errors', class: 'card errors' },
      h('h2', {}, `Data errors: ${errors.length}. The run does not start until they are fixed.`),
      ...[...byFile].map(([file, list]) =>
        h(
          'div',
          { class: 'error-file' },
          h('h3', {}, file),
          h('ul', {}, ...list.map((e) => h('li', {}, h('code', {}, e.pointer), ' ', e.message))),
        ),
      ),
    ),
  );
}
