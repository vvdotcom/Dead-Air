// Formats a Preview's meter changes as a short cost label ("+10 min · battery -7.5", or "free").
import type { Delta, MeterId } from 'horror-kit';

const ORDER: (MeterId | 'clock')[] = ['clock', 'battery', 'tape', 'gas', 'nerve', 'noise', 'static', 'conscience', 'cash'];

function num(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  return `${rounded > 0 ? '+' : ''}${rounded}`;
}

export function formatGameSeconds(sec: number): string {
  if (sec % 60 === 0) return `${sec / 60} min`;
  if (sec < 60) return `${sec} s`;
  return `${Math.floor(sec / 60)} min ${sec % 60} s`;
}

export function costLabel(delta: Delta): string {
  const parts: string[] = [];
  for (const key of ORDER) {
    const v = delta[key];
    if (v === undefined || v === 0) continue;
    if (key === 'clock') parts.push(`+${formatGameSeconds(v)}`);
    else if (key === 'cash') parts.push(`cash ${v > 0 ? '+' : '-'}$${(Math.abs(v) / 100).toFixed(2)}`);
    else parts.push(`${key} ${num(v)}`);
  }
  return parts.length === 0 ? 'free' : parts.join(' · ');
}

export function dollars(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}
