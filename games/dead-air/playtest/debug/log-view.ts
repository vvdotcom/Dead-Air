// The scrolling event log (Req 10.7): every entry with its numbers and sources; newest at the bottom.
import type { LogEntry, LogValue } from 'horror-kit';
import { h } from '../shell/dom.ts';

const LOG_LIMIT = 500;

function numbersText(numbers: Record<string, LogValue>): string {
  return Object.entries(numbers)
    .filter(([, v]) => v !== null && v !== '')
    .map(([k, v]) => `${k}=${String(v)}`)
    .join(' ');
}

export class LogView {
  readonly element: HTMLElement;
  private renderedSeq = 0;
  private stickToBottom = true;

  constructor() {
    this.element = h('div', { id: 'log', role: 'log' });
    this.element.addEventListener('scroll', () => {
      const box = this.element;
      this.stickToBottom = box.scrollTop + box.clientHeight >= box.scrollHeight - 4;
    });
  }

  clear(): void {
    this.element.replaceChildren();
    this.renderedSeq = 0;
  }

  render(log: readonly LogEntry[], srcText: (src: readonly string[]) => string): void {
    const last = log[log.length - 1]?.seq ?? 0;
    if (last < this.renderedSeq || (log[0]?.seq ?? 1) > this.renderedSeq + 1) this.clear();
    const start = log.findIndex((e) => e.seq > this.renderedSeq);
    if (start >= 0) {
      for (const e of log.slice(Math.max(start, log.length - LOG_LIMIT))) {
        const numbers = e.kind === 'input' || e.kind === 'info' || e.kind === 'transition' ? '' : numbersText(e.numbers);
        this.element.append(
          h(
            'div',
            { class: `entry ${e.kind}`, 'data-seq': e.seq },
            h('span', { class: 'kind' }, e.kind),
            h('span', { class: 'clock' }, e.clock ?? '--:--'),
            h('span', { class: 'text' }, e.text),
            numbers ? h('span', { class: 'nums' }, numbers) : null,
            e.src.length > 0 ? h('span', { class: 'src' }, srcText(e.src)) : null,
          ),
        );
      }
    }
    this.renderedSeq = last;
    while (this.element.childElementCount > LOG_LIMIT) this.element.firstElementChild?.remove();
    if (this.stickToBottom) this.element.scrollTop = this.element.scrollHeight;
  }
}
