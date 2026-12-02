// TapeFxView (camcorder-view design 8): the fx-static overlay and the fx-tracking band over the scene and under the
// OSD. The kit's tapeFx decides opacity, visibility and the band position; this only sets sprite fields per frame.
// These overlays are the only soft (partial alpha) layer (art-rules).
import type Phaser from 'phaser';
import { newTapeFx, sheetOf, tapeFx, type CamcorderConfig, type SpriteManifest, type TapeFx, type TapeFxConfig, type View } from 'horror-kit';

export class TapeFxView {
  private readonly cfg: TapeFxConfig;
  private readonly reduceFlashing: boolean;
  private readonly enabled: boolean;
  private readonly staticSprite: Phaser.GameObjects.Sprite;
  private readonly band: Phaser.GameObjects.Sprite;
  private readonly bandHeight: number;
  private readonly screenHeight: number;
  private readonly fx: TapeFx = newTapeFx();
  private t = 0;
  private burstLeft = 0;

  constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Layer, sprites: SpriteManifest, tape: CamcorderConfig['tape'], reduceFlashing: boolean, enabled: boolean) {
    this.enabled = enabled;
    this.cfg = {
      trackingPxPerSecond: tape.tracking.pxPerSecond,
      trackingAlpha: tape.tracking.alpha,
      staticAlphaByLevel: tape.static.alphaByLevel,
      burstAlpha: tape.burst.alpha,
      burstSeconds: tape.burst.seconds,
    };
    this.reduceFlashing = reduceFlashing;
    const { width, height } = scene.scale;
    this.screenHeight = height;
    // Whole-number scales: 1280 / 320 = 4 for the static, 1280 / 640 = 2 for the band (anims.json frame sizes).
    const st = sheetOf(sprites, tape.static.sheet);
    this.staticSprite = scene.add.sprite(0, 0, st.key).setOrigin(0, 0).setScale(Math.round(width / st.frameWidth)).play(tape.static.anim);
    const tr = sheetOf(sprites, tape.tracking.sheet);
    const bandScale = Math.round(width / tr.frameWidth);
    this.bandHeight = tr.frameHeight * bandScale;
    this.band = scene.add.sprite(0, 0, tr.key).setOrigin(0, 0).setScale(bandScale).play(tape.tracking.anim);
    this.staticSprite.setVisible(false);
    this.band.setVisible(false);
    layer.add([this.staticSprite, this.band]);
  }

  burst(): void {
    this.burstLeft = this.cfg.burstSeconds;
  }

  state(): Readonly<TapeFx> {
    return this.fx;
  }

  /** Per frame. Allocates nothing. */
  update(dt: number, view: View, level: number): void {
    this.t += dt;
    this.burstLeft = Math.max(0, this.burstLeft - dt);
    const fx = tapeFx(this.t, view, level, this.burstLeft, this.reduceFlashing, this.bandHeight, this.screenHeight, this.cfg, this.fx);
    this.staticSprite.setVisible(this.enabled && fx.staticAlpha > 0);
    this.staticSprite.alpha = fx.staticAlpha;
    this.band.setVisible(this.enabled && fx.trackingVisible);
    this.band.alpha = this.cfg.trackingAlpha;
    this.band.y = fx.trackingY;
  }

  destroy(): void {
    this.staticSprite.destroy();
    this.band.destroy();
  }
}
