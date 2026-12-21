// 'What's new': its entries point at real settings, who gets the card, and the setting links.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { settingFor, SETTINGS } from '../frontend/src/lib/editorSearch.ts';
import { DEFAULT_THEME } from '../frontend/src/lib/theme.ts';
import {
  compareVersions,
  parseSettingHash,
  settingLink,
  SETUP_TARGET,
  WHATS_NEW,
  WHATS_NEW_VERSION,
  whatsNewState,
} from '../frontend/src/lib/whatsNew.ts';

const cargo = readFileSync(new URL('../backend/Cargo.toml', import.meta.url), 'utf8');
const crateVersion = /^version = "([^"]+)"/m.exec(cargo)?.[1] ?? '';
const groups = WHATS_NEW.flatMap((entry) => entry.groups);
const items = groups.flatMap((group) => group.items);

describe('entries', () => {
  test('versions run newest first and none is newer than the crate', () => {
    for (const versions of [WHATS_NEW.map((e) => e.version), ...WHATS_NEW.map((e) => e.groups.map((g) => g.version))]) {
      for (let i = 1; i < versions.length; i++) {
        assert.ok(compareVersions(versions[i - 1], versions[i]) > 0, `${versions[i - 1]} before ${versions[i]}`);
      }
      for (const version of versions) assert.ok(compareVersions(version, crateVersion) <= 0, version);
    }
  });

  test('ids are unique', () => {
    assert.equal(new Set(items.map((item) => item.id)).size, items.length);
  });

  test('every item opens exactly one setting, or the setup guide', () => {
    for (const { id, opens } of items) {
      if (opens === SETUP_TARGET) continue;
      if (opens in DEFAULT_THEME) {
        // a field no setting lists at all fails tests/editorSearch.test.ts
        const holding = SETTINGS.filter(({ fields }) => fields?.some((field) => field === opens));
        assert.ok(holding.length <= 1, id);
        assert.equal(settingFor(opens), holding[0], id);
      } else {
        assert.equal(SETTINGS.filter(({ label }) => label === opens).length, 1, id);
        assert.equal(settingFor(opens)?.label, opens, id);
      }
    }
    assert.ok(!(SETUP_TARGET in DEFAULT_THEME));
    assert.equal(settingFor(SETUP_TARGET), undefined);
  });
});

test('compareVersions compares numbers, not text', () => {
  assert.ok(compareVersions('2.10.0', '2.9.9') > 0);
  assert.ok(compareVersions('2.5.1', '2.5.2') < 0);
  assert.equal(compareVersions('2.5.2', '2.5.2'), 0);
  assert.ok(compareVersions('', '0.0.1') < 0);
  assert.ok(compareVersions('nonsense', '2.5.2') < 0);
});

describe('whatsNewState', () => {
  const upgraded = { saved: true, firstVersion: null };
  const admin = { permitted: true, preview: false, seen: '', status: upgraded };

  test('an admin of an upgraded site gets it once per version', () => {
    assert.equal(whatsNewState(admin), 'show');
    assert.equal(whatsNewState({ ...admin, seen: '2.5.0' }), 'show');
    assert.equal(whatsNewState({ ...admin, seen: WHATS_NEW_VERSION }), 'none');
    assert.equal(whatsNewState({ ...admin, seen: '99.0.0' }), 'none', 'a downgraded Mint');
  });

  test('asks the backend only for an eligible admin who has not seen it', () => {
    assert.equal(whatsNewState({ ...admin, status: undefined }), 'ask');
    assert.equal(whatsNewState({ ...admin, status: undefined, seen: WHATS_NEW_VERSION }), 'none');
    assert.equal(whatsNewState({ ...admin, status: undefined, seen: undefined }), 'none', 'settings not loaded');
    assert.equal(whatsNewState({ ...admin, status: undefined, permitted: false }), 'none');
    assert.equal(whatsNewState({ ...admin, status: undefined, preview: true }), 'none');
  });

  test('never without the permission or in the preview frame', () => {
    assert.equal(whatsNewState({ ...admin, permitted: false }), 'none');
    assert.equal(whatsNewState({ ...admin, preview: true }), 'none');
  });

  test('never on a new site, or after a failed request', () => {
    assert.equal(whatsNewState({ ...admin, status: { saved: false, firstVersion: null } }), 'none');
    assert.equal(whatsNewState({ ...admin, status: { saved: true, firstVersion: WHATS_NEW_VERSION } }), 'none');
    assert.equal(whatsNewState({ ...admin, status: { saved: true, firstVersion: '99.0.0' } }), 'none');
    assert.equal(whatsNewState({ ...admin, status: { saved: true, firstVersion: '2.5.1' } }), 'show');
    assert.equal(whatsNewState({ ...admin, status: null }), 'none');
  });
});

describe('setting links', () => {
  test('a link parses back to its target', () => {
    for (const { opens } of items) {
      assert.equal(parseSettingHash(new URL(settingLink(opens), 'https://panel.example').hash), opens);
    }
  });

  test('other hashes are not setting links, a broken one names nothing', () => {
    for (const hash of ['', '#', '#mint-share=mint1.abc', '#mint-settings', 'mint-setting=font']) {
      assert.equal(parseSettingHash(hash), null, hash);
    }
    for (const hash of ['#mint-setting=', '#mint-setting=%', '#mint-setting=nope', '#mint-setting=__proto__']) {
      const target = parseSettingHash(hash);
      assert.notEqual(target, null, hash);
      assert.equal(settingFor(target ?? ''), undefined, hash);
    }
  });
});
