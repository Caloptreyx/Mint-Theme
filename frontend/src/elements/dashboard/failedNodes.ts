import { useUserStore } from '../../lib/core.ts';

const NONE: Readonly<Record<string, true>> = {};

/**
 * The nodes whose last resource request failed, from core's user store. Panels before 1.2.5 do not keep them: there
 * a node that does not answer stays one that has not answered yet.
 */
export function failedNodesOf(state: object): Readonly<Record<string, true>> {
  return 'failedResourceNodes' in state ? (state.failedResourceNodes as Record<string, true>) : NONE;
}

/** Whether core's last request for this node's servers failed. */
export const useNodeFailed = (nodeUuid: string): boolean =>
  useUserStore((state) => failedNodesOf(state)[nodeUuid] === true);
