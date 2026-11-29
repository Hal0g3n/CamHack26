// One synthesised sound per row of UI_AND_THEME §6. No audio files.

/** Schedules a sound at `when` on the audio clock, into `out`. */
export type Sound = (ctx: AudioContext, out: AudioNode, when: number) => void;

interface Tone {
  at?: number; // seconds after `when`
  hz: number;
  toHz?: number; // pitch slide
  peak: number;
  lengthS: number;
  type?: OscillatorType;
  /** Wobble: the rate and depth of a vibrato, both in Hz. */
  vibrato?: { rateHz: number; depthHz: number };
}

/** A fast, click-free attack followed by an exponential decay. */
function envelope(ctx: AudioContext, out: AudioNode, start: number, peak: number, lengthS: number) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.001, start + lengthS);
  gain.connect(out);
  return gain;
}

function tone(
  ctx: AudioContext,
  out: AudioNode,
  when: number,
  { at = 0, hz, toHz, peak, lengthS, type = 'sine', vibrato }: Tone,
): void {
  const start = when + at;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(hz, start);
  if (toHz) osc.frequency.exponentialRampToValueAtTime(toHz, start + lengthS);
  if (vibrato) {
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = vibrato.rateHz;
    depth.gain.value = vibrato.depthHz;
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(start);
    lfo.stop(start + lengthS);
  }
  osc.connect(envelope(ctx, out, start, peak, lengthS));
  osc.start(start);
  osc.stop(start + lengthS);
}

let noiseBuffer: AudioBuffer | null = null;

/** One second of white noise, made once. Its content does not matter to any rule. */
function whiteNoise(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer?.sampleRate !== ctx.sampleRate) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noiseBuffer;
}

function noise(
  ctx: AudioContext,
  out: AudioNode,
  when: number,
  {
    at = 0,
    hz,
    toHz,
    peak,
    lengthS,
    filter = 'bandpass',
  }: Omit<Tone, 'type' | 'vibrato'> & { filter?: BiquadFilterType },
): void {
  const start = when + at;
  const source = ctx.createBufferSource();
  source.buffer = whiteNoise(ctx);
  const biquad = ctx.createBiquadFilter();
  biquad.type = filter;
  biquad.frequency.setValueAtTime(hz, start);
  if (toHz) biquad.frequency.exponentialRampToValueAtTime(toHz, start + lengthS);
  source.connect(biquad).connect(envelope(ctx, out, start, peak, lengthS));
  source.start(start);
  source.stop(start + lengthS);
}

/** Notes in sequence, `stepS` apart. */
function notes(
  ctx: AudioContext,
  out: AudioNode,
  when: number,
  frequencies: readonly number[],
  stepS: number,
  rest: Omit<Tone, 'hz' | 'at'>,
  at = 0,
): void {
  frequencies.forEach((hz, i) => tone(ctx, out, when, { ...rest, hz, at: at + i * stepS }));
}

const COUNTDOWN_HZ = { '3': 440, '2': 554, '1': 659 } as const;

/** A woodblock tick with a rising blip. */
export function countdownClick(
  ctx: AudioContext,
  out: AudioNode,
  when: number,
  beat: keyof typeof COUNTDOWN_HZ,
): void {
  const hz = COUNTDOWN_HZ[beat];
  noise(ctx, out, when, { hz: 1800, peak: 0.5, lengthS: 0.03 });
  tone(ctx, out, when, { hz: 900, toHz: 700, peak: 0.25, lengthS: 0.04 });
  tone(ctx, out, when, { hz, toHz: hz * 1.12, peak: 0.35, lengthS: 0.09, type: 'triangle' });
}

export const lookStab: Sound = (ctx, out, when) => {
  tone(ctx, out, when, { hz: 880, peak: 0.55, lengthS: 0.18, type: 'square' });
  tone(ctx, out, when, { hz: 1320, peak: 0.4, lengthS: 0.18, type: 'square' });
  noise(ctx, out, when, { hz: 3000, peak: 0.45, lengthS: 0.1, filter: 'highpass' });
};

