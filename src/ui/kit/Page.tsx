import type { ReactNode } from 'react';
import { useFocusOnMount } from '../useFocusOnMount';

/** A centred column under the app header, titled like the menu screens (no title: the content has its own heading). */
export function Page({ title, children }: { title?: string; children: ReactNode }) {
  const heading = useFocusOnMount<HTMLHeadingElement>();
  return (
    <main className="dl-main flex max-w-xl flex-col items-center gap-4 pt-1 text-center">
      {title !== undefined && (
        <h2 ref={heading} tabIndex={-1} className="dl-h2 mb-0 focus:outline-hidden">
          {title}
        </h2>
      )}
      {children}
    </main>
  );
}
