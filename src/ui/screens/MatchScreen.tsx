import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { scheduleRoundBeats } from '../../audio/beatScheduler';
import type { DirectionInputProvider } from '../../input/DirectionInputProvider';
import type { WebcamHeadTracker } from '../../input/webcam/WebcamHeadTracker';
import { performanceClock, timeoutScheduler } from '../../match/clock';
import { createLocalMatchHost } from '../../match/LocalMatchHost';
import type { MatchHost } from '../../match/MatchHost';
import { createRoundController } from '../../match/roundController';
import { useMatchStore } from '../../stores/matchStore';
import { useSessionStore } from '../../stores/sessionStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { HealthNotice } from '../HealthNotice';
import { useFocusOnMount } from '../useFocusOnMount';
import { Countdown } from '../hud/Countdown';
import { BeatLines, EdgePulse } from '../hud/HudEffects';
import { Choice, Reveal } from '../hud/Reveal';
import { SelfView } from '../hud/SelfView';
import { TopBar } from '../hud/TopBar';
import { Panel } from '../kit/Panel';
import { GlossButton } from '../kit/GlossButton';

/** Drift correction runs during `READY` only. */
function useDriftInReady(tracker: WebcamHeadTracker | null) {
  useEffect(() => {
    if (!tracker) return;
    const apply = (phase: string) => tracker.setDriftEnabled(phase === 'READY');
    apply(useMatchStore.getState().phase);
    const off = useMatchStore.subscribe((s) => apply(s.phase));
    return () => {
      off();
      tracker.setDriftEnabled(false);
    };
  }, [tracker]);
}

/** Creates the host and controller for one run. */
function useEndlessRun(input: DirectionInputProvider) {
  /** Set from the third void until the run resumes. */
  const mustRecalibrate = useRef(false);
  const hostRef = useRef<MatchHost | null>(null);
  const goTo = useSessionStore((s) => s.goTo);
  useEffect(() => {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
    const newHost = createLocalMatchHost({ seed, clock: performanceClock });
    const controller = createRoundController({
      host: newHost,
      input,
      clock: performanceClock,
      scheduler: timeoutScheduler,
      audio: { scheduleRoundBeats },
    });
    controller.start();
    // Subscribed after the controller, whose start() resets the match store.
    const offBest = newHost.subscribe((e) => {
      if (e.type !== 'MATCH_OVER') return;
      const newBest = useSettingsStore.getState().recordScore(e.state.score);
      useMatchStore.setState({ newBest });
    });
    const offRecalibrate = newHost.subscribe((e) => {
      if (e.type === 'ROUND_RESULT' && e.recalibrate) mustRecalibrate.current = true;
      if (e.type === 'RESUMED') mustRecalibrate.current = false;
    });
    // Subscribed after start(), so a finished earlier run in the store cannot end this one.
    const offOver = useMatchStore.subscribe((s) => {
      if (s.phase === 'MATCH_OVER') goTo('results');
    });
    void input.start();
    hostRef.current = newHost;
    return () => {
      offOver();
      offBest();
      offRecalibrate();
      controller.stop();
      input.stop();
    };
  }, [input, goTo]);
  const run: { host: RefObject<MatchHost | null>; mustRecalibrate: RefObject<boolean> } = {
    host: hostRef,
    mustRecalibrate,
  };
  return run;
}

function RoundStatus({ webcam, onRecalibrate }: { webcam: boolean; onRecalibrate: () => void }) {
  const phase = useMatchStore((s) => s.phase);
  const beat = useMatchStore((s) => s.beat);
  const facePrompt = useMatchStore((s) => s.facePrompt);
  const ownReading = useMatchStore((s) => s.ownReading);
  const result = useMatchStore((s) => s.lastResult);
  if (result) {
    return <Reveal readings={result.readings} outcome={result.outcome} />;
  }
  if (ownReading) return <Choice who="You" reading={ownReading} />;
  if (phase !== 'READY') return <Countdown beat={beat} />;
  return (
    <div className="flex flex-col items-center gap-3">
      <p className="font-display text-3xl">Hold still, face front.</p>
      {facePrompt && (
        <div role="status" className="flex flex-col items-center gap-2">
          <p>{webcam ? 'Face front to start.' : 'Face front (release the arrow keys) to start.'}</p>
          {webcam && (
            <GlossButton variant="primary" size="sm" onClick={onRecalibrate}>
              Recalibrate
            </GlossButton>
          )}
        </div>
      )}
    </div>
  );
}

/** The pause and leave dialogs. Focus moves into each one as it opens. */
function Dialog({ label, children }: { label: string; children: ReactNode }) {
  const ref = useFocusOnMount<HTMLDivElement>();
  return (
    <div className="fixed inset-0 z-10 flex items-center justify-center bg-ink/60 p-4">
      <Panel
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-label={label}
        className="flex max-w-sm flex-col items-center gap-3"
      >
        {children}
      </Panel>
    </div>
  );
}

export interface RecalibrationProps {
  onDone: () => void;
  onBack: () => void;
  backLabel: string;
}

