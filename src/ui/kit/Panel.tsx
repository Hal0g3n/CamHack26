import type { ComponentPropsWithRef } from 'react';

/** A glossy card with Ink text. */
export function Panel({ className = '', ...props }: ComponentPropsWithRef<'div'>) {
  return <div className={`panel p-4 ${className}`} {...props} />;
}
