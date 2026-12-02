import { describe, expect, it } from 'vitest';
import { offer } from '../economy/offers.ts';
import { entity, film, millObjects, tapeCfg, tapeData } from '../__fixtures__/tape.ts';
import { newDeck } from './deck.ts';
import { burn, editedPos, editsOf, isSold, markSold, rawIndex, timeline, trim, undoTrim, visibleSeen } from './edit.ts';
import { entitiesOf, exposureOf, saleView } from './exposure.ts';
import { clipForSale, tapeOffers } from './price.ts';
import type { TapeDeck } from './types.ts';

const shade = entity('shade-1', 'shade', [120, 110, 10, 20]);
const NEAR = [90, 90, 60, 60] as const;
const FAR = [360, 160, 80, 80] as const;

/** 1 min of the crate with the shade facing the lens, then 1 min of the wheel: 1,200 samples. */
function twoMinutes(): { deck: TapeDeck; id: string } {
  const deck = newDeck();
  const clip = film(deck, [
    { seconds: 60, viewfinder: NEAR, objects: [...millObjects, shade] },
    { seconds: 60, viewfinder: FAR },
  ]);
  return { deck, id: clip.id };
}

const early = { clockSec: 0, priceMultiplierTonight: 1, live: false };

describe('trim, undo, burn (Req 5.3)', () => {
  it('hides an entity in the edited view and leaves the samples unchanged', () => {
    const { deck, id } = twoMinutes();
    const before = JSON.stringify(deck.clips[0]);
    expect(trim(deck, id, { hide: ['shade'] })).toBeNull();
    expect(JSON.stringify(deck.clips[0])).toBe(before);
    const clip = deck.clips[0]!;
    expect(saleView(clip, editsOf(deck, id), tapeCfg)).toEqual({ category: 'entity-trimmed', minutes: 2, entityId: 'shade', exposure: 0 });
    expect(visibleSeen(clip.spans[0]!, new Set(['shade'])).map((s) => s.of)).toEqual(['crate']);
  });

  it('cuts raw ranges and maps edited positions', () => {
    const { deck, id } = twoMinutes();
    expect(trim(deck, id, { cut: [100, 300] })).toBeNull();
    expect(trim(deck, id, { cut: [1100, 5000] })).toBeNull();
    expect(editsOf(deck, id)).toEqual([{ cut: [100, 300] }, { cut: [1100, 1200] }]);
    const tl = timeline(deck.clips[0]!, editsOf(deck, id));
    expect(tl).toEqual({ ranges: [[0, 100], [300, 1100]], length: 900 });
    expect(rawIndex(tl, 99)).toBe(99);
    expect(rawIndex(tl, 100)).toBe(300);
    expect(rawIndex(tl, 900)).toBe(-1);
    expect(rawIndex(tl, -1)).toBe(-1);
    expect(editedPos(tl, 300)).toBe(100);
    expect(editedPos(tl, 200)).toBe(-1);
    const view = saleView(deck.clips[0]!, editsOf(deck, id), tapeCfg);
    expect(view).toMatchObject({ category: 'entity-kept', minutes: 1.5 });
    // 400 of the shade's 600 samples survive the cut.
    expect(view.exposure).toBeCloseTo(400 / 600, 8);
  });

  it('refuses empty cuts and hides of things not in the clip', () => {
    const { deck, id } = twoMinutes();
    expect(trim(deck, id, { cut: [300, 300] })).toBe('the cut is empty');
    expect(trim(deck, id, { cut: [2000, 3000] })).toBe('the cut is empty');
    expect(trim(deck, id, { hide: [] })).toBe('nothing to hide');
    expect(trim(deck, id, { hide: ['lurker'] })).toBe(`"lurker" is not in ${id}`);
    expect(trim(deck, 'tape-99', { hide: ['shade'] })).toBe('no tape clip "tape-99"');
    expect(deck.edits).toEqual({});
  });

  it('undoes the last trim', () => {
    const { deck, id } = twoMinutes();
    trim(deck, id, { cut: [0, 600] });
    trim(deck, id, { hide: ['shade'] });
    expect(undoTrim(deck, id)).toBeNull();
    expect(editsOf(deck, id)).toEqual([{ cut: [0, 600] }]);
    expect(undoTrim(deck, id)).toBeNull();
    expect(deck.edits).toEqual({});
    expect(undoTrim(deck, id)).toBe(`${id} has no trim to undo`);
  });

  it('burns the clip with its edits and marks', () => {
    const { deck, id } = twoMinutes();
    trim(deck, id, { cut: [0, 10] });
    deck.marks.push({ clipId: id, stepId: 'mill-1', sample: 5 });
    deck.found.push('mill-1');
    expect(burn(deck, id)).toBeNull();
    expect(deck.clips).toEqual([]);
    expect(deck.edits).toEqual({});
    expect(deck.marks).toEqual([]);
    expect(deck.found).toEqual(['mill-1']);
    expect(burn(deck, id)).toBe(`no tape clip "${id}"`);
  });
});

