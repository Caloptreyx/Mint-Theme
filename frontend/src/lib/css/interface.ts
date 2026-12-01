import type { NebulaTheme } from '../theme.ts';
import type { Motion } from './motion.ts';
// The press feedback on buttons and the glassy toast.
import { inkFor, textOn } from '../color.ts';

/** A 24px stroke icon as a data URI; `ink` is a bare hex so the `#` can be escaped. */
const glyph = (ink: string, path: string) =>
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23${ink}' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='${path}'/%3E%3C/svg%3E")`;

export function interfaceCss(t: NebulaTheme, motion: Motion): string[] {
  const css: string[] = [];
  // Mantine puts `mantine-active` on enabled buttons and action icons and nudges them 1px down on press ('drop')
  const PRESSED = 'html:root .mantine-active:active:not(fieldset:disabled *)';
  if (t.clickEffect === 'none') css.push(`${PRESSED}{transform:none;}`);
  if (t.clickEffect === 'shrink') {
    css.push(
      `html:root .mantine-active{transition:transform ${motion.ms(120)}ms ease;}${PRESSED}{transform:scale(0.96);}`,
      motion.still(`html:root .mantine-active{transition:none;}${PRESSED}{transform:none;}`),
    );
  }
  if (t.clickEffect === 'outline') {
    css.push(`${PRESSED}{transform:none;outline:2px solid var(--mantine-color-blue-filled);outline-offset:2px;}`);
  }

  // core's toast stack (providers/ToastProvider.tsx); `data-nebula-tone` is the toast's Mantine colour,
  // added by the Notification props interceptor in index.ts: green success, red error, yellow warning, teal info
  if (t.toastStyle === 'glassy') {
    const STACK = '.fixed.z-999 .mantine-Notification-root';
    const TOAST = `html:root ${STACK}`;
    const INFO = 'M12 11v6.5M12 6.5h.01';
    // the tile is `--notification-color`: a set status colour in both schemes, else core's 8 shade in dark mode
    // and Mantine's 6 shade in light mode (teal is never themed)
    const tones: [string, string, string, string][] = [
      ['green', 'M5 12.5l4.5 4.5L19 7.5', t.success || '#2f9e44', t.success || '#40c057'],
      ['red', 'M7 7l10 10M17 7L7 17', t.danger || '#e03131', t.danger || '#fa5252'],
      ['yellow', 'M12 6v8M12 18.5h.01', t.warning || '#f08c00', t.warning || '#fab005'],
      ['teal', INFO, '#0ca678', '#12b886'],
    ];
    const blur = 'blur(14px) saturate(160%)';
    css.push(
      `${TOAST}{background-color:color-mix(in srgb,var(--notification-color) 14%,color-mix(in srgb,var(--mantine-color-body) 68%,transparent));border:1px solid color-mix(in srgb,var(--notification-color) 38%,transparent);box-shadow:0 12px 32px -14px color-mix(in srgb,var(--notification-color) 55%,transparent);-webkit-backdrop-filter:${blur};backdrop-filter:${blur};padding-inline-start:54px;min-height:56px;}`,
      // Mantine's colour bar becomes the icon tile; untoned toasts are the accent, so their glyph is the text on it
      `${TOAST}::before{display:block;top:50%;bottom:auto;width:30px;height:30px;margin-top:-15px;inset-inline-start:12px;border-radius:var(--mantine-radius-sm);background:${glyph((t.textOnAccent || textOn(t.accent, t)).slice(1), INFO)} center/16px no-repeat,var(--notification-color);}`,
      // each tone's glyph is white or near black, whichever reads better on the tile that scheme paints
      ...tones.flatMap(([tone, path, dark, light]) =>
        (
          [
            ['dark', dark],
            ['light', light],
          ] as const
        ).map(
          ([scheme, fill]) =>
            `html:root[data-mantine-color-scheme="${scheme}"] ${STACK}[data-nebula-tone="${tone}"]::before{background-image:${glyph(inkFor(fill, '#111111').slice(1), path)};}`,
        ),
      ),
      // counts down core's 7.5s `toastTimeout`; progress toasts stay until they finish, so they get none
      `${TOAST}:not(:has(.mantine-Progress-root))::after{content:'';position:absolute;inset-inline:0;bottom:0;height:3px;background:var(--notification-color);transform-origin:0 50%;animation:nebula-toast-countdown 7500ms linear forwards;}`,
      `${TOAST}:dir(rtl)::after{transform-origin:100% 50%;}`,
      motion.still(`${TOAST}::after{display:none;}`),
    );
  }

  return css;
}
