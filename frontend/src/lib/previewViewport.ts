export type PreviewDevice = 'desktop' | 'tablet' | 'mobile';

/** Minimum viewport width per preview device; desktop expands to fill wider stages at 1:1. */
export const DEVICE_WIDTH: Record<PreviewDevice, number> = {
  desktop: 1280,
  tablet: 834,
  mobile: 390,
};

export const STAGE_PADDING = 24;

export interface PreviewViewport {
  stagePadding: number;
  logicalWidth: number;
  logicalHeight: number;
  scale: number;
}

/**
 * Computes the preview iframe's logical size and CSS scale factor.
 * Desktop uses at least 1280px so the embedded panel stays in its desktop breakpoint even when the 3-pane editor
 * narrows the preview stage, scaling down smoothly to fit the available width.
 */
export function previewViewport(
  device: PreviewDevice,
  stage: { width: number; height: number },
  wide: boolean,
): PreviewViewport {
  const stagePadding = wide ? STAGE_PADDING : 8;
  const available = Math.max(wide ? 320 : 200, stage.width - stagePadding * 2);
  const logicalWidth = device === 'desktop' ? Math.max(DEVICE_WIDTH.desktop, available) : DEVICE_WIDTH[device];
  const scale = Math.min(1, available / logicalWidth);
  const logicalHeight = Math.max(320, stage.height - stagePadding * 2) / scale;
  return { stagePadding, logicalWidth, logicalHeight, scale };
}

const DEVICE_KEY = 'nebula:editor-device';

/** The preview device picked in each editor layout (wide or one pane at a time), kept per browser. */
export interface PreviewDevices {
  wide?: PreviewDevice;
  narrow?: PreviewDevice;
}

const isDevice = (value: unknown): value is PreviewDevice =>
  typeof value === 'string' && Object.hasOwn(DEVICE_WIDTH, value);

/** Reads the stored picks; anything that is not a known device is dropped. */
export function parsePreviewDevices(raw: string | null): PreviewDevices {
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (!parsed || typeof parsed !== 'object') return {};
    const { wide, narrow } = parsed as Record<string, unknown>;
    return { ...(isDevice(wide) ? { wide } : {}), ...(isDevice(narrow) ? { narrow } : {}) };
  } catch {
    return {};
  }
}

/** The device the preview shows in this layout: the browser's pick, else Desktop on wide screens and Mobile below. */
export function previewDeviceFor(devices: PreviewDevices, wide: boolean): PreviewDevice {
  return (wide ? devices.wide : devices.narrow) ?? (wide ? 'desktop' : 'mobile');
}

export function storedPreviewDevices(): PreviewDevices {
  try {
    return parsePreviewDevices(localStorage.getItem(DEVICE_KEY));
  } catch {
    return {};
  }
}

export function storePreviewDevices(devices: PreviewDevices) {
  try {
    localStorage.setItem(DEVICE_KEY, JSON.stringify(devices));
  } catch {
    // the pick just resets on the next load
  }
}
