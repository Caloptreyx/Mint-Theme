import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  offeredViews,
  parseServerListView,
  patchForServerListChoice,
  resolveServerListGroup,
  resolveServerListView,
  SERVER_LIST_CHOICES,
  serverListChoiceOf,
} from '../frontend/src/lib/serverListView.ts';
import { SERVER_CARD_STYLES } from '../frontend/src/lib/theme.ts';

describe('parseServerListView', () => {
  test('accepts list, grid and board, returns null for anything else', () => {
    assert.equal(parseServerListView('list'), 'list');
    assert.equal(parseServerListView('grid'), 'grid');
    assert.equal(parseServerListView('board'), 'board');
    for (const raw of [null, undefined, '', 'List', 'GRID', 'cards']) {
      assert.equal(parseServerListView(raw), null, String(raw));
    }
  });
});

describe('unified servers list layout picker', () => {
  test('exposes table and board followed by every server card style', () => {
    assert.deepEqual(SERVER_LIST_CHOICES, ['table', 'board', ...SERVER_CARD_STYLES]);
  });

  test('maps theme state to table when in list view, else the active card style', () => {
    assert.equal(serverListChoiceOf({ serverListView: 'list', serverCardStyle: 'default' }), 'table');
    assert.equal(serverListChoiceOf({ serverListView: 'list', serverCardStyle: 'banner' }), 'table');
    for (const style of SERVER_CARD_STYLES) {
      assert.equal(serverListChoiceOf({ serverListView: 'grid', serverCardStyle: style }), style);
    }
  });

  test('the board is a choice of its own, and picking it keeps the card style for Grid view and grouped servers', () => {
    assert.equal(serverListChoiceOf({ serverListView: 'board', serverCardStyle: 'banner' }), 'board');
    assert.deepEqual(patchForServerListChoice('board'), { serverListView: 'board' });
  });

  test('picking table sets list view while preserving serverCardStyle; picking a card style sets grid view and style', () => {
    assert.deepEqual(patchForServerListChoice('table'), { serverListView: 'list' });
    for (const style of SERVER_CARD_STYLES) {
      assert.deepEqual(patchForServerListChoice(style), { serverListView: 'grid', serverCardStyle: style });
    }
  });
});

describe('resolveServerListView', () => {
  test('outside preview, an explicit browser choice overrides the theme default', () => {
    assert.equal(resolveServerListView({ themeView: 'list', inPreview: false, storedView: null }), 'list');
    assert.equal(resolveServerListView({ themeView: 'grid', inPreview: false, storedView: null }), 'grid');
    assert.equal(resolveServerListView({ themeView: 'grid', inPreview: false, storedView: 'list' }), 'list');
    assert.equal(resolveServerListView({ themeView: 'list', inPreview: false, storedView: 'grid' }), 'grid');
  });

  test('inside preview, browser storage is ignored so themeView shows immediately unless temporarily overridden', () => {
    assert.equal(resolveServerListView({ themeView: 'grid', inPreview: true, storedView: 'list' }), 'grid');
    assert.equal(resolveServerListView({ themeView: 'list', inPreview: true, storedView: 'grid' }), 'list');
    // manual toggle inside the iframe overrides until cleared by a theme layout/style change
    assert.equal(
      resolveServerListView({
        themeView: 'grid',
        inPreview: true,
        storedView: 'grid',
        iframeOverride: 'list',
      }),
      'list',
    );
    assert.equal(
      resolveServerListView({
        themeView: 'list',
        inPreview: true,
        storedView: 'list',
        iframeOverride: 'grid',
      }),
      'grid',
    );
  });

  test('the board is offered only where it is the theme default; a stored board falls back elsewhere', () => {
    assert.deepEqual(offeredViews('list'), ['list', 'grid']);
    assert.deepEqual(offeredViews('grid'), ['list', 'grid']);
    assert.deepEqual(offeredViews('board'), ['list', 'grid', 'board']);
    assert.equal(resolveServerListView({ themeView: 'grid', inPreview: false, storedView: 'board' }), 'grid');
    assert.equal(resolveServerListView({ themeView: 'list', inPreview: false, storedView: 'board' }), 'list');
    assert.equal(resolveServerListView({ themeView: 'board', inPreview: false, storedView: null }), 'board');
    assert.equal(resolveServerListView({ themeView: 'board', inPreview: false, storedView: 'list' }), 'list');
  });
});

describe('resolveServerListGroup', () => {
  test("the site's grouping applies until the user picks one, 'none' included", () => {
    assert.equal(resolveServerListGroup({ themeGroup: 'node', inPreview: false, storedGroup: null }), 'node');
    assert.equal(resolveServerListGroup({ themeGroup: 'node', inPreview: false, storedGroup: 'game' }), 'game');
    assert.equal(resolveServerListGroup({ themeGroup: 'node', inPreview: false, storedGroup: 'none' }), 'none');
  });

  test("the preview shows the theme's, or what was picked inside it", () => {
    assert.equal(resolveServerListGroup({ themeGroup: 'node', inPreview: true, storedGroup: 'game' }), 'node');
    const picked = { themeGroup: 'node', inPreview: true, storedGroup: null, iframeOverride: 'none' } as const;
    assert.equal(resolveServerListGroup(picked), 'none');
  });
});
