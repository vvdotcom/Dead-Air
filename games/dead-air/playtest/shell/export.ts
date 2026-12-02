// "Export run log" (Req 10.8, 11.5): downloads seed, data hash, inputs, snapshots and the full log as JSON.
import type { RunFile } from 'horror-kit';

export function exportFileName(file: RunFile): string {
  return `deadair-playtest-seed${file.seed}-n${file.snapshots.at(-1)?.night ?? 1}.json`;
}

export function downloadRunFile(file: RunFile): void {
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = exportFileName(file);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
