import { faLifeRing } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, Menu, Tooltip } from '@mantine/core';
import { useLayoutEffect, useRef, useState } from 'react';
import type { SupportLink } from '../../lib/theme.ts';
import { useNebulaTheme } from '../../lib/apply.ts';
import { ActionIcon, Sidebar } from '../../lib/core.ts';
import { useExtTranslations } from '../../translations.ts';
import { SUPPORT_ICONS } from '../auth/AuthLayout.tsx';

/** As on the sign-in pages: links off the panel open in a new tab, root relative ones load in place. */
const linkProps = (link: SupportLink) =>
  link.url.startsWith('/') ? { href: link.url } : { href: link.url, target: '_blank', rel: 'noopener noreferrer' };

/** The theme's support links while `menuSupportLinks` is on, with the label the menu and top bar name them by. */
function useMenuSupportLinks(): { links: SupportLink[]; label: string } {
  const { t } = useExtTranslations();
  const { menuSupportLinks, supportLinks } = useNebulaTheme();
  return { links: menuSupportLinks ? supportLinks : [], label: t('menuSupport.label', {}) };
}

/**
 * One link in the markup of core's Sidebar.Link (a link around a subtle button), so the menu styles and the slim rail
 * (icon only, `buildCss`) treat it like core's links; inside the rail's desktop card a tooltip names it, as RailTip does.
 */
function SupportRow({ link, rail }: { link: SupportLink; rail: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [inRail, setInRail] = useState(false);

  useLayoutEffect(() => {
    setInRail(rail && !!ref.current?.closest('#sidebar-desktop'));
  }, [rail]);

  return (
    <Tooltip label={link.label} position='right' offset={14} disabled={!inRail}>
      <div ref={ref} className='nebula-rail-tip'>
        <a {...linkProps(link)}>
          <Button
            component='span'
            variant='subtle'
            color='gray'
            fullWidth
            fw={400}
            styles={{ label: { width: '100%' } }}
          >
            <FontAwesomeIcon icon={SUPPORT_ICONS[link.icon ?? 'link']} className='me-2' /> {link.label}
          </Button>
        </a>
      </div>
    </Tooltip>
  );
}

/** The side menu's end (GroupedNav): the support links under a labelled rule, which the slim rail draws as a rule. */
export function MenuSupportLinks({ rail }: { rail: boolean }) {
  const { links, label } = useMenuSupportLinks();
  if (!links.length) return null;

  return (
    <nav aria-label={label}>
      <Sidebar.Divider label={label} />
      {links.map((link, index) => (
        <SupportRow key={index} link={link} rail={rail} />
      ))}
    </nav>
  );
}

/** The horizontal layout's top bar has no room for a list: one icon at its end opens the links. */
export function SupportMenu() {
  const { links, label } = useMenuSupportLinks();
  if (!links.length) return null;

  return (
    <Menu position='bottom-end' offset={6} shadow='md'>
      <Tooltip label={label} position='bottom'>
        <Menu.Target>
          <ActionIcon variant='subtle' color='gray' aria-label={label}>
            <FontAwesomeIcon icon={faLifeRing} />
          </ActionIcon>
        </Menu.Target>
      </Tooltip>
      <Menu.Dropdown>
        <Menu.Label>{label}</Menu.Label>
        {links.map((link, index) => (
          <Menu.Item
            key={index}
            component='a'
            {...linkProps(link)}
            leftSection={<FontAwesomeIcon icon={SUPPORT_ICONS[link.icon ?? 'link']} />}
          >
            {link.label}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
