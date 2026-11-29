import { useState } from 'react';
import { DEFAULT_BATTLE } from '../../engine';
import { DEFAULT_NET } from '../../protocol/config';
import { useOnlineStore } from '../../stores/onlineStore';
import { useSessionStore } from '../../stores/sessionStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { useConsoleNav } from '../dl/useConsoleNav';
import { RuleCards, type Rule } from './RuleCards';

/** A typed or pasted room code, reduced to the characters codes use. */
export const cleanCode = (text: string) =>
  [...text.toUpperCase()]
    .filter((c) => DEFAULT_NET.roomCodeAlphabet.includes(c))
    .join('')
    .slice(0, DEFAULT_NET.roomCodeLength);

const PRIVACY =
  'Your face photo goes to the other players (they could screenshot it) and is dropped when the room closes. In a 1v1 Duel your live camera video also goes to your opponent during the match, unless you pick the stock avatar. Nothing is recorded by us. Share codes only with people you know.';


const MODE_TEXT: Record<'duel' | 'battle', { title: string; host: string; rules: readonly Rule[] }> = {
  duel: {
    title: '1v1 Duel',
    host: `You get a ${DEFAULT_NET.roomCodeLength}-letter code to send your opponent`,
    rules: [
      ['Two players', 'Each on their own computer, with their own camera.', 'vs'],
      ['Take turns', 'One of you points, the other dodges. Roles swap every round.', 'swap'],
      ['Pointing', 'On LOOK, turn your head where you think they will look.', 'hand'],
      ['Dodging', 'On LOOK, look any other way.', 'dodge'],
      ['Catch!', 'Same way as the pointer, or a freeze, and they score a catch.', 'boom'],
      ['First to 3', 'The first player to make 3 catches wins.', 'trophy'],
    ],
  },
  battle: {
    title: 'Battle royale',
    host: `You get a ${DEFAULT_NET.roomCodeLength}-letter code to send your friends`,
    rules: [
      [`Up to ${DEFAULT_BATTLE.maxPlayers} players`, 'Each on their own computer, with their own camera.', 'crowd'],
      ['Dodge the finger', 'On LOOK, look any way except where it points. Watch for special rounds!', 'hand'],
      ['Caught = −1 life', 'Looking where it points, freezing or leaving the frame all count.', 'heart'],
      ['All caught, all safe', 'If everyone is caught in the same round, nobody loses a life.', 'shield'],
      ['Out of lives', 'The host picks how many. Lose them all and you are out, but you can keep watching.', 'out'],
      ['Last one standing', 'They win. The host can start a rematch.', 'crown'],
    ],
  },
};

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
          <p role="status" style={{ fontWeight: 900, fontSize: 16, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', marginBottom: 0 }}>
            {connecting ? 'Connecting…' : missing?.text}
            {!connecting && missing?.fix && (
              <button type="button" className="dl-btn sm go" data-nav onClick={missing.fix}>
                {missing.label}
              </button>
            )}
          </p>
        )}
        <RuleCards rules={text.rules} note={PRIVACY} />
      </section>
    </main>
  );
}