export const windowCloseClick: Sound = (ctx, out, when) => {
  tone(ctx, out, when, { hz: 300, peak: 0.15, lengthS: 0.05 });
};

export const hitSound: Sound = (ctx, out, when) => {
  tone(ctx, out, when, { hz: 130, toHz: 45, peak: 0.8, lengthS: 0.25 });
  tone(ctx, out, when, { hz: 440, toHz: 80, peak: 0.3, lengthS: 0.35, type: 'square' });
  noise(ctx, out, when, { hz: 900, toHz: 200, peak: 0.5, lengthS: 0.16, filter: 'lowpass' });
};

export const safeSound: Sound = (ctx, out, when) => {
  tone(ctx, out, when, { hz: 600, toHz: 1500, peak: 0.25, lengthS: 0.22 });
  const sparkle = [1568, 1976, 2349, 3136];
  notes(ctx, out, when, sparkle, 0.05, { peak: 0.18, lengthS: 0.12, type: 'triangle' }, 0.18);
};

export const forfeitSound: Sound = (ctx, out, when) => {
  tone(ctx, out, when, { hz: 260, toHz: 220, peak: 0.25, lengthS: 0.18, type: 'sawtooth' });
  tone(ctx, out, when, {
    at: 0.2,
    hz: 200,
    toHz: 130,
    peak: 0.25,
    lengthS: 0.35,
    type: 'sawtooth',
  });
};

export const roleSwapSound: Sound = (ctx, out, when) => {
  noise(ctx, out, when, { hz: 300, toHz: 4000, peak: 0.4, lengthS: 0.35 });
};

/** Void or warning: a plain double beep. */
export const warningBeep: Sound = (ctx, out, when) => {
  notes(ctx, out, when, [500, 500], 0.18, { peak: 0.25, lengthS: 0.12, type: 'square' });
};

export const lifeLostSound: Sound = (ctx, out, when) => {
  tone(ctx, out, when, { hz: 700, toHz: 180, peak: 0.5, lengthS: 0.1 });
  noise(ctx, out, when, { at: 0.05, hz: 2500, peak: 0.5, lengthS: 0.07, filter: 'highpass' });
};

export const dizzySound: Sound = (ctx, out, when) => {
  tone(ctx, out, when, {
    hz: 520,
    toHz: 360,
    peak: 0.2,
    lengthS: 0.9,
    type: 'triangle',
    vibrato: { rateHz: 8, depthHz: 60 },
  });
};

export const winSound: Sound = (ctx, out, when) => {
  const rest = { peak: 0.22, lengthS: 0.16, type: 'square' } as const;
  notes(ctx, out, when, [523, 659, 784], 0.13, rest);
  for (const hz of [1047, 784, 659]) tone(ctx, out, when, { ...rest, at: 0.39, hz, lengthS: 0.6 });
};

export const loseSound: Sound = (ctx, out, when) => {
  notes(ctx, out, when, [392, 330, 294, 220], 0.2, {
    peak: 0.3,
    lengthS: 0.28,
    type: 'triangle',
  });
};

/** The bubble pop of a button. */
export const buttonPop: Sound = (ctx, out, when) => {
  tone(ctx, out, when, { hz: 320, toHz: 820, peak: 0.2, lengthS: 0.07 });
};

/** For the reconnect countdown. */
export const reconnectTick: Sound = (ctx, out, when) => {
  tone(ctx, out, when, { hz: 1000, peak: 0.08, lengthS: 0.03 });
};

/** The unique-round alarm: a square-wave siren, three notes. */
export const uniqueSting: Sound = (ctx, out, when) => {
  notes(ctx, out, when, [392, 523, 392], 0.09, { peak: 0.12, lengthS: 0.08, type: 'square' });
};

/** "Faster!": a rising three-note fanfare. */
export const speedUpSting: Sound = (ctx, out, when) => {
  notes(ctx, out, when, [660, 880], 0.14, { peak: 0.14, lengthS: 0.1, type: 'square' });
  tone(ctx, out, when, { at: 0.28, hz: 1175, peak: 0.14, lengthS: 0.25, type: 'square' });
};
