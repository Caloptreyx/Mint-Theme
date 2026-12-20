// Email theme fields, palette derivation parity with backend/src/mail.rs, preview rendering and template checks.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { contrastRatio, luminance } from '../frontend/src/lib/color.ts';
import { buildCss } from '../frontend/src/lib/css/index.ts';
import {
  EMAIL_TEMPLATES,
  parseEmailTemplatesStatus,
  renderEmailPreviewHtml,
  resolveEmailPalette,
  templatesWithoutMint,
} from '../frontend/src/lib/email.ts';
import { normalizeTheme } from '../frontend/src/lib/normalize.ts';
import { PRESETS } from '../frontend/src/lib/presets.ts';
import { DEFAULT_THEME, EMAIL_THEMES, MAX_EMAIL_FOOTER, USER_THEME_FIELDS } from '../frontend/src/lib/theme.ts';

const MAILS_DIR = path.resolve(import.meta.dirname, '../backend/mails');

describe('email theme fields', () => {
  test('defaults and older themes keep sync on, dark palette, no CSS change, and stay site wide', () => {
    const old = normalizeTheme({});
    assert.equal(old.emailSync, true);
    assert.equal(old.emailTheme, 'dark');
    assert.equal(old.emailBackground, '');
    assert.equal(old.emailSurface, '');
    assert.equal(old.emailText, '');
    assert.equal(old.emailAccent, '');
    assert.equal(old.emailAccentText, '');
    assert.equal(old.emailLogo, '');
    assert.equal(old.emailLogoLight, '');
    assert.equal(old.emailFooter, '');

    assert.equal(
      buildCss(normalizeTheme({ emailTheme: 'light', emailFooter: 'Acme' })),
      buildCss(DEFAULT_THEME),
    );

    const emailFields = [
      'emailSync',
      'emailTheme',
      'emailBackground',
      'emailSurface',
      'emailText',
      'emailAccent',
      'emailAccentText',
      'emailLogo',
      'emailLogoLight',
      'emailFooter',
    ] as const;
    for (const field of emailFields) {
      assert.equal(USER_THEME_FIELDS.includes(field), false, `${field} must stay site wide`);
    }
  });

  test('normalizeTheme validates email mode, colours, logo URL and footer text', () => {
    for (const mode of EMAIL_THEMES) {
      assert.equal(normalizeTheme({ emailTheme: mode }).emailTheme, mode);
    }
    assert.equal(normalizeTheme({ emailTheme: 'sepia' }).emailTheme, 'dark');
    assert.equal(normalizeTheme({ emailSync: 'nope' }).emailSync, true);
    assert.equal(normalizeTheme({ emailSync: false }).emailSync, false);

    const colored = normalizeTheme({
      emailBackground: '#ABCDEF',
      emailSurface: 'not-a-color',
      emailAccent: '#2FBF8F',
      emailLogo: 'https://cdn.example.com/logo.png',
    });
    assert.equal(colored.emailBackground, '#abcdef');
    assert.equal(colored.emailSurface, '');
    assert.equal(colored.emailAccent, '#2fbf8f');
    assert.equal(colored.emailLogo, 'https://cdn.example.com/logo.png');

    assert.equal(normalizeTheme({ emailLogo: 'javascript:alert(1)' }).emailLogo, '');
    assert.equal(normalizeTheme({ emailLogo: 'https://e.com/{{x}}.png' }).emailLogo, '');

    const footer = normalizeTheme({ emailFooter: `Hello {{world}}\n${'a'.repeat(MAX_EMAIL_FOOTER + 40)}` }).emailFooter;
    assert.equal(footer.includes('{'), false);
    assert.equal(footer.includes('}'), false);
    assert.equal(footer.includes('\n'), false);
    assert.equal([...footer].length, MAX_EMAIL_FOOTER);
  });
});

