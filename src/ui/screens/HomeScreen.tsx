import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { currentProfile, useProfileStore, type ShameShot } from '../../stores/profileStore';
import { useShameImage } from '../kit/WantedPoster';
import { HandArt } from '../dl/Hand';
import { useConsoleNav } from '../dl/useConsoleNav';

const INK = '#201a38';
/** Tile badges: a starburst VS, a crown, a trophy and a settings panel. */
const VS = (
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <path
      d="m10 58 21-8-9-16 19 1 7-21 12 16 20-9-4 21 17 8-15 15 8 20-22-4-12 12-12-16-23 5 7-18z"
      fill="#fff4cf"
      stroke={INK}
      strokeWidth="4"
      strokeLinejoin="round"
    />
    <text x="51" y="64" textAnchor="middle" fill="#ffe34f" stroke={INK} strokeWidth="4.4" paintOrder="stroke" fontFamily="Bungee, Impact, sans-serif" fontSize="32">
      VS
    </text>
  </svg>
);
const CROWN = (
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <path d="M13 72 18 26l23 23 9-29 11 29 22-23 5 46z" fill="#ffdf4e" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
    <path d="M16 73h69v8H16z" fill="#ff986c" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
    <circle cx="50" cy="62" r="7" fill="#fa4f7f" stroke={INK} strokeWidth="2.5" />
  </svg>
);
const TROPHY = (
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round">
      <path d="M27 27H13v10q0 14 17 15m43-25h14v10q0 14-17 15" fill="none" />
      <path d="M26 20h48v19a24 24 0 0 1-48 0z" fill="#ffea58" />
      <path d="M44 62h12v14H44z" fill="#ffdf55" />
      <rect x="32" y="75" width="36" height="12" rx="3" fill="#fff8db" />
    </g>
    <path d="m50 28 3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z" fill="#fc5f80" />
  </svg>
);
const SLIDERS = (
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <g stroke={INK} strokeWidth="5" strokeLinecap="round">
      <rect x="10" y="18" width="80" height="64" rx="13" fill="#ebfff4" />
      <path d="M23 33h54M23 50h54M23 67h54" />
    </g>
    <g stroke={INK} strokeWidth="3.5">
      <circle cx="41" cy="33" r="7.5" fill="#ffe053" />
      <circle cx="63" cy="50" r="7.5" fill="#ff809a" />
      <circle cx="48" cy="67" r="7.5" fill="#7fc7fe" />
    </g>
  </svg>
);

/** The picture half of a small tile: stripes, two sparkles and the art. */
function TilePicture({ children }: { children: ReactNode }) {
  return (
    <span className="pic" aria-hidden="true">
      <i className="spark a" />
      <i className="spark b" />
      {children}
    </span>
  );
}

/** The caption strip under a small tile's picture. */
function TileCaption({ name, sub }: { name: string; sub: ReactNode }) {
  return (
    <span className="cap">
      <span className="tname">{name}</span>
      <span className="tsub">{sub}</span>
    </span>
  );
}

/** The Hall of Shame tile: a little WANTED poster of whoever is playing (their latest catch). */
function ShameTile({ onClick }: { onClick?: () => void }) {
  const me = useProfileStore((s) => currentProfile(s));
  const latest = useProfileStore((s) =>
    s.shame.filter((x) => x.who === s.currentId).reduce<ShameShot | null>((a, b) => (!a || b.t > a.t ? b : a), null),
  );
  const count = useProfileStore((s) => s.shame.length);
  const img = useShameImage(latest?.id ?? null);
  const face = img ?? me?.photo ?? null;
  return (
    <button type="button" className="dl-tile shame" data-nav disabled={!onClick} onClick={onClick}>
      <TilePicture>
        <span className="poster">
          WANTED
          {face ? <img src={face} alt="" /> : <span className="blank" />}
        </span>
      </TilePicture>
      <TileCaption name="Hall of Shame" sub={`${count} poster${count === 1 ? '' : 's'}`} />
    </button>
  );
}

/** An A with a googly eye in its hole; the pupil looks around. */
const EYE_A = (
  <span className="a">
    A
    <span className="eye">
      <i />
    </span>
  </span>
);

/** The game's name on two lines, with googly eyes in the A's. */
function Logo() {
  return (
    <h1 className="dl-homelogo">
      <span className="sr-only">Caught lacking!</span>
      <span className="words" aria-hidden="true">
        <span className="line">C{EYE_A}UGHT</span>
        <span className="line">L{EYE_A}CKING!</span>
      </span>
      <small>Turn your head. Don&apos;t get caught.</small>
    </h1>
  );
}

/**
 * The Play tile's picture: the player's face, turning from side to side, with the hand pointing at
 * it. It is animated, not live: the camera stays closed on the menus.
 */
function PlayArt({ photo }: { photo: string | null }) {
  return (
    <span className="dl-playart" aria-hidden="true">
      <span className="you">
        <span className="ring">{photo ? <img src={photo} alt="" /> : <span className="blank" />}</span>
        <span className="arr l">◀</span>
        <span className="arr r">▶</span>
        <span className="tag">That&apos;s you!</span>
        <span className="say">Turn your head!</span>
      </span>
      <HandArt className="hand" />
    </span>
  );
}

/** `ready`: tracking loaded and calibrated; `calibrate`: loaded but calibration (or centring) is due. */
export type TrackingStatus = 'loading' | 'ready' | 'calibrate' | 'failed';

