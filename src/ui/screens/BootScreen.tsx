import { useMemo, useRef } from 'react';
import { useProfileStore } from '../../stores/profileStore';
import { EYE_A } from '../dl/EyeA';
import { FloatingHeads } from '../dl/FloatingHeads';
import { HandArt } from '../dl/Hand';
import { useConsoleNav } from '../dl/useConsoleNav';

/** Little sparkles and rings dotted around the stage: x, y, size, colour, turn. */
const SPARKS: readonly [string, string, number, string, number][] = [
  ['9%', '11%', 23, '#9465d0', 13],
  ['23%', '15%', 14, '#eca549', 0],
  ['75%', '28%', 21, '#f2698b', 22],
  ['24%', '76%', 19, '#c56fe0', 15],
  ['90%', '72%', 23, '#169b8c', 0],
  ['88%', '35%', 13, '#cb8e28', 0],
];
const RINGS: readonly [string, string, string][] = [
  ['7.5%', '39%', '#dd96ad'],
  ['68%', '81%', '#d9a851'],
];

/**
 * "Press start": the first screen. A card with soft colour blobs, sparkles, two pointing hands and
 * the players' faces drifting about behind the title. Any key or a click goes on.
 */
export function BootScreen({ onStart }: { onStart: () => void }) {
  useConsoleNav();
  const profiles = useProfileStore((s) => s.profiles);
  const photos = useMemo(() => profiles.map((p) => p.photo).filter(Boolean), [profiles]);
  const help = useRef<HTMLDialogElement>(null);
  return (
    <section
      className="dl-splash"
      aria-labelledby="splash-title"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') return; // the buttons handle these
        if (e.key.startsWith('Arrow')) {
          e.preventDefault();
          onStart();
        }
      }}
    >
      <div className="stage">
        <div className="art" aria-hidden="true">
          <span className="blob lilac" />
          <span className="blob yellow" />
          <span className="blob peach" />
          <span className="blob mint" />
          <span className="orbit" />
          <span className="orbit reverse" />
          {SPARKS.map(([x, y, size, colour, turn]) => (
            <span
              key={x + y}
              className="spark"
              style={{ left: x, top: y, width: size, height: size, background: colour, transform: `rotate(${turn}deg)` }}
            />
          ))}
          {RINGS.map(([x, y, colour]) => (
            <span key={x + y} className="ring" style={{ left: x, top: y, borderColor: colour }} />
          ))}
          <HandArt className="hand one" />
          <HandArt className="hand two" />
        </div>
        <FloatingHeads photos={photos} count={6} inside />
        <button type="button" className="help" onClick={() => help.current?.showModal()}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M9.4 9.1a2.65 2.65 0 1 1 4.24 2.11c-1.07.8-1.64 1.28-1.64 2.5M12 17h.01" strokeLinecap="round" />
          </svg>
          How to play
        </button>
        <div className="content">
          <h1 className="dl-logo" id="splash-title">
            <span className="sr-only">Caught lacking!</span>
            <span className="words" aria-hidden="true">
              <span className="line">C{EYE_A}UGHT</span>
              <span className="line">L{EYE_A}CKING!</span>
            </span>
          </h1>
          <p className="hook">Don&apos;t look where I&apos;m pointing!</p>
          <p className="blurb">The only game you win by being out of sync.</p>
          <button type="button" className="start" data-nav data-first onClick={onStart}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 3.8a1 1 0 0 1 1.54-.84l13 8.2a1 1 0 0 1 0 1.68l-13 8.2A1 1 0 0 1 6 20.2z" />
            </svg>
            Press start <kbd aria-hidden="true">Enter ↵</kbd>
          </button>
        </div>
      </div>
      <footer>
        <span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d="M8 11V7a4 4 0 1 1 8 0v4" />
          </svg>
          Your camera video stays on your device, except in a 1v1 Duel.
        </span>
        <span className="keys" aria-hidden="true">
          <kbd>← ↑ → ↓</kbd> Move <kbd>Enter</kbd> Select <kbd>Esc</kbd> Back
        </span>
      </footer>
      <dialog ref={help} className="dl-splashhelp" aria-labelledby="splash-help-title">
        <h2 id="splash-help-title">How to play</h2>
        <ol>
          <li>Sit centred and look straight at the camera.</li>
          <li>When the finger points and you hear &ldquo;LOOK!&rdquo;, turn your head.</li>
          <li>Turn any way except the way it points. Same way, and you&apos;re caught.</li>
          <li>Get caught and you end up on a WANTED poster. Dodge to rack up a score.</li>
        </ol>
        <button type="button" className="dl-btn go" onClick={() => help.current?.close()}>
          Got it
        </button>
      </dialog>
    </section>
  );
}
