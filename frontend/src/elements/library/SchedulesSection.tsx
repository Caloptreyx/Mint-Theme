import {
  faArrowsRotate,
  faCalendarDays,
  faCalendarPlus,
  faEllipsisVertical,
  faPen,
  faTrash,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect, useState } from 'react';
import type { NebulaTheme } from '../../lib/theme.ts';
import { getPresets, getThemeHistory } from '../../api/library.ts';
import {
  createSchedule,
  deleteSchedule,
  getSchedules,
  type ScheduleInput,
  updateSchedule,
} from '../../api/schedules.ts';
import { loadTheme, useActiveSchedule } from '../../lib/apply.ts';
import {
  ActionIcon,
  Badge,
  Button,
  Card,
  Checkbox,
  ConfirmationModal,
  formatDateTime,
  Group,
  httpErrorToHuman,
  Menu,
  Modal,
  ModalFooter,
  Select,
  Stack,
  Switch,
  Text,
  TextInput,
  Tooltip,
  useToast,
} from '../../lib/core.ts';
import {
  builtinId,
  type CustomPreset,
  PRESET_NAME_MAX,
  presetNameProblem,
  type ThemeHistory,
} from '../../lib/library.ts';
import { useCanSaveTheme } from '../../lib/permissions.ts';
import { PRESETS } from '../../lib/presets.ts';
import {
  browserOffset,
  formatWall,
  hasEnded,
  localWall,
  MAX_SCHEDULES,
  offsetLabel,
  rangeProblem,
  type Schedule,
  type ScheduleList,
  type ScheduleSource,
  sameLook,
  snapshotOf,
  sourceSnapshot,
  UTC_OFFSETS,
} from '../../lib/schedule.ts';
import { useExtTranslations } from '../../translations.ts';
import Swatches from './Swatches.tsx';

const HOUR_MS = 3_600_000;

/** A theme the modal's picker offers: `value` is `<kind>:<key>`, the key a preset id or a history index. */
interface Option {
  value: string;
  label: string;
  source: ScheduleSource;
  theme: Partial<NebulaTheme>;
}

/** The source's name as the list shows it; null for a schedule without one. */
function useSourceLabel(custom: CustomPreset[] | null) {
  const { t } = useExtTranslations();
  return (source: ScheduleSource | null): string | null => {
    if (!source) return null;
    if (source.kind === 'builtin') {
      const preset = PRESETS.find((p) => builtinId(p.name) === source.id);
      return t('schedule.sourceBuiltin', { name: preset?.name ?? source.id });
    }
    if (source.kind === 'custom') {
      const preset = custom?.find((p) => p.id === source.id);
      if (!preset) return custom ? t('schedule.sourceDeleted', {}) : null;
      return t('schedule.sourceCustom', { name: preset.name });
    }
    const at = Number(source.id);
    return source.id && Number.isFinite(at)
      ? t('schedule.sourceHistory', { time: formatDateTime(at) })
      : t('schedule.sourceHistoryUnknown', {});
  };
}

