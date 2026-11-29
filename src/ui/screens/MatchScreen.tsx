import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import {
  DEFAULT_CHAOS,
  DEFAULT_TIMING,
  isDefaultSolo,
  type ChaosRound,
  type Direction,
  type RoundOutcome,
  type RoundReading,
} from '../../engine';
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
import { currentProfile, useProfileStore } from '../../stores/profileStore';
import { openCamera } from '../../vision/camera';
import { HealthNotice } from '../HealthNotice';
import { useDriftInReady } from '../useDriftInReady';
import { useFocusOnMount } from '../useFocusOnMount';
import { EdgePulse } from '../hud/HudEffects';
import { SelfView } from '../hud/SelfView';
import { Hearts } from '../kit/Hearts';
import { makeGoofy } from '../dl/goofy';
import { Hand, type HandPose } from '../dl/Hand';
import { createKillcam, playReplay, type Killcam } from '../dl/killcam';

/** Creates the host and controller for one run. */
function useEndlessRun(input: DirectionInputProvider) {
  /** Set from the third void until the run resumes. */
  const mustRecalibrate = useRef(false);
  const hostRef = useRef<MatchHost | null>(null);
  const goTo = useSessionStore((s) => s.goTo);
  useEffect(() => {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
    // The pre-game options are fixed for the whole run.
    const options = useSettingsStore.getState().solo;
    const counts = isDefaultSolo(options);
    const newHost = createLocalMatchHost({ seed, clock: performanceClock, options });
    const controller = createRoundController({
      host: newHost,
      input,
      clock: performanceClock,
      scheduler: timeoutScheduler,
      audio: { scheduleRoundBeats },
    });
    controller.start();
    // start() resets the match store to the default options.
    useMatchStore.setState({ solo: options, lives: [options.lives, options.lives] });
    // Subscribed after the controller, whose start() resets the match store.
    const offBest = newHost.subscribe((e) => {
      if (e.type !== 'MATCH_OVER') return;
      // Only runs with the default options set a best, so scores stay comparable.
      const deviceBest = counts && useSettingsStore.getState().recordScore(e.state.score);
      // Each local player also keeps their own best (Top scores).
      const hasPlayer = useProfileStore.getState().currentId !== null;
      const playerBest = useProfileStore.getState().recordRun(e.state.score, counts);
      useMatchStore.setState({ newBest: hasPlayer ? playerBest : deviceBest });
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

const lower = (d: Direction) => d.toLowerCase();
const aiDirection = (r: RoundReading | null | undefined): Direction | null =>
  r?.kind === 'DIRECTION' ? r.direction : null;

/** The chant shown for each countdown beat: the third CHAM is "LOOK!". */
const CHANT: Record<string, string> = { '3': 'Ready…', '2': 'CHAM', '1': 'CHAM', 'LOOK!': 'CHAM!' };

function resultWords(
  you: RoundReading | null,
  ai: Direction | null,
  outcome: RoundOutcome,
  chaos: ChaosRound | null = null,
) {
  if (outcome.kind === 'VOID') return { text: 'Lost you!', tone: '', hint: "Tracking dropped out, so that round doesn't count." };
  if (outcome.kind === 'FORFEIT') return { text: 'No attack', tone: '', hint: '' };
  const pointed = ai ? `I pointed ${lower(ai)}` : 'I pointed';
  if (outcome.kind === 'SAFE') {
    const went = you?.kind === 'DIRECTION' ? `, you went ${lower(you.direction)}.` : '.';
    const points = 1 + (chaos ? DEFAULT_CHAOS.bonusScore : 0);
    return { text: `${chaos ? 'Double! ' : 'Out of sync! '}+${points}`, tone: 'safe', hint: pointed + went };
  }
  // Left / right only: the host judged an up or down turn as no turn.
  if (you?.kind === 'DIRECTION' && ai && (you.direction === 'UP' || you.direction === 'DOWN') && you.direction !== ai)
    return { text: 'Caught!', tone: 'caught', hint: `You looked ${lower(you.direction)}. Only left and right count!` };
  if (you?.kind === 'NEUTRAL' && you.reason === 'FALSE_START')
    return { text: 'Too early!', tone: 'caught', hint: 'Too early! You moved before the last CHAM.' };
  if (you?.kind === 'NEUTRAL') return { text: 'In sync! Caught!', tone: 'caught', hint: 'You froze! Turn on the last CHAM.' };
  const looked = you?.kind === 'DIRECTION' ? lower(you.direction) : 'there';
  return { text: 'In sync! Caught!', tone: 'caught', hint: `You looked ${looked}. ${pointed}. Totally in sync!` };
}

/** What each out-of-sync round does, shown on its banner and through its countdown. */
const CHAOS_TEXT: Record<ChaosRound['kind'], { banner: string; during: string }> = {
  LAG: { banner: 'Your camera is running a second late. Trust your neck, not the screen!', during: 'Your camera is lagging…' },
  LIAR: { banner: "I'll shout a direction. Maybe true, maybe not. Don't let it pull you!", during: "Don't listen to me!" },
  OFFBEAT: { banner: 'The last CHAM will keep you waiting. Hold your nerve!', during: 'Hold your nerve…' },
  DESYNC: { banner: "Sound and picture are out of sync. Watch, don't listen!", during: "Watch, don't listen!" },
};

/** LIAR: the shout, spoken if sound is on. Speech never leaves the device. */
function speak(word: string) {
  try {
    if (useSettingsStore.getState().mute || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(word);
    u.rate = 1.6;
    u.pitch = 1.2;
    u.volume = useSettingsStore.getState().volume;
    speechSynthesis.speak(u);
  } catch {
    // Speech is a bonus; the shout is also on screen.
  }
}

/** OFFBEAT: true once the second CHAM's beat has passed and the long wait has begun. */
function useOffbeatWait(active: boolean, beatMs: number) {
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    if (!active) return;
    const id = window.setTimeout(() => setWaiting(true), beatMs);
    return () => {
      window.clearTimeout(id);
      setWaiting(false);
    };
  }, [active, beatMs]);
  return active && waiting;
}

/**
 * The 2D arena: sunburst, the cartoon hand and the CHAM chant, all read from the match store.
 * Battle royale uses it too; there the finger is the host referee's.
 */
export function Arena({ webcam, onRecalibrate }: { webcam: boolean; onRecalibrate: () => void }) {
  const phase = useMatchStore((s) => s.phase);
  const beat = useMatchStore((s) => s.beat);
  const beatMs = useMatchStore((s) => s.beatMs);
  const facePrompt = useMatchStore((s) => s.facePrompt);
  const ownReading = useMatchStore((s) => s.ownReading);
  const result = useMatchStore((s) => s.lastResult);
  const attackPreview = useMatchStore((s) => s.attackPreview);
  const chaos = useMatchStore((s) => s.chaos);
  const twoWay = useMatchStore((s) => s.solo.directions === 2);
  const waiting = useOffbeatWait(chaos?.kind === 'OFFBEAT' && beat === '1' && !result, beatMs);
  const shout = chaos?.kind === 'LIAR' && beat === '1' && !result ? chaos.shout : null;
  useEffect(() => {
    if (shout) speak(lower(shout));
  }, [shout]);

  const ai = aiDirection(result?.readings[1]);
  // Point from T0 + attackRevealMs (the controller fills attackPreview then), before the result.
  let live: Direction | null = null;
  if (result && ai) live = ai;
  else if (!result && attackPreview) live = attackPreview;
  // The player has turned away on CHAM!, so keep the point up until the next countdown starts.
  const [held, setHeld] = useState<Direction | null>(null);
  if (live && live !== held) setHeld(live);
  else if (beat === '3' && held) setHeld(null);
  const point = live ?? (beat === '3' ? null : held);
  let pose: HandPose = 'fist';
  if (point) pose = point;
  else if (beat) pose = 'shake';
  const pointing = point !== null;
  // An out-of-sync round is scheduled but its countdown has not started: the banner.
  const banner = !result && phase === 'READY' && chaos !== null;
  let chant = result ? '' : beat ? (CHANT[beat] ?? '') : '';
  if (banner) chant = 'OUT OF SYNC!';
  else if (shout) chant = `${shout}!`;
  else if (waiting) chant = '…';
  const words = result ? resultWords(result.readings[0] ?? null, ai, result.outcome, chaos) : null;

  let hint = '';
  if (words) hint = words.hint;
  else if (banner && chaos) hint = `${CHAOS_TEXT[chaos.kind].banner} Dodge for +${1 + DEFAULT_CHAOS.bonusScore}!`;
  else if (phase === 'READY') hint = 'Hold still, face front.';
  else if (waiting) hint = 'Wait for it…';
  else if (beat && chaos) hint = CHAOS_TEXT[chaos.kind].during;
  else if (beat) hint = twoWay ? 'Turn left or right on the last CHAM, just not where I point!' : 'Turn on the last CHAM, just not where I point!';
  if (!result && ownReading?.kind === 'DIRECTION') hint = `You looked ${lower(ownReading.direction)}…`;

  return (
    <div className="dl-center">
      {/* One key while pointing, so the point plays once and does not replay when the result arrives. */}
      <Hand key={pointing ? 'point' : `${beat ?? ''}-${result ? 'r' : ''}`} pose={pose} />
      <div key={chant} className={`dl-chant pop${chant.length > 6 ? ' long' : ''}`}>
        {chant}
      </div>
      <div className={`dl-result ${banner ? 'caught' : (words?.tone ?? '')}`} aria-live="polite">
        {banner && chaos ? `${chaos.kind} round` : words?.text}
      </div>
      <div className="dl-hint">{hint}</div>
      {phase === 'READY' && facePrompt && (
        <div role="status" style={{ display: 'grid', gap: 8, justifyItems: 'center' }}>
          <p style={{ margin: 0 }}>{webcam ? 'Face front to start.' : 'Face front (release the arrow keys) to start.'}</p>
          {webcam && (
            <button type="button" className="dl-btn sm go" onClick={onRecalibrate}>
              Recalibrate
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Hud({ children }: { children: ReactNode }) {
  const lives = useMatchStore(
    (s) => s.lives[0] + (s.phase === 'RESOLVE' && s.lastResult?.outcome.kind === 'HIT' ? 1 : 0),
  );
  const score = useMatchStore((s) => s.score);
  const solo = useMatchStore((s) => s.solo);
  const deviceBest = useSettingsStore((s) => s.bestScore);
  const profiles = useProfileStore((s) => s.profiles);
  const currentId = useProfileStore((s) => s.currentId);
  const me = useMemo(() => currentProfile({ profiles, currentId }), [profiles, currentId]);
  const best = Math.max(me ? me.best : deviceBest, score);
  return (
    <div className="dl-hud">
      <span className="dl-pill">
        Score {score} · {isDefaultSolo(solo) ? `Best ${best}` : 'Custom'}
      </span>
      <span className="dl-pill" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        Lives <Hearts lives={lives} total={solo.lives} />
      </span>
      <span style={{ display: 'flex', gap: 8 }}>{children}</span>
    </div>
  );
}

interface Flash {
  caption: string;
  replay: boolean;
  img: string | null;
}

/**
 * The catch: an instant replay of the real webcam moment, then the goofy picture. It stays up until
 * the next countdown starts. Frames never leave the device.
 */
function useCatchFlash(needsCamera: boolean) {
  const [flash, setFlash] = useState<Flash | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  /** The frame ring, also read by the LAG round's delayed self view. */
  const killcamRef = useRef<Killcam | null>(null);
  useEffect(() => {
    let live = true;
    let killcam: Killcam | null = null;
    useProfileStore.getState().setLastGoofy(null); // a new run
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    if (needsCamera) {
      openCamera().then(
        (stream) => {
          if (!live) return;
          video.srcObject = stream;
          video.play().catch(() => {});
          killcam = createKillcam(video);
          killcamRef.current = killcam;
        },
        () => {}, // no camera: no replay, the goofy picture still shows
      );
    }
    let t0 = 0;
    const off = useMatchStore.subscribe((s, prev) => {
      if (s.beat === 'LOOK!' && prev.beat !== 'LOOK!') t0 = performance.now();
      if (s.beat === '3' && prev.beat !== '3') setFlash(null);
      const r = s.lastResult;
      if (!r || r === prev.lastResult || r.outcome.kind !== 'HIT') return;
      const you = r.readings[0] ?? null;
      const ai = aiDirection(r.readings[1]);
      const words = resultWords(you, ai, r.outcome);
      const profile = currentProfile(useProfileStore.getState());
      const goofy = makeGoofy(profile?.photo ?? '').then((img) => {
        if (img) {
          useProfileStore.getState().addShame(img);
          useProfileStore.getState().setLastGoofy(img);
        }
        return img;
      });
      const frames = killcam ? killcam.clip(t0 - 800, t0 + 500) : [];
      const youLabel =
        you?.kind === 'DIRECTION'
          ? `${you.direction} — IN SYNC!`
          : you?.kind === 'NEUTRAL' && you.reason === 'FALSE_START'
            ? 'TOO EARLY'
            : 'FROZE';
      void (async () => {
        // Let the pointing hand be seen first: the flash covers the arena.
        await new Promise((res) => setTimeout(res, DEFAULT_TIMING.resolveRevealMs));
        if (!live) return;
        if (frames.length >= 6) {
          killcam?.pause(true);
          setFlash({ caption: words.hint, replay: true, img: null });
          await new Promise((res) => requestAnimationFrame(res));
          const canvas = canvasRef.current;
          if (canvas && live) await playReplay(canvas, frames, t0, { finger: ai ?? '?', you: youLabel });
          killcam?.pause(false);
        }
        const img = await goofy;
        if (live) setFlash((f) => (f || frames.length < 6 ? { caption: words.hint, replay: false, img } : f));
      })();
    });
    return () => {
      live = false;
      off();
      killcam?.stop();
      killcamRef.current = null;
      video.srcObject = null;
    };
  }, [needsCamera]);
  return { flash, canvasRef, killcamRef };
}

/**
 * LAG rounds: covers the self view (picture and arrow) with the camera as it was `lagMs` ago, from
 * the frames kept on this device for the replay.
 */
function LagView({ killcam }: { killcam: RefObject<Killcam | null> }) {
  const chaos = useMatchStore((s) => s.chaos);
  const result = useMatchStore((s) => s.lastResult);
  const ref = useRef<HTMLCanvasElement>(null);
  const lagMs = chaos?.kind === 'LAG' && !result ? chaos.lagMs : null;
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (lagMs === null || !canvas || !ctx) return;
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const frames = killcam.current?.clip(0, performance.now() - lagMs) ?? [];
      const frame = frames[frames.length - 1];
      if (frame) ctx.drawImage(frame.canvas, 0, 0, canvas.width, canvas.height);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [lagMs, killcam]);
  if (lagMs === null) return null;
  return (
    <div className="dl-lagview" aria-hidden="true">
      <canvas ref={ref} width={240} height={180} />
      <span>LAG +{(lagMs / 1000).toFixed(2)}s</span>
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
  recalibration,
}: {
  input: DirectionInputProvider;
  tracker: WebcamHeadTracker | null;
  /** The calibration screen, shown over the paused match. Absent in keyboard mode. */
  recalibration?: (props: RecalibrationProps) => ReactNode;
}) {
  const { host, mustRecalibrate } = useEndlessRun(input);
  useDriftInReady(tracker);
  const { flash, canvasRef, killcamRef } = useCatchFlash(input.capabilities.needsCamera);
  const phase = useMatchStore((s) => s.phase);
  const pauseReason = useMatchStore((s) => s.pauseReason);
  const [leaving, setLeaving] = useState(false);
  // 'required' after three voids; 'optional' from the "face front" prompt.
  const [calibrating, setCalibrating] = useState<'required' | 'optional' | null>(null);
  const needsCalibration = recalibration !== undefined;
  const required = needsCalibration && pauseReason === 'RECALIBRATE';
  const heading = useFocusOnMount<HTMLHeadingElement>();
  // When a dialog closes, focus returns to the Pause button.
  const pauseButton = useRef<HTMLButtonElement>(null);
  const dialogOpen = leaving || phase === 'PAUSED';
  const dialogWasOpen = useRef(false);
  useEffect(() => {
    if (dialogWasOpen.current && !dialogOpen) pauseButton.current?.focus();
    dialogWasOpen.current = dialogOpen;
  }, [dialogOpen]);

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
        <div className="dl-root" style={{ position: 'fixed', inset: 0, zIndex: 10, overflowY: 'auto' }}>
          {recalibration({
            onDone: calibrationDone,
            onBack: calibrationBack,
            backLabel: calibrating === 'required' ? 'Back to pause' : 'Cancel',
          })}
        </div>
      )}
      <main inert={calibrating !== null} className="dl-main" style={{ paddingTop: 8 }}>
        <h1 ref={heading} tabIndex={-1} className="sr-only">
          Endless run
        </h1>
        <div className="dl-arena">
          <Hud>
            <button
              ref={pauseButton}
              type="button"
              className="dl-btn sm"
              disabled={dialogOpen}
              onClick={() => host.current?.pause()}
            >
              Pause
            </button>
            <button
              type="button"
              className="dl-btn sm"
              disabled={leaving}
              onClick={() => {
                host.current?.pause();
                setLeaving(true);
              }}
            >
              Leave
            </button>
          </Hud>
          <Arena webcam={needsCalibration} onRecalibrate={openFromPrompt} />
          <div className="dl-arena-foot">
            <HealthNotice input={input} />
          </div>
          <div className="dl-selfview">
            <SelfView input={input} />
            <LagView killcam={killcamRef} />
          </div>
          {flash && (
            <div className="dl-flash">
              <div>
                {flash.replay ? (
                  <canvas ref={canvasRef} width={640} height={480} />
                ) : (
                  flash.img && <img src={flash.img} alt="Your goofy caught face" />
                )}
                <p>{flash.caption}</p>
              </div>
            </div>
          )}
        </div>
        <EdgePulse />
        {(leaving || phase === 'PAUSED') && (
          <div className="dl-overlay">
            {leaving ? (
              <div className="dl-card" role="group" aria-label="Leave the run?" style={{ display: 'grid', gap: 12, justifyItems: 'center' }}>
                <p style={{ margin: 0, fontWeight: 900 }}>End this run? Your score counts.</p>
                <button type="button" className="dl-btn" onClick={() => host.current?.leave()}>
                  End run
                </button>
                <button type="button" className="dl-btn go" onClick={resume}>
                  Keep playing
                </button>
              </div>
            ) : (
              <div className="dl-card" style={{ display: 'grid', gap: 12, justifyItems: 'center' }}>
                <p role="status" style={{ margin: 0, fontWeight: 900 }}>
                  {pauseReason === 'RECALIBRATE'
                    ? `Paused: too many void rounds in a row. Recalibrate${required ? ' to resume.' : ', then resume.'}`
                    : 'Paused'}
                </p>
                {required ? (
                  <button type="button" className="dl-btn go" onClick={() => setCalibrating('required')}>
                    Recalibrate
                  </button>
                ) : (
                  <button type="button" className="dl-btn go" onClick={resume}>
                    Resume
                  </button>
                )}
                <button type="button" className="dl-btn" onClick={() => setLeaving(true)}>
                  Leave
                </button>
              </div>
            )}
          </div>
        )}
      </main>
    </>
  );
}
