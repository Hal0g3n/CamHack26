import { useEffect, useMemo, useRef } from 'react';
import { currentProfile, useProfileStore, type ShameShot } from '../../stores/profileStore';
import { useShameImage } from '../kit/WantedPoster';
import { HandArt } from '../dl/Hand';
import { useConsoleNav } from '../dl/useConsoleNav';

const SLIDERS = (
  <svg className="icon" viewBox="0 0 120 100" aria-hidden="true">
    <g stroke="#1d1a39" strokeWidth="7" strokeLinecap="round">
      <path d="M10 20h100M10 50h100M10 80h100" />
    </g>
    <g fill="#fff" stroke="#1d1a39" strokeWidth="6">
      <circle cx="38" cy="20" r="12" />
      <circle cx="82" cy="50" r="12" />
      <circle cx="54" cy="80" r="12" />
    </g>
  </svg>
);
const TROPHY = (
  <svg className="icon" viewBox="0 0 100 100" aria-hidden="true">
    <g stroke="#1d1a39" strokeWidth="6" strokeLinejoin="round">
      <path d="M24 18h52v18a26 26 0 0 1-52 0z" fill="#ffd23f" />
      <path d="M24 24H10v6a16 16 0 0 0 16 16M76 24h14v6a16 16 0 0 1-16 16" fill="none" />
      <path d="M44 62h12v14H44z" fill="#ffd23f" />
      <rect x="30" y="76" width="40" height="12" rx="3" fill="#fff" />
    </g>
  </svg>
);
const VS = (
  <svg className="icon" viewBox="0 0 110 70" aria-hidden="true">
    <text x="55" y="52" textAnchor="middle" fontFamily="Bungee, Impact, sans-serif" fontSize="46" fill="#ffd23f" stroke="#1d1a39" strokeWidth="4" paintOrder="stroke">
      VS
    </text>
  </svg>
);
const CROWN = (
  <svg className="icon" viewBox="0 0 120 90" aria-hidden="true">
    <path d="M10 74 18 22l26 26L60 10l16 38 26-26 8 52z" fill="#ffd23f" stroke="#1d1a39" strokeWidth="6" strokeLinejoin="round" />
    <circle cx="60" cy="56" r="8" fill="#ff4f6d" />
  </svg>
);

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
      <span className="wanted" aria-hidden="true">
        WANTED
      </span>
      <span className="mug" aria-hidden="true">
        {face ? <img src={face} alt="" /> : <span />}
      </span>
      <span className="tname">Hall of Shame</span>
      <span className="tsub">
        {count} poster{count === 1 ? '' : 's'}
      </span>
    </button>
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
  return (
    <main className="dl-main" inert={covered}>
      <div className="dl-hometop">
        {me && (
          <div className="dl-chip">
            {me.photo ? <img src={me.photo} alt="" /> : <span />}
            <div>
              <b>{me.name}</b>
              <span className="dl-muted">Best: {me.best} dodges</span>
            </div>
          </div>
        )}
        {tracking && <TrackingPill status={tracking} onCalibrate={onCalibrate} />}
      </div>
      <div className="dl-tiles">
        <button ref={play} type="button" className="dl-tile play" data-nav data-first disabled={!onPlay} onClick={onPlay}>
          <HandArt className="tile-hand" />
          <span className="tname">Don&apos;t Look!</span>
          <span className="tsub">{onPlay ? 'Play solo' : 'Loading…'}</span>
        </button>
        <button type="button" className="dl-tile battle" data-nav disabled={!onBattle} onClick={onBattle}>
          {CROWN}
          <span className="tname">Battle royale</span>
          <span className="tsub">Online · last one standing</span>
        </button>
        <button type="button" className="dl-tile duel" data-nav disabled={!onOnline} onClick={onOnline}>
          {VS}
          <span className="tname">1v1 Duel</span>
          <span className="tsub">Online · point or dodge</span>
        </button>
        <button type="button" className="dl-tile opt" data-nav onClick={onOptions}>
          {SLIDERS}
          <span className="tname">Options</span>
        </button>
        <ShameTile onClick={onShame} />
        <button type="button" className="dl-tile usr" data-nav onClick={onPlayers}>
          <div className="dl-faces">
            {profiles.slice(0, 4).map((p) => (p.photo ? <img key={p.id} src={p.photo} alt="" /> : <span key={p.id} />))}
            {profiles.length < 4 && <span />}
          </div>
          <span className="tname">Switch player</span>
          <span className="tsub">
            {profiles.length} player{profiles.length === 1 ? '' : 's'} · or add a new one
          </span>
        </button>
        <button type="button" className="dl-tile top" data-nav onClick={onScores}>
          {TROPHY}
          <span className="tname">Top scores</span>
          <span className="tsub">
            {leader && leader.best > 0 ? `Leader: ${leader.name}, ${leader.best}` : "Everyone's best"}
          </span>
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
