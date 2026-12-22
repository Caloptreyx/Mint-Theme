import { faArrowUpRightFromSquare } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Anchor, Title } from '@mantine/core';
import { useEffect, useRef } from 'react';
import type { SectionChange } from '../../lib/editorSections.ts';
import type { NebulaTheme } from '../../lib/theme.ts';
import { Button, Group, Stack, Text, Tooltip, useAdminCan } from '../../lib/core.ts';
import { useCanSaveTheme } from '../../lib/permissions.ts';
import { lookStart, SETUP_STEPS, setupLook, type SetupStep } from '../../lib/setup.ts';
import { useExtTranslations } from '../../translations.ts';
import { BuiltinPresetTiles } from '../library/PresetTile.tsx';
import { LoginLogoFields } from './AuthLayoutFields.tsx';
import ChangeList from './ChangeList.tsx';
import { LayoutPresetTiles } from './LayoutPresetsField.tsx';
import { PanelLogoField } from './SidebarLayoutFields.tsx';

/** Core's Application tab (Admin → Settings), the same path from panel 1.2.1 to main. */
const APPLICATION_SETTINGS = '/admin/settings';

interface Props {
  step: SetupStep;
  onStep: (step: SetupStep) => void;
  theme: NebulaTheme;
  set: (patch: Partial<NebulaTheme>) => void;
  /** The phone layout, where the guide is a pane of its own. */
  narrow: boolean;
  changes: readonly SectionChange[];
  dirty: boolean;
  canSave: boolean;
  saving: boolean;
  /** Why saving is off whatever the draft holds, or null. */
  saveBlocked: string | null;
  onSave: () => void;
  /** Whether the preview shows a login page, and switching it there and back. */
  loginShown: boolean;
  onShowLogin: (login: boolean) => void;
  /** Back to the normal editor with the draft as it is. */
  onClose: () => void;
  /** The editor's load and permission notices. */
  children: React.ReactNode;
}

/**
 * The setup guide, a mode of the editor's settings panel in place of the section menu and the settings: a look, a
 * layout, the logo, then the save. Every choice only patches the draft, so the preview, undo and the draft guard work
 * as everywhere in the editor, and the last step's Save is the editor's own.
 */
export default function SetupGuide({
  step,
  onStep,
  theme,
  set,
  narrow,
  changes,
  dirty,
  canSave,
  saving,
  saveBlocked,
  onSave,
  loginShown,
  onShowLogin,
  onClose,
  children,
}: Props) {
  const { t } = useExtTranslations();
  const canOpenSettings = useAdminCan('settings.read');
  const canSaveTheme = useCanSaveTheme();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  // the draft before the guide's first look: the looks go over its style
  const start = useRef(theme);
  const index = SETUP_STEPS.indexOf(step);
  // a refused logo URL leaves the draft as saved, which is not 'nothing to save'
  const blocked = canSaveTheme ? saveBlocked : null;
  const stepText = t('setup.step', { step: index + 1, total: SETUP_STEPS.length });

  // the heading's name starts with the step, so a screen reader says both on every move
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  const applyLook = (look: Partial<NebulaTheme>) => {
    start.current = lookStart(start.current, theme);
    set(setupLook(start.current, look));
  };

  const go = (to: number) => onStep(SETUP_STEPS[to]);
  const pad = narrow ? 'px-3' : 'px-5';

  return (
    <>
      <div className={`border-b border-(--mantine-color-default-border) py-3 ${pad}`}>
        <Group justify='space-between' wrap='nowrap' gap='xs'>
          <Text aria-hidden size='xs' c='dimmed'>
            {stepText}
          </Text>
          <Button size='xs' variant='subtle' color='gray' className='nebula-touch-target -me-2' onClick={onClose}>
            {t('setup.skip', {})}
          </Button>
        </Group>
        <div aria-hidden className='mt-1 mb-3 flex gap-1'>
          {SETUP_STEPS.map((id, i) => (
            <span
              key={id}
              className={`h-1 flex-1 rounded-full ${i <= index ? 'bg-(--mantine-primary-color-filled)' : 'bg-(--mantine-color-default-border)'}`}
            />
          ))}
        </div>
        <Title order={4} ref={headingRef} tabIndex={-1} className='outline-none'>
          <span className='sr-only'>{stepText}: </span>
          {t(`setup.${step}.title`, {})}
        </Title>
        <Text size='xs' c='dimmed'>
          {t(`setup.${step}.description`, {})}
        </Text>
      </div>

      {children}

      <div ref={scrollRef} className={`min-h-0 flex-1 overflow-y-auto py-4 ${pad}`}>
        {step === 'look' && (
          <Stack gap={6}>
            <BuiltinPresetTiles theme={theme} onApply={(_, look) => applyLook(look)} />
          </Stack>
        )}
        {step === 'layout' && <LayoutPresetTiles theme={theme} onApply={(_, patch) => set(patch)} />}
        {step === 'logo' && (
          <Stack gap='lg'>
            <div>
              <PanelLogoField theme={theme} set={set} />
              {canOpenSettings && (
                // a new tab keeps the draft
                <Anchor
                  href={APPLICATION_SETTINGS}
                  target='_blank'
                  rel='noopener'
                  size='sm'
                  className='nebula-touch-slop mt-1.5 inline-block'
                >
                  {t('setup.logo.panelSettings', {})}{' '}
                  <FontAwesomeIcon icon={faArrowUpRightFromSquare} className='text-xs' />
                </Anchor>
              )}
            </div>
            <Stack gap='xs'>
              <Text size='xs' fw={600} tt='uppercase' c='dimmed' className='tracking-wider'>
                {t('editor.section.login', {})}
              </Text>
              <LoginLogoFields theme={theme} set={set} />
            </Stack>
            <Button
              size='xs'
              variant='default'
              className='nebula-touch-target self-start'
              onClick={() => onShowLogin(!loginShown)}
            >
              {t(loginShown ? 'setup.logo.showPanel' : 'setup.logo.showLogin', {})}
            </Button>
          </Stack>
        )}
        {step === 'save' && (
          <Stack gap='sm'>
            {(dirty || !blocked) && <Text size='sm'>{t(dirty ? 'setup.save.changes' : 'setup.save.nothing', {})}</Text>}
            {dirty && <ChangeList changes={changes} saving={saving} />}
            {dirty && (
              <Text size='xs' c='dimmed'>
                {t('setup.save.unsaved', {})}
              </Text>
            )}
            {/* touch screens never see the button's tooltip; a missing permission is among the notices already */}
            {blocked && (
              <Text size='xs' c='red'>
                {blocked}
              </Text>
            )}
          </Stack>
        )}
      </div>

      <div className={`border-t border-(--mantine-color-default-border) py-3 ${pad}`}>
        <Group justify='space-between' wrap='nowrap' gap='xs'>
          <Button variant='default' disabled={index === 0} onClick={() => go(index - 1)}>
            {t('setup.back', {})}
          </Button>
          {step !== 'save' ? (
            <Button onClick={() => go(index + 1)}>{t('setup.next', {})}</Button>
          ) : dirty || blocked ? (
            <Tooltip label={saveBlocked} disabled={!saveBlocked} multiline w={280}>
              <div>
                <Button disabled={!canSave} loading={saving} onClick={onSave}>
                  {t('editor.save', {})}
                </Button>
              </div>
            </Tooltip>
          ) : (
            <Button onClick={onClose}>{t('setup.finish', {})}</Button>
          )}
        </Group>
      </div>
    </>
  );
}
