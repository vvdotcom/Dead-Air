// Plain DOM overlay for errors before or during Boot (load failures, bad manifests, no WebGL). One console.error per line.

const shown: string[] = [];

export function showBootError(lines: readonly string[]): void {
  const box = document.getElementById('boot-error');
  for (const line of lines) {
    shown.push(line);
    console.error(`NIGHT STRINGER: ${line}`);
  }
  if (box) {
    box.textContent = ['NIGHT STRINGER could not start.', '', ...shown].join('\n');
    box.hidden = false;
  }
}

export function bootErrors(): readonly string[] {
  return shown;
}

export function webglAvailable(): boolean {
  const canvas = document.createElement('canvas');
  return (canvas.getContext('webgl2') ?? canvas.getContext('webgl')) !== null;
}
