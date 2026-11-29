import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import {
  DEFAULT_TIMING,
  UNIQUE_KINDS,
  isDefaultSolo,
  type Direction,
  type RoundOutcome,
  type RoundReading,
  type UniqueRound,
} from '../../engine';
import { scheduleRoundBeats } from '../../audio/beatScheduler';
import type { DirectionInputProvider } from '../../input/DirectionInputProvider';
import type { FacePoints, WebcamHeadTracker } from '../../input/webcam/WebcamHeadTracker';
import { performanceClock, timeoutScheduler } from '../../match/clock';
import { createLocalMatchHost } from '../../match/LocalMatchHost';
import type { MatchHost } from '../../match/MatchHost';
import type { Beat } from '../../match/phases';
import { createRoundController } from '../../match/roundController';
import { useMatchStore } from '../../stores/matchStore';
import { useSessionStore } from '../../stores/sessionStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { currentProfile, useProfileStore, type ShameDetails } from '../../stores/profileStore';
import { openCamera } from '../../vision/camera';
import { HealthNotice } from '../HealthNotice';
import { useDriftInReady } from '../useDriftInReady';
import { useFocusOnMount } from '../useFocusOnMount';
import { EdgePulse } from '../hud/HudEffects';
import { SelfView } from '../hud/SelfView';
import { Hearts } from '../kit/Hearts';
import { makePosterFace } from '../dl/goofy';
import { chargeFor, quipFor } from '../dl/posterLines';
import { alignCaughtFrame } from '../../face/caughtFace';
import { WantedPoster } from '../kit/WantedPoster';
import { Hand, type HandPose } from '../dl/Hand';
import { createKillcam, playReplay, type Killcam, type KillcamFrame, type ReplayFace } from '../dl/killcam';
import { UNIQUE_TEXT } from '../dl/uniqueRounds';

/** Creates the host and controller for one run. */
function useEndlessRun(input: DirectionInputProvider) {
  /** Set from the third void until the run resumes. */
  const mustRecalibrate = useRef(false);
  const hostRef = useRef<MatchHost | null>(null);
  const controllerRef = useRef<ReturnType<typeof createRoundController> | null>(null);
  /** Stable, so the catch effect does not restart on every render. */
  const holdNextRound = useCallback((held: boolean) => controllerRef.current?.setHeld(held), []);
  const goTo = useSessionStore((s) => s.goTo);
  useEffect(() => {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
    // The pre-game options are fixed for the whole run.
    const options = useSettingsStore.getState().solo;
    const counts = isDefaultSolo(options);
    const newHost = createLocalMatchHost({
      seed,
      clock: performanceClock,
      options,
      uniqueKinds: UNIQUE_KINDS,
    });
    const controller = createRoundController({
      host: newHost,
      input,
      clock: performanceClock,
      scheduler: timeoutScheduler,
      audio: { scheduleRoundBeats },
    });
    controller.start();
    controllerRef.current = controller;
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
      controllerRef.current = null;
      input.stop();
    };
  }, [input, goTo]);
  const run: {
    host: RefObject<MatchHost | null>;
    mustRecalibrate: RefObject<boolean>;
    holdNextRound: (held: boolean) => void;
  } = {
    host: hostRef,
    mustRecalibrate,
    holdNextRound,
  };
  return run;
}

const lower = (d: Direction) => d.toLowerCase();
const aiDirection = (r: RoundReading | null | undefined): Direction | null =>
  r?.kind === 'DIRECTION' ? r.direction : null;

/** MULTI-FINGER's second finger. */
const secondFinger = (u: UniqueRound | null): Direction | null =>
  u?.kind === 'MULTI-FINGER' ? u.second : null;

/** Two hands stand left to right as they point, so they never cross. */
const HAND_ORDER: Record<Direction, number> = { LEFT: 0, UP: 1, DOWN: 2, RIGHT: 3 };

/** The chant shown for each countdown beat. */
const CHANT: Record<Beat, string> = { READY: 'READY', SET: 'SET', WAIT: '…', 'LOOK!': 'LOOK!' };

