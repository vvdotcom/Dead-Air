// The camcorder filter (spec camcorder-view, design 7): one Phaser 4 filter on the scene camera that finds each pixel's
// palette index, steps it through the light pools, maps it onto the mono ramp in live view when the B/W setting is on and darkens the scanline
// rows. The rules are the kit's (render/camcorder-ref.ts); this file only moves them to the GPU. No colour values here:
// they come from the theme through the colour table texture and the palette uniform.
import Phaser from 'phaser';
import { LIT_ONLY_FLOATS, POOL_FLOATS, type ColourTable, type View } from 'horror-kit';

export const FILTER_NODE = 'FilterCamcorder';

// GLSL ES 1.00 (as Phaser's own filters): uniform arrays are indexed by loop indices only, so the lookups by a
// computed palette index read the colour table texture. Row 0 of the table holds the colours.
const FRAGMENT = `
#pragma phaserTemplate(shaderName)
precision highp float;
#pragma phaserTemplate(fragmentHeader)
uniform sampler2D uMainSampler;
uniform sampler2D uTable;
uniform vec3 uPalette[32];
uniform float uPaletteCount;
uniform float uTableWidth;
uniform vec4 uPoolA[MAX_POOLS];
uniform vec4 uPoolB[MAX_POOLS];
uniform vec4 uPoolC[MAX_POOLS];
uniform float uPoolCount;
uniform vec4 uLitA[MAX_LIT];
uniform vec4 uLitB[MAX_LIT];
uniform vec4 uLitC[MAX_LIT];
uniform float uLitCount;
uniform float uLive;
uniform float uMono;
uniform float uBrownout;
uniform float uScanPeriod;
uniform float uTableRows;
uniform float uTableFlipY;
uniform float uRowLive;
uniform float uRowDark;
uniform float uFlipY;
uniform vec2 uScroll;
uniform vec2 uResolution;
varying vec2 outTexCoord;

vec4 tableAt(float row, float p) {
  float v = (row + 0.5) / uTableRows;
  return texture2D(uTable, vec2((p + 0.5) / uTableWidth, uTableFlipY > 0.5 ? 1.0 - v : v));
}

float lookupIndex(float row, float p) {
  return floor(tableAt(row, p).r * 255.0 + 0.5);
}

float poolDistance(vec4 a, vec4 b, vec2 q) {
  if (a.x < 0.5) return a.w - length(q - a.yz);
  if (a.x < 1.5) return min(min(q.x - a.y, a.y + a.w - q.x), min(q.y - a.z, a.z + b.x - q.y));
  vec2 d = q - a.yz;
  float dist = length(d);
  float diff = atan(d.y, d.x) - b.x;
  diff = atan(sin(diff), cos(diff));
  return min(a.w - dist, dist * (b.y - abs(diff)));
}

// The pool's clip rect (exploration D6): w < 0 means none; the edge is hard (no strip).
bool inClip(vec4 c, vec2 q) {
  if (c.z < 0.0) return true;
  return q.x >= c.x && q.x < c.x + c.z && q.y >= c.y && q.y < c.y + c.w;
}

// Lit-only patches (spec farmhouse-v2 D7, kit render/lit-only.ts): light falls on q when a rect or circle pool hits it,
// or, for a patch in the player's room (cone), when a cone covers q.x from its apex to its length, inside its clip's x.
bool revealed(vec2 q, float even, bool cone) {
  for (int i = 0; i < MAX_POOLS; i++) {
    if (float(i) >= uPoolCount) break;
    vec4 a = uPoolA[i];
    vec4 b = uPoolB[i];
    vec4 c = uPoolC[i];
    if (a.x > 1.5) {
      if (!cone) continue;
      if (c.z >= 0.0 && (q.x < c.x || q.x >= c.x + c.z)) continue;
      float ahead = (q.x - a.y) * (cos(b.x) >= 0.0 ? 1.0 : -1.0);
      if (ahead >= 0.0 && ahead <= a.w) return true;
      continue;
    }
    if (!inClip(c, q)) continue;
    float d = poolDistance(a, b, q);
    if (d >= 0.0 && (d >= b.w || even > 0.5)) return true;
  }
  return false;
}

float litOnly(float p, vec2 bg, float even) {
  for (int i = 0; i < MAX_LIT; i++) {
    if (float(i) >= uLitCount) break;
    vec4 r = uLitA[i];
    if (bg.x < r.x || bg.x >= r.x + r.z || bg.y < r.y || bg.y >= r.y + r.w) continue;
    vec4 c = uLitB[i];
    if (abs(p - c.x) > 0.5 && abs(p - c.y) > 0.5 && abs(p - c.z) > 0.5 && abs(p - c.w) > 0.5) continue;
    vec4 f = uLitC[i];
    return f.y > 0.5 || revealed(bg + 0.5, even, f.z > 0.5) ? p : f.x;
  }
  return p;
}

void main() {
  vec3 c = texture2D(uMainSampler, outTexCoord).rgb;
  float p = 0.0;
  float best = 1.0e9;
  for (int i = 0; i < 32; i++) {
    if (float(i) >= uPaletteCount) break;
    vec3 d = c - uPalette[i];
    float e = dot(d, d);
    if (e < best) { best = e; p = float(i); }
  }
  float y = uFlipY > 0.5 ? 1.0 - outTexCoord.y : outTexCoord.y;
  vec2 px = floor(vec2(outTexCoord.x, y) * uResolution);
  vec2 bg = px + uScroll;
  float even = mod(bg.x + bg.y, 2.0) < 0.5 ? 1.0 : 0.0;
  if (uLive > 0.5) p = litOnly(p, bg, even);
  // A dying battery browns the picture out for a moment (docs/UI_HAUNTING.md): every colour one step darker.
  if (uBrownout > 0.5) p = lookupIndex(uRowDark, p);
  for (int i = 0; i < MAX_POOLS; i++) {
    if (float(i) >= uPoolCount) break;
    vec4 a = uPoolA[i];
    vec4 b = uPoolB[i];
    if (!inClip(uPoolC[i], bg + 0.5)) continue;
    float d = poolDistance(a, b, bg + 0.5);
    if (d >= 0.0 && (d >= b.w || even > 0.5)) p = lookupIndex(b.z, p);
  }
  if (uLive > 0.5 && uMono > 0.5) p = lookupIndex(uRowLive, p);
  if (abs(mod(px.y, uScanPeriod) - (uScanPeriod - 1.0)) < 0.5) {
    p = lookupIndex(uRowDark, p);
    if (uLive > 0.5 && uMono > 0.5) p = lookupIndex(uRowLive, p);
  }
  gl_FragColor = vec4(tableAt(0.0, p).rgb, 1.0);
}
`;

