import type { ReactNode } from 'react';
import { faCopy, type IconDefinition } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  Badge,
  Card,
  CopyOnClick,
  formatAllocation,
  Group,
  Title,
  useServerStore,
  useTranslations,
} from '../../lib/core.ts';
import { shownAddress, useRedactAddresses } from '../../lib/redact.ts';
import GameIcon from '../dashboard/GameIcon.tsx';
import ServerState from '../ServerState.tsx';
import Indicators from './Indicators.tsx';
import PowerButtons from './PowerButtons.tsx';

const SHADE = 'var(--nebula-card)';

/** A banner pill; stat pills pass `icon` and `label`, the label is the icon's hover title. */
export function Pill({
  icon,
  label,
  left,
  right,
  children,
}: {
  icon?: IconDefinition;
  label?: string;
  left?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Badge
      variant='light'
      color='gray'
      tt='none'
      size='lg'
      radius='sm'
      className='max-w-full tabular-nums bg-(--nebula-card)/70! backdrop-blur-sm'
      leftSection={icon ? <FontAwesomeIcon icon={icon} title={label} className='text-(--nebula-highlight)' /> : left}
      rightSection={right}
    >
      {children}
    </Badge>
  );
}

/**
 * The server header of Home and the console's 'full' banner: the name over the status pills with the power buttons on
 * the right (under them once there is no room), then `children` (the console's stat pills) across the card.
 * `compactOnPhone` (the console) folds it below sm to about the 'compact' banner: no stat pills, no image height,
 * a smaller name, so the terminal stays in the first screen.
 */
export default function HeroCard({
  banner,
  icon,
  compactOnPhone = false,
  children,
}: {
  banner: string;
  icon?: string;
  compactOnPhone?: boolean;
  children?: ReactNode;
}) {
  const { t } = useTranslations();
  const server = useServerStore((s) => s.server);
  const redact = useRedactAddresses();

  const address = server.allocation
    ? formatAllocation(server.allocation, server.egg.separatePort)
    : t('common.server.noAllocation', {});

  // banner is a sanitised URL (see normalizeTheme), the scrim keeps the text readable on any picture
  const backgroundImage = banner
    ? `linear-gradient(90deg, ${SHADE} 5%, color-mix(in srgb, ${SHADE} 45%, transparent) 55%, color-mix(in srgb, ${SHADE} 25%, transparent)), url("${banner}")`
    : `linear-gradient(120deg, color-mix(in srgb, var(--mantine-color-blue-filled) 12%, ${SHADE}), ${SHADE} 58%)`;

  // an image gets room to show; without one the card is only as tall as its content
  const height = banner ? (compactOnPhone ? 'sm:min-h-44' : 'min-h-44') : '';

  return (
    <Card p={0}>
      <div className={`flex flex-col gap-3 p-4 sm:p-6 bg-cover bg-center ${height}`} style={{ backgroundImage }}>
        <div className='flex flex-wrap items-start justify-between gap-4'>
          <div className='min-w-0 flex-[1_1_16rem]'>
            <Title order={1} className={`wrap-break-word ${compactOnPhone ? 'max-sm:text-2xl!' : ''}`}>
              {server.name}
            </Title>
            <Group gap='xs' mt='sm'>
              <Indicators at='prepended' />
              <ServerState />
              <Pill
                left={
                  <GameIcon
                    server={server}
                    icon={icon}
                    className='size-4 rounded-sm text-[0.625rem]'
                    letters={1}
                    glyph='bare'
                  />
                }
              >
                {server.egg.name}
              </Pill>
              <CopyOnClick
                content={address}
                enabled={!!server.allocation}
                className='max-w-full rounded-sm focus-visible:outline-solid! focus-visible:outline-2! focus-visible:outline-(--nebula-focus)!'
              >
                <Pill right={server.allocation && <FontAwesomeIcon icon={faCopy} />}>
                  {server.allocation ? shownAddress(address, redact) : address}
                </Pill>
              </CopyOnClick>
              <Indicators at='appended' />
            </Group>
          </div>

          <PowerButtons />
        </div>
        {children && <div className={`flex flex-wrap gap-2 ${compactOnPhone ? 'max-sm:hidden' : ''}`}>{children}</div>}
      </div>
    </Card>
  );
}
