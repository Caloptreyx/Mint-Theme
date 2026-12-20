import { axiosInstance } from '../lib/core.ts';
import { type BrowserBarStatus, readBrowserBarStatus } from '../lib/sharing.ts';

/** Whether `browserBarSync` manages the panel's Metadata colours now, and the panel's own values it remembers. */
export const getBrowserBarStatus = (): Promise<BrowserBarStatus> =>
  axiosInstance
    .get('/api/admin/extensions/dev.caloptreyx.mint/browser-bar')
    .then(({ data }) => readBrowserBarStatus(data));
