import type { z } from 'zod';
import { ActionBar, Button, type serverPowerAction, useTranslations } from '../../lib/core.ts';

type PowerAction = z.infer<typeof serverPowerAction>;

const ACTIONS: { action: PowerAction; color: string }[] = [
  { action: 'start', color: 'green' },
  { action: 'restart', color: 'gray' },
  { action: 'stop', color: 'red' },
];

interface Props {
  selectedCount: number;
  onClear: () => void;
  onAction: (action: PowerAction) => void;
  loading: PowerAction | null;
}

/**
 * The servers pages' bulk power bar on core's `ActionBar`. Mint's own: core's `BulkActionBar` page module is gone
 * after 1.2.11 (its successor `ServerPowerActionBar` does not exist on the floor).
 */
export default function BulkPowerBar({ selectedCount, onClear, onAction, loading }: Props) {
  const { t } = useTranslations();

  return (
    <ActionBar opened={selectedCount > 0}>
      {ACTIONS.map(({ action, color }) => (
        <Button
          key={action}
          color={color}
          onClick={() => onAction(action)}
          loading={loading === action}
          disabled={loading !== null && loading !== action}
        >
          {t(`common.enum.serverPowerAction.${action}`, {})} ({selectedCount})
        </Button>
      ))}
      <Button variant='default' onClick={onClear}>
        {t('common.button.cancel', {})}
      </Button>
    </ActionBar>
  );
}
