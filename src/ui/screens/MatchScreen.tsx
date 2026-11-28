import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { scheduleRoundBeats } from '../../audio/beatScheduler';
import { DEFAULT_RULES } from '../../engine';
import type { DirectionInputProvider } from '../../input/DirectionInputProvider';
import type { WebcamHeadTracker } from '../../input/webcam/WebcamHeadTracker';
import { performanceClock, timeoutScheduler } from '../../match/clock';
import { createLocalMatchHost } from '../../match/LocalMatchHost';
import type { MatchHost } from '../../match/MatchHost';
import { createRoundController } from '../../match/roundController';
import { useMatchStore } from '../../stores/matchStore';
import { useSessionStore } from '../../stores/sessionStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { outcomeText, readingText } from '../describe';
import { HealthNotice } from '../HealthNotice';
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

const hearts = (lives: number) =>
  '♥'.repeat(lives) + '♡'.repeat(Math.max(0, DEFAULT_RULES.startingLives - lives));

function Hud() {
  const lives = useMatchStore((s) => s.lives[0]);
  const score = useMatchStore((s) => s.score);
  const beatMs = useMatchStore((s) => s.beatMs);
  const best = useSettingsStore((s) => s.bestScore);
  return (
    <header className="flex w-full flex-wrap justify-between gap-2 text-xl">
      <p aria-label={`${lives} lives`}>You {hearts(lives)}</p>
      <p>
        Score {score} · Best {Math.max(best, score)}
      </p>
      <p>♩ {Math.round(60000 / beatMs)} BPM</p>
    </header>
  );
}

function RoundStatus({ webcam, onRecalibrate }: { webcam: boolean; onRecalibrate: () => void }) {
  const phase = useMatchStore((s) => s.phase);
  const beat = useMatchStore((s) => s.beat);
  const facePrompt = useMatchStore((s) => s.facePrompt);
  const ownReading = useMatchStore((s) => s.ownReading);
  const result = useMatchStore((s) => s.lastResult);
  return (
    <section className="flex flex-col items-center gap-2">
      <p className="text-sm">Phase: {phase}</p>
      <p className="font-display text-3xl text-lime">🛡 DODGE!</p>
      <p className="min-h-24 font-display text-7xl">{beat}</p>
      {phase === 'READY' && <p>Hold still, face front.</p>}
      {facePrompt && (
        <div role="status" className="flex flex-col items-center gap-2">
          <p>{webcam ? 'Face front to start.' : 'Face front (release the arrow keys) to start.'}</p>
          {webcam && <GlossButton onClick={onRecalibrate}>Recalibrate</GlossButton>}
        </div>
      )}
      {!result && ownReading && <p>You: {readingText(ownReading)}</p>}
      <div className="min-h-20 text-xl" aria-live="polite">
        {result && (
          <>
            <p>
              You: {readingText(result.readings[0])} · AI: {readingText(result.readings[1])}
            </p>
            <p className="font-display text-3xl">{outcomeText(result.outcome)}</p>
          </>
        )}
      </div>
    </section>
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
        <div className="fixed inset-0 z-10 overflow-y-auto bg-cobalt pb-20">
          {recalibration({
            onDone: calibrationDone,
            onBack: calibrationBack,
            backLabel: calibrating === 'required' ? 'Back to pause' : 'Cancel',
          })}
        </div>
      )}
      <main
        inert={calibrating !== null}
        className="mx-auto flex max-w-xl flex-col items-center gap-4 p-4 text-center"
      >
        <Hud />
        {scene}
        <RoundStatus webcam={needsCalibration} onRecalibrate={openFromPrompt} />
        <HealthNotice input={input} />
        {leaving ? (
          <div
            role="group"
            aria-label="Leave the run?"
            className="flex flex-col items-center gap-2"
          >
            <p>End this run? Your score counts.</p>
            <GlossButton onClick={() => host.current?.leave()}>End run</GlossButton>
            <GlossButton onClick={resume}>Keep playing</GlossButton>
          </div>
        ) : phase === 'PAUSED' ? (
          <div className="flex flex-col items-center gap-2">
            <p role="status">
              {pauseReason === 'RECALIBRATE'
                ? `Paused: too many void rounds in a row. Recalibrate${required ? ' to resume.' : ', then resume.'}`
                : 'Paused'}
            </p>
            {required ? (
              <GlossButton onClick={() => setCalibrating('required')}>Recalibrate</GlossButton>
            ) : (
              <GlossButton onClick={resume}>Resume</GlossButton>
            )}
            <GlossButton onClick={() => setLeaving(true)}>Leave</GlossButton>
          </div>
        ) : (
          <div className="flex gap-2">
            <GlossButton onClick={() => host.current?.pause()}>Pause</GlossButton>
            <GlossButton
              onClick={() => {
                host.current?.pause();
                setLeaving(true);
              }}
            >
              Leave
            </GlossButton>
          </div>
        )}
      </main>
    </>
  );
}
