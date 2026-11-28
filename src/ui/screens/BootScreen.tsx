import { HandArt } from '../dl/Hand';
import { useConsoleNav } from '../dl/useConsoleNav';

/** "Press start": the first screen. Any key or a click goes on. */
export function BootScreen({ onStart }: { onStart: () => void }) {
  useConsoleNav();
  return (
    <section
      className="dl-boot"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') return; // the button handles these
        if (e.key.startsWith('Arrow')) {
          e.preventDefault();
          onStart();
        }
      }}
    >
      <div>
        <HandArt className="dl-boot-hand" />
        <div className="dl-logo">
          Don&apos;t
          <br />
          Look!
        </div>
        <p className="dl-tag">
          Don&apos;t look where I&apos;m pointing!
          <span>The only game you win by being out of sync.</span>
        </p>
        <button type="button" className="dl-btn go dl-start" data-nav data-first onClick={onStart}>
          Press start
        </button>
        <p className="dl-muted" style={{ marginTop: 16 }}>
          Your camera video stays on your device.
        </p>
      </div>
    </section>
  );
}
