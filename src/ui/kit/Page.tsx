import type { ReactNode } from 'react';

export function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex max-w-xl flex-col items-center gap-4 p-4 pb-24 text-center">
      <h1 className="display-outline font-display text-[clamp(2.5rem,9vmin,5rem)] leading-tight">
        {title}
      </h1>
      {children}
    </main>
  );
}
