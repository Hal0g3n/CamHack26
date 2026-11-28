import type { ButtonHTMLAttributes } from 'react';

// Plain buttons until the UI kit of Phase 4.
export function Button(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className="min-h-12 rounded-pill bg-tangerine px-8 py-2 font-display text-2xl text-ink disabled:opacity-50"
      {...props}
    />
  );
}