export function MatchScreen({
  input,
  tracker,
  scene,
  recalibration,
}: {
  input: DirectionInputProvider;
  tracker: WebcamHeadTracker | null;
  scene: ReactNode;
  /** The calibration screen, shown over the paused match. Absent in keyboard mode. */
  recalibration?: (props: RecalibrationProps) => ReactNode;
}) {
  const { host, mustRecalibrate } = useEndlessRun(input);
  useDriftInReady(tracker);
  const phase = useMatchStore((s) => s.phase);
  const pauseReason = useMatchStore((s) => s.pauseReason);
  const [leaving, setLeaving] = useState(false);
  // 'required' after three voids; 'optional' from the "face front" prompt.
  const [calibrating, setCalibrating] = useState<'required' | 'optional' | null>(null);
  const needsCalibration = recalibration !== undefined;
  const heading = useFocusOnMount<HTMLHeadingElement>();
  // When a dialog closes, focus returns to the Pause button.
  const pauseButton = useRef<HTMLButtonElement>(null);
  const dialogOpen = leaving || phase === 'PAUSED';
  const dialogWasOpen = useRef(false);
  useEffect(() => {
    if (dialogWasOpen.current && !dialogOpen) pauseButton.current?.focus();
    dialogWasOpen.current = dialogOpen;
  }, [dialogOpen]);
  const required = needsCalibration && pauseReason === 'RECALIBRATE';

  const resume = () => {
    setLeaving(false);
    // After three voids, only a finished calibration resumes the run.
    if (needsCalibration && mustRecalibrate.current) return;
    host.current?.resume();
  };

  const openFromPrompt = () => {
    host.current?.pause();
    setCalibrating('optional');
  };

  // Stable, as the calibration screen requires.
  const [calibrationDone] = useState(() => () => {
    setCalibrating(null);
    mustRecalibrate.current = false;
    host.current?.resume();
  });
  const calibrationBack = () => {
    setCalibrating(null);
    if (calibrating === 'optional') host.current?.resume();
  };

  return (
    <>
      {calibrating && recalibration && (
        <div className="fixed inset-0 z-10 overflow-y-auto bg-cobalt">
          {recalibration({
            onDone: calibrationDone,
            onBack: calibrationBack,
            backLabel: calibrating === 'required' ? 'Back to pause' : 'Cancel',
          })}
        </div>
      )}
      <main
        inert={calibrating !== null}
        className="safe-area mx-auto flex h-dvh w-full max-w-xl flex-col gap-2 text-center landscape:grid landscape:max-w-6xl landscape:grid-cols-[minmax(0,1fr)_minmax(18rem,26rem)] landscape:grid-rows-[auto_minmax(0,1fr)_auto]"
      >
        <h1 ref={heading} tabIndex={-1} className="sr-only">
          Endless run
        </h1>
        <div className="landscape:col-span-2">
          <TopBar />
        </div>
        <div className="relative min-h-0 flex-1 overflow-hidden landscape:row-span-2">
          {scene}
          <BeatLines />
        </div>
        {/* A fixed height, so the 3D view does not resize during a round. */}
        <section className="flex h-[clamp(12rem,30dvh,15rem)] shrink-0 flex-col items-center justify-center overflow-y-auto landscape:h-auto landscape:min-h-0">
          <RoundStatus webcam={needsCalibration} onRecalibrate={openFromPrompt} />
        </section>
        <footer className="flex flex-col items-center gap-1">
          <HealthNotice input={input} />
          <div className="flex w-full items-end gap-2">
            <SelfView input={input} />
            {/* The right-hand space is left for the mute button. */}
            <div className="flex grow flex-wrap justify-center gap-2 pr-14">
              <GlossButton
                ref={pauseButton}
                variant="primary"
                size="sm"
                disabled={dialogOpen}
                onClick={() => host.current?.pause()}
              >
                Pause
              </GlossButton>
              <GlossButton
                variant="plain"
                size="sm"
                disabled={leaving}
                onClick={() => {
                  host.current?.pause();
                  setLeaving(true);
                }}
              >
                Leave
              </GlossButton>
            </div>
          </div>
        </footer>
        <EdgePulse />
        {leaving ? (
          <Dialog key="leave" label="Leave the run?">
            <p>End this run? Your score counts.</p>
            <GlossButton onClick={() => host.current?.leave()}>End run</GlossButton>
            <GlossButton variant="primary" onClick={resume}>
              Keep playing
            </GlossButton>
          </Dialog>
        ) : (
          phase === 'PAUSED' && (
            <Dialog key="pause" label="Paused">
              <p>
                {pauseReason === 'RECALIBRATE'
                  ? `Paused: too many void rounds in a row. Recalibrate${required ? ' to resume.' : ', then resume.'}`
                  : 'Paused'}
              </p>
              {required ? (
                <GlossButton onClick={() => setCalibrating('required')}>Recalibrate</GlossButton>
              ) : (
                <GlossButton onClick={resume}>Resume</GlossButton>
              )}
              <GlossButton variant="plain" onClick={() => setLeaving(true)}>
                Leave
              </GlossButton>
            </Dialog>
          )
        )}
      </main>
    </>
  );
}
