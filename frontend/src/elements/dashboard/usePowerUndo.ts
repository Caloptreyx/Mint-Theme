import { faRotateLeft } from '@fortawesome/free-solid-svg-icons';
import { useBulkPowerActions, useToast, useTranslations } from '../../lib/core.ts';
import { useExtTranslations } from '../../translations.ts';
import { isUndoable, PendingPower, type PowerAction, secondsLeft, UNDO_DELAY_MS } from './powerUndo.ts';

/** One list for the whole page, so a request keeps waiting (and gets sent) after the card or page that made it goes. */
const pending = new PendingPower({
  now: () => Date.now(),
  setTimeout: (run, ms) => window.setTimeout(run, ms),
  clearTimeout: (handle) => window.clearTimeout(handle as number),
  setInterval: (run, ms) => window.setInterval(run, ms),
  clearInterval: (handle) => window.clearInterval(handle as number),
});

// closing or reloading the tab would drop a waiting request without a word, so the browser asks first
window.addEventListener('beforeunload', (event) => {
  if (pending.size > 0) event.preventDefault();
});

/** Takes these servers out of a waiting Stop or Restart: a newer power action sent elsewhere (a server's own page). */
export function releasePendingPower(uuids: string[]) {
  pending.release(uuids);
}

/**
 * Core's `useBulkPowerActions` with an undo: Stop and Restart wait UNDO_DELAY_MS under a countdown toast (core's
 * progress toast, as on 1.2.1) whose Undo cancels them and whose close button sends them at once. Start and Kill go
 * straight out, taking their servers out of a waiting Stop or Restart first.
 */
export function usePowerUndo() {
  const { tItem } = useTranslations();
  const { t } = useExtTranslations();
  const { addToast, addProgressToast, updateToast, dismissToast } = useToast();
  const { handleBulkPowerAction: send, bulkActionLoading } = useBulkPowerActions();

  /** `name` names a lone server in the toast; without it the toast counts the servers. */
  const handleBulkPowerAction = async (uuids: string[], action: PowerAction, name?: string) => {
    // nothing to wait for (a group whose servers are all busy): core answers at once, as before
    if (!isUndoable(action) || uuids.length === 0) {
      pending.release(uuids);
      return send(uuids, action);
    }

    const message = (remaining: number, covered: string[]) =>
      t(`servers.undo.${action}`, {
        target: covered.length === 1 && name ? name : tItem('server', covered.length),
        seconds: secondsLeft(remaining),
      });
    let toast = 0;
    const id = pending.schedule(uuids, {
      run: (covered) => void send(covered, action),
      tick: (remaining, covered) =>
        updateToast(toast, { message: message(remaining, covered), progress: (remaining / UNDO_DELAY_MS) * 100 }),
      end: () => dismissToast(toast),
    });
    toast = addProgressToast(message(UNDO_DELAY_MS, uuids), {
      type: 'info',
      progress: 100,
      withCloseButton: true,
      onClose: () => pending.sendNow(id),
      actions: [
        {
          name: t('servers.undo.undo', {}),
          icon: faRotateLeft,
          onClick: () => {
            if (pending.undo(id)) addToast(t('servers.undo.cancelled', {}), 'info');
          },
        },
      ],
    });
  };

  return { handleBulkPowerAction, bulkActionLoading };
}
