import type { ReactNode } from 'react';
import { Panel } from './kit/Panel';
import { useFocusOnMount } from './useFocusOnMount';

/** The pause and leave dialogs. Focus moves into each one as it opens. */
export function Dialog({ label, children }: { label: string; children: ReactNode }) {
  const ref = useFocusOnMount<HTMLDivElement>();
  return (
    <div className="dl-overlay">
      <Panel
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-label={label}
        className="flex max-w-sm flex-col items-center gap-3 text-center"
      >
        {children}
      </Panel>
    </div>
  );
}
