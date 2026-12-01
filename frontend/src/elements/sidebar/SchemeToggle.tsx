import { faMoon, faSun } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Tooltip, useComputedColorScheme, useMantineColorScheme } from '@mantine/core';
import { createElement, Fragment, isValidElement, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { inPreviewFrame, useNebulaTheme } from '../../lib/apply.ts';
import { ActionIcon, AppIcon } from '../../lib/core.ts';
import { clearAutoScheme } from '../../lib/themeVariant.ts';
import { useExtTranslations } from '../../translations.ts';
import { swapElements } from './nav.ts';

const notifyCore = (key: string) => window.dispatchEvent(new StorageEvent('storage', { key, newValue: null }));

/**
 * `schemeToggle`: a button that flips the page to the other scheme than the one showing ('auto' resolved), through
 * Mantine's `setColorScheme` as core's own theme menu does, so both stay in step and the choice lands in core's stored
 * `mantine-color-scheme-value`. It also drops panel 1.2.11+'s auto flag like core's menu (not from the editor's preview
 * frame, whose storage is the admin's). app.css places it: beside the logo in the sidebar header, last in the dock bar,
 * under the icon in the slim rail.
 */
function SchemeToggle() {
  const { t } = useExtTranslations();
  const { schemeToggle } = useNebulaTheme();
  const { pathname } = useLocation();
  const { setColorScheme } = useMantineColorScheme();
  const next = useComputedColorScheme('dark') === 'dark' ? 'light' : 'dark';

  // the setup wizard's sidebar keeps core's look
  if (!schemeToggle || pathname.startsWith('/oobe')) return null;

  const label = t(next === 'light' ? 'schemeToggle.toLight' : 'schemeToggle.toDark', {});
  const toggle = () => {
    if (!inPreviewFrame()) clearAutoScheme(localStorage, notifyCore);
    setColorScheme(next);
  };

  return (
    <div className='nebula-scheme-toggle'>
      <Tooltip label={label} position='bottom' offset={8}>
        <ActionIcon variant='subtle' color='gray' size='lg' aria-label={label} onClick={toggle}>
          <FontAwesomeIcon icon={next === 'light' ? faSun : faMoon} />
        </ActionIcon>
      </Tooltip>
    </div>
  );
}

/** Sidebar props interceptor: the button goes right after core's logo link (the header node holding an AppIcon). */
export function withSchemeToggle<P extends { header?: ReactNode }>(props: P): P {
  const header = swapElements(props.header, (element) => {
    const logo: unknown = element.props;
    const child = logo && typeof logo === 'object' && 'children' in logo ? logo.children : null;
    return isValidElement(child) && child.type === AppIcon
      ? createElement(
          Fragment,
          { key: element.key ?? 'nebula-logo' },
          element,
          createElement(SchemeToggle, { key: 'nebula-scheme-toggle' }),
        )
      : undefined;
  });
  return { ...props, header };
}
