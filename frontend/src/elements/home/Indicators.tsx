import type { ComponentType } from 'react';
import { ExtensionSlot } from '../../lib/core.ts';

interface IndicatorSlots {
  prependedComponents: ComponentType[];
  appendedComponents: ComponentType[];
}

/**
 * Core's `pages.server.console.indicatorComponents` (panel 1.3.0+): other extensions' indicators around the status,
 * address and uptime under the server name, which core's own console page renders. Older panels have no such
 * registry, so it is looked up by name and renders nothing there.
 */
function indicatorSlots(): IndicatorSlots | null {
  const registry: object = window.extensionContext.extensionRegistry.pages.server.console;
  return 'indicatorComponents' in registry ? (registry.indicatorComponents as IndicatorSlots) : null;
}

/** The slot's components before (`prepended`) or after (`appended`) Mint's status pills, as in core's row. */
export default function Indicators({ at }: { at: 'prepended' | 'appended' }) {
  const slots = indicatorSlots();
  if (!slots) return null;

  return (
    <ExtensionSlot
      components={at === 'prepended' ? slots.prependedComponents : slots.appendedComponents}
      name={`console-indicator-${at}`}
    />
  );
}
