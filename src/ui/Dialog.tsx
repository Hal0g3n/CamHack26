import type { ReactNode } from 'react';
import { Panel } from './kit/Panel';
import { useFocusOnMount } from './useFocusOnMount';

/** The pause and leave dialogs. Focus moves into each one as it opens. */
export function Dialog({ label, children }: { label: string; children: ReactNode }) {
  const ref = useFocusOnMount<HTMLDivElement>();
  return (
    <div className="fixed inset-0 z-10 flex items-center justify-center bg-ink/60 p-4">
      <Panel
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-label={label}
        className="flex max-w-sm flex-col items-center gap-3"
      >
        {children}
      </Panel>
    </div>
  );
}
