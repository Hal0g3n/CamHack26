import { useState } from 'react';
import { DEFAULT_NET } from '../../protocol/config';
import { useOnlineStore } from '../../stores/onlineStore';
import { useSessionStore } from '../../stores/sessionStore';
import { GlossButton } from '../kit/GlossButton';
import { Page } from '../kit/Page';
import { Panel } from '../kit/Panel';

const PRIVACY =
  'Your face snapshot, including your hair and some of the background, is sent to your opponent, directly or through a PeerJS relay, and dropped when the room closes. We store no copy. Your opponent may be able to see your IP address. Live camera video never leaves your device. Share codes only with people you know: they can screenshot your face.';

const FIELD = 'min-h-12 rounded-pill border-4 border-ink bg-white px-4 text-ink';

/** A typed or pasted room code, reduced to the characters codes use. */
export const cleanCode = (text: string) =>
  [...text.toUpperCase()]
    .filter((c) => DEFAULT_NET.roomCodeAlphabet.includes(c))
    .join('')
    .slice(0, DEFAULT_NET.roomCodeLength);

/** Setup before a room: the notice, a name, a face and calibration; then Host or Join. */
export function OnlineScreen({
  inputReady,
  needsCalibration,
  initialCode,
  onHost,
  onJoin,
  onCancel,
}: {
  inputReady: boolean;
  /** The webcam is the input, so it has to be calibrated first. */
  needsCalibration: boolean;
  initialCode: string;
  onHost: () => void;
  onJoin: (code: string) => void;
  onCancel: () => void;
}) {
  const goTo = useSessionStore((s) => s.goTo);
  const hasPhoto = useSessionStore((s) => s.ownFace !== null);
  const calibrated = useSessionStore((s) => s.calibrated);
  const { name, avatar, notice, connecting } = useOnlineStore();
  const [code, setCode] = useState(initialCode);
  const choice = avatar ?? (hasPhoto ? 'photo' : null);
  const calibrationDone = !needsCalibration || calibrated;
  const ready =
    inputReady &&
    !connecting &&
    calibrationDone &&
    choice !== null &&
    (choice === 'stock' || hasPhoto);
  const codeComplete = code.length === DEFAULT_NET.roomCodeLength;

  return (
    <Page title="Online">
      {notice && (
        <Panel role="alert" className="w-full">
          <p className="font-display text-2xl">{notice}</p>
        </Panel>
      )}
      <Panel className="w-full text-left">
        <p>{PRIVACY}</p>
      </Panel>
      <label className="flex flex-col gap-1">
        Your name (optional)
        <input
          className={FIELD}
          value={name}
          maxLength={DEFAULT_NET.nameMaxChars}
          autoComplete="off"
          onChange={(e) => useOnlineStore.setState({ name: e.target.value })}
        />
      </label>
      <fieldset className="flex flex-wrap justify-center gap-x-6">
        <legend className="mx-auto font-display text-2xl">Your face</legend>
        {(['photo', 'stock'] as const).map((value) => (
          <label key={value} className="flex min-h-12 items-center gap-2">
            <input
              type="radio"
              name="avatar"
              className="h-6 w-6 accent-tangerine"
              checked={choice === value}
              onChange={() => useOnlineStore.setState({ avatar: value })}
            />
            {value === 'photo' ? 'My photo' : 'Stock avatar'}
          </label>
        ))}
      </fieldset>
      {choice === 'photo' && (
        <GlossButton
          variant="primary"
          size="sm"
          disabled={connecting}
          onClick={() => goTo('faceCapture')}
        >
          {hasPhoto ? 'Retake photo' : 'Take your face photo'}
        </GlossButton>
      )}
      {needsCalibration && (
        <GlossButton
          variant={calibrated ? 'primary' : 'action'}
          size="sm"
          disabled={connecting}
          onClick={() => goTo('calibration')}
        >
          {calibrated ? 'Recalibrate' : 'Calibrate'}
        </GlossButton>
      )}
      <GlossButton disabled={!ready} onClick={onHost}>
        Host a room
      </GlossButton>
      <form
        className="flex flex-wrap items-end justify-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready && codeComplete) onJoin(code);
        }}
      >
        <label className="flex flex-col gap-1">
          Room code
          <input
            className={`${FIELD} w-44 text-center text-2xl font-extrabold tracking-widest`}
            value={code}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setCode(cleanCode(e.target.value))}
          />
        </label>
        <GlossButton type="submit" disabled={!ready || !codeComplete}>
          Join
        </GlossButton>
      </form>
      <p role="status">{connecting ? 'Connecting…' : ''}</p>
      {connecting ? (
        <GlossButton variant="plain" size="sm" onClick={onCancel}>
          Cancel
        </GlossButton>
      ) : (
        <GlossButton variant="plain" size="sm" onClick={() => goTo('title')}>
          Back
        </GlossButton>
      )}
    </Page>
  );
}
