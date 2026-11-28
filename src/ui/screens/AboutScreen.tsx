import { useSessionStore } from '../../stores/sessionStore';
import { GlossButton } from '../kit/GlossButton';
import { Page } from '../kit/Page';
import { Panel } from '../kit/Panel';
import { ONLINE_PRIVACY } from '../privacyText';

const CREDITS = [
  ['Lilita One and Nunito fonts', 'SIL Open Font License 1.1'],
  ['MediaPipe Tasks Vision and the Face Landmarker model, by Google', 'Apache-2.0'],
  ['React, three.js, React Three Fiber, drei, Zustand, PeerJS and Zod', 'MIT'],
] as const;

const SECTION = 'flex w-full flex-col gap-2 text-left';

export function AboutScreen() {
  const goTo = useSessionStore((s) => s.goTo);
  return (
    <Page title="About">
      <Panel className={SECTION}>
        <h2 className="font-display text-2xl">Your camera</h2>
        <p>
          Camera video, face landmarks and head movements are processed in your browser. They are
          never sent or recorded. Your face photo is kept in memory only, so a reload removes it.
        </p>
        <p>
          This browser stores your settings, best score and head calibration limits. There are no
          accounts, analytics or advertising. The face tracking library tries to send usage
          statistics to Google; this site blocks that.
        </p>
      </Panel>
      <Panel className={SECTION}>
        <h2 className="font-display text-2xl">Online play</h2>
        <p>{ONLINE_PRIVACY}</p>
        <p>
          Your name, if you give one, and your direction in each round also go to your opponent. The
          host&rsquo;s browser referees the match. PeerJS&rsquo;s public service introduces the two
          browsers, and it and the connection servers (Google and PeerJS) see your IP address.
          GitHub Pages, which hosts this site, does too.
        </p>
      </Panel>
      <Panel className={SECTION}>
        <h2 className="font-display text-2xl">Credits</h2>
        <ul className="list-disc pl-5">
          {CREDITS.map(([what, licence]) => (
            <li key={what}>
              {what}: {licence}
            </li>
          ))}
        </ul>
        <p>
          All art and sound in the game are original. The game&rsquo;s own code is MIT licensed.
        </p>
        <a
          className="min-h-12 underline"
          href={`${import.meta.env.BASE_URL}third-party-licences.txt`}
          target="_blank"
          rel="noreferrer"
        >
          All third-party licences (opens in a new tab)
        </a>
      </Panel>
      <GlossButton variant="plain" onClick={() => goTo('title')}>
        Back
      </GlossButton>
    </Page>
  );
}