describe('Mint email templates switch', () => {
  test('is off unless the backend says it is on', () => {
    for (const data of [undefined, null, '', {}, { enabled: 'true' }, { enabled: 1 }, { templates: [] }]) {
      assert.equal(parseEmailTemplatesStatus(data).enabled, false, JSON.stringify(data));
    }
    assert.equal(parseEmailTemplatesStatus({ enabled: true, templates: [] }).enabled, true);
  });

  test('keeps known templates and states only', () => {
    const status = parseEmailTemplatesStatus({
      enabled: true,
      templates: [
        { identifier: 'password_reset', state: 'mint' },
        { identifier: 'account_created', state: 'custom' },
        { identifier: 'two_factor_code', state: 'stock' },
        { identifier: 'unknown_template', state: 'mint' },
        { identifier: 'session_created', state: 'weird' },
        null,
      ],
    });
    assert.deepEqual(status.templates, [
      { identifier: 'password_reset', state: 'mint' },
      { identifier: 'account_created', state: 'custom' },
      { identifier: 'two_factor_code', state: 'stock' },
    ]);
  });

  test('lists templates not using Mint only while on', () => {
    const templates = [
      { identifier: 'password_reset', state: 'mint' },
      { identifier: 'account_created', state: 'custom' },
      { identifier: 'two_factor_code', state: 'stock' },
      { identifier: 'connection_test', state: 'outdated' },
    ] as const;
    assert.deepEqual(templatesWithoutMint({ enabled: true, templates: [...templates] }), [
      'account_created',
      'two_factor_code',
      'connection_test',
    ]);
    // off: stock emails are the point, and custom HTML is the operator's, so nothing is flagged
    assert.deepEqual(templatesWithoutMint({ enabled: false, templates: [...templates] }), []);
  });
});

