import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import type { ShameDetails } from '../../stores/profileStore';
import { getShameImage } from '../../stores/shameImages';

/** The red stamp across the face: what the player was caught doing. */
export function stampText(d: Partial<ShameDetails>): string {
  if (d.looked === 'FROZE') return 'FROZE SOLID';
  if (d.looked === 'EARLY') return 'TOO EARLY';
  // A unique round's kind (DESYNC…) reads as "DESYNC ROUND"; other tags (KNOCKED OUT) as they are.
  if (d.tag) return d.tag.includes(' ') ? d.tag : `${d.tag} ROUND`;
  return '100% IN SYNC';
}

const word = (s: string | null | undefined) => (s ? s.toUpperCase() : '?');

/** "Round 7 · 0.21 s", or what is known of it. */
export function posterFooter(d: Partial<ShameDetails>): string {
  const parts: string[] = [];
  if (d.round) parts.push(`Round ${d.round}`);
  if (d.reactionMs !== null && d.reactionMs !== undefined && d.looked !== 'FROZE') {
    parts.push(`${(Math.max(0, d.reactionMs) / 1000).toFixed(2)} s`);
  }
  return parts.join(' · ') || 'Caught on camera';
}

/** Loads a Hall of Shame picture from this device's IndexedDB. */
export function useShameImage(id: string | null): string | null {
  const [loaded, setLoaded] = useState<{ id: string; img: string | null } | null>(null);
  useEffect(() => {
    if (!id) return;
    let live = true;
    void getShameImage(id).then((img) => {
      if (live) setLoaded({ id, img });
    });
    return () => {
      live = false;
    };
  }, [id]);
  return id && loaded?.id === id ? loaded.img : null;
}

/**
 * A WANTED poster: the mean charge under the title, the goofy face of a catch, the stamp, the
 * name, what happened and a jab from the numbers. Rare posters are gold with a badge. Sizes scale with `size` (the whole poster is in em).
 */
export function WantedPoster({
  img,
  name,
  details,
  tilt = 0,
  size = 'md',
  pinned = false,
  index = 0,
  children,
}: {
  img: string | null;
  name: string;
  details: Partial<ShameDetails>;
  tilt?: number;
  size?: 'sm' | 'md' | 'lg';
  pinned?: boolean;
  /** Order on a wall, for the staggered slam-in. */
  index?: number;
  children?: ReactNode;
}) {
  const caught = details.looked && details.looked !== 'FROZE' && details.looked !== 'EARLY';
  return (
    <figure
      className={`dl-wanted ${size}${details.rare ? ' rare' : ''}`}
      style={{ '--tilt': `${tilt}deg`, '--i': index } as CSSProperties}
      aria-label={`Wanted poster: ${name}, ${stampText(details).toLowerCase()}`}
    >
      {pinned ? <span className="pin" aria-hidden="true" /> : <span className="tape" aria-hidden="true" />}
      <div className="head">WANTED</div>
      <div className="for">{details.charge ?? 'for being in sync'}</div>
      {details.rare && (
        <span className="rarebadge" aria-label="Rare poster">
          ★ RARE
        </span>
      )}
      <div className="face">
        {img ? <img src={img} alt="" /> : <span className="ph" aria-hidden="true" />}
        <span className="stamp">{stampText(details)}</span>
      </div>
      <figcaption>
        <b>{name.toUpperCase()}</b>
        {details.looked && (
          <span className="chips">
            <span>{caught ? `Looked ${word(details.looked)}` : details.looked === 'FROZE' ? 'Froze' : 'Moved early'}</span>
            {details.pointed && <span className="finger">Finger {word(details.pointed)}</span>}
          </span>
        )}
        {details.quip && <span className="quip">{details.quip}</span>}
        <span className="foot">{posterFooter(details)}</span>
      </figcaption>
      {children}
    </figure>
  );
}
