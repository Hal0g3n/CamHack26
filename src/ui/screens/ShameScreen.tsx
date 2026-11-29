import { useEffect, useMemo, useState } from 'react';
import { currentProfile, useProfileStore, type Profile, type ShameShot } from '../../stores/profileStore';
import { downloadImage, posterImage } from '../dl/posterImage';
import { useConsoleNav } from '../dl/useConsoleNav';
import { useShameImage, WantedPoster } from '../kit/WantedPoster';

/** With more players than this, a search box appears above the face strip. */
const SEARCH_FROM = 8;
const EVERYONE = 'everyone';
/** Posters lean a little, each its own way (stable per poster). */
const tiltOf = (id: string) => ((id.split('').reduce((a, c) => a + c.charCodeAt(0), 0) % 7) - 3) * 0.9;

interface PlayerShame {
  profile: Profile;
  shots: ShameShot[];
  /** The way they look most often when caught, if they turned at all. */
  tell: string | null;
  freezes: number;
  quickestMs: number | null;
}

function summarise(profile: Profile, all: readonly ShameShot[]): PlayerShame {
  const shots = all
    .filter((s) => s.who === profile.id)
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.t - a.t);
  const counts = new Map<string, number>();
  let freezes = 0;
  let quickestMs: number | null = null;
  for (const s of shots) {
    if (s.looked === 'FROZE') freezes += 1;
    else if (s.looked && s.looked !== 'EARLY') counts.set(s.looked, (counts.get(s.looked) ?? 0) + 1);
    if (s.reactionMs !== null && s.looked !== 'FROZE') quickestMs = Math.min(quickestMs ?? Infinity, s.reactionMs);
  }
  const tell = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return { profile, shots, tell, freezes, quickestMs };
}

/** One poster on the wall, with its picture loaded from this device. */
function WallPoster({ shot, name, index, onOpen }: { shot: ShameShot; name: string; index: number; onOpen: () => void }) {
  const img = useShameImage(shot.id);
  return (
    <button type="button" className="dl-wallitem" data-nav onClick={onOpen} aria-label={`Open ${name}'s poster`}>
      <WantedPoster img={img} name={name} details={shot} tilt={tiltOf(shot.id)} size="sm" pinned={shot.pinned} index={index} />
    </button>
  );
}

/** A poster opened big: pin, save or tear it down. */
function PosterViewer({ shot, name, onClose }: { shot: ShameShot; name: string; onClose: () => void }) {
  const img = useShameImage(shot.id);
  const { togglePin, removeShame } = useProfileStore.getState();
  const pinnedCount = useProfileStore((s) => s.shame.filter((x) => x.who === shot.who && x.pinned).length);
  const save = async () => {
    const url = await posterImage(img, name, shot);
    if (url) downloadImage(url, `wanted-${name.toLowerCase()}-${shot.t}.jpg`);
  };
  return (
    <div className="dl-overlay" role="dialog" aria-modal="true" aria-label={`${name}'s wanted poster`}>
      <div className="dl-viewposter">
        <WantedPoster img={img} name={name} details={shot} size="lg" pinned={shot.pinned} />
        <div className="dl-btns" style={{ justifyContent: 'center' }}>
          <button type="button" className="dl-btn go" data-nav data-first onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className="dl-btn"
            data-nav
            disabled={!shot.pinned && pinnedCount >= 8}
            onClick={() => togglePin(shot.id)}
          >
            {shot.pinned ? 'Unpin' : 'Pin it'}
          </button>
          <button type="button" className="dl-btn" data-nav disabled={!img} onClick={() => void save()}>
            Save poster
          </button>
          <button
            type="button"
            className="dl-btn"
            data-nav
            onClick={() => {
              removeShame(shot.id);
              onClose();
            }}
          >
            Tear down
          </button>
        </div>
        <p className="dl-muted" style={{ textAlign: 'center', fontSize: 13, margin: 0 }}>
          Pinned posters stay on the wall; the 8 newest others are kept. Posters never leave this computer.
        </p>
      </div>
    </div>
  );
}

/** The cover poster for a player's row on the Everyone board: their pinned or newest. */
function CoverThumb({ shot }: { shot: ShameShot | undefined }) {
  const img = useShameImage(shot?.id ?? null);
  return img ? <img className="cover" src={img} alt="" /> : <span className="cover ph" aria-hidden="true" />;
}

/**
 * The Hall of Shame: every player's WANTED posters. Opens on whoever is playing; the face strip
 * (or Q and E) moves between players, and Everyone ranks them by shame.
 */
