import type { ReactNode } from 'react';
import { CopyOnClick } from '../../lib/core.ts';

/**
 * Core's CopyOnClick for an address or another short value. Core switches its button's focus outline off and leaves the
 * button as tall as its text, so this adds Mint's focus ring and an invisible hit area (`.nebula-touch-slop`, app.css).
 */
export default function CopyValue({
  content,
  enabled = true,
  className = '',
  children,
}: {
  content: string;
  enabled?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <CopyOnClick
      content={content}
      enabled={enabled}
      className={`nebula-touch-slop rounded-sm focus-visible:outline-solid! focus-visible:outline-2! focus-visible:outline-(--nebula-focus)! ${className}`}
    >
      {children}
    </CopyOnClick>
  );
}
