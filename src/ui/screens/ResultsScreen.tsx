import { useEffect, useMemo, useState } from 'react';
import { playSound } from '../../audio/play';
import { loseSound, winSound } from '../../audio/sfx';
import { isDefaultSolo } from '../../engine';
import { useMatchStore } from '../../stores/matchStore';
import { currentProfile, useProfileStore, type ShameDetails } from '../../stores/profileStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { makeGoofy, makePosterFace } from '../dl/goofy';
import { downloadImage, posterImage } from '../dl/posterImage';
import { useConsoleNav } from '../dl/useConsoleNav';
import { WantedPoster } from '../kit/WantedPoster';

const NO_DETAILS: Partial<ShameDetails> = {};

/**
 * Game over: the last catch as a WANTED poster (made from the real frame of the catch), the score,
 * how out of sync the run was, and the player's best.
 */
export function ResultsScreen({
  onAgain,
  onHome,
  onShame,
}: {
  onAgain: () => void;
  onHome: () => void;
  onShame: () => void;
}) {
  useConsoleNav(onHome);
  const score = useMatchStore((s) => s.score);
  const dodges = useMatchStore((s) => s.dodges);
  const caught = useMatchStore((s) => Math.max(0, s.solo.lives - s.lives[s.mySeat]));
  const newBest = useMatchStore((s) => s.newBest);
  const custom = useMatchStore((s) => !isDefaultSolo(s.solo));
  const deviceBest = useSettingsStore((s) => s.bestScore);
  const profiles = useProfileStore((s) => s.profiles);
  const currentId = useProfileStore((s) => s.currentId);
  const lastGoofy = useProfileStore((s) => s.lastGoofy);
  const lastShotId = useProfileStore((s) => s.lastShotId);
  const lastBase = useProfileStore((s) => s.lastBase);
  const shot = useProfileStore((s) => s.shame.find((x) => x.id === s.lastShotId) ?? null);
  const me = useMemo(() => currentProfile({ profiles, currentId }), [profiles, currentId]);
  const [remixed, setRemixed] = useState<string | null>(null);
  const picture = remixed ?? lastGoofy;
  const best = me ? me.best : deviceBest;
  const rounds = dodges + caught;
  const outOfSync = rounds ? Math.round((dodges / rounds) * 100) : 0;
  const details = shot ?? NO_DETAILS;

  // A run ended without a catch (e.g. by leaving) still gets a face, from the profile photo.
  useEffect(() => {
    if (lastGoofy) return;
    let live = true;
    void makeGoofy(me?.photo ?? '', { faceOnly: true }).then((img) => {
      if (live && img) useProfileStore.getState().setLastGoofy(img);
    });
    return () => {
      live = false;
    };
  }, [lastGoofy, me?.photo]);

  useEffect(() => playSound(newBest ? winSound : loseSound), [newBest]);

  // Remix redoes the face (gags, maybe a makeover) on the same caught frame, and updates the poster.
  const remix = async () => {
    const { img } = await makePosterFace(lastBase ?? me?.photo ?? '', { allowRare: false });
    if (!img) return;
    setRemixed(img);
    if (lastShotId) useProfileStore.getState().replaceShameImage(lastShotId, img);
  };
  const save = async () => {
    const url = await posterImage(picture, me?.name ?? 'You', details);
    if (url) downloadImage(url, `wanted-${Date.now()}.jpg`);
  };

  return (
    <main className="dl-main">
      <section className="dl-card">
        <div className="dl-overgrid">
          <div className="dl-over-poster">
            <WantedPoster img={picture} name={me?.name ?? 'You'} details={details} tilt={-3} size="lg" />
          </div>
          <div>
            <h2 className="dl-insync">IN SYNC!</h2>
            <p style={{ fontWeight: 900, fontSize: 18, margin: '0 0 14px' }}>
              {shot?.looked === 'FROZE'
                ? 'You froze, so the finger got you.'
                : shot?.looked && shot.pointed
                  ? `You looked ${shot.looked.toLowerCase()}. I pointed ${shot.pointed.toLowerCase()}. Perfectly in sync.`
                  : 'Caught!'}
            </p>
            <div className="dl-statrow">
              <div>
                <span>Score</span>
                <b className="pop">{score}</b>
              </div>
              <div>
                <span>Out of sync</span>
                <b className="mint">{outOfSync}%</b>
              </div>
              <div>
                <span>{me ? 'Best' : 'Device best'}</span>
                <b>{best}</b>
              </div>
            </div>
            <p style={{ fontWeight: 900, fontSize: 16 }}>
              {newBest && score > 0 ? 'New best! ' : ''}
              {shot ? 'Your poster is pinned in the Hall of Shame.' : ''}
            </p>
            {custom && <p className="dl-muted">Custom settings, so this run doesn&apos;t set a best.</p>}
            <div className="dl-btns">
              <button type="button" className="dl-btn go big" data-nav data-first onClick={onAgain}>
                Again
              </button>
              <button type="button" className="dl-btn" data-nav onClick={() => void remix()}>
                Remix face
              </button>
              <button type="button" className="dl-btn" data-nav disabled={!picture} onClick={() => void save()}>
                Save poster
              </button>
              <button type="button" className="dl-btn dl-wantedbtn" data-nav onClick={onShame}>
                Hall of Shame
              </button>
              <button type="button" className="dl-btn" data-nav onClick={onHome}>
                Home
              </button>
            </div>
            <p className="dl-muted" style={{ fontSize: 13 }}>
              The face is your real camera frame from the moment you were caught. It stays on this computer.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