/** The filter's controller: what the shader reads each frame. Change the fields; nothing is allocated per frame. */
export class CamcorderFilter extends Phaser.Filters.Controller {
  view: View = 'live';
  /** The B/W setting (camcorder.liveMono): 1 maps the live view onto the mono ramp, 0 keeps the palette colours. */
  mono = 0;
  /** 1 while a dying battery browns the picture out (0 otherwise: the picture is untouched). */
  brownout = 0;
  scanlinePeriod: number;
  scrollX = 0;
  scrollY = 0;
  /** 1 when outTexCoord.y runs bottom-up relative to scene rows (design §2, task 5 finding). */
  flipY: number;
  readonly pools: Float32Array;
  poolCount = 0;
  /** 1 when the colour table texture was uploaded flipped (set from its TextureSource). */
  tableFlipY = 1;
  readonly table: ColourTable;
  /** The palette padded to the shader's 32 entries (the theme has 16 to 32 colours; uPaletteCount says how many). */
  readonly palette32 = new Float32Array(32 * 3);
  readonly tableKey: string;
  /** The pools split into the shader's three vec4 arrays (A, B and C thirds of each POOL_FLOATS block). */
  readonly poolA: Float32Array;
  readonly poolB: Float32Array;
  readonly poolC: Float32Array;
  /** Lit-only patches (packed by kit packLitOnly) and their three vec4 arrays. */
  readonly litOnly: Float32Array;
  litCount = 0;
  readonly litA: Float32Array;
  readonly litB: Float32Array;
  readonly litC: Float32Array;

  constructor(camera: Phaser.Cameras.Scene2D.Camera, tableKey: string, table: ColourTable, maxPools: number, maxLit: number, scanlinePeriod: number, flipY: boolean) {
    super(camera, FILTER_NODE);
    this.tableKey = tableKey;
    this.table = table;
    this.palette32.set(table.palette.subarray(0, 32 * 3));
    this.scanlinePeriod = scanlinePeriod;
    this.flipY = flipY ? 1 : 0;
    this.pools = new Float32Array(maxPools * POOL_FLOATS);
    this.poolA = new Float32Array(maxPools * 4);
    this.poolB = new Float32Array(maxPools * 4);
    this.poolC = new Float32Array(maxPools * 4);
    this.litOnly = new Float32Array(maxLit * LIT_ONLY_FLOATS);
    this.litA = new Float32Array(maxLit * 4);
    this.litB = new Float32Array(maxLit * 4);
    this.litC = new Float32Array(maxLit * 4);
  }

