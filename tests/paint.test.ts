// What lib/apply.ts decides before painting: the scheme the boot paint assumes, when a first visit hides the page,
// and when the user's pick is left out.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { normalizeTheme } from '../frontend/src/lib/normalize.ts';
import { needsPendingGuard, pickKey, schemeFor } from '../frontend/src/lib/paint.ts';

describe('schemeFor', () => {
  test("follows Mantine's stored choice, the OS only for auto", () => {
    const light = () => true;
    const dark = () => false;
    assert.equal(schemeFor('light', dark), 'light');
    assert.equal(schemeFor('dark', light), 'dark');
    assert.equal(schemeFor('auto', light), 'light');
    assert.equal(schemeFor('auto', dark), 'dark');
  });

  test("nothing stored or something unknown is core's default, dark, without asking the OS", () => {
    const never = () => assert.fail('the OS scheme is only asked for auto');
    assert.equal(schemeFor(null, never), 'dark');
    assert.equal(schemeFor('sepia', never), 'dark');
  });
});

describe('needsPendingGuard', () => {
  test('only a first visit without a local theme waits for the fetch', () => {
    assert.equal(needsPendingGuard(null, null), true);
    assert.equal(needsPendingGuard(null, normalizeTheme({})), false);
    // a cached theme, even an unreadable one, already shows a look
    assert.equal(needsPendingGuard('{}', null), false);
    assert.equal(needsPendingGuard('not json', null), false);
  });
});

describe('pickKey', () => {
  test("the user's pick counts while signed in and no page holds the site theme", () => {
    assert.equal(
      pickKey(false, 0, () => 'ocean'),
      'ocean',
    );
  });

  test('signed out or held, the pick is not even read', () => {
    const never = () => assert.fail('the pick is not read');
    assert.equal(pickKey(true, 0, never), '');
    assert.equal(pickKey(false, 2, never), '');
  });
});