describe('sold clips (Req 5.4)', () => {
  it('refuse trims, undo and burn', () => {
    const { deck, id } = twoMinutes();
    trim(deck, id, { cut: [0, 10] });
    expect(markSold(deck, id)).toBeNull();
    expect(markSold(deck, id)).toBeNull();
    expect(deck.sold).toEqual([id]);
    expect(isSold(deck, id)).toBe(true);
    const reason = `${id} was sold: the buyer has a copy`;
    expect(trim(deck, id, { hide: ['shade'] })).toBe(reason);
    expect(undoTrim(deck, id)).toBe(reason);
    expect(burn(deck, id)).toBe(reason);
    expect(markSold(deck, 'tape-99')).toBe('no tape clip "tape-99"');
  });
});

describe('exposure (Req 3.1, design D1)', () => {
  it('is exposurePerEntityMinute per minute an entity faces the lens', () => {
    const { deck, id } = twoMinutes();
    expect(exposureOf(deck.clips[0]!, [], tapeCfg)).toBe(1);
  });

  it('counts an entity once per sample, however many of its objects are in frame', () => {
    const deck = newDeck();
    const twin = entity('shade-2', 'shade', [130, 110, 10, 20]);
    const clip = film(deck, [{ seconds: 60, viewfinder: NEAR, objects: [shade, twin] }]);
    expect(exposureOf(clip, [], tapeCfg)).toBe(1);
  });

  it('adds up different entities', () => {
    const deck = newDeck();
    const other = entity('lurker-1', 'lurker', [100, 100, 10, 10]);
    const clip = film(deck, [{ seconds: 30, viewfinder: NEAR, objects: [shade, other] }]);
    expect(exposureOf(clip, [], tapeCfg)).toBe(1);
    expect(exposureOf(clip, [{ hide: ['lurker'] }], tapeCfg)).toBe(0.5);
  });

  it('is 0 for an entity seen but not facing the lens', () => {
    const deck = newDeck();
    const clip = film(deck, [{ seconds: 60, viewfinder: NEAR, objects: [entity('s', 'shade', [120, 110, 10, 20], false)] }]);
    expect(saleView(clip, [], tapeCfg)).toEqual({ category: 'entity-kept', minutes: 1, entityId: 'shade', exposure: 0 });
  });
});

describe('sale view (design D8)', () => {
  it('is ordinary without entities and keeps main and banish kinds', () => {
    const deck = newDeck();
    const plain = film(deck, [{ seconds: 30, viewfinder: FAR }]);
    expect(saleView(plain, [], tapeCfg)).toEqual({ category: 'ordinary', minutes: 0.5, entityId: null, exposure: 0 });
    const main = film(deck, [{ seconds: 45, viewfinder: NEAR, objects: [shade] }], { kind: 'main' });
    expect(saleView(main, [], tapeCfg)).toEqual({ category: 'main', minutes: 0.75, entityId: 'shade', exposure: 0 });
  });

  it('lists raw and visible entities', () => {
    const { deck, id } = twoMinutes();
    expect(entitiesOf(deck.clips[0]!, [{ cut: [0, 600] }])).toEqual({ raw: ['shade'], visible: [] });
  });
});

describe('tapeOffers (Req 5.5)', () => {
  it('prices the edited view with the economy offer, per buyer', () => {
    const { deck, id } = twoMinutes();
    const offers = tapeOffers(deck, id, tapeData, early);
    const sale = clipForSale(deck.clips[0]!, [], tapeData);
    expect(sale).toMatchObject({ id, category: 'entity-kept', minutes: 2, exposure: 1, entityId: 'shade', cassetteId: 'cassette-1', tapeId: id });
    expect(offers).toEqual(tapeData.economy.buyers.map((b) => ({ buyerId: b.id, offer: offer(sale, b, early, tapeData) })));
    // The Paper: 2 min × $50; Static (4 × 2 + 1 exposure × 2) × 1.
    expect(offers?.[0]?.offer).toMatchObject({ ok: true, cents: 10000, staticAdded: 10 });
    // The Wire: 2 min × $100; Static (8 + 2) × 2.
    expect(offers?.[1]?.offer).toMatchObject({ ok: true, cents: 20000, staticAdded: 20 });
  });

  it('follows the trims, the no-offer reasons and the clock price drop', () => {
    const { deck, id } = twoMinutes();
    trim(deck, id, { hide: ['shade'] });
    const trimmed = tapeOffers(deck, id, tapeData, early);
    expect(trimmed?.[0]?.offer).toMatchObject({ ok: true, cents: 4000, staticAdded: 0 });
    expect(trimmed?.[1]?.offer).toMatchObject({ ok: false, reason: 'category' });
    // 05:00 is one full hour after 04:00: the Paper pays 0.75.
    const late = tapeOffers(deck, id, tapeData, { ...early, clockSec: 6 * 3600 });
    expect(late?.[0]?.offer).toMatchObject({ ok: true, cents: 3000 });
    expect(tapeOffers(deck, 'tape-99', tapeData, early)).toBeNull();
  });
});
