import type { NebulaTheme } from '../lib/theme.ts';
import { axiosInstance } from '../lib/core.ts';
import { normalizeSchedules, type ScheduleList, type ScheduleSource } from '../lib/schedule.ts';

const SCHEDULES = '/api/admin/extensions/dev.caloptreyx.mint/schedules';

/** What the editor sends; the server picks the id and checks everything again (backend/src/schedules.rs). */
export interface ScheduleInput {
  name: string;
  theme: Partial<NebulaTheme>;
  source: ScheduleSource | null;
  start: string;
  end: string;
  offset: number;
  yearly: boolean;
  enabled: boolean;
}

// every call resolves to the whole list as stored, with the one active now by the server's clock
const list = (request: Promise<{ data: unknown }>) => request.then(({ data }) => normalizeSchedules(data));

export const getSchedules = (): Promise<ScheduleList> => list(axiosInstance.get(SCHEDULES));

export const createSchedule = (input: ScheduleInput): Promise<ScheduleList> =>
  list(axiosInstance.post(SCHEDULES, input));

export const updateSchedule = (id: string, patch: Partial<ScheduleInput>): Promise<ScheduleList> =>
  list(axiosInstance.patch(`${SCHEDULES}/${encodeURIComponent(id)}`, patch));

export const deleteSchedule = (id: string): Promise<ScheduleList> =>
  list(axiosInstance.delete(`${SCHEDULES}/${encodeURIComponent(id)}`));
