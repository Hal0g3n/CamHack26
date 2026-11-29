import { useState } from 'react';
import { DEFAULT_NET } from '../../protocol/config';
import { useOnlineStore } from '../../stores/onlineStore';
import { useSessionStore } from '../../stores/sessionStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { FacePhoto } from '../kit/FacePhoto';
import { Button } from '../kit/Button';
import { Page } from '../kit/Page';
import { Panel } from '../kit/Panel';
import { ONLINE_PRIVACY } from '../privacyText';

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
  const ownFace = useSessionStore((s) => s.ownFace);
  const hasPhoto = ownFace !== null;
  const calibrated = useSessionStore((s) => s.calibrated);
  const hasThresholds = useSettingsStore((s) => s.calibration !== null);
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
          <p className="font-display text-xl">{notice}</p>
        </Panel>
      )}
      <Panel className="w-full text-left">
        <p>{ONLINE_PRIVACY}</p>
      </Panel>
      <label className="flex flex-col gap-1">
        Your name (optional)
        <input
          className="dl-input"
          value={name}
          maxLength={DEFAULT_NET.nameMaxChars}
          autoComplete="off"
          onChange={(e) => useOnlineStore.setState({ name: e.target.value })}
        />
      </label>
      <fieldset className="flex flex-wrap justify-center gap-x-6">
        <legend className="mx-auto font-display text-xl">Your face</legend>
        {(['photo', 'stock'] as const).map((value) => (
          <label key={value} className="flex min-h-12 items-center gap-2">
            <input
              type="radio"
              name="avatar"
              className="h-6 w-6"
              checked={choice === value}
              onChange={() => useOnlineStore.setState({ avatar: value })}
            />
            {value === 'photo' ? 'My photo' : 'Stock avatar'}
          </label>
        ))}
      </fieldset>
      {choice === 'photo' && ownFace && <FacePhoto face={ownFace} className="h-24 w-24" />}
      {choice === 'photo' && (
        <Button
          variant="plain"
          size="sm"
          disabled={connecting}
          onClick={() => goTo('faceCapture')}
        >
          {hasPhoto ? 'Retake photo' : 'Take your face photo'}
        </Button>
      )}
      {needsCalibration && (
        <Button
          variant={calibrated ? 'plain' : 'go'}
          size="sm"
          disabled={connecting}
          onClick={() => goTo('calibration')}
        >
          {calibrated ? 'Re-centre' : hasThresholds ? 'Centre my face' : 'Calibrate'}
        </Button>
      )}
      <Button disabled={!ready} onClick={onHost}>
        Host a room
      </Button>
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
            className="dl-input w-44 text-center text-2xl tracking-widest"
            value={code}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setCode(cleanCode(e.target.value))}
          />
        </label>
        <Button type="submit" disabled={!ready || !codeComplete}>
          Join
        </Button>
      </form>
      <p role="status">{connecting ? 'Connecting…' : ''}</p>
      {connecting ? (
        <Button variant="plain" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      ) : (
        <Button variant="plain" size="sm" onClick={() => goTo('home')}>
          Back
        </Button>
      )}
    </Page>
  );
}
