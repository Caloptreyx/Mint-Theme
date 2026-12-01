// The theme editor's close button goes back to the page it was opened from (lib/editorReturn.ts).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { previousPath } from '../frontend/src/lib/editorReturn.ts';

describe('previousPath', () => {
  test('the newest page that is not the editor, search included', () => {
    assert.equal(previousPath(['/', '/admin/users?page=2', '/admin/mint'], '/admin/mint'), '/admin/users?page=2');
  });

  test("core's extension configure page is the editor too", () => {
    const configure = '/admin/extensions/dev.caloptreyx.mint';
    assert.equal(previousPath(['/admin/extensions', configure], configure), '/admin/extensions');
  });

  test('opened directly (only the editor visited) gives null, so the editor falls back', () => {
    assert.equal(previousPath(['/admin/mint'], '/admin/mint'), null);
    assert.equal(previousPath([], '/admin/mint'), null);
  });
});