function resultWords(
  you: RoundReading | null,
  ai: Direction | null,
  outcome: RoundOutcome,
  unique: boolean,
  points: number,
  second: Direction | null,
  /** `scored` is false in battle royale, which has no points. */
  { scored = true, saved = false }: { scored?: boolean; saved?: boolean } = {},
) {
  if (saved)
    return { text: 'Saved!', tone: 'safe', hint: 'Everyone got caught, so nobody loses a life.' };
  if (outcome.kind === 'VOID') return { text: 'Lost you!', tone: '', hint: "Tracking dropped out, so that round doesn't count." };
  if (outcome.kind === 'FORFEIT') return { text: 'No attack', tone: '', hint: '' };
  const fingers = ai ? [ai, ...(second ? [second] : [])] : [];
  const pointed = fingers.length ? `I pointed ${fingers.map(lower).join(' and ')}` : 'I pointed';
  if (outcome.kind === 'SAFE') {
    const went = you?.kind === 'DIRECTION' ? `, you went ${lower(you.direction)}.` : '.';
    let text = 'Out of sync!';
    if (scored) text = unique ? `Out of sync! Double! +${points}` : `Out of sync! +${points}`;
    return { text, tone: 'safe', hint: pointed + went };
  }
  // Battle royale only: solo replays these rounds instead.
  if (!you || you.kind === 'VOID')
    return {
      text: 'Lost you!',
      tone: 'caught',
      hint: you ? "Your face wasn't tracked. That counts as caught." : "Your turn didn't arrive. That counts as caught.",
    };
  // Left / right only: the host judged an up or down turn as no turn.
  if (you?.kind === 'DIRECTION' && ai && (you.direction === 'UP' || you.direction === 'DOWN') && !fingers.includes(you.direction))
    return { text: 'Caught!', tone: 'caught', hint: `You looked ${lower(you.direction)}. Only left and right count!` };
  if (you?.kind === 'NEUTRAL' && you.reason === 'FALSE_START')
    return { text: 'Too early!', tone: 'caught', hint: 'Too early! You moved too long before LOOK.' };
  if (you?.kind === 'NEUTRAL') return { text: 'In sync! Caught!', tone: 'caught', hint: 'You froze! Turn on LOOK.' };
  const looked = you?.kind === 'DIRECTION' ? lower(you.direction) : 'there';
  return { text: 'In sync! Caught!', tone: 'caught', hint: `You looked ${looked}. ${pointed}. Totally in sync!` };
}

/**
 * Announces a unique round (or a faster beat) once it is scheduled, before its countdown starts.
 * It sits above the catch replay, so it is never hidden. Battle royale uses it too, unscored.
 */
export function RoundAnnouncement({ scored = true }: { scored?: boolean }) {
  const intro = useMatchStore((s) => (s.phase === 'READY' ? s.roundIntro : null));
  const fasterCount = useMatchStore((s) => s.fasterCount);
  if (!intro) return null;
  // A speed-up comes first; a unique round's card follows it.
  if (fasterCount !== null) return <FasterBanner count={fasterCount} />;
  if (!intro.unique) return null;
  const about = UNIQUE_TEXT[intro.unique.kind];
  return (
    <div className="dl-announce" role="status">
      <div className="dl-card">
        <p className="dl-announce-kicker">Unique round!</p>
        <p className="dl-announce-name">{about.name}</p>
        <p className="dl-announce-about">{`${about.about}${scored ? ' Double points!' : ''}`}</p>
      </div>
    </div>
  );
}

/** One huge FASTER per beat, until they fill the screen. Screen readers hear it once. */
function FasterBanner({ count }: { count: number }) {
  return (
    <>
      <p className="sr-only" role="status">
        Faster!
      </p>
      {count > 0 && (
        <div className="dl-faster" aria-hidden="true">
          {Array.from({ length: count }, (_, i) => (
            // The text is stretched to its row, so it fills any screen shape.
            <svg key={i} viewBox="0 0 400 90" preserveAspectRatio="none">
              <text x="6" y="81" textLength="388" lengthAdjust="spacingAndGlyphs">
                FASTER
              </text>
            </svg>
          ))}
        </div>
      )}
    </>
  );
}

/**
 * The 2D arena: sunburst, the cartoon hand and the chant, all read from the match store.
 * Battle royale uses it too; there the finger is the host referee's, and there are no points.
 */
