import { faArrowUpRightFromSquare, faRotateRight } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Anchor } from '@mantine/core';
import { useEffect, useState } from 'react';
import { getBrowserBarStatus } from '../../api/browserBar.ts';
import { panelThemeColor } from '../../lib/apply.ts';
import { inkFor, lightBase } from '../../lib/color.ts';
import {
  Button,
  Card,
  ConditionalTooltip,
  CopyOnClick,
  Group,
  Spinner,
  Stack,
  Switch,
  Text,
  useAdminCan,
} from '../../lib/core.ts';
import {
  type AppManifest,
  type BrowserBarStatus,
  browserBarColor,
  type LinkPreview,
  panelOwnThemeColor,
  readLinkPreview,
  readManifest,
} from '../../lib/sharing.ts';
import { BROWSER_BAR_COLORS, type BrowserBarColor, type NebulaTheme } from '../../lib/theme.ts';
import { useExtTranslations } from '../../translations.ts';
import ChoiceCards from './ChoiceCards.tsx';

interface Props {
  theme: NebulaTheme;
  valid: NebulaTheme;
  set: (patch: Partial<NebulaTheme>) => void;
}

/** Core's Metadata tab (Admin → Settings), the same path from panel 1.2.1 to main. */
const METADATA_SETTINGS = '/admin/settings/metadata';

interface PanelMetadata {
  link: LinkPreview;
  /** null: the panel serves no manifest (installing is off there). */
  app: AppManifest | null;
  /** `browserBarSync`'s state on the server; null when it could not be read. */
  status: BrowserBarStatus | null;
}

/**
 * What the panel tells crawlers and browsers: its index.html as served to a visitor (the tags rendered from the
 * Metadata settings, exactly what a link unfurler reads) and its web app manifest, plus the panel's own colours Mint
 * remembers while `browserBarSync` writes its own there.
 */
async function loadPanelMetadata(): Promise<PanelMetadata> {
  const [page, manifest, status] = await Promise.all([
    fetch('/', { headers: { Accept: 'text/html' }, cache: 'no-store', credentials: 'omit' }),
    fetch('/site.webmanifest', { cache: 'no-store', credentials: 'omit' }),
    getBrowserBarStatus().catch(() => null),
  ]);
  if (!page.ok) throw new Error(`index.html: ${page.status}`);
  const doc = new DOMParser().parseFromString(await page.text(), 'text/html');
  const meta = (key: string) =>
    doc.head.querySelector(`meta[property="${key}"],meta[name="${key}"]`)?.getAttribute('content') ?? null;
  let app: AppManifest | null = null;
  if (manifest.ok) {
    try {
      app = readManifest(await manifest.json());
    } catch {
      // not JSON: no manifest to show
    }
  }
  return { link: readLinkPreview(meta, doc.title), app, status };
}

function Swatch({ color, label }: { color: string; label: string }) {
  return (
    <CopyOnClick
      content={color}
      className='rounded-sm text-left! focus-visible:outline-solid! focus-visible:outline-2! focus-visible:outline-(--nebula-focus)!'
    >
      <span className='flex items-center gap-2'>
        <span
          className='size-4 shrink-0 rounded-sm border border-(--mantine-color-default-border)'
          style={{ backgroundColor: color }}
        />
        <Text size='xs' component='span'>
          {label} <span className='font-mono'>{color}</span>
        </Text>
      </span>
    </CopyOnClick>
  );
}

/** A phone's top edge in `bar` over a page in `page`. */
function PhoneTop({ bar, page }: { bar: string; page: string }) {
  return (
    <span
      className='flex h-full flex-1 flex-col overflow-hidden rounded-sm border border-(--mantine-color-default-border)'
      style={{ backgroundColor: page }}
    >
      <span className='h-2.5 shrink-0' style={{ backgroundColor: bar }} />
    </span>
  );
}

function BrowserBarField({ theme, valid, set, panel }: Props & { panel: string }) {
  const { t } = useExtTranslations();
  const light = lightBase(valid).background;
  const colorFor = (mode: BrowserBarColor, scheme: 'light' | 'dark') =>
    browserBarColor({ ...valid, browserBarColor: mode }, scheme, null) ?? panel;

  return (
    <ChoiceCards
      label={t('editor.sharing.barColor', {})}
      description={t('editor.sharing.barColorDescription', {})}
      value={theme.browserBarColor}
      columns={3}
      choices={BROWSER_BAR_COLORS.map((mode) => ({
        value: mode,
        label: t(`editor.sharing.barColors.${mode}`, {}),
        preview: (
          <span className='flex h-full w-full gap-1.5'>
            <PhoneTop bar={colorFor(mode, 'dark')} page={valid.background} />
            <PhoneTop bar={colorFor(mode, 'light')} page={light} />
          </span>
        ),
      }))}
      onChange={(browserBarColor) => set({ browserBarColor })}
    />
  );
}

