import { ENDLESS_TIMING, type RoundReading } from '../engine';
import type { DirectionInputProvider } from '../input/DirectionInputProvider';
import type { Clock, Scheduler } from './clock';
import { beatAt, type Beat } from './phases';
import type { RoundAudio } from './roundController';

export interface PracticeView {
  beat: Beat | null;
  reading: RoundReading | null;
}

const TICK_MS = 16;

/** Unlimited practice beats: no host and no lives (GAME_DESIGN §6.3). */
export function startPractice(deps: {
  input: DirectionInputProvider;
  clock: Clock;
  scheduler: Scheduler;
  audio?: RoundAudio;
  onChange: (view: PracticeView) => void;
}): () => void {
  const { input, clock, scheduler, audio, onChange } = deps;
  // Practice is judged like Endless (GAME_DESIGN §6.3).
  const timing = ENDLESS_TIMING;
  const abort = new AbortController();
  let cancelTick = () => {};
  let cancelBeats = () => {};
  let cancelNext = () => {};

  const run = (roundId: number, previous: RoundReading | null) => {
    const t0Ms = clock.now() + timing.localScheduleLeadMs + 3 * timing.beatMs;
    let beat: Beat | null = null;
    onChange({ beat, reading: previous });

    const tick = () => {
      const next = beatAt(clock.now(), t0Ms, timing);
      if (next !== beat) {
        beat = next;
        // The previous result stays up until "3" replaces it.
        onChange({ beat, reading: null });
      }
      if (next !== 'LOOK!') cancelTick = scheduler.at(clock.now() + TICK_MS, tick);
    };
    tick();
    if (audio) cancelBeats = audio.scheduleRoundBeats(t0Ms, timing);

    input.readRound({ roundId, role: 'DEFENDER', t0Ms, timing }, abort.signal).then(
      (reading) => {
        cancelTick();
        onChange({ beat: null, reading });
        cancelNext = scheduler.at(clock.now() + timing.voidNoticeMs, () =>
          run(roundId + 1, reading),
        );
      },
      (error: unknown) => {
        if (!abort.signal.aborted) console.error('readRound failed', error);
      },
    );
  };

  run(1, null);

  return () => {
    abort.abort();
    cancelTick();
    cancelBeats();
    cancelNext();
  };
}