export function Arena({
  webcam,
  onRecalibrate,
  scored = true,
}: {
  webcam: boolean;
  onRecalibrate: () => void;
  scored?: boolean;
}) {
  const phase = useMatchStore((s) => s.phase);
  const beat = useMatchStore((s) => s.beat);
  const facePrompt = useMatchStore((s) => s.facePrompt);
  const ownReading = useMatchStore((s) => s.ownReading);
  const result = useMatchStore((s) => s.lastResult);
  const attackPreview = useMatchStore((s) => s.attackPreview);
  const unique = useMatchStore((s) => s.unique);
  const intro = useMatchStore((s) => (s.phase === 'READY' ? s.roundIntro : null));
  const twoWay = useMatchStore((s) => s.solo.directions === 2);

  const ai = aiDirection(result?.readings[1]);
  // Point from T0 + attackRevealMs (the controller fills attackPreview then), before the result.
  let live: Direction | null = null;
  if (result && ai) live = ai;
  else if (!result && attackPreview) live = attackPreview;
  // The player has turned away on LOOK, so keep the point up until the next countdown starts.
  const [held, setHeld] = useState<Direction | null>(null);
  if (live && live !== held) setHeld(live);
  else if (beat === 'READY' && held) setHeld(null);
  const point = live ?? (beat === 'READY' ? null : held);
  const pointing = point !== null;
  const idle: HandPose = beat ? 'shake' : 'fist';
  // MULTI-FINGER shows two hands for the whole round. `unique` outlasts the result, like `point`.
  const second = secondFinger(unique);
  let poses: HandPose[] = [point ?? idle];
  if (second) {
    poses = point
      ? [point, second].sort((a, b) => HAND_ORDER[a] - HAND_ORDER[b])
      : [idle, idle];
  }
  const chant = result ? '' : beat ? CHANT[beat] : '';
  const words = result
    ? resultWords(
        result.readings[0] ?? null,
        ai,
        result.outcome,
        unique !== null,
        result.points,
        second,
        { scored, saved: result.saved },
      )
    : null;

  let hint = '';
  // RoundAnnouncement shows a unique or faster round above everything else.
  if (intro) hint = '';
  else if (words) hint = words.hint;
  else if (phase === 'READY') hint = 'Hold still, face front.';
  else if (beat === 'WAIT') hint = 'Wait for it…';
  else if (beat && second) hint = 'Two fingers! Turn where neither points!';
  else if (beat)
    hint = twoWay
      ? 'Turn left or right on LOOK, just not where I point!'
      : 'Turn on LOOK, just not where I point!';
  if (!result && ownReading?.kind === 'DIRECTION') hint = `You looked ${lower(ownReading.direction)}…`;

  return (
    <div className="dl-center">
      {/* One key while pointing, so the point plays once and does not replay when the result arrives. */}
      <div className={`dl-hands${poses.length > 1 ? ' two' : ''}`}>
        {poses.map((pose, i) => (
          <Hand key={`${i}-${pointing ? 'point' : `${beat ?? ''}-${result ? 'r' : ''}`}`} pose={pose} />
        ))}
      </div>
      <div key={chant} className={`dl-chant pop${chant.length > 6 ? ' long' : ''}`}>
        {chant}
      </div>
      <div className={`dl-result ${words?.tone ?? ''}`} aria-live="polite">
        {words?.text}
      </div>
      <div className="dl-hint">{hint}</div>
      {phase === 'READY' && facePrompt && (
        <div role="status" style={{ display: 'grid', gap: 8, justifyItems: 'center' }}>
          <p style={{ margin: 0 }}>{webcam ? 'Face front to start.' : 'Face front (release the arrow keys) to start.'}</p>
          {webcam && (
            <button type="button" className="dl-btn sm go" onClick={onRecalibrate}>
              Re-centre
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
  details: ShameDetails | null;
}

/**
 * The caught face is the last moment the player still looked straight at the camera before the
 * mistake: the latest frame up to the turn's onset (a freeze: just after "LOOK!"; too early: up to
 * "LOOK!") whose head yaw is within `CAUGHT_FACE_FRONT_DEG` of straight ahead.
 */
const CAUGHT_FACE_FROM_MS = -1200;
const CAUGHT_FACE_FREEZE_MS = 250;
const CAUGHT_FACE_FRONT_DEG = 6;
/** A frame and the eye points must be this close in time to be lined up together. */
const FACE_MATCH_MS = 60;
/**
 * The replay runs from a little before "LOOK!" to well after the turn starts, so the whole turn is
 * in it. The result arrives before the turn has finished, so the clip is cut only once its end
 * has been recorded.
 */
const REPLAY_FROM_MS = -400;
const REPLAY_AFTER_ONSET_MS = 900;
const REPLAY_FREEZE_MS = 1100;
/** The next round waits this long after the replay, so the poster is seen. */
const POSTER_HOLD_MS = 1200;
/** The replay plays at this speed (the "x0.4" caption), but never longer than the cap. */
const REPLAY_SPEED = 0.4;
const REPLAY_MAX_MS = 3600;
/** Eye positions kept for lining up the caught frame. */
const FACE_HISTORY_MS = 3000;

/** What the player did, for the poster. */
function shameDetails(you: RoundReading | null, ai: Direction | null, round: number, unique: string | null): ShameDetails {
  return {
    looked: you?.kind === 'DIRECTION' ? you.direction : you?.kind === 'NEUTRAL' && you.reason === 'FALSE_START' ? 'EARLY' : 'FROZE',
    pointed: ai,
    round,
    reactionMs: you?.kind === 'DIRECTION' ? Math.round(you.onsetMs) : null,
    tag: unique,
  };
}

/**
 * The catch: an instant replay of the real webcam moment, then the goofy picture. It stays up until
 * the next countdown starts. Frames never leave the device.
 */
function useCatchFlash(
  needsCamera: boolean,
  tracker: WebcamHeadTracker | null,
  /** Holds the next round back while the replay plays, so the countdown cannot cut it off. */
  holdNextRound: (held: boolean) => void,
) {
  const [flash, setFlash] = useState<Flash | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let live = true;
    let killcam: Killcam | null = null;
    /** Catches this run, for the "Third catch this game" jab. */
    let catches = 0;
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
        },
        () => {}, // no camera: no replay, the goofy picture still shows
      );
    }
    // Eye positions with their capture times, so the caught frame can be lined up like a photo.
    // The yaw (degrees from straight ahead) says when the face was front-on.
    const faces: { t: number; face: FacePoints; yaw: number }[] = [];
    const nearestFace = (t: number) => {
      let near = faces[0];
      for (const f of faces) if (Math.abs(f.t - t) < Math.abs(near!.t - t)) near = f;
      return near && Math.abs(near.t - t) <= FACE_MATCH_MS ? near : null;
    };
    const offFaces =
      tracker?.onFrame((f) => {
        if (!f.face || !f.tracked) return;
        faces.push({ t: f.tMs, face: { eyeA: { ...f.face.eyeA }, eyeB: { ...f.face.eyeB } }, yaw: f.yawDeg });
        while (faces.length && faces[0]!.t < f.tMs - FACE_HISTORY_MS) faces.shift();
      }) ?? (() => {});
    /** The real camera frame of the catch, lined up; else the profile photo. */
    const caughtBase = (t0: number, you: RoundReading | null): { base: string; real: boolean } => {
      const photo = currentProfile(useProfileStore.getState())?.photo ?? '';
      if (!killcam || !faces.length) return { base: photo, real: false };
      const to =
        you?.kind === 'DIRECTION'
          ? t0 + Math.max(0, you.onsetMs)
          : you?.kind === 'NEUTRAL' && you.reason === 'FALSE_START'
            ? t0
            : t0 + CAUGHT_FACE_FREEZE_MS;
      const scored = killcam
        .clip(t0 + CAUGHT_FACE_FROM_MS, to)
        .flatMap((frame: KillcamFrame) => {
          const near = nearestFace(frame.t);
          return near ? [{ frame, near }] : [];
        });
      if (!scored.length) return { base: photo, real: false };
      // The latest front-on frame; if none is front-on, the most front-on one.
      const front = [...scored].reverse().find((s) => Math.abs(s.near.yaw) <= CAUGHT_FACE_FRONT_DEG);
      const pick = front ?? scored.reduce((a, b) => (Math.abs(b.near.yaw) < Math.abs(a.near.yaw) ? b : a));
      const aligned = alignCaughtFrame(pick.frame.canvas, pick.near.face);
      return aligned ? { base: aligned, real: true } : { base: photo, real: false };
    };
    /** Where the face is in each replay frame (mirrored, like the frames), for the zoom. */
    const replayFaces = (frames: KillcamFrame[]): (ReplayFace | null)[] =>
      frames.map((frame) => {
        const near = nearestFace(frame.t);
        if (!near) return null;
        const { eyeA, eyeB } = near.face;
        return {
          x: 1 - (eyeA.x + eyeB.x) / 2,
          y: (eyeA.y + eyeB.y) / 2,
          eyes: Math.hypot(eyeA.x - eyeB.x, (eyeA.y - eyeB.y) * 0.75),
        };
      });
    let t0 = 0;
    const off = useMatchStore.subscribe((s, prev) => {
      if (s.beat === 'LOOK!' && prev.beat !== 'LOOK!') t0 = performance.now();
      if (s.beat === 'READY' && prev.beat !== 'READY') setFlash(null);
      const r = s.lastResult;
      if (!r || r === prev.lastResult || r.outcome.kind !== 'HIT') return;
      const you = r.readings[0] ?? null;
      const ai = aiDirection(r.readings[1]);
      const second = secondFinger(s.unique);
      const words = resultWords(you, ai, r.outcome, s.unique !== null, r.points, second);
      // The poster names the finger that was matched, otherwise the first.
      const matched = second && you?.kind === 'DIRECTION' && you.direction === second ? second : ai;
      const facts = shameDetails(you, matched, Math.max(1, s.roundId - 1), s.unique?.kind ?? null);
      const catchNo = ++catches;
      const { base } = caughtBase(t0, you);
      holdNextRound(true);
      const release = () => setTimeout(() => live && holdNextRound(false), POSTER_HOLD_MS);
      // The face and the mean lines are picked once, here, and kept with the poster.
      const goofy = makePosterFace(base).then(({ img, rare }) => {
        const n = Math.floor(Math.random() * 1000);
        const withRare = { ...facts, rare };
        const details: ShameDetails = { ...withRare, charge: chargeFor(withRare, n), quip: quipFor(withRare, catchNo, n) };
        if (img) {
          const id = useProfileStore.getState().addShame(img, details);
          useProfileStore.getState().setLastGoofy(img, id, base);
        }
        return { img, details };
      });
      const onset = you?.kind === 'DIRECTION' ? Math.max(0, you.onsetMs) : null;
      const replayTo = t0 + (onset !== null ? onset + REPLAY_AFTER_ONSET_MS : REPLAY_FREEZE_MS);
      const youLabel =
        you?.kind === 'DIRECTION'
          ? `${you.direction} — IN SYNC!`
          : you?.kind === 'NEUTRAL' && you.reason === 'FALSE_START'
            ? 'TOO EARLY'
            : 'FROZE';
      void (async () => {
        // Let the pointing hand be seen first: the flash covers the arena.
        await new Promise((res) =>
          setTimeout(res, Math.max(DEFAULT_TIMING.resolveRevealMs, replayTo + 40 - performance.now())),
        );
        if (!live) return;
        const frames = killcam ? killcam.clip(t0 + REPLAY_FROM_MS, replayTo) : [];
        const replayed = frames.length >= 6;
        if (replayed) {
          killcam?.pause(true);
          setFlash({ caption: words.hint, replay: true, img: null, details: facts });
          await new Promise((res) => requestAnimationFrame(res));
          const canvas = canvasRef.current;
          if (canvas && live) {
            const spanMs = frames[frames.length - 1]!.t - frames[0]!.t;
            await playReplay(
              canvas,
              frames,
              t0,
              { finger: ai ? (second ? `${ai} + ${second}` : ai) : '?', you: youLabel },
              Math.min(REPLAY_MAX_MS, spanMs / REPLAY_SPEED),
              replayFaces(frames),
            );
          }
          killcam?.pause(false);
        }
        const { img, details } = await goofy;
        if (live) setFlash((f) => (f || !replayed ? { caption: words.hint, replay: false, img, details } : f));
        release();
      })();
    });
    return () => {
      live = false;
      holdNextRound(false);
      off();
      offFaces();
      killcam?.stop();
      video.srcObject = null;
    };
  }, [needsCamera, tracker, holdNextRound]);
  return { flash, canvasRef };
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
  const { host, mustRecalibrate, holdNextRound } = useEndlessRun(input);
  useDriftInReady(tracker);
  const { flash, canvasRef } = useCatchFlash(input.capabilities.needsCamera, tracker, holdNextRound);
  const flashName = useProfileStore((s) => currentProfile(s)?.name ?? 'You');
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
          </div>
          <RoundAnnouncement />
          {flash && (
            <div className="dl-flash">
              <div>
                {flash.replay ? (
                  <canvas ref={canvasRef} width={640} height={480} />
                ) : (
                  flash.details && <WantedPoster img={flash.img} name={flashName} details={flash.details} tilt={-2} size="md" />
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
                    ? `Paused: too many void rounds in a row. Re-centre your face${required ? ' to resume.' : ', then resume.'}`
                    : 'Paused'}
                </p>
                {required ? (
                  <button type="button" className="dl-btn go" onClick={() => setCalibrating('required')}>
                    Re-centre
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
