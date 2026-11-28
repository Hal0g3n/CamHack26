import type { ReactNode } from 'react';

export function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex max-w-xl flex-col items-center gap-4 p-4 text-center">
      <h1 className="font-display text-5xl">{title}</h1>
      {children}
    </main>
  );
}