/**
 * `browserBarSync`: part of the draft like any field, but turning it on or off changes the panel's Metadata settings,
 * so the backend takes `settings.update` for a save that flips it.
 */
function BrowserBarSyncField({
  theme,
  set,
  status,
}: Pick<Props, 'theme' | 'set'> & { status: BrowserBarStatus | null }) {
  const { t } = useExtTranslations();
  const canSync = useAdminCan('settings.update');

  return (
    <Stack gap='xs'>
      <ConditionalTooltip enabled={!canSync} label={t('editor.sharing.syncNoPermission', {})}>
        <Switch
          label={t('editor.sharing.sync', {})}
          description={t('editor.sharing.syncDescription', {})}
          checked={theme.browserBarSync}
          disabled={!canSync}
          onChange={(e) => set({ browserBarSync: e.currentTarget.checked })}
        />
      </ConditionalTooltip>
      {theme.browserBarSync && theme.browserBarColor === 'panel' && (
        <Text size='xs' c='dimmed'>
          {t('editor.sharing.syncPanel', {})}
        </Text>
      )}
      {theme.browserBarSync && status?.held && (
        <Text size='xs' c='yellow'>
          {t('editor.sharing.syncHeld', {})}
        </Text>
      )}
    </Stack>
  );
}

const hostOf = (url: string) => {
  try {
    return new URL(url, window.location.origin).host;
  } catch {
    return window.location.host;
  }
};

/** A chat app's embed (Discord's layout): the edge in the page's theme-color, the image under or beside the text. */
function ChatEmbed({ link }: { link: LinkPreview }) {
  const large = link.card === 'summary_large_image';
  return (
    <div
      className='flex max-w-md gap-3 rounded-sm border-s-4 bg-(--mantine-color-default) p-3'
      style={{ borderInlineStartColor: link.themeColor || 'var(--mantine-color-default-border)' }}
    >
      <div className='flex min-w-0 flex-1 flex-col gap-1'>
        <Text size='xs' c='dimmed' truncate>
          {link.siteName}
        </Text>
        <Text size='sm' fw={600} c='var(--mantine-color-anchor)' lineClamp={2}>
          {link.title}
        </Text>
        <Text size='xs' lineClamp={4} dir='auto'>
          {link.description}
        </Text>
        {large && link.image && (
          <img src={link.image} alt='' className='mt-2 max-h-64 w-full rounded-md object-cover' />
        )}
      </div>
      {!large && link.image && <img src={link.image} alt='' className='size-16 shrink-0 rounded-md object-cover' />}
    </div>
  );
}

/** A social card (X's layout): the large image with the title over it, or a square image beside the text. */
function SocialCard({ link }: { link: LinkPreview }) {
  const { t } = useExtTranslations();
  const host = hostOf(link.url);
  if (link.card === 'summary_large_image') {
    return (
      <div className='flex max-w-md flex-col gap-1'>
        <div className='relative aspect-[1.91/1] overflow-hidden rounded-xl border border-(--mantine-color-default-border) bg-(--mantine-color-default)'>
          {link.image ? (
            <img src={link.image} alt='' className='size-full object-cover' />
          ) : (
            <Text size='xs' c='dimmed' className='flex size-full items-center justify-center'>
              {t('editor.sharing.noImage', {})}
            </Text>
          )}
          <span className='absolute start-2 bottom-2 max-w-[85%] truncate rounded-sm bg-black/70 px-1.5 py-0.5 text-xs text-white'>
            {link.title}
          </span>
        </div>
        <Text size='xs' c='dimmed'>
          {t('editor.sharing.from', { host })}
        </Text>
      </div>
    );
  }
  return (
    <div className='flex max-w-md overflow-hidden rounded-xl border border-(--mantine-color-default-border)'>
      <div className='flex size-28 shrink-0 items-center justify-center border-e border-(--mantine-color-default-border) bg-(--mantine-color-default)'>
        {link.image ? (
          <img src={link.image} alt='' className='size-full object-cover' />
        ) : (
          <Text size='xs' c='dimmed'>
            {t('editor.sharing.noImage', {})}
          </Text>
        )}
      </div>
      <div className='flex min-w-0 flex-col justify-center gap-0.5 p-3'>
        <Text size='xs' c='dimmed' truncate>
          {host}
        </Text>
        <Text size='sm' truncate>
          {link.title}
        </Text>
        <Text size='xs' c='dimmed' lineClamp={2} dir='auto'>
          {link.description}
        </Text>
      </div>
    </div>
  );
}

/** The installed app's splash screen: its icon and name on the manifest's background colour. */
function AppSplash({ app }: { app: AppManifest }) {
  return (
    <div
      aria-hidden
      className='flex h-40 w-24 shrink-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-lg border border-(--mantine-color-default-border)'
      style={{ backgroundColor: app.backgroundColor || undefined }}
    >
      {app.icon && <img src={app.icon} alt='' className='size-10 object-contain' />}
      {app.shortName && (
        <span
          className='max-w-full truncate px-1 text-[10px]'
          style={{ color: app.backgroundColor ? inkFor(app.backgroundColor, '#000000') : undefined }}
        >
          {app.shortName}
        </span>
      )}
    </div>
  );
}

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <Text size='xs' fw={600} tt='uppercase' c='dimmed' className='tracking-wider'>
      {children}
    </Text>
  );
}

