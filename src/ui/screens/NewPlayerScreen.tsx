import { useState } from 'react';
import { useConsoleNav } from '../dl/useConsoleNav';

/** Name entry for a new player. The face photo comes next (the face capture screen). */
export function NewPlayerScreen({ onCreate, onBack }: { onCreate: (name: string) => void; onBack?: () => void }) {
  useConsoleNav(onBack);
  const [name, setName] = useState('');
  const ok = name.trim().length > 0;
  return (
    <main className="dl-main">
      <section className="dl-card" style={{ maxWidth: 560, margin: '0 auto' }}>
        <div className="dl-screenhead">
          {onBack && (
            <button type="button" className="dl-btn sm dl-back" data-nav onClick={onBack}>
              <i className="dl-tri l" />
              Back
            </button>
          )}
          <h2 className="dl-h2">New player</h2>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (ok) onCreate(name);
          }}
        >
          <label htmlFor="dl-name" style={{ fontWeight: 800, display: 'block', marginBottom: 6 }}>
            Your name
          </label>
          <input
            id="dl-name"
            className="dl-input"
            data-nav
            data-first
            maxLength={18}
            autoComplete="off"
            placeholder="e.g. Sam"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <p className="dl-muted">
            Next you&apos;ll take a face photo. It&apos;s what gets goofed up every time you get caught, and it never leaves this
            device.
          </p>
          <div className="dl-btns">
            <button type="submit" className="dl-btn go" data-nav disabled={!ok}>
              Next: take my photo
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
