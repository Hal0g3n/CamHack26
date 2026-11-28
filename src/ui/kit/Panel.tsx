import type { HTMLAttributes } from 'react';

/** A glossy card with Ink text. */
export function Panel({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`panel p-4 ${className}`} {...props} />;
}
