// Dev-only UI kit gallery (?dev=style). Never part of the production bundle.
import { useState } from 'react';
import { DIRECTIONS } from '../../engine';
import { Badge, RoleBadge } from '../kit/Badge';
import { Banner } from '../kit/Banner';
import { DirectionArrow } from '../kit/DirectionArrow';
import { GlossButton } from '../kit/GlossButton';
import { Hearts } from '../kit/Hearts';
import { Panel } from '../kit/Panel';
import { Reticle } from '../kit/Reticle';
import { RoomCode } from '../kit/RoomCode';
import { ScoreCounter } from '../kit/ScoreCounter';
import { SpeedLines } from '../kit/SpeedLines';
import { TempoMeter } from '../kit/TempoMeter';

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
  { use: 'Body 700', font: 'font-body font-bold', size: '1rem', text: 'Look away!' },
  { use: 'Body 800', font: 'font-body font-extrabold', size: '1rem', text: 'Hold still.' },
];

export default function StylePage() {
  const [n, setN] = useState(0); // drives every change animation
  const [aligned, setAligned] = useState(false);
  const lives = 3 - (n % 4);
  return (
    <main className="min-h-dvh space-y-8 bg-cobalt p-6 font-body font-bold text-white">
      <section className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        {COLOURS.map((name) => (
          <figure key={name}>
            <div
              className="h-20 rounded-panel border-4 border-white"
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
            <p
              className={`${font} leading-tight ${font === 'font-display' ? 'display-outline' : ''}`}
              style={{ fontSize: size }}
            >
              {text}
            </p>
          </div>
        ))}
      </section>

      <section className="flex flex-wrap items-center gap-4">
        <GlossButton onClick={() => setN(n + 1)}>Next state</GlossButton>
        <GlossButton variant="primary">Primary</GlossButton>
        <GlossButton variant="plain" size="sm">
          Small
        </GlossButton>
        <GlossButton disabled>Disabled</GlossButton>
      </section>

      <Panel className="max-w-sm">A panel: Ink text on a glossy card.</Panel>

      <section className="flex flex-wrap items-center gap-6">
        <RoleBadge role={n % 2 ? 'ATTACKER' : 'DEFENDER'} />
        <RoleBadge role={n % 2 ? 'DEFENDER' : 'ATTACKER'} />
        <Badge tone="gold">New best!</Badge>
        <Hearts lives={lives} />
        <ScoreCounter score={n} best={30} />
        <TempoMeter beatMs={600} pulseKey={String(n)} />
      </section>

      <section className="flex flex-wrap gap-6">
        {DIRECTIONS.map((direction) => (
          <DirectionArrow key={direction} direction={direction} />
        ))}
        <DirectionArrow direction="NEUTRAL" />
      </section>

      <section className="flex flex-wrap gap-4">
        <Banner key={`a${n}`} tone="magenta">
          HIT!
        </Banner>
        <Banner key={`b${n}`} tone="lime">
          SAFE!
        </Banner>
      </section>

      <section className="flex flex-wrap items-center gap-4">
        <button type="button" onClick={() => setAligned(!aligned)}>
          <span className="relative block h-56 w-56 rounded-panel bg-sky">
            <Reticle aligned={aligned} />
          </span>
          Toggle reticle
        </button>
        <div className="relative h-56 w-72 overflow-hidden rounded-panel bg-sky">
          <SpeedLines pulseKey={String(n)} />
          <p className="p-4">Speed lines pulse on “Next state”.</p>
        </div>
      </section>

      <RoomCode code="K7QM2" />
    </main>
  );
}
