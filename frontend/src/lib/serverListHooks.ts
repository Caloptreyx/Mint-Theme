import { z } from 'zod';
import { useUserSetting } from '@/lib/userSettings.ts';

const SERVER_SELECT_SHOW_OTHERS_KEY = 'server_select::show_others';
const serverSelectShowOthersSchema = z.boolean();

export function useServerListShowOthers() {
  return useUserSetting(SERVER_SELECT_SHOW_OTHERS_KEY, serverSelectShowOthersSchema, false);
}

export const START_ON_GROUPED_SERVERS_KEY = 'dashboard::start_on_grouped_servers';
const startOnGroupedServersSchema = z.union([
  z.boolean(),
  z.enum(['all', 'grouped', 'others']).transform((tab) => tab === 'grouped'),
]);

export function useStartOnGroupedServers() {
  return useUserSetting(START_ON_GROUPED_SERVERS_KEY, startOnGroupedServersSchema, false);
}
