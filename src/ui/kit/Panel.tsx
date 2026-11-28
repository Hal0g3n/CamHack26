import type { ComponentPropsWithRef } from 'react';

/** The main menu's card (`dl-card`). */
export function Panel({ className = '', ...props }: ComponentPropsWithRef<'div'>) {
  return <div className={`dl-card ${className}`} {...props} />;
}
