import { faArrowUpRightFromSquare, faBookOpen, faPenToSquare } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Anchor } from '@mantine/core';
import { Fragment, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useShallow } from 'zustand/react/shallow';
import type { HomeCardId, HomeColumn } from '../lib/theme.ts';
import HeroCard from '../elements/home/HeroCard.tsx';
import RenameModal from '../elements/home/RenameModal.tsx';
import CopyValue from '../elements/page/CopyValue.tsx';
import { useNebulaTheme } from '../lib/apply.ts';
import {
  ActionIcon,
  bytesToString,
  Console,
  ExtensionSlot,
  formatAllocation,
  formatMilliseconds,
  Group,
  httpErrorToHuman,
  mbToBytes,
  Progress,
  Select,
  ServerCan,
  ServerContentContainer,
  serverStatusInfo,
  Text,
  TitleCard,
  updateDockerImage,
  useServerStore,
  useToast,
  useTranslations,
} from '../lib/core.ts';
import { shownAddress, useRedactAddresses } from '../lib/redact.ts';
import { useExtTranslations } from '../translations.ts';

const NONE = '--';

/**
 * `homePhoneOrder: 'smart'`: below xl, where the columns stack, the columns become `contents` and the cards take
 * these orders in the one column grid, so the live cards come first whatever the saved layout.
 */
const PHONE_ORDER: Record<HomeCardId, string> = {
  console: 'max-xl:order-1',
  usage: 'max-xl:order-2',
  information: 'max-xl:order-3',
  network: 'max-xl:order-4',
  extensions: 'max-xl:order-5',
  installed: 'max-xl:order-6',
  articles: 'max-xl:order-7',
};

/** Fills the card's own width, whichever column it is in (the panel's `sm`/`md` go by the page, not the column). */
const EXTENSION_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))] gap-4';

/**
 * Below sm the Home terminal drops the title card's padding and core's card around it (frame, fill, most of its
 * padding), so xterm gets the phone's width instead of two nested cards' inside. Core pins the card's padding with
 * `p-2!`, hence the layered `!`.
 */
const PHONE_TERMINAL =
  'max-sm:[&>.mantine-Card-root]:border-0! max-sm:[&>.mantine-Card-root]:rounded-none! max-sm:[&>.mantine-Card-root]:bg-transparent! max-sm:[&>.mantine-Card-root]:shadow-none! max-sm:[&>.mantine-Card-root]:p-1!';

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className='nebula-touch-row flex items-center justify-between gap-4 py-2.5 border-b border-(--mantine-color-default-border) last:border-0'>
      <Text size='sm' c='dimmed' className='shrink-0'>
        {label}
      </Text>
      {/* a long host name breaks onto a second line on phones instead of pushing the card wider */}
      <div className='min-w-0 text-right text-sm wrap-anywhere'>{children}</div>
    </div>
  );
}

function UsageRow({ label, value, percent }: { label: string; value: string; percent: number | null }) {
  return (
    <div className='py-2'>
      <Group justify='space-between' mb={6} wrap='nowrap'>
        <Text size='sm' c='dimmed'>
          {label}
        </Text>
        <Text size='sm'>{value}</Text>
      </Group>
      <Progress value={percent ?? 0} size='sm' hourglass={false} withLabel={false} />
    </div>
  );
}

