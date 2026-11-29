// The 1v1 Duel's two cameras side by side (UI_AND_THEME §5, MULTIPLAYER §6.1): your own camera with
// your live arrow, and the opponent's live video, hidden from SET until the round result.
import { useEffect, useRef, useState } from 'react';
import type { DirectionState, RoundReading, Seat } from '../../engine';
import type { DirectionInputProvider, InputHealth } from '../../input/DirectionInputProvider';
import type { Beat } from '../../match/phases';
import type { VideoChannel } from '../../net/socket';
import { useMatchStore } from '../../stores/matchStore';
import { useOnlineStore } from '../../stores/onlineStore';
import { openCamera } from '../../vision/camera';
import { readingText } from '../describe';
import { DirectionArrow } from '../kit/DirectionArrow';
import { FacePhoto } from '../kit/FacePhoto';
import { setDirectionArrow } from '../kit/setDirectionArrow';
import { CameraVideo } from './CameraVideo';

/** From SET until the result, neither player may see the other turn (referee rule, §5). */
export const videoHidden = (beat: Beat | null) => beat === 'SET' || beat === 'WAIT' || beat === 'LOOK!';

/**
 * Sends this player's camera to the opponent while the Duel screen is open. The sent copy goes
 * black from SET until the result, at the sender, so no modified browser can peek. The tracker
 * keeps its own, untouched track.
 */
export function useSendVideo(
  video: VideoChannel | null,
  input: DirectionInputProvider,
  enabled: boolean,
) {
  const [health, setHealth] = useState<InputHealth>('OK');
  useEffect(() => input.onHealth(setHealth), [input]);
  useEffect(() => {
    if (!video || !enabled || !input.capabilities.needsCamera || health === 'ERROR') return;
    let live = true;
    let sent: MediaStream | null = null;
    const gate = () => {
      const hidden = videoHidden(useMatchStore.getState().beat);
      for (const track of sent?.getVideoTracks() ?? []) track.enabled = !hidden;
    };
    openCamera().then(
      (stream) => {
        if (!live) return;
        sent = new MediaStream(stream.getVideoTracks().map((track) => track.clone()));
        gate();
        video.send(sent);
      },
      () => {}, // the tracker reports camera problems
    );
    const offBeat = useMatchStore.subscribe(gate);
    return () => {
      live = false;
      offBeat();
      video.send(null);
      for (const track of sent?.getTracks() ?? []) track.stop();
    };
  }, [video, input, enabled, health]);
}

const directionOf = (reading: RoundReading | null | undefined): DirectionState | null =>
  reading?.kind === 'DIRECTION' ? reading.direction : reading?.kind === 'NEUTRAL' ? 'NEUTRAL' : null;

const labelOf = (reading: RoundReading | null | undefined) =>
  reading?.kind === 'DIRECTION' ? reading.direction : readingText(reading ?? null);

/** Your camera, mirrored, with your live arrow under it; at the result, your locked reading. */
export function OwnCam({ input }: { input: DirectionInputProvider }) {
  const arrowRef = useRef<HTMLSpanElement>(null);
  const result = useMatchStore((s) => s.lastResult);
  const mySeat = useMatchStore((s) => s.mySeat);
  useEffect(
    () =>
      input.onSample(({ tracked, state }) => {
        const direction: DirectionState | null = tracked ? state : null;
        if (arrowRef.current) setDirectionArrow(arrowRef.current, direction, direction ?? 'No face');
      }),
    [input],
  );
  const mine = result?.readings[mySeat];
  return (
    <div className="cam you">
      <div className="frame">
        {input.capabilities.needsCamera ? <CameraVideo input={input} /> : <p className="empty">Keyboard</p>}
        <span className="who">You</span>
      </div>
      <div className="arrow">
        <span hidden={Boolean(result)}>
          <DirectionArrow ref={arrowRef} direction={null} label="…" />
        </span>
        {result && <DirectionArrow direction={directionOf(mine)} label={labelOf(mine)} />}
      </div>
    </div>
  );
}

/** The opponent's live video, or their face photo; their arrow shows only at the result. */
export function RivalCam({ video, rival }: { video: VideoChannel | null; rival: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  // Until frames actually play, their face photo stands in.
  const [playing, setPlaying] = useState(false);
  useEffect(() => (video ? video.onRemote(setStream) : undefined), [video]);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    setPlaying(false);
    element.srcObject = stream;
    if (!stream) return;
    console.info('Opponent video: stream received with', stream.getVideoTracks().length, 'video track(s)');
    const onPlaying = () => {
      console.info('Opponent video: playing', element.videoWidth, 'x', element.videoHeight);
      setPlaying(true);
    };
    element.addEventListener('playing', onPlaying);
    element.play().catch((e: unknown) => console.warn('Opponent video did not start', e));
    return () => element.removeEventListener('playing', onPlaying);
  }, [stream]);

  const face = useOnlineStore((s) => s.rivalFace);
  const hidden = useMatchStore((s) => videoHidden(s.beat));
  const result = useMatchStore((s) => s.lastResult);
  const rivalSeat: Seat = useMatchStore((s) => (s.mySeat === 0 ? 1 : 0));
  const theirs = result?.readings[rivalSeat];
  return (
    <div className="cam them">
      <div className="frame">
        {/* Mirrored like your own, so their turn to their left moves to the screen's left. */}
        <video ref={ref} className="live" muted playsInline aria-hidden="true" hidden={!playing} />
        {!playing &&
          (face ? (
            <FacePhoto face={face} alt={`${rival}'s face photo`} className="still" />
          ) : (
            <p className="empty">No video</p>
          ))}
        {hidden && (
          <div className="cover" role="status">
            <span className="q" aria-hidden="true">
              ?
            </span>
            <span>Hidden until the result</span>
          </div>
        )}
        <span className="who">{rival}</span>
      </div>
      <div className="arrow">
        {result ? (
          <DirectionArrow direction={directionOf(theirs)} label={labelOf(theirs)} />
        ) : (
          <DirectionArrow direction={null} label="?" />
        )}
      </div>
    </div>
  );
}
