import type { ModalProps } from '@mantine/core';
import type { z } from 'zod';
import { type FormEvent, useEffect, useState } from 'react';
import {
  Button,
  createServerGroup,
  FormModal,
  httpErrorToHuman,
  Modal,
  ModalFooter,
  ResourceSelectModal,
  ServerMultiSelect,
  type serverSchema,
  Stack,
  TextInput,
  updateServerGroup,
  type userServerGroupSchema,
  useToast,
  useTranslations,
  useUserStore,
} from '../../lib/core.ts';
import { useExtTranslations } from '../../translations.ts';

// Mint's copies of core's server group modals: core moved or deleted its page modules after 1.2.11 (its successors,
// `NameFormModal` and `elements/servers/modals/`, do not exist on the 1.2.1 floor). Same API calls, store updates and
// core strings as core's.

type ServerGroup = z.infer<typeof userServerGroupSchema>;
type Server = z.infer<typeof serverSchema>;

const GROUP_PREFIX = 'pages.account.home.tabs.groupedServers.page.modal';

/** Create a server group, or rename `serverGroup` when given. */
export function ServerGroupNameModal({ serverGroup, ...props }: ModalProps & { serverGroup?: ServerGroup }) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const addServerGroup = useUserStore((state) => state.addServerGroup);
  const updateStoredGroup = useUserStore((state) => state.updateServerGroup);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  // core's `userServerGroupNameSchema`: 2 to 31 characters
  const valid = name.length >= 2 && name.length <= 31;

  useEffect(() => {
    if (props.opened) setName(serverGroup?.name ?? '');
  }, [props.opened]);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!valid) return;
    setLoading(true);
    const request = serverGroup
      ? updateServerGroup(serverGroup.uuid, { name }).then(() => {
          updateStoredGroup(serverGroup.uuid, { name });
          return t(`${GROUP_PREFIX}.editServerGroup.toast.updated`, {});
        })
      : createServerGroup({ name, serverOrder: [] }).then((created) => {
          addServerGroup(created);
          return t(`${GROUP_PREFIX}.createServerGroup.toast.created`, {});
        });
    request
      .then((message) => {
        props.onClose();
        addToast(message, 'success');
      })
      .catch((err) => addToast(httpErrorToHuman(err), 'error'))
      .finally(() => setLoading(false));
  };

  return (
    <FormModal
      title={
        serverGroup ? t(`${GROUP_PREFIX}.editServerGroup.title`, {}) : t(`${GROUP_PREFIX}.createServerGroup.title`, {})
      }
      loading={loading}
      {...props}
      onSubmit={submit}
    >
      <Stack>
        <TextInput
          withAsterisk
          data-autofocus
          label={t('common.form.name', {})}
          value={name}
          maxLength={31}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        <ModalFooter>
          <Button type='submit' loading={loading} disabled={!valid}>
            {serverGroup ? t('common.button.save', {}) : t('common.button.create', {})}
          </Button>
          <Button variant='default' onClick={props.onClose}>
            {t('common.button.close', {})}
          </Button>
        </ModalFooter>
      </Stack>
    </FormModal>
  );
}

/** Add servers to `serverGroup`, picked with core's `ServerMultiSelect`. */
export function GroupAddServersModal({
  serverGroup,
  onServerAdded,
  ...props
}: ModalProps & { serverGroup: ServerGroup; onServerAdded?: () => void }) {
  const { t, tItem } = useTranslations();
  const { t: tExt } = useExtTranslations();
  const { addToast } = useToast();
  const updateStoredGroup = useUserStore((state) => state.updateServerGroup);
  const [selected, setSelected] = useState<Server[]>([]);
  const [loading, setLoading] = useState(false);

  const adding = selected.filter((server) => !serverGroup.serverOrder.includes(server.uuid));

  useEffect(() => {
    if (!props.opened) setSelected([]);
  }, [props.opened]);

  const add = () => {
    if (!adding.length) return;
    setLoading(true);
    const serverOrder = [...serverGroup.serverOrder, ...adding.map((server) => server.uuid)];
    updateServerGroup(serverGroup.uuid, { serverOrder })
      .then(() => {
        updateStoredGroup(serverGroup.uuid, { serverOrder });
        onServerAdded?.();
        props.onClose();
        addToast(
          t(`${GROUP_PREFIX}.addServerToGroup.toast.added`, { servers: tItem('server', adding.length) }),
          'success',
        );
      })
      .catch((err) => addToast(httpErrorToHuman(err), 'error'))
      .finally(() => setLoading(false));
  };

  return (
    <Modal title={t(`${GROUP_PREFIX}.addServerToGroup.title`, { group: serverGroup.name })} {...props}>
      <ServerMultiSelect
        withAsterisk
        label={tExt('servers.groups.servers', {})}
        exclude={serverGroup.serverOrder}
        withOthersSwitch
        value={selected}
        onChange={setSelected}
      />
      <ModalFooter>
        <Button onClick={add} loading={loading} disabled={!adding.length}>
          {t('common.button.add', {})}
        </Button>
        <Button variant='default' onClick={props.onClose}>
          {t('common.button.close', {})}
        </Button>
      </ModalFooter>
    </Modal>
  );
}

/** Add `server` to one of the user's groups it is not in yet. */
export function ServerAddGroupModal({ server, ...props }: ModalProps & { server: Server }) {
  const { t } = useTranslations();
  const serverGroups = useUserStore((state) => state.serverGroups);
  const updateStoredGroup = useUserStore((state) => state.updateServerGroup);

  return (
    <ResourceSelectModal
      {...props}
      title={t('pages.account.home.tabs.allServers.page.modal.addToServerGroup.title', { server: server.name })}
      label={t('pages.account.home.tabs.allServers.page.modal.addToServerGroup.form.serverGroup', {})}
      data={serverGroups
        .filter((group) => !group.serverOrder.includes(server.uuid))
        .map((group) => ({ label: group.name, value: group.uuid }))}
      onConfirm={(uuid) => {
        const group = serverGroups.find((g) => g.uuid === uuid);
        if (!group) return Promise.reject(new Error('Server group not found.'));
        const serverOrder = [...group.serverOrder, server.uuid];
        return updateServerGroup(group.uuid, { serverOrder }).then(() =>
          updateStoredGroup(group.uuid, { serverOrder }),
        );
      }}
    />
  );
}
