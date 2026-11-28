// Synthesised sounds (UI_AND_THEME §6). Phase 1 has only the beat clicks.

function blip(
  ctx: AudioContext,
  out: AudioNode,
  when: number,
  frequency: number,
  peak: number,
  durationS: number,
  type: OscillatorType,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(peak, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + durationS);
  osc.connect(gain).connect(out);
  osc.start(when);
  osc.stop(when + durationS);
}

const COUNTDOWN_HZ = { '3': 440, '2': 554, '1': 659 } as const;

export function countdownClick(
  ctx: AudioContext,
  out: AudioNode,
  when: number,
  beat: keyof typeof COUNTDOWN_HZ,
): void {
  blip(ctx, out, when, COUNTDOWN_HZ[beat], 0.4, 0.08, 'triangle');
}

export function lookStab(ctx: AudioContext, out: AudioNode, when: number): void {
  blip(ctx, out, when, 880, 0.7, 0.16, 'square');
  blip(ctx, out, when, 1320, 0.5, 0.16, 'square');
}

export function windowCloseClick(ctx: AudioContext, out: AudioNode, when: number): void {
  blip(ctx, out, when, 300, 0.15, 0.05, 'sine');
}