/** Adding (`schedule` null) or editing a schedule: its theme, name, range, time zone and whether it repeats. */
function ScheduleModal({
  opened,
  schedule,
  custom,
  sourceLabel,
  onClose,
  onSubmit,
}: {
  opened: boolean;
  schedule: Schedule | null;
  custom: CustomPreset[];
  sourceLabel: string | null;
  onClose: () => void;
  onSubmit: (input: ScheduleInput) => Promise<unknown>;
}) {
  const { t } = useExtTranslations();
  const { addToast } = useToast();
  const [history, setHistory] = useState<ThemeHistory | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [offset, setOffset] = useState(0);
  // a new schedule's time zone follows its start (summer time) until picked
  const [zonePicked, setZonePicked] = useState(false);
  const [yearly, setYearly] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!opened) return;
    setPick(null);
    setSaving(false);
    if (schedule) {
      setName(schedule.name);
      setStart(schedule.start);
      setEnd(schedule.end);
      setOffset(schedule.offset);
      setZonePicked(true);
      setYearly(schedule.yearly);
    } else {
      const next = new Date(Math.ceil(Date.now() / HOUR_MS) * HOUR_MS);
      const from = localWall(next);
      setName('');
      setStart(from);
      setEnd(localWall(new Date(next.getTime() + 24 * HOUR_MS)));
      setOffset(browserOffset(from));
      setZonePicked(false);
      setYearly(false);
    }
    // saved themes are offered too; fetched on every open, a save in between adds one
    setHistory(null);
    getThemeHistory()
      .then(setHistory)
      .catch((err) => addToast(httpErrorToHuman(err), 'error'));
  }, [opened, schedule]);

  const options: Option[] = [
    ...PRESETS.map((preset) => {
      const id = builtinId(preset.name);
      return {
        value: `builtin:${id}`,
        label: preset.name,
        source: { kind: 'builtin' as const, id },
        theme: snapshotOf(preset.theme),
      };
    }),
    ...custom.map((preset) => ({
      value: `custom:${preset.id}`,
      label: preset.name,
      source: { kind: 'custom' as const, id: preset.id },
      theme: snapshotOf(preset.theme),
    })),
    ...(history?.entries ?? []).map((entry, index) => ({
      value: `history:${index}`,
      label:
        entry.at === null
          ? t('library.historyUnknown', {})
          : entry.user
            ? t('library.historyBy', { time: formatDateTime(entry.at), user: entry.user })
            : formatDateTime(entry.at),
      source: { kind: 'history' as const, id: entry.at === null ? '' : String(entry.at) },
      theme: snapshotOf(entry.theme),
    })),
  ];
  const picked = options.find((option) => option.value === pick) ?? null;
  const group = (kind: ScheduleSource['kind']) =>
    options.filter((option) => option.source.kind === kind).map(({ value, label }) => ({ value, label }));
  const data = [
    { group: t('schedule.sourceGroups.builtin', {}), items: group('builtin') },
    { group: t('schedule.sourceGroups.custom', {}), items: group('custom') },
    { group: t('schedule.sourceGroups.history', {}), items: group('history') },
  ].filter((g) => g.items.length > 0);

  const zones: number[] = UTC_OFFSETS.includes(offset as (typeof UTC_OFFSETS)[number])
    ? [...UTC_OFFSETS]
    : [...UTC_OFFSETS, offset].sort((a, b) => a - b);
  const problem = rangeProblem({ start, end, offset, yearly });
  const nameProblem = presetNameProblem(name);
  // a new schedule needs a theme; an edited one keeps its own unless another is picked
  const ready = !problem && !nameProblem && (!!picked || !!schedule);

  const submit = () => {
    if (!ready) return;
    setSaving(true);
    onSubmit({
      name: name.trim(),
      theme: picked?.theme ?? schedule?.theme ?? {},
      source: picked?.source ?? schedule?.source ?? null,
      start,
      end,
      offset,
      yearly,
      enabled: schedule?.enabled ?? true,
    })
      .then(onClose)
      .catch(() => {
        // the caller already showed the error; the modal stays open to fix it
      })
      .finally(() => setSaving(false));
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={schedule ? t('schedule.editTitle', {}) : t('schedule.addTitle', {})}
    >
      <Stack gap='sm'>
        <Group gap='xs' wrap='nowrap' align='flex-end'>
          <Select
            className='flex-1'
            label={t('schedule.source', {})}
            description={t('schedule.sourceDescription', {})}
            placeholder={schedule && sourceLabel ? t('schedule.sourceKeep', { name: sourceLabel }) : undefined}
            data={data}
            value={pick}
            searchable
            data-autofocus
            onChange={(value) => {
              setPick(value);
              const option = options.find((o) => o.value === value);
              if (option && !name.trim()) setName([...option.label].slice(0, PRESET_NAME_MAX).join(''));
            }}
          />
          <Swatches theme={picked?.theme ?? schedule?.theme ?? {}} />
        </Group>
        <TextInput
          label={t('schedule.name', {})}
          value={name}
          maxLength={PRESET_NAME_MAX}
          error={name && nameProblem ? t(`library.nameProblem.${nameProblem}`, { max: PRESET_NAME_MAX }) : undefined}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        <Group gap='sm' grow align='flex-start'>
          <TextInput
            type='datetime-local'
            label={t('schedule.start', {})}
            value={start}
            error={problem === 'start' ? t('schedule.problem.time', {}) : undefined}
            onChange={(e) => {
              const value = e.currentTarget.value;
              setStart(value);
              if (!zonePicked) setOffset(browserOffset(value));
            }}
          />
          <TextInput
            type='datetime-local'
            label={t('schedule.end', {})}
            value={end}
            error={
              problem === 'end'
                ? t('schedule.problem.time', {})
                : problem === 'order'
                  ? t('schedule.problem.order', {})
                  : undefined
            }
            onChange={(e) => setEnd(e.currentTarget.value)}
          />
        </Group>
        <Select
          label={t('schedule.timeZone', {})}
          description={t('schedule.timeZoneDescription', {})}
          data={zones.map((zone) => ({ value: String(zone), label: offsetLabel(zone) }))}
          value={String(offset)}
          error={problem === 'offset' ? t('schedule.problem.offset', {}) : undefined}
          searchable
          onChange={(value) => {
            if (value === null) return;
            setOffset(Number(value));
            setZonePicked(true);
          }}
        />
        <Checkbox
          label={t('schedule.yearly', {})}
          description={t('schedule.yearlyDescription', {})}
          checked={yearly}
          onChange={(e) => setYearly(e.currentTarget.checked)}
        />
      </Stack>
      <ModalFooter>
        <Button disabled={!ready} loading={saving} onClick={submit}>
          {t('schedule.save', {})}
        </Button>
        <Button variant='default' onClick={onClose}>
          {t('schedule.cancel', {})}
        </Button>
      </ModalFooter>
    </Modal>
  );
}

