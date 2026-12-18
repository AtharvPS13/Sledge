import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPublicPreviewController } from './public-preview.ts';
import type { FestivalThemesIntent } from '../../packages/ui/src/contracts/themes.ts';

test('C10 filters all three sample categories and combined normalized keywords; reset restores all', () => {
  const controller = createPublicPreviewController();
  const ids = () => controller.results().map(card => card.id);
  const all = ['theme-books-paperbacks', 'theme-indie-makers', 'theme-handmade-craft'];
  assert.deepEqual(ids(), all);
  for (const [category, id] of [['books', all[0]], ['indie', all[1]], ['handmade', all[2]]] as const) {
    const view = controller.act({ type: 'filter-themes', category, query: '' });
    assert.equal(view.activeCategory, category);
    assert.equal(view.themes.length, 3); // denominator remains stable
    assert.deepEqual(ids(), [id]);
  }
  controller.act({ type: 'filter-themes', category: 'all', query: '  RISOGRAPH  ' });
  assert.deepEqual(ids(), [all[1]]);
  controller.act({ type: 'filter-themes', category: 'books', query: 'risograph' });
  assert.deepEqual(ids(), []);
  controller.act({ type: 'filter-themes', category: 'all', query: '  ' });
  assert.deepEqual(ids(), all);
  controller.act({ type: 'filter-themes', category: 'handmade', query: 'no match' });
  assert.deepEqual(ids(), []);
  const reset = controller.act({ type: 'reset-theme-filters' });
  assert.equal(reset.activeCategory, 'all');
  assert.equal(reset.searchQuery, '');
  assert.deepEqual(ids(), all);
});

test('only explicitly allowed public metadata leaves the controller; no admission or live state', t => {
  const request = t.mock.method(globalThis, 'fetch', () => { throw Error('Unexpected network request'); });
  const controller = createPublicPreviewController();
  const view = controller.view();
  assert.deepEqual(Object.keys(view).sort(), [
    'kind', 'postmarkDateLabel', 'safetyBannerVerb', 'safetyBannerText', 'activeCategory', 'searchQuery', 'themes',
  ].sort());
  for (const card of view.themes) {
    assert.deepEqual(Object.keys(card).sort(), [
      'id', 'category', 'title', 'subtitle', 'isPreviewOnly', 'joinable', 'previewBadgeLabel',
      'nonJoinableNote', 'postmarkDateLabel', 'suggestedGroupMin', 'suggestedGroupMax',
      'sampleTerms', 'sampleWishIdeas', 'templateActionLabel',
    ].sort());
    assert.deepEqual(Object.keys(card.sampleTerms).sort(), [
      'title', 'budgetInr', 'joinByIso', 'sendByIso', 'openAtIso', 'giftMode', 'settlementMode',
    ].sort());
    assert.equal(card.isPreviewOnly, true);
    assert.equal(card.joinable, false);
    assert.match(card.previewBadgeLabel, /Preview only · Not joinable/);
    assert.doesNotMatch(JSON.stringify(card), /https?:\/\/|[\w.+-]+@[\w.-]+\.[a-z]{2,}/i);
    assert.deepEqual(controller.act({ type: 'use-theme-for-private-room', themeId: card.id, category: card.category }), view);
  }
  assert.match(view.safetyBannerText, /never live or public rooms/);
  assert.deepEqual(controller.act({ type: 'retry-themes-load' }), view);
  assert.deepEqual(controller.act({ type: 'back-to-welcome' }), view);
  assert.equal(request.mock.callCount(), 0);
});

test('invalid intents do not poison the filter; caller mutations and instances stay isolated', () => {
  const controller = createPublicPreviewController();
  const view = controller.act({ type: 'filter-themes', category: 'books', query: '' });
  for (const intent of [
    { type: 'filter-themes', category: 'private', query: '' },
    { type: 'filter-themes', category: 'all', query: null },
    { type: 'join-room', roomId: 'not-a-theme' },
  ]) assert.deepEqual(controller.act(intent as FestivalThemesIntent), view);
  Reflect.set(view.themes[0], 'joinable', true);
  Reflect.set(view.themes[0].sampleTerms, 'title', 'corrupted');
  Reflect.set(view.themes[0].sampleWishIdeas, 0, 'corrupted');
  assert.equal(controller.view().themes[0].joinable, false);
  assert.notEqual(controller.results()[0].sampleTerms.title, 'corrupted');
  assert.notEqual(controller.results()[0].sampleWishIdeas[0], 'corrupted');
  assert.equal(createPublicPreviewController().view().activeCategory, 'all');
  assert.equal(createPublicPreviewController().results().length, 3);
});
