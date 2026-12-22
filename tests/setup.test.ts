// The setup guide: the backend's answer, when the editor asks for it and opens by itself, and how a look goes over
// the draft.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { PRESETS, presetMatchesTheme } from '../frontend/src/lib/presets.ts';
import { asksForSetup, lookStart, opensSetup, readSetupStatus, setupLook } from '../frontend/src/lib/setup.ts';
import { DEFAULT_THEME, presetLook } from '../frontend/src/lib/theme.ts';

describe('readSetupStatus', () => {
  test('reads the answer and refuses anything else', () => {
    assert.deepEqual(readSetupStatus({ saved: false, first_version: null }), { saved: false, firstVersion: null });
    assert.deepEqual(readSetupStatus({ saved: true, first_version: '2.5.2' }), { saved: true, firstVersion: '2.5.2' });
    assert.deepEqual(readSetupStatus({ saved: true }), { saved: true, firstVersion: null });
    for (const odd of [null, undefined, '', '<html>', {}, { saved: 'no' }]) assert.equal(readSetupStatus(odd), null);
  });
});

describe('opening by itself', () => {
  const fresh = { loaded: true, version: '', canSave: true, done: false, byLink: false };

  test('asks only for an admin who may save, has not done it, with no theme stored and no link', () => {
    assert.equal(asksForSetup(fresh), true);
    assert.equal(asksForSetup({ ...fresh, loaded: false }), false);
    assert.equal(asksForSetup({ ...fresh, version: 'abc' }), false);
    assert.equal(asksForSetup({ ...fresh, canSave: false }), false);
    assert.equal(asksForSetup({ ...fresh, done: true }), false);
    assert.equal(asksForSetup({ ...fresh, done: undefined }), false, "the user's settings have not loaded");
    assert.equal(asksForSetup({ ...fresh, byLink: true }), false);
  });

  test('opens only on a site that never saved a theme, and not over what the admin started', () => {
    assert.equal(opensSetup({ saved: false, firstVersion: null }, false), true);
    assert.equal(opensSetup({ saved: false, firstVersion: null }, true), false);
    assert.equal(opensSetup({ saved: true, firstVersion: null }, false), false, 'reset to the built-in look');
    assert.equal(opensSetup(null, false), false, 'the request failed');
  });
});

describe('setupLook', () => {
  const look = (name: string) => presetLook(PRESETS.find((preset) => preset.name === name)?.theme, false);

  test('a colours only look after a full style one leaves none of its style behind', () => {
    const start = { ...DEFAULT_THEME, radius: 9, logoHeight: 40 };
    const styled = { ...start, ...setupLook(start, look('Contrast')) };
    assert.notEqual(styled.radius, 9);
    const back = { ...styled, ...setupLook(start, look('Midnight')) };
    assert.deepEqual(back, { ...start, ...look('Midnight') });
    assert.ok(presetMatchesTheme(look('Midnight'), back));
  });

  test('the layout and everything no preset sets stay as the draft has them', () => {
    const start = DEFAULT_THEME;
    const moved = { ...start, sidebarLayout: 'slim', density: 'compact', loginLogo: '/logo.svg' } as const;
    const patch = setupLook(start, look('Daylight'));
    const after = { ...moved, ...patch };
    assert.equal(after.sidebarLayout, 'slim');
    assert.equal(after.density, 'compact');
    assert.equal(after.loginLogo, '/logo.svg');
  });

  test('looks keep going over the first draft, undo included, until the draft gets its style elsewhere', () => {
    const start = { ...DEFAULT_THEME, radius: 9 };
    const styled = { ...start, ...setupLook(start, look('Contrast')) };
    assert.equal(lookStart(start, start), start);
    assert.equal(lookStart(start, styled), start);
    assert.equal(lookStart(start, { ...styled, sidebarLayout: 'slim', loginLogo: '/logo.svg' }), start);
    const loaded = { ...styled, radius: 3 };
    assert.equal(lookStart(start, loaded), loaded);
  });
});