export function ShameScreen({ onBack }: { onBack: () => void }) {
  const profiles = useProfileStore((s) => s.profiles);
  const shame = useProfileStore((s) => s.shame);
  const currentId = useProfileStore((s) => s.currentId);
  const [selected, setSelected] = useState<string>(() => currentProfile({ profiles, currentId })?.id ?? EVERYONE);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<ShameShot | null>(null);
  useConsoleNav(open ? () => setOpen(null) : onBack);

  const players = useMemo(
    () =>
      profiles
        .map((p) => summarise(p, shame))
        .sort((a, b) => b.shots.length - a.shots.length || a.profile.name.localeCompare(b.profile.name)),
    [profiles, shame],
  );
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? players.filter((p) => p.profile.name.toLowerCase().includes(q)) : players;
  }, [players, query]);
  const order = useMemo(() => [EVERYONE, ...shown.map((p) => p.profile.id)], [shown]);
  const current = players.find((p) => p.profile.id === selected) ?? null;
  const openShot = open ? (shame.find((s) => s.id === open.id) ?? null) : null;

  // Q and E (or [ and ]) step through the players, like shoulder buttons.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (open || (e.target as HTMLElement | null)?.tagName === 'INPUT') return;
      const step = e.key === 'q' || e.key === '[' ? -1 : e.key === 'e' || e.key === ']' ? 1 : 0;
      if (!step) return;
      e.preventDefault();
      const i = Math.max(0, order.indexOf(selected));
      setSelected(order[(i + step + order.length) % order.length]!);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [order, selected, open]);

  return (
    <main className="dl-main">
      <section className="dl-card dl-shame-page">
        <div className="dl-screenhead">
          <button type="button" className="dl-btn sm dl-back" data-nav onClick={onBack}>
            <i className="dl-tri l" />
            Back
          </button>
          <h2 className="dl-shame-title">Hall of Shame</h2>
          {profiles.length > SEARCH_FROM && (
            <label className="dl-shame-search">
              <span className="sr-only">Find a player</span>
              <input className="dl-input" data-nav placeholder="Find a player…" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
          )}
        </div>

        <div className="dl-facestrip" role="tablist" aria-label="Players">
          <button
            type="button"
            role="tab"
            aria-selected={selected === EVERYONE}
            className={`dl-facechip${selected === EVERYONE ? ' on' : ''}`}
            data-nav
            onClick={() => setSelected(EVERYONE)}
          >
            <span className="crown" aria-hidden="true">
              <svg viewBox="0 0 120 90">
                <path d="M10 74 18 22l26 26L60 10l16 38 26-26 8 52z" fill="#ffd23f" stroke="#1d1a39" strokeWidth="8" strokeLinejoin="round" />
              </svg>
            </span>
            <b>Everyone</b>
            <em>{shame.length}</em>
          </button>
          {shown.map((p) => (
            <button
              key={p.profile.id}
              type="button"
              role="tab"
              aria-selected={selected === p.profile.id}
              className={`dl-facechip${selected === p.profile.id ? ' on' : ''}`}
              data-nav
              data-first={p.profile.id === selected ? '' : undefined}
              onClick={() => setSelected(p.profile.id)}
            >
              {p.profile.photo ? <img src={p.profile.photo} alt="" /> : <span className="ph" aria-hidden="true" />}
              <b>{p.profile.name}</b>
              <em>{p.shots.length}</em>
            </button>
          ))}
          {!shown.length && <p className="dl-muted">No player called that.</p>}
        </div>
        <p className="dl-muted dl-stripkeys">
          <kbd>Q</kbd> <kbd>E</kbd> switch player
        </p>

        {selected === EVERYONE || !current ? (
          <ol className="dl-shameboard">
            {players.map((p, i) => (
              <li key={p.profile.id}>
                <button type="button" className="dl-shamerow" data-nav onClick={() => setSelected(p.profile.id)}>
                  <span className="rank">{i + 1}</span>
                  {p.profile.photo ? <img className="face" src={p.profile.photo} alt="" /> : <span className="face ph" aria-hidden="true" />}
                  <span className="who">
                    <b>{p.profile.name}</b>
                    <small>
                      {p.tell ? `Tell: looks ${p.tell.toLowerCase()}` : p.shots.length ? 'No pattern yet' : 'Spotless'}
                      {p.freezes ? ` · ${p.freezes} freeze${p.freezes === 1 ? '' : 's'}` : ''}
                    </small>
                  </span>
                  <span className="count">
                    {p.shots.length} <small>caught</small>
                  </span>
                  <CoverThumb shot={p.shots[0]} />
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <>
            <div className="dl-shamestats">
              <div className="pop">
                <span>Caught in sync</span>
                <b>
                  {current.shots.length} time{current.shots.length === 1 ? '' : 's'}
                </b>
              </div>
              <div className="sky">
                <span>Their tell</span>
                <b>{current.tell ? `Looks ${current.tell.toLowerCase()}` : 'None yet'}</b>
              </div>
              <div className="mint">
                <span>Quickest catch</span>
                <b>{current.quickestMs !== null ? `${(Math.max(0, current.quickestMs) / 1000).toFixed(2)} s` : '—'}</b>
              </div>
              <div className="yellow">
                <span>Freezes</span>
                <b>{current.freezes}</b>
              </div>
            </div>
            {current.shots.length ? (
              <div className="dl-cork">
                {current.shots.map((s, i) => (
                  <WallPoster key={s.id} shot={s} name={current.profile.name} index={i} onOpen={() => setOpen(s)} />
                ))}
              </div>
            ) : (
              <div className="dl-cork empty">
                <p>No posters yet. Keep it that way.</p>
              </div>
            )}
          </>
        )}
      </section>
      {openShot && current && <PosterViewer shot={openShot} name={current.profile.name} onClose={() => setOpen(null)} />}
    </main>
  );
}