/** Above the editor's settings while a scheduled theme shows: visitors see it, the editor the saved theme. */
export function ScheduleNotice() {
  const { t } = useExtTranslations();
  const schedule = useActiveSchedule();
  if (!schedule) return null;
  return (
    // Mantine's Text resets its padding, which outranks a Tailwind utility
    <div className='px-5 pt-3'>
      <Text size='xs' c='dimmed'>
        <FontAwesomeIcon icon={faCalendarDays} className='me-1' />
        {t('schedule.editorNotice', { name: schedule.name, until: formatDateTime(schedule.until) })}
      </Text>
    </div>
  );
}

/**
 * The editor's Scheduled themes section: looks laid over the site theme for a date range, once or every year, by the
 * server's clock. Every change saves at once (`settings.update` or `mint-theme.update`, like the presets) and has
 * nothing to do with the draft.
 */
export default function SchedulesSection() {
  const { t } = useExtTranslations();
  const { addToast } = useToast();
  const [list, setList] = useState<ScheduleList | null>(null);
  // the custom presets name their schedules and offer their later edits; null until loaded
  const [custom, setCustom] = useState<CustomPreset[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<Schedule | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Schedule | null>(null);
  const blocked = useCanSaveTheme() ? null : t('editor.noPermission', {});
  const sourceLabel = useSourceLabel(custom);

  useEffect(() => {
    getSchedules()
      .then(setList)
      .catch((err) => addToast(httpErrorToHuman(err), 'error'));
    getPresets()
      .then((library) => setCustom(library.custom))
      .catch(() => setCustom([]));
  }, []);

  /** Every change answers with the stored list; a failure is shown and rethrown for the modals. */
  const run = (request: Promise<ScheduleList>) => {
    setBusy(true);
    return request
      .then((next) => {
        setList(next);
        // this browser's paint and the editor's notice follow at once, other tabs on their next check
        void loadTheme();
      })
      .catch((err) => {
        addToast(httpErrorToHuman(err), 'error');
        throw err;
      })
      .finally(() => setBusy(false));
  };
  const quiet = (request: Promise<ScheduleList>) =>
    run(request).catch(() => {
      // run() already showed the error
    });

  const full = (list?.schedules.length ?? 0) >= MAX_SCHEDULES;
  const editingSchedule = editing === 'new' ? null : editing;

  return (
    <Stack gap='sm'>
      {blocked && (
        <Text size='xs' c='dimmed'>
          {blocked}
        </Text>
      )}
      <Text size='xs' c='dimmed'>
        {t('schedule.description', {})}
      </Text>
      <Group justify='flex-end'>
        <Tooltip label={blocked} disabled={!blocked}>
          <Button
            size='xs'
            variant='light'
            leftSection={<FontAwesomeIcon icon={faCalendarPlus} />}
            disabled={!list || full || !!blocked}
            onClick={() => setEditing('new')}
          >
            {t('schedule.add', {})}
          </Button>
        </Tooltip>
      </Group>
      {full && (
        <Text size='xs' c='dimmed'>
          {t('schedule.limit', { max: MAX_SCHEDULES })}
        </Text>
      )}
      {list && list.schedules.length === 0 && (
        <Card p='xs'>
          <Text size='xs' c='dimmed'>
            {t('schedule.empty', {})}
          </Text>
        </Card>
      )}
      {list?.schedules.map((schedule) => {
        const active = list.active?.id === schedule.id;
        const current = sourceSnapshot(schedule.source, custom ?? []);
        const stale = !!current && !sameLook(current, schedule.theme);
        const from = sourceLabel(schedule.source);
        return (
          <Card
            key={schedule.id}
            p='xs'
            className={
              active
                ? 'border-(--mantine-primary-color-filled)! ring-1 ring-(--mantine-primary-color-filled)/40'
                : undefined
            }
          >
            <div className='flex items-start gap-2'>
              <div className='min-w-0 flex-1'>
                <Group gap={6} wrap='nowrap'>
                  <Text size='sm' fw={600} truncate>
                    {schedule.name}
                  </Text>
                  {active && (
                    <Badge size='xs' variant='light' className='shrink-0'>
                      {t('schedule.activeNow', {})}
                    </Badge>
                  )}
                  {schedule.yearly && (
                    <Badge size='xs' variant='default' className='shrink-0'>
                      {t('schedule.yearly', {})}
                    </Badge>
                  )}
                  {hasEnded(schedule, list.now) && (
                    <Badge size='xs' variant='default' color='gray' className='shrink-0'>
                      {t('schedule.ended', {})}
                    </Badge>
                  )}
                </Group>
                <Text size='xs' c='dimmed' className='leading-tight mt-0.5'>
                  {t('schedule.range', {
                    start: formatWall(schedule.start, schedule.yearly),
                    end: formatWall(schedule.end, schedule.yearly),
                    zone: offsetLabel(schedule.offset),
                  })}
                </Text>
                {active && list.active && (
                  <Text size='xs' className='leading-tight mt-0.5'>
                    {t('schedule.showingUntil', { until: formatDateTime(list.active.until) })}
                  </Text>
                )}
                {from && (
                  <Text size='xs' c='dimmed' className='leading-tight mt-0.5'>
                    {from}
                  </Text>
                )}
                {stale && (
                  <Text size='xs' c='yellow' className='leading-tight mt-0.5'>
                    {t('schedule.sourceChanged', {})}
                  </Text>
                )}
              </div>
              <Swatches theme={schedule.theme} />
              <Switch
                size='xs'
                className='mt-1'
                aria-label={t('schedule.enabledFor', { name: schedule.name })}
                checked={schedule.enabled}
                disabled={busy || !!blocked}
                onChange={(e) => quiet(updateSchedule(schedule.id, { enabled: e.currentTarget.checked }))}
              />
              <Menu position='bottom-end'>
                <Menu.Target>
                  <ActionIcon
                    variant='subtle'
                    color='gray'
                    size='sm'
                    aria-label={t('schedule.actionsFor', { name: schedule.name })}
                  >
                    <FontAwesomeIcon icon={faEllipsisVertical} />
                  </ActionIcon>
                </Menu.Target>
                <Menu.Dropdown>
                  <Menu.Item
                    leftSection={<FontAwesomeIcon icon={faPen} />}
                    disabled={!!blocked}
                    onClick={() => setEditing(schedule)}
                  >
                    {t('schedule.edit', {})}
                  </Menu.Item>
                  {stale && current && (
                    <Menu.Item
                      leftSection={<FontAwesomeIcon icon={faArrowsRotate} />}
                      disabled={busy || !!blocked}
                      onClick={() =>
                        run(updateSchedule(schedule.id, { theme: current }))
                          .then(() => addToast(t('schedule.refreshed', {}), 'success'))
                          .catch(() => {
                            // run() already showed the error
                          })
                      }
                    >
                      {t('schedule.refresh', {})}
                    </Menu.Item>
                  )}
                  <Menu.Item
                    color='red'
                    leftSection={<FontAwesomeIcon icon={faTrash} />}
                    disabled={!!blocked}
                    onClick={() => setDeleting(schedule)}
                  >
                    {t('schedule.delete', {})}
                  </Menu.Item>
                </Menu.Dropdown>
              </Menu>
            </div>
          </Card>
        );
      })}

      <ScheduleModal
        opened={editing !== null}
        schedule={editingSchedule}
        custom={custom ?? []}
        sourceLabel={sourceLabel(editingSchedule?.source ?? null)}
        onClose={() => setEditing(null)}
        onSubmit={(input) =>
          run(editingSchedule ? updateSchedule(editingSchedule.id, input) : createSchedule(input)).then(() =>
            addToast(t('schedule.saved', {}), 'success'),
          )
        }
      />
      <ConfirmationModal
        opened={!!deleting}
        onClose={() => setDeleting(null)}
        title={t('schedule.deleteTitle', {})}
        confirm={t('schedule.delete', {})}
        onConfirmed={() => {
          if (!deleting) return;
          run(deleteSchedule(deleting.id))
            .then(() => setDeleting(null))
            .catch(() => {
              // run() already showed the error; the modal stays open
            });
        }}
      >
        {t('schedule.deleteConfirm', { name: deleting?.name ?? '' })}
      </ConfirmationModal>
    </Stack>
  );
}
