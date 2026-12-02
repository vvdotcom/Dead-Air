// The Standoff scene's card row (spec standoff, Req 8.6): YOUR ACTIONS, the actions per round with a slot for each
// card played, ENTER - END ROUND, and one card per hand card (key tab, label, cost, effect lines, state). The texts are
// the kit's (cardText), the same as the playtest panel's.
import type Phaser from 'phaser';
import { cardText, fill, type Card, type CardText, type OpenStandoff, type StandoffEnv, type StandoffWords, type Wallet } from 'horror-kit';
import { alignRight, type StandoffUi } from './standoff-ui.ts';

type Text = Phaser.GameObjects.BitmapText;

interface CardView {
  key: Text;
  label: Text;
  cost: Text;
  effect: Text[];
  state: Text;
}

const EFFECT_LINES = 3;

export class StandoffCards {
  private readonly ui: StandoffUi;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly header: Text;
  private readonly perRound: Text;
  private readonly endRound: Text;
  private readonly views: CardView[] = [];
  /** What each card shows (for the hook), in hand order. */
  shown: (CardText & { action: string; item: string | null })[] = [];

  constructor(ui: StandoffUi, words: StandoffWords, maxCards: number) {
    this.ui = ui;
    const c = ui.layout.cards;
    this.g = ui.scene.add.graphics();
    ui.layer.add(this.g);
    this.header = ui.text('small', 'dim', c.first[0], c.header).setText(words.actions);
    this.perRound = ui.text('small', 'dim', c.perRound, c.header);
    this.endRound = ui.text('small', 'dim', 0, c.header).setText(words.endRound);
    alignRight(this.endRound, c.row[2] - c.first[0]);
    for (let i = 0; i < maxCards; i++) {
      this.views.push({
        key: ui.text('small', 'line'),
        label: ui.text('big', 'line'),
        cost: ui.text('small', 'dim'),
        effect: Array.from({ length: EFFECT_LINES }, () => ui.text('small', 'line')),
        state: ui.text('small', 'dangerText'),
      });
    }
  }

  /** Card i's rectangle on screen (for the mouse). */
  rect(i: number): [number, number, number, number] {
    const c = this.ui.layout.cards;
    return [c.first[0] + i * c.step, c.first[1], c.size[0], c.size[1]];
  }

  /** The action of the card under a screen point, or null (Req 8.7: a click plays the card). */
  actionAt(x: number, y: number): string | null {
    for (let i = 0; i < this.shown.length; i++) {
      const [rx, ry, rw, rh] = this.rect(i);
      if (x >= rx && x < rx + rw && y >= ry && y < ry + rh) return this.shown[i]?.action ?? null;
    }
    return null;
  }

  draw(hand: readonly Card[], s: OpenStandoff, env: StandoffEnv, w: Wallet, words: StandoffWords, itemName: (id: string) => string): void {
    // With no cards (the standoff is over) the round's controls go too.
    this.endRound.setVisible(hand.length > 0);
    this.perRound.setVisible(hand.length > 0);
    const { ui } = this;
    const c = ui.layout.cards;
    const g = this.g;
    g.clear();
    const [rx, ry, rw, rh] = c.row;
    g.fillStyle(ui.colour('background'), 1).fillRect(rx, ry, rw, rh);
    g.fillStyle(ui.colour('divider'), 1).fillRect(rx, ry, rw, 1);
    this.perRound.setText(fill(words.perRound, { n: env.rules.actionsPerRound }));
    for (let i = 0; i < (hand.length > 0 ? env.rules.actionsPerRound : 0); i++) {
      const x = c.slots.at[0] + i * c.slots.step;
      g.fillStyle(ui.colour(i < s.played.length ? 'danger' : 'card'), 1).fillRect(x, c.slots.at[1], c.slots.size, c.slots.size);
    }
    this.shown = [];
    this.views.forEach((v, i) => {
      const card = hand[i];
      const all = [v.key, v.label, v.cost, ...v.effect, v.state];
      if (!card) {
        for (const t of all) t.setVisible(false);
        return;
      }
      for (const t of all) t.setVisible(true);
      const t = cardText(card, s, env, w, words, itemName);
      this.shown.push({ ...t, action: card.action.id, item: card.item });
      const [x, y, cw, ch] = this.rect(i);
      const played = s.played.includes(card.action.id);
      const off = t.dim || card.plan.refused !== null;
      g.fillStyle(ui.colour('card'), 1).fillRect(x, y, cw, ch);
      g.fillStyle(ui.colour(played ? 'danger' : 'divider'), 1).fillRect(x, y, c.tab[0], c.tab[1]);
      g.fillStyle(ui.colour('divider'), 1).fillRect(x + c.pad, y + c.rule, cw - 2 * c.pad, 1);
      v.key.setText(t.key).setPosition(x + c.pad, y + c.pad);
      const label = card.items.length > 1 ? `${t.label} <>` : t.label;
      v.label.setText(label).setPosition(x + c.pad, y + c.label).setTint(ui.colour(off ? 'dim' : 'line'));
      v.cost.setText(t.cost).setPosition(x + c.pad, y + c.cost);
      v.effect.forEach((e, k) => e.setText(t.effect[k] ?? '').setPosition(x + c.pad, y + c.effect + k * c.effectStep).setTint(ui.colour(off ? 'dim' : 'line')));
      v.state.setText((t.state ?? '').toUpperCase()).setPosition(x + c.pad, y + c.state);
    });
  }

  destroy(): void {
    this.g.destroy();
    for (const t of [this.header, this.perRound, this.endRound]) t.destroy();
    for (const v of this.views) for (const t of [v.key, v.label, v.cost, ...v.effect, v.state]) t.destroy();
  }
}
