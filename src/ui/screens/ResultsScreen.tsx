import { useEffect, useMemo, useState } from 'react';
import { playSound } from '../../audio/play';
import { loseSound, winSound } from '../../audio/sfx';
import { isDefaultSolo } from '../../engine';
import { useMatchStore } from '../../stores/matchStore';
import { currentProfile, useProfileStore } from '../../stores/profileStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { makeGoofy } from '../dl/goofy';
import { useConsoleNav } from '../dl/useConsoleNav';

function savePicture(src: string) {
  const a = document.createElement('a');
  a.href = src;
  a.download = `caught-${Date.now()}.jpg`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** Game over: the goofy caught picture, the score and the player's best. */
export function ResultsScreen({ onAgain, onHome }: { onAgain: () => void; onHome: () => void }) {
  useConsoleNav(onHome);
  const score = useMatchStore((s) => s.score);
  const newBest = useMatchStore((s) => s.newBest);
  const custom = useMatchStore((s) => !isDefaultSolo(s.solo));
  const deviceBest = useSettingsStore((s) => s.bestScore);
  const profiles = useProfileStore((s) => s.profiles);
  const currentId = useProfileStore((s) => s.currentId);
  const lastGoofy = useProfileStore((s) => s.lastGoofy);
  const me = useMemo(() => currentProfile({ profiles, currentId }), [profiles, currentId]);
  const [remixed, setRemixed] = useState<string | null>(null);
  const picture = remixed ?? lastGoofy;
  const best = me ? me.best : deviceBest;

  // A run ended without a catch (e.g. by leaving) still gets a picture.
  useEffect(() => {
    if (lastGoofy) return;
    let live = true;
    void makeGoofy(me?.photo ?? '').then((img) => {
      if (live && img) useProfileStore.getState().setLastGoofy(img);
    });
    return () => {
      live = false;
    };
  }, [lastGoofy, me?.photo]);

  useEffect(() => playSound(newBest ? winSound : loseSound), [newBest]);

  const remix = async () => {
    const img = await makeGoofy(me?.photo ?? '');
    if (!img) return;
    setRemixed(img);
    useProfileStore.getState().addShame(img);
  };

  return (
    <main className="dl-main">
      <section className="dl-card">
        <div className="dl-overgrid">
          {picture ? <img className="dl-overimg" src={picture} alt="Your goofy caught face" /> : <div className="dl-overimg" style={{ aspectRatio: '13 / 15' }} />}
          <div>
            <h2 className="dl-h2">Caught!</h2>
            <div className="dl-score">{score}</div>
            <p style={{ fontWeight: 900, fontSize: 18 }}>
              {newBest && score > 0 ? 'New best!' : `Best: ${best}`} {me ? `· ${me.name}` : ''}
            </p>
            {custom && <p className="dl-muted">Custom settings, so this run doesn&apos;t set a best.</p>}
            <div className="dl-btns">
              <button type="button" className="dl-btn go big" data-nav data-first onClick={onAgain}>
                Again
              </button>
              <button type="button" className="dl-btn" data-nav onClick={() => void remix()}>
                Remix face
              </button>
              <button type="button" className="dl-btn" data-nav disabled={!picture} onClick={() => picture && savePicture(picture)}>
                Save pic
              </button>
              <button type="button" className="dl-btn" data-nav onClick={onHome}>
                Home
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
