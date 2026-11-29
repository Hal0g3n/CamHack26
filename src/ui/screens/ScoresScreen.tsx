import { useMemo } from 'react';
import { useProfileStore, type Profile } from '../../stores/profileStore';
import { useConsoleNav } from '../dl/useConsoleNav';

const sub = (p: Profile) => `${p.plays} game${p.plays === 1 ? '' : 's'}`;

/** Every local player's best Endless score, with a podium for the top three. */
export function ScoresScreen({ onBack, onPicked }: { onBack: () => void; onPicked: (id: string) => void }) {
  useConsoleNav(onBack);
  const profiles = useProfileStore((s) => s.profiles);
  const currentId = useProfileStore((s) => s.currentId);
  const ranked = useMemo(
    () => [...profiles].sort((a, b) => b.best - a.best || a.name.localeCompare(b.name)),
    [profiles],
  );
  const top = ranked.slice(0, 3);
  const order = [1, 0, 2].filter((k) => top[k]);
  const any = ranked.some((p) => p.best > 0);
  return (
    <main className="dl-main">
      <section className="dl-card">
        <div className="dl-screenhead">
          <button type="button" className="dl-btn sm dl-back" data-nav onClick={onBack}>
            <i className="dl-tri l" />
            Back
          </button>
          <h2 className="dl-h2">Top scores</h2>
        </div>
        <div className="dl-podium" style={{ gridTemplateColumns: `repeat(${Math.max(1, top.length)}, minmax(0, 1fr))` }}>
          {order.map((k) => {
            const p = top[k]!;
            return (
              <button key={p.id} type="button" className={`dl-pod p${k + 1}`} data-nav data-first={k === 0 ? '' : undefined} onClick={() => onPicked(p.id)}>
                {p.photo ? <img src={p.photo} alt="" /> : <span />}
                <b>{p.name}</b>
                <span>{p.best} points</span>
                <span className="dl-muted" style={{ fontSize: 13 }}>
                  {sub(p)}
                </span>
                <div className="block">{k + 1}</div>
              </button>
            );
          })}
        </div>
        <div className="dl-ranks">
          {ranked.slice(3).map((p, j) => (
            <button key={p.id} type="button" className={`dl-btn dl-rank${p.id === currentId ? ' cur' : ''}`} data-nav onClick={() => onPicked(p.id)}>
              <span className="n">{j + 4}</span>
              {p.photo ? <img src={p.photo} alt="" /> : <span />}
              <span>
                <span className="nm">{p.name}</span>
                <small style={{ display: 'block' }}>{sub(p)}</small>
              </span>
              <span className="pt">{p.best}</span>
            </button>
          ))}
        </div>
        {!any && <p className="dl-muted" style={{ textAlign: 'center' }}>No scores yet. Go play a round!</p>}
        <p className="dl-muted" style={{ textAlign: 'center', marginTop: 18 }}>
          Pick a player to play as them.
        </p>
      </section>
    </main>
  );
}
