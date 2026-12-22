import { faClock, faScrewdriverWrench, faTriangleExclamation, faTruckFast } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { StateNote } from './serverBoard.ts';
import { useExtTranslations } from '../../translations.ts';

const ICONS = {
  transferring: faTruckFast,
  maintenance: faScrewdriverWrench,
  unreachable: faTriangleExclamation,
  waiting: faClock,
};

/** Why a server's state is not known (or that it is being moved), in a line on its card. */
export default function StateNoteText({ note }: { note: StateNote }) {
  const { t } = useExtTranslations();

  return (
    <span className='flex min-w-0 items-center gap-1.5 text-xs text-(--mantine-color-dimmed)'>
      <FontAwesomeIcon
        icon={ICONS[note]}
        className={`shrink-0 ${note === 'unreachable' ? 'text-(--mantine-color-yellow-text)' : ''}`}
      />
      <span className='truncate'>{t(`servers.note.${note}`, {})}</span>
    </span>
  );
}