export default function ServerHome() {
  const { t } = useExtTranslations();
  const { t: core } = useTranslations();
  const { addToast } = useToast();
  const theme = useNebulaTheme();
  const { id } = useParams<'id'>();
  const [renaming, setRenaming] = useState(false);
  const [savingImage, setSavingImage] = useState(false);
  const redact = useRedactAddresses();

  const { server, stats, state, updateServer } = useServerStore(
    useShallow((s) => ({ server: s.server, stats: s.stats, state: s.state, updateServer: s.updateServer })),
  );

  const eggImages = theme.eggs[server.egg.uuid];
  const banner = eggImages?.banner || theme.homeBanner;
  const offline = state === 'offline';
  const articles = theme.articles.filter((a) => a.title);
  // core's ServerStateGuard only lets the server root through while a server installs, restores or transfers, so
  // the console page is blocked then and Home is the one place to follow the output
  const busy = server.status !== null || server.isTransferring;

  const address = server.allocation
    ? formatAllocation(server.allocation, server.egg.separatePort)
    : core('common.server.noAllocation', {});
  const shownAllocation = server.allocation ? shownAddress(address, redact) : address;
  const sftp = `${server.sftpHost}:${server.sftpPort}`;
  const statusLabel = server.isSuspended
    ? core('common.server.state.suspended', {})
    : server.status
      ? serverStatusInfo[server.status].label()
      : core(`common.enum.serverState.${state}`, {});

  const memoryLimit = mbToBytes(server.limits.memory);
  const diskLimit = mbToBytes(server.limits.disk);
  const percent = (used: number | undefined, limit: number) =>
    used === undefined || limit === 0 ? null : Math.min(100, (used / limit) * 100);
  const limitText = (limit: number) => (limit ? bytesToString(limit) : core('common.unlimited', {}));

  const images = Object.entries(server.egg.dockerImages);
  const changeImage = (image: string) => {
    setSavingImage(true);
    updateDockerImage(server.uuid, image)
      .then(() => {
        updateServer({ image });
        addToast(core('pages.server.startup.toast.dockerImageUpdated', {}), 'success');
      })
      .catch((err) => addToast(httpErrorToHuman(err), 'error'))
      .finally(() => setSavingImage(false));
  };

  const tileBackground = banner
    ? `linear-gradient(0deg, color-mix(in srgb, var(--nebula-card) 85%, transparent), transparent), url("${banner}")`
    : 'linear-gradient(120deg, color-mix(in srgb, var(--mantine-color-blue-filled) 24%, var(--nebula-card)), var(--nebula-card))';

  const smart = theme.homePhoneOrder === 'smart';
  // `homeHideRepeats`: HeroCard shows the status and the address, so the cards below leave them out
  const repeats = !theme.homeHideRepeats;
  // the node stays in Network while Information, which keeps it, is hidden
  const nodeInNetwork = repeats || !theme.layout.some((card) => card.id === 'information' && card.enabled);
  const place = (id: HomeCardId) => (smart ? `min-w-0 ${PHONE_ORDER[id]}` : undefined);
  const { statCards, statBlocks } = window.extensionContext.extensionRegistry.pages.server.console;

  const cards: Record<HomeCardId, React.ReactNode> = {
    information: (
      <TitleCard title={t('home.information', {})} className={place('information')}>
        <Row label={t('home.serverName', {})}>
          <Group gap={6} wrap='nowrap' justify='flex-end'>
            <span className='truncate'>{server.name}</span>
            <ServerCan action='settings.rename'>
              <ActionIcon
                variant='subtle'
                color='gray'
                size='sm'
                aria-label={core('pages.server.settings.rename.title', {})}
                onClick={() => setRenaming(true)}
              >
                <FontAwesomeIcon icon={faPenToSquare} />
              </ActionIcon>
            </ServerCan>
          </Group>
        </Row>
        {repeats && (
          <Row label={t('home.address', {})}>
            <CopyValue content={address} enabled={!!server.allocation}>
              <span>{shownAllocation}</span>
            </CopyValue>
          </Row>
        )}
        {repeats && <Row label={t('home.status', {})}>{statusLabel}</Row>}
        <Row label={t('home.uptime', {})}>{stats?.uptime ? formatMilliseconds(stats.uptime, true, false) : NONE}</Row>
        <Row label={t('home.location', {})}>
          <Group gap={6} wrap='nowrap' justify='flex-end'>
            {server.locationFlag && (
              <img src={`/flags/${server.locationFlag}.svg`} alt='' className='size-4 rounded-full' />
            )}
            <span className='truncate'>{server.locationName}</span>
          </Group>
        </Row>
        <Row label={t('home.node', {})}>{server.nodeName}</Row>
        <Row label={t('home.memory', {})}>{limitText(memoryLimit)}</Row>
      </TitleCard>
    ),

    installed: (
      <TitleCard title={t('home.installed', {})} className={place('installed')}>
        {/* the egg's art gets room to show; without one the tile is only the name on the accent gradient */}
        <div
          className={`flex items-end rounded-md p-4 bg-cover bg-center ${banner ? 'min-h-32' : ''}`}
          style={{ backgroundImage: tileBackground }}
        >
          <Group gap='xs'>
            {eggImages?.icon && <img src={eggImages.icon} alt='' className='size-8 rounded-md object-cover' />}
            <Text fw={700}>{server.egg.name}</Text>
          </Group>
        </div>

        {images.length > 1 && (
          <ServerCan action='startup.docker-image'>
            <Select
              mt='md'
              label={t('home.image', {})}
              data={images.map(([label, value]) => ({ value, label }))}
              value={server.image}
              disabled={savingImage}
              onChange={(value) => value && changeImage(value)}
            />
          </ServerCan>
        )}
      </TitleCard>
    ),

    articles:
      articles.length > 0 ? (
        <TitleCard title={t('home.gettingStarted', {})} className={place('articles')}>
          <div className='flex flex-col'>
            {articles.map((a) => (
              <a
                key={a.title}
                href={a.url || undefined}
                target='_blank'
                rel='noopener noreferrer'
                className='flex items-center gap-3 rounded-md px-2 py-2 -mx-2 hover:bg-(--mantine-color-default-hover)'
              >
                <FontAwesomeIcon icon={faBookOpen} fixedWidth className='text-(--mantine-color-dimmed)' />
                <div className='min-w-0 flex-1'>
                  <Text size='sm' fw={600}>
                    {a.title}
                  </Text>
                  {a.description && (
                    <Text size='xs' c='dimmed'>
                      {a.description}
                    </Text>
                  )}
                </div>
                {a.url && (
                  <FontAwesomeIcon
                    icon={faArrowUpRightFromSquare}
                    size='sm'
                    className='text-(--mantine-color-dimmed)'
                  />
                )}
              </a>
            ))}
          </div>
        </TitleCard>
      ) : null,

    console: (
      <TitleCard
        title={t('home.console', {})}
        className={place('console')}
        wrapperClassName='max-sm:p-0'
        rightSection={
          !busy && (
            <Anchor component={Link} to={`/server/${id}/console`} size='sm' className='nebula-touch-slop'>
              {t('home.fullLog', {})}
            </Anchor>
          )
        }
      >
        <div className={`nebula-console flex flex-col h-80 ${PHONE_TERMINAL}`}>
          <Console />
        </div>
      </TitleCard>
    ),

    usage: (
      <TitleCard title={t('home.usage', {})} className={place('usage')}>
        <UsageRow
          label={t('home.cpu', {})}
          value={offline ? NONE : `${(stats?.cpuAbsolute ?? 0).toFixed(2)}%`}
          percent={offline ? null : percent(stats?.cpuAbsolute, server.limits.cpu)}
        />
        <UsageRow
          label={t('home.ram', {})}
          value={`${offline ? NONE : bytesToString(stats?.memoryBytes ?? 0)} / ${limitText(memoryLimit)}`}
          percent={offline ? null : percent(stats?.memoryBytes, memoryLimit)}
        />
        <UsageRow
          label={t('home.storage', {})}
          value={`${bytesToString(stats?.diskBytes ?? 0)} / ${limitText(diskLimit)}`}
          percent={percent(stats?.diskBytes, diskLimit)}
        />
      </TitleCard>
    ),

    network: (
      <TitleCard title={t('home.network', {})} className={place('network')}>
        {repeats && (
          <Row label={t('home.address', {})}>
            <CopyValue content={address} enabled={!!server.allocation}>
              <span>{shownAllocation}</span>
            </CopyValue>
          </Row>
        )}
        {nodeInNetwork && <Row label={t('home.node', {})}>{server.nodeName}</Row>}
        <Row label={t('home.inbound', {})}>{offline ? NONE : bytesToString(stats?.network.rxBytes ?? 0)}</Row>
        <Row label={t('home.outbound', {})}>{offline ? NONE : bytesToString(stats?.network.txBytes ?? 0)}</Row>
        <Row label={t('home.sftp', {})}>
          <CopyValue content={sftp}>
            <span>{shownAddress(sftp, redact)}</span>
          </CopyValue>
        </Row>
      </TitleCard>
    ),

    // other extensions' console stat cards and blocks, the same registries core's console renders; the card
    // (frame and gap) is left out while neither slot has anything
    extensions:
      statCards.length > 0 || statBlocks.length > 0 ? (
        <TitleCard title={t('home.extensions', {})} className={place('extensions')}>
          <div className='flex flex-col gap-4'>
            {statCards.length > 0 && (
              <div className={EXTENSION_GRID}>
                <ExtensionSlot components={statCards} name='console-stat-card' />
              </div>
            )}
            {statBlocks.length > 0 && (
              <div className='grid gap-4'>
                <ExtensionSlot components={statBlocks} name='console-stat-block' />
              </div>
            )}
          </div>
        </TitleCard>
      ) : null,
  };

  const column = (side: HomeColumn) =>
    theme.layout
      .filter((card) => (card.enabled || (busy && card.id === 'console')) && card.column === side)
      .map((card) => <Fragment key={card.id}>{cards[card.id]}</Fragment>);

  return (
    <ServerContentContainer title={t('home.title', {})} hideTitleComponent>
      <div className='flex flex-col gap-4'>
        <HeroCard banner={banner} icon={eggImages?.icon} />

        {/* 'smart': below xl the columns are `contents`, so their cards share this grid and its order */}
        <div className='grid grid-cols-1 xl:grid-cols-5 gap-4 items-start'>
          <div className={`${smart ? 'contents xl:flex' : 'flex'} xl:col-span-2 flex-col gap-4 min-w-0`}>
            {column('left')}
          </div>
          <div className={`${smart ? 'contents xl:flex' : 'flex'} xl:col-span-3 flex-col gap-4 min-w-0`}>
            {column('right')}
          </div>
        </div>
      </div>

      <RenameModal opened={renaming} onClose={() => setRenaming(false)} />
    </ServerContentContainer>
  );
}