  /** Copies litOnly (packed by kit packLitOnly) into the three uniform arrays. Call when the patches change. */
  syncLitOnly(count: number): void {
    this.litCount = count;
    const n = this.litA.length / 4;
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 4; k++) {
        this.litA[i * 4 + k] = this.litOnly[i * LIT_ONLY_FLOATS + k] ?? 0;
        this.litB[i * 4 + k] = this.litOnly[i * LIT_ONLY_FLOATS + 4 + k] ?? -1;
        this.litC[i * 4 + k] = this.litOnly[i * LIT_ONLY_FLOATS + 8 + k] ?? 0;
      }
    }
  }

  /** Copies `pools` (packed by kit packPools) into the three uniform arrays. Call when the pools change. */
  syncPools(count: number): void {
    this.poolCount = count;
    const n = this.poolA.length / 4;
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 4; k++) {
        this.poolA[i * 4 + k] = this.pools[i * POOL_FLOATS + k] ?? 0;
        this.poolB[i * 4 + k] = this.pools[i * POOL_FLOATS + 4 + k] ?? 0;
        this.poolC[i * 4 + k] = this.pools[i * POOL_FLOATS + 8 + k] ?? 0;
      }
    }
  }
}

type DrawingContext = Phaser.Renderer.WebGL.DrawingContext;
type TextureWrapper = Phaser.Renderer.WebGL.Wrappers.WebGLTextureWrapper;

function nodeClass(maxPools: number, maxLit: number): Function {
  const additions = [
    { name: `MAX_POOLS_${maxPools}`, additions: { fragmentHeader: `#define MAX_POOLS ${maxPools}` }, tags: ['camcorder'] },
    { name: `MAX_LIT_${maxLit}`, additions: { fragmentHeader: `#define MAX_LIT ${maxLit}` }, tags: ['camcorder'] },
  ];
  return class FilterCamcorder extends Phaser.Renderer.WebGL.RenderNodes.BaseFilterShader {
    private readonly resolution = new Float32Array(2);
    private readonly scroll = new Float32Array(2);

    constructor(manager: Phaser.Renderer.WebGL.RenderNodes.RenderNodeManager) {
      super(FILTER_NODE, manager, undefined, FRAGMENT, additions as Phaser.Types.Renderer.WebGL.ShaderAdditionConfig[]);
    }

    override setupTextures(controller: Phaser.Filters.Controller, textures: TextureWrapper[], _ctx: DrawingContext): void {
      const c = controller as CamcorderFilter;
      const frame = c.camera.scene.sys.textures.getFrame(c.tableKey);
      if (!frame?.glTexture) return;
      textures[1] = frame.glTexture;
      // Phaser uploads Uint8Array textures with UNPACK_FLIP_Y (TextureSource flipY, default true): data row 0 is at v = 1.
      c.tableFlipY = frame.source.flipY ? 1 : 0;
    }

    override setupUniforms(controller: Phaser.Filters.Controller, ctx: DrawingContext): void {
      const c = controller as CamcorderFilter;
      const pm = this.programManager;
      this.resolution[0] = ctx.width;
      this.resolution[1] = ctx.height;
      this.scroll[0] = c.scrollX;
      this.scroll[1] = c.scrollY;
      pm.setUniform('uTable', 1);
      pm.setUniform('uTableRows', c.table.rows);
      pm.setUniform('uTableFlipY', c.tableFlipY);
      pm.setUniform('uRowLive', c.table.row.live);
      pm.setUniform('uRowDark', c.table.row.DARK);
      pm.setUniform('uPalette[0]', c.palette32);
      pm.setUniform('uPaletteCount', c.table.width);
      pm.setUniform('uTableWidth', c.table.width);
      pm.setUniform('uPoolA[0]', c.poolA);
      pm.setUniform('uPoolB[0]', c.poolB);
      pm.setUniform('uPoolC[0]', c.poolC);
      pm.setUniform('uPoolCount', c.poolCount);
      pm.setUniform('uLitA[0]', c.litA);
      pm.setUniform('uLitB[0]', c.litB);
      pm.setUniform('uLitC[0]', c.litC);
      pm.setUniform('uLitCount', c.litCount);
      pm.setUniform('uLive', c.view === 'live' ? 1 : 0);
      pm.setUniform('uMono', c.mono);
      pm.setUniform('uBrownout', c.brownout);
      pm.setUniform('uScanPeriod', c.scanlinePeriod);
      pm.setUniform('uFlipY', c.flipY);
      pm.setUniform('uScroll', this.scroll);
      pm.setUniform('uResolution', this.resolution);
    }
  };
}

/** Registers the render node once per renderer (Phaser 4 Shader Guide: register in create, after the renderer boots). */
export function registerCamcorderFilter(scene: Phaser.Scene, maxPools: number, maxLit: number): void {
  const renderer = scene.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
  if (!renderer.renderNodes.hasNode(FILTER_NODE)) renderer.renderNodes.addNodeConstructor(FILTER_NODE, nodeClass(maxPools, maxLit));
}
