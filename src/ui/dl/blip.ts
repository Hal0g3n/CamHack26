import { getAudioContext } from '../../audio/audioContext';
import { useSettingsStore } from '../../stores/settingsStore';

const SOUNDS = {
  move: [740, 0.04],
  select: [1175, 0.09],
  back: [392, 0.09],
  bump: [196, 0.05],
  fanfare: [1046, 0.25],
} as const;

/** A short menu blip. Silent when muted. */
export function blip(name: keyof typeof SOUNDS): void {
  const { mute, volume } = useSettingsStore.getState();
  if (mute) return;
  try {
    const ctx = getAudioContext();
    const [freq, dur] = SOUNDS[name];
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.12 * volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch {
    // audio is optional
  }
}

/** The "nooo" and record scratch played over the instant replay. */
export function noooSound(): void {
  const { mute, volume } = useSettingsStore.getState();
  if (mute) return;
  try {
    const ctx = getAudioContext();
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, t + 0.15);
    osc.frequency.exponentialRampToValueAtTime(95, t + 1.9);
    lfo.frequency.value = 6;
    lfoGain.gain.value = 14;
    lfo.connect(lfoGain).connect(osc.frequency);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.14 * volume + 0.0001, t + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.1);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + 2.2);
    lfo.stop(t + 2.2);
    const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.3), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource();
    const band = ctx.createBiquadFilter();
    const g2 = ctx.createGain();
    src.buffer = noise;
    band.type = 'bandpass';
    band.frequency.setValueAtTime(3200, t);
    band.frequency.exponentialRampToValueAtTime(250, t + 0.3);
    g2.gain.value = 0.3 * volume;
    src.connect(band).connect(g2).connect(ctx.destination);
    src.start(t);
  } catch {
    // audio is optional
  }
}
