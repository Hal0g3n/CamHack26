import { useSessionStore } from '../../stores/sessionStore';
import { Button } from '../kit/Button';
import { Page } from '../kit/Page';
import { Panel } from '../kit/Panel';
import { ONLINE_PRIVACY } from '../privacyText';

const CREDITS = [
  ['Bungee and Nunito fonts', 'SIL Open Font License 1.1'],
  ['MediaPipe Tasks Vision and the Face Landmarker model, by Google', 'Apache-2.0'],
  ['React, Zustand, PeerJS and Zod', 'MIT'],
  ['Menu music: "Elevator Meme Music | Funny Comedy Background Music"', 'third-party track'],
] as const;

const SECTION = 'flex w-full flex-col gap-2 text-left';

export function AboutScreen() {
  const goTo = useSessionStore((s) => s.goTo);
  return (
    <Page title="About">
      <Panel className={SECTION}>
        <h2 className="dl-h2">Your camera</h2>
        <p>
          Camera video, face landmarks and head movements are processed in your browser. They are
          never recorded, and only a 1v1 Duel sends live video, to your opponent. Your face photo and caught pictures are saved in this browser until
          you remove that player.
        </p>
        <p>
          This browser also stores player names, your settings, best score and head calibration limits. There are no
          accounts, analytics or advertising. The face tracking library tries to send usage
          statistics to Google; this site blocks that.
        </p>
      </Panel>
      <Panel className={SECTION}>
        <h2 className="dl-h2">Online play</h2>
        <p>{ONLINE_PRIVACY}</p>
        <p>
          Your name, if you give one, and your direction in each round also go to your opponent. The
          host&rsquo;s browser referees the match. PeerJS&rsquo;s public service introduces the two
          browsers, and it and the connection servers (Google and PeerJS) see your IP address.
          GitHub Pages, which hosts this site, does too.
        </p>
      </Panel>
      <Panel className={SECTION}>
        <h2 className="dl-h2">Credits</h2>
        <ul className="list-disc pl-5">
          {CREDITS.map(([what, licence]) => (
            <li key={what}>
              {what}: {licence}
            </li>
          ))}
        </ul>
        <p>
          All art and sound effects in the game are original. The game&rsquo;s own code is MIT licensed.
        </p>
        <a
          className="min-h-12 font-extrabold underline"
          href={`${import.meta.env.BASE_URL}third-party-licences.txt`}
          target="_blank"
          rel="noreferrer"
        >
          All third-party licences (opens in a new tab)
        </a>
      </Panel>
      <Button variant="plain" onClick={() => goTo('options')}>
        Back
      </Button>
    </Page>
  );
}