const TRACKING_TEXT: Record<TrackingStatus, string> = {
  loading: 'Head tracking: loading…',
  ready: 'Head tracking: ready',
  calibrate: 'Head tracking: needs calibration',
  failed: 'Head tracking unavailable',
};

/** Green when head tracking is ready, red when it needs calibrating. Either way, it opens the full calibration. */
function TrackingPill({ status, onCalibrate }: { status: TrackingStatus; onCalibrate?: () => void }) {
  const tone = status === 'ready' ? 'ok' : status === 'loading' ? '' : 'bad';
  const text = TRACKING_TEXT[status];
  if ((status === 'calibrate' || status === 'ready') && onCalibrate) {
    return (
      <button
        type="button"
        className={`dl-pill dl-track ${tone}`}
        data-nav
        onClick={onCalibrate}
        title="Calibrate your head (every step)"
      >
        <i aria-hidden="true" />
        {text}
      </button>
    );
  }
  return (
    <span className={`dl-pill dl-track ${tone}`} role="status">
      <i aria-hidden="true" />
      {text}
    </span>
  );
}

export function HomeScreen({
  onPlay,
  onOnline,
  onBattle,
  onBack,
  onOptions,
  onPlayers,
  onScores,
  onShame,
  covered = false,
  tracking,
  onCalibrate,
  message,
}: {
  /** `undefined` while input is loading. */
  onPlay: (() => void) | undefined;
  /** Online 1v1 Duel. */
  onOnline?: () => void;
  /** Online battle royale. */
  onBattle?: () => void;
  onBack: () => void;
  onOptions: () => void;
  onPlayers: () => void;
  onScores: () => void;
  /** The Hall of Shame (WANTED posters). */
  onShame?: () => void;
  /** A menu is open over the tiles: they are inert, and focus returns to Play when it closes. */
  covered?: boolean;
  /** Head-tracking status for the pill at the top. Absent: no pill (keyboard mode). */
  tracking?: TrackingStatus;
  /** Opens the full calibration, from the pill. */
  onCalibrate?: () => void;
  message?: string | null;
}) {
  useConsoleNav(onBack);
  const profiles = useProfileStore((s) => s.profiles);
  const currentId = useProfileStore((s) => s.currentId);
  const me = useMemo(() => currentProfile({ profiles, currentId }), [profiles, currentId]);
  const leader = useMemo(() => [...profiles].sort((a, b) => b.best - a.best)[0], [profiles]);
  const play = useRef<HTMLButtonElement>(null);
  const wasCovered = useRef(covered);
  useEffect(() => {
    if (wasCovered.current && !covered) play.current?.focus();
    wasCovered.current = covered;
  }, [covered]);
  const others = profiles.filter((p) => p.id !== currentId && p.photo).slice(0, 3);
  return (
    <main className="dl-main dl-home" inert={covered}>
      <div className="dl-hometop">
        <Logo />
        <div className="who">
          {me && (
            <button type="button" className="dl-chip" data-nav onClick={onPlayers} title="Switch player or add a new one">
              {me.photo ? <img src={me.photo} alt="" /> : <span className="blank" />}
              <span className="txt">
                <b>{me.name}</b>
                <span className="dl-muted">Best: {me.best} dodges</span>
              </span>
              {others.length > 0 && (
                <span className="stack" aria-hidden="true">
                  {others.map((p) => (
                    <img key={p.id} src={p.photo} alt="" />
                  ))}
                </span>
              )}
              <span className="sw">Switch ▾</span>
            </button>
          )}
          {tracking && <TrackingPill status={tracking} onCalibrate={onCalibrate} />}
        </div>
      </div>
      <div className="dl-tiles">
        <button ref={play} type="button" className="dl-tile play" data-nav data-first disabled={!onPlay} onClick={onPlay}>
          <PlayArt photo={me?.photo || null} />
          <span className="words">
            <span className="tname">Play solo</span>
            <span className="tsub">{onPlay ? 'Dodge the pointing finger' : 'Loading…'}</span>
            <span className="cta" aria-hidden="true">
              ▶ START <kbd>Enter</kbd>
            </span>
          </span>
        </button>
        <button type="button" className="dl-tile duel" data-nav disabled={!onOnline} onClick={onOnline}>
          <TilePicture>
            <span className="badge">{VS}</span>
          </TilePicture>
          <TileCaption name="1v1 Duel" sub="Online · point or dodge" />
        </button>
        <button type="button" className="dl-tile battle" data-nav disabled={!onBattle} onClick={onBattle}>
          <TilePicture>
            <span className="badge">{CROWN}</span>
          </TilePicture>
          <TileCaption name="Battle royale" sub="Online · up to 6" />
        </button>
        <button type="button" className="dl-tile top" data-nav onClick={onScores}>
          <TilePicture>
            <span className="badge">{TROPHY}</span>
          </TilePicture>
          <TileCaption
            name="Top scores"
            sub={leader && leader.best > 0 ? `Leader: ${leader.name}, ${leader.best}` : "Everyone's best"}
          />
        </button>
        <ShameTile onClick={onShame} />
        <button type="button" className="dl-tile opt" data-nav onClick={onOptions}>
          <TilePicture>
            <span className="badge">{SLIDERS}</span>
          </TilePicture>
          <TileCaption name="Options" sub="Sound, camera, calibration" />
        </button>
      </div>
      {message && (
        <p className="dl-err" role="status">
          {message}
        </p>
      )}
    </main>
  );
}
