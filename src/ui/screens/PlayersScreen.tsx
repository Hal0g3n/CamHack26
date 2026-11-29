import { useMemo, useState } from 'react';
import { currentProfile, useProfileStore } from '../../stores/profileStore';
import { useConsoleNav } from '../dl/useConsoleNav';

export function PlayersScreen({
  onBack,
  onPicked,
  onNewPlayer,
  onRetakePhoto,
  onShame,
}: {
  onBack: () => void;
  onPicked: (id: string) => void;
  onNewPlayer: () => void;
  onRetakePhoto: () => void;
  onShame: () => void;
}) {
  useConsoleNav(onBack);
  const profiles = useProfileStore((s) => s.profiles);
  const currentId = useProfileStore((s) => s.currentId);
  const shame = useProfileStore((s) => s.shame);
  const removeProfile = useProfileStore((s) => s.removeProfile);
  const me = useMemo(() => currentProfile({ profiles, currentId }), [profiles, currentId]);
  const mine = useMemo(() => shame.filter((s) => s.who === currentId), [shame, currentId]);
  const [armed, setArmed] = useState(0);

  const remove = () => {
    if (!me) return;
    const now = performance.now();
    if (now - armed > 3000) {
      setArmed(now);
      return;
    }
    setArmed(0);
    removeProfile(me.id);
    if (profiles.length <= 1) onNewPlayer();
  };

  return (
    <main className="dl-main">
      <section className="dl-card">
        <div className="dl-screenhead">
          <button type="button" className="dl-btn sm dl-back" data-nav onClick={onBack}>
            <i className="dl-tri l" />
            Back
          </button>
          <h2 className="dl-h2">Who&apos;s playing?</h2>
        </div>
        <div className="dl-plist">
          {profiles.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`dl-btn dl-pcard${p.id === currentId ? ' cur' : ''}`}
              data-nav
              data-first={p.id === currentId ? '' : undefined}
              onClick={() => onPicked(p.id)}
            >
              {p.photo ? <img src={p.photo} alt="" /> : <span className="plus" />}
              <b>{p.name}</b>
              <span>Best {p.best}</span>
              {p.id === currentId && <em>Playing</em>}
            </button>
          ))}
          <button type="button" className="dl-btn dl-pcard" data-nav onClick={onNewPlayer}>
            <span className="plus" />
            <b>New player</b>
            <span>Take a photo</span>
          </button>
        </div>
        {me && (
          <>
            <div className="dl-btns">
              <button type="button" className="dl-btn dl-wantedbtn" data-nav onClick={onShame}>
                {me.name}&apos;s Hall of Shame ({mine.length})
              </button>
              <button type="button" className="dl-btn" data-nav onClick={onRetakePhoto}>
                Retake my photo
              </button>
              <button type="button" className="dl-btn" data-nav onClick={remove}>
                {armed ? `Press again to remove ${me.name}` : 'Remove this player'}
              </button>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
