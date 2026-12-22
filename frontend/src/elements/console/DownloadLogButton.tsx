import { faDownload } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ActionIcon, Tooltip, useServerStore } from '../../lib/core.ts';
import { terminalIn } from '../../lib/terminal.ts';
import { bufferText, logFileName } from '../../lib/terminalLog.ts';
import { useExtTranslations } from '../../translations.ts';

/**
 * Core's terminal header (`terminalHeaderRightComponents`, appended): saves what the terminal holds (scrollback and
 * screen) as `<server name>-<yyyy-mm-dd-hhmm>.log`. The terminal is the one Mint attached inside this header's card,
 * so the console page, Home's live console and the popout each save their own.
 */
export default function DownloadLogButton() {
  const { t } = useExtTranslations();
  const serverName = useServerStore((state) => state.server.name);
  const label = t('console.downloadLog', {});

  return (
    <Tooltip label={label}>
      <ActionIcon
        className='nebula-touch-inline group'
        size='xs'
        radius={0}
        variant='transparent'
        aria-label={label}
        onClick={(event) => {
          const card = event.currentTarget.closest('.mantine-Card-root');
          const term = card && terminalIn(card);
          if (!term) return;
          const link = document.createElement('a');
          link.href = URL.createObjectURL(
            new Blob([bufferText(term.buffer.active)], { type: 'text/plain;charset=utf-8' }),
          );
          link.download = logFileName(serverName, new Date());
          link.click();
          URL.revokeObjectURL(link.href);
        }}
      >
        <FontAwesomeIcon
          icon={faDownload}
          className='text-(--mantine-color-dimmed) group-hover:text-(--mantine-color-text)'
        />
      </ActionIcon>
    </Tooltip>
  );
}
