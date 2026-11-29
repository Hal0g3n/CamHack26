import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { scheduleRoundBeats } from '../../audio/beatScheduler';
import { DEFAULT_RULES, type Role } from '../../engine';
import type { DirectionInputProvider } from '../../input/DirectionInputProvider';
import type { WebcamHeadTracker } from '../../input/webcam/WebcamHeadTracker';
import { performanceClock, timeoutScheduler } from '../../match/clock';
import type { MatchHost } from '../../match/MatchHost';
import type { Beat } from '../../match/phases';
import { createRoundController } from '../../match/roundController';
import type { VideoChannel } from '../../net/socket';
import { DEFAULT_NET } from '../../protocol/config';
import { useMatchStore } from '../../stores/matchStore';
import { useSessionStore } from '../../stores/sessionStore';
import { outcomeText, voidHint } from '../describe';
import { Dialog } from '../Dialog';
import { HealthNotice } from '../HealthNotice';
import { Hand, type HandPose } from '../dl/Hand';
import { ConnectionNotice } from '../hud/ConnectionNotice';
import { Countdown } from '../hud/Countdown';
import { OwnCam, RivalCam, useSendVideo } from '../hud/DuelVideo';
import { BeatLines, EdgePulse } from '../hud/HudEffects';
import { Reveal } from '../hud/Reveal';
import { VersusTopBar } from '../hud/VersusTopBar';
import { RoleBadge } from '../kit/Badge';
import { Button } from '../kit/Button';
import { useDriftInReady } from '../useDriftInReady';
import { useFocusOnMount } from '../useFocusOnMount';
import { useRivalName } from '../useRivalName';
import type { RecalibrationProps } from './MatchScreen';

type Controller = ReturnType<typeof createRoundController>;

/** Drives the match for as long as this screen is shown. */
function useVersusRun(input: DirectionInputProvider, host: MatchHost) {
  const controllerRef = useRef<Controller | null>(null);
  const goTo = useSessionStore((s) => s.goTo);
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
    // Subscribed after start(), so a finished earlier match in the store cannot end this one.
    const offOver = useMatchStore.subscribe((s) => {
      if (s.phase === 'MATCH_OVER') goTo('versusResults');
    });
    // The match may already have ended as the screen opened.
    if (useMatchStore.getState().phase === 'MATCH_OVER') goTo('versusResults');
    void input.start();
    return () => {
      offOver();
      controller.stop();
      controllerRef.current = null;
      input.stop();
    };
  }, [input, host, goTo]);
  return controllerRef as RefObject<Controller | null>;
}

/** Shown once this player has been ready for a while with no round. */
function WaitingHint({ rival }: { rival: string }) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setLate(true), DEFAULT_NET.readyHintMs);
    return () => clearTimeout(id);
  }, []);
  return <p role="status">{late ? `Waiting for ${rival}…` : ''}</p>;
}

const ROLE_HELP: Record<Role, { title: string; help: (rival: string) => string; cue: string }> = {
  ATTACKER: {
    title: 'You attack',
    help: (rival) =>
      `On LOOK!, turn your head to point. If ${rival} looks the same way, you catch them.`,
    cue: 'Point on LOOK!',
  },
  DEFENDER: {
    title: 'You dodge',
    help: (rival) => `On LOOK!, look a different way from where ${rival} points.`,
    cue: 'Dodge on LOOK!',
  },
};

/** The big role card: before each countdown, and at the role swap. */
function RoleCard({ role, rival, swapped }: { role: Role; rival: string; swapped: boolean }) {
  const { title, help } = ROLE_HELP[role];
  return (
    <div role="status" className="flex max-w-md flex-col items-center gap-2">
      {swapped && <p className="font-display text-xl text-pop">Swap!</p>}
      <RoleBadge role={role} />
      <p className="font-display text-3xl">{title}</p>
      <p>{help(rival)}</p>
      {!swapped && <p className="text-sm">Get ready… keep facing front.</p>}
    </div>
  );
}

