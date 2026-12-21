import { axiosInstance } from '../lib/core.ts';
import { readSetupStatus, type SetupStatus } from '../lib/setup.ts';

/** Whether the site ever saved a theme and which Mint version saved the first one; null when it could not be read. */
export const getSetupStatus = (): Promise<SetupStatus | null> =>
  axiosInstance
    .get('/api/admin/extensions/dev.caloptreyx.mint/setup')
    .then(({ data }) => readSetupStatus(data))
    .catch(() => null);
