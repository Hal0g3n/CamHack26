// Dev-only style reference (?dev=style). Never part of the production bundle.
const COLOURS = [
  'cyan',
  'sky',
  'cobalt',
  'tangerine',
  'tangerine-hi',
  'magenta',
  'lime',
  'gold',
  'white',
  'ink',
] as const;

// Sizes from docs/UI_AND_THEME.md §2.
const TYPE_SAMPLES = [
  { use: 'Countdown', font: 'font-display', size: 'clamp(6rem, 22vmin, 14rem)', text: '3' },
  { use: 'Banner', font: 'font-display', size: 'clamp(2.5rem, 9vmin, 6rem)', text: 'DODGE!' },
  { use: 'Button, large', font: 'font-display', size: '2rem', text: 'Play' },
  { use: 'Button, small', font: 'font-display', size: '1.25rem', text: 'Settings' },
  {
    use: 'Body 700',
    font: 'font-body font-bold',
    size: '1rem',
    text: 'Look away from the finger.',
  },
  { use: 'Body 800', font: 'font-body font-extrabold', size: '1rem', text: 'Hold still.' },
  {
    use: 'Room code',
    font: 'font-body font-extrabold tabular-nums tracking-[0.3em]',
    size: '2.5rem',
    text: 'AB12CD',
  },
];

export default function StylePage() {
  return (
    <main className="min-h-dvh space-y-8 bg-white p-6 font-body font-bold text-ink">
      <section className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        {COLOURS.map((name) => (
          <figure key={name}>
            <div
              className="h-20 rounded-panel border-(length:--outline-w) border-ink"
              style={{ background: `var(--color-${name})` }}
            />
            <figcaption className="mt-1 text-center">{name}</figcaption>
          </figure>
        ))}
      </section>

      <section className="space-y-4">
        {TYPE_SAMPLES.map(({ use, font, size, text }) => (
          <div key={use}>
            <p>
              {use} ({size})
            </p>
            <p className={`${font} leading-tight`} style={{ fontSize: size }}>
              {text}
            </p>
          </div>
        ))}
      </section>

      <button
        type="button"
        className="relative min-h-12 rounded-pill border-(length:--outline-w) border-ink bg-(image:--grad-action) px-10 py-2 font-display text-2xl text-ink shadow-hard before:pointer-events-none before:absolute before:inset-x-3 before:top-0 before:h-[45%] before:rounded-pill before:bg-(--sheen) active:translate-y-1 active:shadow-hard-sm"
      >
        Glossy button
      </button>
    </main>
  );
}
