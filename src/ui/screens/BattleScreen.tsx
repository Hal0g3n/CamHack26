import { useEffect, useRef, useState, type ReactNode } from 'react';
import { scheduleRoundBeats } from '../../audio/beatScheduler';
import { DEFAULT_BATTLE } from '../../engine';
import type { DirectionInputProvider } from '../../input/DirectionInputProvider';
import type { WebcamHeadTracker } from '../../input/webcam/WebcamHeadTracker';
import { performanceClock, timeoutScheduler } from '../../match/clock';
import type { MatchHost } from '../../match/MatchHost';
import { createRoundController } from '../../match/roundController';
import { useBattleStore, type BattleResultView } from '../../stores/battleStore';
import { useMatchStore } from '../../stores/matchStore';
import { rivalName } from '../describe';
import { makeGoofy } from '../dl/goofy';
import { HealthNotice } from '../HealthNotice';
import { EdgePulse } from '../hud/HudEffects';
import { SelfView } from '../hud/SelfView';
import { useDriftInReady } from '../useDriftInReady';
import { useFocusOnMount } from '../useFocusOnMount';
import { Arena, type RecalibrationProps } from './MatchScreen';

type Controller = ReturnType<typeof createRoundController>;

/** How long the "who got caught" overlay stays up. */
const SHOW_CAUGHT_MS = 2300;
const SHOW_SAFE_MS = 1100;

/** Drives this player's rounds. Once they are out, the battle carries on and they watch. */
function useBattleRun(input: DirectionInputProvider, host: MatchHost) {
  const controllerRef = useRef<Controller | null>(null);
  useEffect(() => {
    const controller = createRoundController({
      host,
      input,
      clock: performanceClock,
      scheduler: timeoutScheduler,
      audio: { scheduleRoundBeats },
      voidLateSchedule: true,
    });
    controller.start();
    controllerRef.current = controller;
    void input.start();
    return () => {
      controller.stop();
      controllerRef.current = null;
      input.stop();
    };
  }, [input, host]);
  return controllerRef;
}

const nameOf = (seat: number, mySeat: number, name: string) =>
  seat === mySeat ? 'You' : rivalName(name || `Player ${seat + 1}`);

/** Everyone's face and lives, along the top of the arena. */
function PlayerStrip() {
  const room = useBattleStore((s) => s.room);
  const thumbs = useBattleStore((s) => s.thumbs);
  const mySeat = useBattleStore((s) => s.mySeat);
  return (
    <div className="dl-bstrip">
      {room?.players.map((p) => (
        <div key={p.seat} className={p.alive ? '' : 'out'}>
          {thumbs[p.seat] ? <img src={thumbs[p.seat]} alt="" /> : <span className="ph" />}
          {nameOf(p.seat, mySeat, p.name)}
          <span className="lives" role="img" aria-label={`${p.lives} of ${DEFAULT_BATTLE.startingLives} lives`}>
            {Array.from({ length: DEFAULT_BATTLE.startingLives }, (_, i) => (
              <i key={i} className={i < p.lives ? '' : 'gone'} />
            ))}
          </span>
        </div>
      ))}
    </div>
  );
}

interface Shown {
  result: BattleResultView;
  goofy: Record<number, string>;
}