const STEPS: readonly Beat[] = ['READY', 'SET', 'LOOK!'];

/** READY, SET, LOOK! as three steps, so players can see how long is left. */
function BeatSteps({ beat }: { beat: Beat | null }) {
  const at = beat ? STEPS.indexOf(beat) : -1;
  return (
    <ol className="flex gap-2" aria-hidden="true">
      {STEPS.map((step, i) => (
        <li
          key={step}
          className={`rounded-full border-3 border-ink px-3 py-0.5 font-display text-sm ${
            i <= at ? 'bg-yellow text-ink' : 'bg-card opacity-50'
          }`}
        >
          {step}
        </li>
      ))}
    </ol>
  );
}

function RoundStatus({ webcam, onRecalibrate }: { webcam: boolean; onRecalibrate: () => void }) {
  const phase = useMatchStore((s) => s.phase);
  const beat = useMatchStore((s) => s.beat);
  const facePrompt = useMatchStore((s) => s.facePrompt);
  const readySent = useMatchStore((s) => s.readySent);
  const roundScheduled = useMatchStore((s) => s.roundScheduled);
  const role = useMatchStore((s) => s.role);
  const ownReading = useMatchStore((s) => s.ownReading);
  const result = useMatchStore((s) => s.lastResult);
  const mySeat = useMatchStore((s) => s.mySeat);
  const consecutive = useMatchStore((s) => s.voidConsecutive[s.mySeat]);
  const total = useMatchStore((s) => s.voidTotal[s.mySeat]);
  const rival = useRivalName();

  if (phase === 'ROLE_SWAP') return <RoleCard role={role} rival={rival} swapped />;
  if (result) {
    const { readings, outcome, myRole } = result;
    const voidsLeft = Math.min(
      DEFAULT_RULES.voidConsecutiveLimit - consecutive,
      DEFAULT_RULES.voidTotalLimit - total,
    );
    const hint = voidHint(outcome, mySeat);
    return (
      <div className="flex flex-col items-center gap-2">
        <Reveal
          mine={readings[mySeat]}
          theirs={readings[mySeat === 0 ? 1 : 0]}
          rival={rival}
          kind={outcome.kind}
          text={outcomeText(outcome, { mySeat, myRole, rival })}
          choices={false}
        />
        {hint && consecutive > 0 && voidsLeft > 0 && (
          <p>
            {hint} {voidsLeft} more {voidsLeft === 1 ? 'void' : 'voids'} like this and you forfeit.
          </p>
        )}
      </div>
    );
  }
  if (ownReading) return <p className="font-display text-2xl">Locked in!</p>;
  if (phase === 'READY' && roundScheduled)
    return <RoleCard role={role} rival={rival} swapped={false} />;
  if (phase !== 'READY')
    return (
      <div className="flex flex-col items-center gap-2">
        <Countdown beat={beat} />
        <BeatSteps beat={beat} />
        <p className="font-display text-lg">
          {ROLE_HELP[role].cue} {beat !== 'LOOK!' && 'Stay still until then.'}
        </p>
      </div>
    );
  return (
    <div className="flex flex-col items-center gap-3">
      <p className="font-display text-2xl">Hold still, face front.</p>
      <p className="text-sm">The next round starts when you are both ready.</p>
      {readySent && <WaitingHint rival={rival} />}
      {facePrompt && !readySent && (
        <div role="status" className="flex flex-col items-center gap-2">
          <p>
            {webcam ? 'Face front to start.' : 'Face front (release the arrow keys) to start.'}{' '}
            After {DEFAULT_NET.readyForfeitMs / 1000} s without it, you forfeit.
          </p>
          {webcam && (
            <Button variant="plain" size="sm" onClick={onRecalibrate}>
              Re-centre
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/** The rival's cartoon hand, shown only while they attack. */
function RivalHand() {
  const beat = useMatchStore((s) => s.beat);
  const role = useMatchStore((s) => s.role);
  const result = useMatchStore((s) => s.lastResult);
  const mySeat = useMatchStore((s) => s.mySeat);
  if ((result?.myRole ?? role) !== 'DEFENDER') return null;
  const reading = result?.readings[mySeat === 0 ? 1 : 0];
  let pose: HandPose = 'fist';
  if (reading?.kind === 'DIRECTION') pose = reading.direction;
  else if (beat && !result) pose = 'shake';
  return <Hand key={`${beat ?? ''}-${result ? 'r' : ''}`} pose={pose} />;
}

export function VersusScreen({
  input,
  tracker,
  host,
  video,
  sendsVideo,
  recalibration,
  onLeave,
}: {
  input: DirectionInputProvider;
  tracker: WebcamHeadTracker | null;
  host: MatchHost;
  /** Live video with the opponent, both ways (MULTIPLAYER §6.1). */
  video: VideoChannel | null;
  /** False for a player on the stock avatar: they receive video but send none. */
  sendsVideo: boolean;
  /** The calibration screen, shown over the match. Absent in keyboard mode. */
  recalibration?: (props: RecalibrationProps) => ReactNode;
  /** Leaves the room, which forfeits the match. */
  onLeave: () => void;
}) {
  const controller = useVersusRun(input, host);
  useSendVideo(video, input, sendsVideo);
  const rival = useRivalName();
  useDriftInReady(tracker);
  const [leaving, setLeaving] = useState(false);
  const [calibrating, setCalibrating] = useState(false);
  const heading = useFocusOnMount<HTMLHeadingElement>();
  // When the dialog closes, focus returns to the Leave button.
  const leaveButton = useRef<HTMLButtonElement>(null);

  // No `ready` is sent during a calibration. The ready limit keeps running.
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
        <div className="dl-root fixed inset-0 z-10 overflow-y-auto pt-4">
          {recalibration({
            onDone: closeCalibration,
            onBack: closeCalibration,
            backLabel: 'Cancel',
          })}
        </div>
      )}
      <main
        inert={calibrating}
        className="safe-area mx-auto flex min-h-dvh w-full max-w-6xl flex-col gap-3 text-center"
      >
        <h1 ref={heading} tabIndex={-1} className="sr-only">
          Online match
        </h1>
        <VersusTopBar />
        {/* Your camera, the round, their camera (reference sketches, 2026-11-29). */}
        <section className="dl-duel">
          <OwnCam input={input} />
          <div className="mid">
            {/* A fixed height, so the hand does not jump as the text changes. */}
            <div className="status">
              <RoundStatus webcam={recalibration !== undefined} onRecalibrate={openCalibration} />
            </div>
            <div className="dl-arena">
              <RivalHand />
              <BeatLines />
            </div>
          </div>
          <RivalCam video={video} rival={rival} />
        </section>
        <footer className="flex flex-col items-center gap-1">
          <ConnectionNotice />
          <HealthNotice input={input} />
          <div className="flex w-full items-end gap-2">
            {/* The right-hand space is left for the mute button. */}
            <div className="flex grow flex-wrap justify-center gap-2 pr-14">
              <Button
                ref={leaveButton}
                variant="plain"
                size="sm"
                disabled={leaving}
                onClick={() => setLeaving(true)}
              >
                Leave
              </Button>
            </div>
          </div>
        </footer>
        <EdgePulse />
        {leaving && (
          <Dialog label="Leave the match?">
            <p>Leaving forfeits the match. It does not pause while you decide.</p>
            <Button onClick={onLeave}>Forfeit and leave</Button>
            <Button
              variant="plain"
              onClick={() => {
                setLeaving(false);
                // The button is enabled again only after this render.
                queueMicrotask(() => leaveButton.current?.focus());
              }}
            >
              Keep playing
            </Button>
          </Dialog>
        )}
      </main>
    </>
  );
}