/**
 * The Browser & sharing section: `browserBarColor` and `browserBarSync`, then what links to the panel and the
 * installed app show, read from the panel (Metadata settings) and only linked to from here.
 */
export default function SharingFields({ theme, valid, set }: Props) {
  const { t } = useExtTranslations();
  const canOpenSettings = useAdminCan('settings.read');
  const [data, setData] = useState<PanelMetadata | null>(null);
  const [failed, setFailed] = useState(false);
  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    let active = true;
    setFailed(false);
    loadPanelMetadata()
      .then((next) => {
        if (active) setData(next);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [reloads]);

  // the served page's colour is the setting as saved (Mint's own while it manages it); the tag in this page may be
  // Mint's already
  const status = data?.status ?? null;
  const panel = panelOwnThemeColor(status, data?.link.themeColor ?? '', panelThemeColor());
  const managed = status?.managed ?? false;
  const reload = (
    <Button
      variant='default'
      size='xs'
      leftSection={<FontAwesomeIcon icon={faRotateRight} />}
      onClick={() => setReloads((n) => n + 1)}
    >
      {t('editor.sharing.reload', {})}
    </Button>
  );

  return (
    <Stack gap='xl'>
      <Stack gap='md'>
        <BrowserBarField theme={theme} valid={valid} set={set} panel={panel} />
        <BrowserBarSyncField theme={theme} set={set} status={status} />
      </Stack>

      <Stack gap='md'>
        <div>
          <Heading>{t('editor.sharing.linkPreview', {})}</Heading>
          <Text size='xs' c='dimmed' mt={4}>
            {t('editor.sharing.linkPreviewDescription', {})}
          </Text>
        </div>
        <Group gap='xs'>
          {canOpenSettings && (
            // a new tab keeps the draft; Reload reads the saved settings back
            <Anchor href={METADATA_SETTINGS} target='_blank' rel='noopener' size='sm'>
              {t('editor.sharing.editMetadata', {})}{' '}
              <FontAwesomeIcon icon={faArrowUpRightFromSquare} className='text-xs' />
            </Anchor>
          )}
          {reload}
        </Group>
        {failed ? (
          <Text size='sm' c='red'>
            {t('editor.sharing.loadFailed', {})}
          </Text>
        ) : !data ? (
          <Spinner.Centered />
        ) : (
          <>
            <Stack gap={6}>
              <Text size='sm' fw={500}>
                {t('editor.sharing.chat', {})}
              </Text>
              <ChatEmbed link={data.link} />
            </Stack>
            <Stack gap={6}>
              <Text size='sm' fw={500}>
                {t('editor.sharing.social', {})}
              </Text>
              <SocialCard link={data.link} />
            </Stack>
            <Card p='sm'>
              <Stack gap={6}>
                <Text size='xs' c='dimmed'>
                  {t(managed ? 'editor.sharing.colorsHintSynced' : 'editor.sharing.colorsHint', {})}
                </Text>
                {panel && <Swatch color={panel} label={t('editor.sharing.panelColor', {})} />}
                <Swatch color={valid.accent} label={t('editor.sharing.mintAccent', {})} />
                <Swatch color={valid.background} label={t('editor.sharing.mintBackground', {})} />
              </Stack>
            </Card>
            {data.link.indexable !== null && (
              <Text size='xs' c='dimmed'>
                {t(data.link.indexable ? 'editor.sharing.indexable' : 'editor.sharing.notIndexable', {})}
              </Text>
            )}
          </>
        )}
      </Stack>

      {data && (
        <Stack gap='md'>
          <div>
            <Heading>{t('editor.sharing.app', {})}</Heading>
            <Text size='xs' c='dimmed' mt={4}>
              {t(data.app ? 'editor.sharing.appDescription' : 'editor.sharing.appOff', {})}
            </Text>
          </div>
          {data.app && (
            <Group gap='md' align='flex-start' wrap='nowrap'>
              <AppSplash app={data.app} />
              <Stack gap={6} className='min-w-0'>
                <Text size='sm' fw={500} truncate>
                  {data.app.name}
                </Text>
                {data.app.backgroundColor && (
                  <Swatch color={data.app.backgroundColor} label={t('editor.sharing.splashColor', {})} />
                )}
                {managed && status?.panelSplashColor && (
                  <Swatch color={status.panelSplashColor} label={t('editor.sharing.panelSplashColor', {})} />
                )}
                <Text size='xs' c='dimmed'>
                  {t(managed ? 'editor.sharing.splashHintSynced' : 'editor.sharing.splashHint', {})}
                </Text>
              </Stack>
            </Group>
          )}
        </Stack>
      )}
    </Stack>
  );
}