/** After each round: who was caught, with their goofy faces, made here from their snapshots. */
function CaughtOverlay() {
  const result = useBattleStore((s) => s.lastResult);
  const [shown, setShown] = useState<Shown | null>(null);
  useEffect(() => {
    if (!result) return;
    let live = true;
    const caught = result.outcomes.filter((o) => o.caught);
    const { thumbs } = useBattleStore.getState();
    void Promise.all(
      caught.map(async (o) => [o.seat, thumbs[o.seat] ? await makeGoofy(thumbs[o.seat]!) : ''] as const),
    ).then((pairs) => {
      if (live) setShown({ result, goofy: Object.fromEntries(pairs.filter(([, img]) => img)) });
    });
    const id = window.setTimeout(() => setShown(null), caught.length || result.saved ? SHOW_CAUGHT_MS : SHOW_SAFE_MS);
    return () => {
      live = false;
      window.clearTimeout(id);
    };
  }, [result]);
  const room = useBattleStore((s) => s.room);
  const mySeat = useBattleStore((s) => s.mySeat);
  if (!shown) return null;
  const { outcomes, saved, arrow } = shown.result;
  const caught = outcomes.filter((o) => o.caught);
  const knocked = saved ? 0 : caught.filter((o) => o.livesAfter === 0).length;
  const name = (seat: number) => nameOf(seat, mySeat, room?.players.find((p) => p.seat === seat)?.name ?? '');
  let title = 'Everyone survived!';
  if (saved) title = 'Everyone got caught. No lives lost!';
  else if (knocked) title = `${knocked} knocked out!`;
  else if (caught.length) title = 'Caught!';
  return (
    <div className="dl-boverlay" role="status">
      <div>
        <h3>{title}</h3>
        <div className="dl-outs">
          {caught.map((o) => (
            <figure key={o.seat}>
              {shown.goofy[o.seat] && <img src={shown.goofy[o.seat]} alt={`${name(o.seat)}, caught`} />}
              <figcaption>
                {name(o.seat)}
                <br />
                <span style={{ fontSize: 14 }}>
                  {saved ? 'saved!' : o.livesAfter === 0 ? 'OUT!' : `−1 life · ${o.livesAfter} left`}
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
        <p style={{ fontWeight: 900 }}>The finger pointed {arrow.toLowerCase()}.</p>
      </div>
    </div>
  );
}

export function BattleScreen({
  input,
  tracker,
  host,
  recalibration,
  onLeave,
}: {
  input: DirectionInputProvider;
  tracker: WebcamHeadTracker | null;
  host: MatchHost;
  /** The calibration screen, shown over the battle. Absent in keyboard mode. */
  recalibration?: (props: RecalibrationProps) => ReactNode;
  onLeave: () => void;
}) {
  const controller = useBattleRun(input, host);
  useDriftInReady(tracker);
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const out = useMatchStore((s) => s.phase === 'MATCH_OVER');
  const closed = useBattleStore((s) => s.closed);
  const [leaving, setLeaving] = useState(false);
  const [calibrating, setCalibrating] = useState(false);
  const openCalibration = () => {
    controller.current?.setHeld(true);
    setCalibrating(true);
  };
  // Stable, as the calibration screen requires.
  const [closeCalibration] = useState(() => () => {
    controller.current?.setHeld(false);
    setCalibrating(false);
  });

  return (
    <>
      {calibrating && recalibration && (
        <div className="dl-root" style={{ position: 'fixed', inset: 0, zIndex: 10, overflowY: 'auto' }}>
          {recalibration({ onDone: closeCalibration, onBack: closeCalibration, backLabel: 'Cancel' })}
        </div>
      )}
      <main inert={calibrating} className="dl-main" style={{ paddingTop: 8 }}>
        <h1 ref={heading} tabIndex={-1} className="sr-only">
          Battle royale
        </h1>
        <div className="dl-arena">
          <div className="dl-hud">
            <span className="dl-pill">Battle royale</span>
            <span />
            <button type="button" className="dl-btn sm" disabled={leaving} onClick={() => setLeaving(true)}>
              Leave
            </button>
          </div>
          <PlayerStrip />
          <Arena webcam={recalibration !== undefined} onRecalibrate={openCalibration} />
          {out && !closed && (
            <p className="dl-pill dl-spectate" role="status">
              You&apos;re out. Watching the rest…
            </p>
          )}
          <div className="dl-arena-foot">
            <HealthNotice input={input} />
          </div>
          <div className="dl-selfview">
            <SelfView input={input} />
          </div>
          <CaughtOverlay />
        </div>
        <EdgePulse />
        {(leaving || closed) && (
          <div className="dl-overlay">
            <div className="dl-card" role="group" aria-label={closed ? 'The host left' : 'Leave the battle?'} style={{ display: 'grid', gap: 12, justifyItems: 'center' }}>
              <p style={{ margin: 0, fontWeight: 900 }}>
                {closed ? 'The host left, so the battle is over.' : "Leave the battle? You'll be out."}
              </p>
              <button type="button" className="dl-btn" onClick={onLeave}>
                {closed ? 'Back' : 'Leave'}
              </button>
              {!closed && (
                <button type="button" className="dl-btn go" onClick={() => setLeaving(false)}>
                  Keep playing
                </button>
              )}
            </div>
          </div>
        )}
      </main>
    </>
  );
}
