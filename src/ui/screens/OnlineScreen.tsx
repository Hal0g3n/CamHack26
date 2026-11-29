import { useState } from 'react';
import { DEFAULT_BATTLE } from '../../engine';
import { DEFAULT_NET } from '../../protocol/config';
import { useOnlineStore } from '../../stores/onlineStore';
import { useSessionStore } from '../../stores/sessionStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { useConsoleNav } from '../dl/useConsoleNav';
import { BATTLE_PRIVACY, ONLINE_PRIVACY } from '../privacyText';

/** A typed or pasted room code, reduced to the characters codes use. */
export const cleanCode = (text: string) =>
  [...text.toUpperCase()]
    .filter((c) => DEFAULT_NET.roomCodeAlphabet.includes(c))
    .join('')
    .slice(0, DEFAULT_NET.roomCodeLength);

const MODE_TEXT = {
  duel: {
    title: '1v1 Duel',
    rules:
      'Two players, two computers. Each round one of you points by turning your head on the last CHAM, and the other tries to look a different way. Roles swap every round. First to 3 catches wins.',
    privacy: ONLINE_PRIVACY,
    host: `You get a ${DEFAULT_NET.roomCodeLength}-letter code to send your opponent`,
  },
  battle: {
    title: 'Battle royale',
    rules: `Everyone plays on their own computer with their own camera. Everyone starts with ${DEFAULT_BATTLE.startingLives} lives. Look where the finger points (or freeze) and you lose one. Lose all ${DEFAULT_BATTLE.startingLives} and you're out. Last one standing wins. If everyone gets caught in the same round, nobody loses a life.`,
    privacy: BATTLE_PRIVACY,
    host: `You get a ${DEFAULT_NET.roomCodeLength}-letter code to send your friends`,
  },
} as const;

/**
 * The room choice for both online games, laid out like the Cham Cham Cham lobby: a big Host card
 * beside a Join box. It plays as the selected player (their name and photo); the app runs any
 * missing setup step before this screen, and the small button here covers one still missing.
 */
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
  // Calibrated before (saved thresholds): later visits only centre the face.
  const hasThresholds = useSettingsStore((s) => s.calibration !== null);
  const { notice, connecting, mode } = useOnlineStore();
  const text = MODE_TEXT[mode];
  const [code, setCode] = useState(initialCode);
  const calibrationDone = !needsCalibration || calibrated;
  const ready = inputReady && !connecting && calibrationDone && hasPhoto;
  const codeComplete = code.length === DEFAULT_NET.roomCodeLength;
  const back = connecting ? onCancel : () => goTo('home');
  useConsoleNav(back);

  let missing: { text: string; fix?: () => void; label?: string } | null = null;
  if (!inputReady) missing = { text: 'Loading the camera…' };
  else if (!hasPhoto) missing = { text: 'Take your face photo first.', fix: () => goTo('faceCapture'), label: 'Take photo' };
  else if (!calibrationDone)
    missing = {
      text: hasThresholds ? 'Centre your face first.' : 'Calibrate your head first.',
      fix: () => goTo('calibration'),
      label: hasThresholds ? 'Centre my face' : 'Calibrate',
    };

  return (
    <main className="dl-main">
      <section className="dl-card">
        <div className="dl-screenhead">
          <button type="button" className="dl-btn sm dl-back" data-nav onClick={back}>
            <i className="dl-tri l" />
            {connecting ? 'Cancel' : 'Back'}
          </button>
          <h2 className="dl-h2">{text.title}</h2>
        </div>
        {notice && (
          <p role="alert" className="dl-err" style={{ fontSize: 18 }}>
            {notice}
          </p>
        )}
        <div className="dl-bchoices">
          <button type="button" className="dl-btn dl-bbig" data-nav data-first disabled={!ready} onClick={onHost}>
            Host a room
            <span>{text.host}</span>
          </button>
          <form
            className="dl-bjoin"
            onSubmit={(e) => {
              e.preventDefault();
              if (ready && codeComplete) onJoin(code);
            }}
          >
            <label htmlFor="room-code" style={{ fontWeight: 800 }}>
              Join a friend&apos;s room
            </label>
            <input
              id="room-code"
              className="dl-input"
              data-nav
              value={code}
              placeholder={'ABCDEFGH'.slice(0, DEFAULT_NET.roomCodeLength)}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => setCode(cleanCode(e.target.value))}
            />
            <button type="submit" className="dl-btn go" data-nav disabled={!ready || !codeComplete}>
              Join
            </button>
          </form>
        </div>
        {(connecting || missing) && (
          <p role="status" style={{ fontWeight: 900, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            {connecting ? 'Connecting…' : missing?.text}
            {!connecting && missing?.fix && (
              <button type="button" className="dl-btn sm go" data-nav onClick={missing.fix}>
                {missing.label}
              </button>
            )}
          </p>
        )}
        <p className="dl-muted" style={{ fontSize: 17 }}>
          {text.rules}
        </p>
        <p className="dl-muted" style={{ fontSize: 13 }}>
          {text.privacy}
        </p>
      </section>
    </main>
  );
}
