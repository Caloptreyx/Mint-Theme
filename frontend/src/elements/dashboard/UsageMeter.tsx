import { faCircleExclamation, faTriangleExclamation, type IconDefinition } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { UsageLevel, UsageShare } from './serverUsage.ts';
import { Progress } from '../../lib/core.ts';
import { useExtTranslations } from '../../translations.ts';

const COLOR: Record<UsageLevel, string> = { normal: 'blue', high: 'yellow', limit: 'red' };

interface Props {
  label: string;
  icon: IconDefinition;
  /** What is in use, as text; null while the server or its node reports nothing. */
  used: string | null;
  /** The limit as text ('Unlimited' without one). */
  limit: string;
  /** null without a limit: the row keeps its height, without a bar that would mean nothing. */
  share: UsageShare | null;
  unlimited: boolean;
}

/** One resource of the detailed card: its use against its limit, over a bar. Near the limit an icon says so too. */
export default function UsageMeter({ label, icon, used, limit, share, unlimited }: Props) {
  const { t } = useExtTranslations();
  const level = share?.level ?? 'normal';
  const warning = level === 'normal' ? null : t(`servers.usage.${level}`, {});
  const text = `${used ?? '--'} / ${limit}`;
  const bar = (
    <Progress value={share?.percent ?? 0} color={COLOR[level]} size={6} hourglass={false} withLabel={false} />
  );

  return (
    <div>
      <div className='mb-1 flex items-center justify-between gap-3 text-sm'>
        <span className='flex shrink-0 items-center gap-1.5 text-(--mantine-color-dimmed)'>
          <FontAwesomeIcon icon={icon} className='w-4!' />
          {label}
        </span>
        <span className='flex min-w-0 items-center gap-1.5 tabular-nums'>
          {warning && (
            <FontAwesomeIcon
              icon={level === 'limit' ? faCircleExclamation : faTriangleExclamation}
              title={warning}
              className={`shrink-0 ${level === 'limit' ? 'text-(--mantine-color-red-text)' : 'text-(--mantine-color-yellow-text)'}`}
            />
          )}
          {/* right to left languages would otherwise reorder "2.6 GiB / 6 GiB" around its slash */}
          <span dir='ltr' className='truncate'>
            {used ?? '--'}
            <span className='text-(--mantine-color-dimmed)'> / {limit}</span>
          </span>
        </span>
      </div>
      {unlimited ? (
        <div className='h-1.5' />
      ) : share ? (
        // a meter's children are presentational, so the progress bar inside is not announced a second time
        <div
          role='meter'
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(share.percent)}
          aria-valuetext={warning ? `${text}, ${warning}` : text}
        >
          {bar}
        </div>
      ) : (
        <div aria-hidden>{bar}</div>
      )}
    </div>
  );
}