describe('resolveEmailPalette', () => {
  test('matches mail.rs: its DEFAULT_* constants are DEFAULT_THEME, its GLOBAL_DEFAULTS the resolved default palette', () => {
    const rs = fs.readFileSync(path.resolve(import.meta.dirname, '../backend/src/mail.rs'), 'utf8');
    const consts: Record<string, string> = Object.fromEntries(
      [...rs.matchAll(/^const (\w+): (?:&str|i64) = "?([^";]*)"?;$/gm)].map(([, name, value]) => [name, value]),
    );
    assert.equal(consts.DEFAULT_ACCENT, DEFAULT_THEME.accent);
    assert.equal(consts.DEFAULT_HIGHLIGHT, DEFAULT_THEME.highlight);
    assert.equal(consts.DEFAULT_BACKGROUND, DEFAULT_THEME.background);
    assert.equal(consts.DEFAULT_SURFACE, DEFAULT_THEME.surface);
    assert.equal(consts.DEFAULT_TEXT, DEFAULT_THEME.text);
    assert.equal(Number(consts.DEFAULT_RADIUS), DEFAULT_THEME.radius);
    assert.equal(Number(consts.DEFAULT_ELEMENT_RADIUS), DEFAULT_THEME.elementRadius);
    const start = rs.indexOf('const GLOBAL_DEFAULTS');
    const globals = Object.fromEntries(
      [...rs.slice(start, rs.indexOf('];', start)).matchAll(/\("mint_email_(\w+)", (?:"([^"]*)"|(\w+))\)/g)].map(
        ([, name, literal, constant]) => [name.replace(/_(\w)/g, (_, c: string) => c.toUpperCase()), literal ?? consts[constant]],
      ),
    );
    assert.deepEqual(globals, { ...resolveEmailPalette(DEFAULT_THEME) });
    // the default accent is too light for white: the email takes the dark ink, as the panel does
    assert.equal(globals.accentText, '#0b1314');
  });

  test('a light palette takes the light logo, as mail.rs does; without one the logo serves every palette', () => {
    const logos = { emailLogo: '/dark.png', emailLogoLight: '/light.png' };
    assert.equal(resolveEmailPalette(normalizeTheme({ ...logos, emailTheme: 'dark' })).logo, '/dark.png');
    assert.equal(resolveEmailPalette(normalizeTheme({ ...logos, emailTheme: 'light' })).logo, '/light.png');
    const lightCustom = { emailTheme: 'custom', emailBackground: '#f4f5f7', emailSurface: '#ffffff', emailText: '#111827' };
    assert.equal(resolveEmailPalette(normalizeTheme({ ...logos, ...lightCustom })).logo, '/light.png');
    assert.equal(
      resolveEmailPalette(normalizeTheme({ emailLogo: '/dark.png', emailTheme: 'light' })).logo,
      '/dark.png',
    );
  });

  test('light mode and custom mode resolve readable palettes', () => {
    const mint = PRESETS.find((preset) => preset.name === 'Mint')!;
    const light = resolveEmailPalette(normalizeTheme({ ...mint.theme, emailTheme: 'light' }));
    assert.equal(light.colorScheme, 'light');
    assert.ok(luminance(light.bg) > 0.8);
    assert.ok(luminance(light.surface) > 0.9);
    assert.ok(contrastRatio(light.text, light.surface) >= 7);
    assert.ok(contrastRatio(light.successText, light.successBg) >= 4.5);

    const custom = resolveEmailPalette(
      normalizeTheme({
        emailTheme: 'custom',
        emailBackground: '#f4f5f7',
        emailSurface: '#ffffff',
        emailText: '#111827',
        emailAccent: '#2fbf8f',
        emailAccentText: '#0b1314',
      }),
    );
    assert.equal(custom.colorScheme, 'light');
    assert.equal(custom.bg, '#f4f5f7');
    assert.equal(custom.surface, '#ffffff');
    assert.equal(custom.text, '#111827');
    assert.equal(custom.accent, '#2fbf8f');
    assert.equal(custom.accentText, '#0b1314');
  });
});

describe('renderEmailPreviewHtml and backend/mails/*.html', () => {
  test('every core template renders cleanly in preview and escapes untrusted text', () => {
    const theme = normalizeTheme({
      emailLogo: 'https://cdn.example.com/logo.png',
      emailFooter: 'Need help? <script>alert(1)</script>',
    });

    for (const id of EMAIL_TEMPLATES) {
      const html = renderEmailPreviewHtml(id, theme, 'Acme <Panel>', 'https://panel.example.com');
      assert.ok(html.startsWith('<!doctype html>'), id);
      assert.ok(html.includes('Acme &lt;Panel&gt;'), id);
      assert.ok(html.includes('https://cdn.example.com/logo.png'), id);
      assert.ok(html.includes('Need help? &lt;script&gt;alert(1)&lt;/script&gt;'), id);
      assert.equal(html.includes('<script>'), false, id);
    }
  });

  test('all 10 backend HTML templates exist and use valid Mint global variables', () => {
    const allowedGlobals = new Set([
      'mint_email_color_scheme',
      'mint_email_bg',
      'mint_email_surface',
      'mint_email_surface_raised',
      'mint_email_border',
      'mint_email_shadow',
      'mint_email_text',
      'mint_email_body',
      'mint_email_muted',
      'mint_email_accent',
      'mint_email_highlight',
      'mint_email_accent_text',
      'mint_email_success',
      'mint_email_success_bg',
      'mint_email_success_text',
      'mint_email_radius',
      'mint_email_button_radius',
      'mint_email_logo',
      'mint_email_footer',
    ]);

    for (const id of EMAIL_TEMPLATES) {
      const html = fs.readFileSync(path.join(MAILS_DIR, `${id}.html`), 'utf8');
      assert.ok(html.includes('{{ language }}'), `${id} missing language`);
      assert.ok(html.includes('{{ subject }}'), `${id} missing subject`);
      assert.ok(html.includes('{{ settings.app.name }}'), `${id} missing app name`);
      assert.ok(html.includes('{{ vars.greeting }}'), `${id} missing greeting`);
      assert.ok(html.includes('{{ vars.intro }}'), `${id} missing intro`);
      assert.equal(html.includes('{{ server.name }}'), false, `${id} must not reference server.name directly`);

      for (const match of html.matchAll(/vars\.(mint_email_[a-z0-9_]+)/g)) {
        assert.ok(allowedGlobals.has(match[1]), `${id} references unknown global ${match[1]}`);
      }
      // balanced MiniJinja delimiters
      assert.equal(
        (html.match(/\{\{/g) ?? []).length,
        (html.match(/\}\}/g) ?? []).length,
        `${id} unbalanced {{ }}`,
      );
      assert.equal(
        (html.match(/\{%/g) ?? []).length,
        (html.match(/%\}/g) ?? []).length,
        `${id} unbalanced {% %}`,
      );
    }
  });
});
