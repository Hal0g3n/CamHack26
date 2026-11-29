import { useEffect, useMemo, useState } from 'react';
import { playWinFanfare } from '../../audio/winFanfare';
import type { RoundReading } from '../../engine';
import type { ShameDetails } from '../../stores/profileStore';
import { useBattleStore, type BattleCatch, type BattleFinale as Finale } from '../../stores/battleStore';
import { rivalName } from '../describe';
import { makePosterFace } from '../dl/goofy';
import { chargeFor, quipFor } from '../dl/posterLines';
import { Confetti } from '../kit/Confetti';
import { WantedPoster } from '../kit/WantedPoster';
import { WinBurst } from '../kit/WinBurst';

interface Award {
  title: string;
  seat: number;
  why: string;
  tone: string;
}

const froze = (r: RoundReading | null) => r?.kind !== 'DIRECTION';

const catchFacts = (c: BattleCatch): Partial<ShameDetails> => ({
  looked:
    c.reading?.kind === 'DIRECTION'
      ? c.reading.direction
      : c.reading?.kind === 'NEUTRAL' && c.reading.reason === 'FALSE_START'
        ? 'EARLY'
        : 'FROZE',
  pointed: c.arrow,
  round: c.roundId,
  reactionMs: c.reading?.kind === 'DIRECTION' ? Math.round(c.reading.onsetMs) : null,
  tag: c.livesAfter === 0 && !c.saved ? 'KNOCKED OUT' : null,
});

/** The poster details with the mean lines, picked by round so they stay put across renders. */
const posterDetails = (c: BattleCatch): Partial<ShameDetails> => {
  const facts = catchFacts(c);
  return { ...facts, charge: chargeFor(facts, c.roundId), quip: quipFor(facts, 0, c.roundId) };
};

/** The joke awards: most caught, most freezes, first caught and the winner. */
function awardsFor(finale: Finale): Award[] {
  const by = new Map<number, BattleCatch[]>();
  for (const c of finale.catches) by.set(c.seat, [...(by.get(c.seat) ?? []), c]);
  const awards: Award[] = [];
  const most = [...by.entries()].sort((a, b) => b[1].length - a[1].length)[0];
  if (most) awards.push({ title: 'Most predictable', seat: most[0], why: `Caught ${most[1].length} time${most[1].length === 1 ? '' : 's'}.`, tone: 'pink' });
  const freezes = [...by.entries()]
    .map(([seat, cs]) => [seat, cs.filter((c) => froze(c.reading)).length] as const)
    .sort((a, b) => b[1] - a[1])[0];
  if (freezes && freezes[1] > 0) awards.push({ title: 'Frozen solid', seat: freezes[0], why: `${freezes[1]} freeze${freezes[1] === 1 ? '' : 's'}. The finger got bored.`, tone: 'sky' });
  const first = [...finale.catches].sort((a, b) => a.roundId - b.roundId)[0];
  if (first) awards.push({ title: 'Perfectly in sync', seat: first.seat, why: `First caught, in round ${first.roundId}.`, tone: 'grape' });
  if (finale.winnerSeat !== null) awards.push({ title: 'Professional dodger', seat: finale.winnerSeat, why: 'Last one standing.', tone: 'mint' });
  return awards;
}

/**
 * Battle royale's ending: the winner, the joke awards and a cork board of WANTED posters, one per
 * caught player (their last catch). Faces are made here from the snapshots shared in the room.
 */
export function BattleFinale({ finale, onClose, onRematch }: { finale: Finale; onClose: () => void; onRematch?: () => void }) {
  const room = useBattleStore((s) => s.room);
  const thumbs = useBattleStore((s) => s.thumbs);
  const mySeat = useBattleStore((s) => s.mySeat);
  const nameOf = (seat: number) => {
    const p = room?.players.find((x) => x.seat === seat);
    return seat === mySeat ? 'You' : rivalName(p?.name || `Player ${seat + 1}`);
  };
  const awards = useMemo(() => awardsFor(finale), [finale]);
  // Each caught player's last catch.
  const posters = useMemo(() => {
    const last = new Map<number, BattleCatch>();
    for (const c of finale.catches) last.set(c.seat, c);
    return [...last.values()].sort((a, b) => a.roundId - b.roundId);
  }, [finale]);
  const [faces, setFaces] = useState<Record<number, string>>({});
  useEffect(() => {
    let live = true;
    for (const c of posters) {
      const thumb = thumbs[c.seat];
      if (!thumb) continue;
      void makePosterFace(thumb, { allowRare: false }).then(({ img }) => {
        if (live && img) setFaces((f) => ({ ...f, [c.seat]: img }));
      });
    }
    return () => {
      live = false;
    };
  }, [posters, thumbs]);
  const winner = finale.winnerSeat;
  const players = room?.players.length ?? 0;
  const iWon = winner !== null && winner === mySeat;
  // The fanfare plays while the Wall of Shame is open, and stops when it closes.
  useEffect(() => (iWon ? playWinFanfare() : undefined), [iWon]);

  return (
    <div className="dl-finale" role="dialog" aria-modal="true" aria-labelledby="finale-title">
      {iWon && (
        <>
          <Confetti />
          <WinBurst />
        </>
      )}
      <div className="inner">
        <p className="kicker">
          Battle over · {players} player{players === 1 ? '' : 's'} · {finale.rounds} round{finale.rounds === 1 ? '' : 's'}
        </p>
        <h2 id="finale-title">Wall of Shame</h2>
        <div className={iWon ? 'champ won' : 'champ'}>
          <span className="mug">
            {winner !== null && thumbs[winner] ? <img src={thumbs[winner]} alt="" /> : <span />}
            <svg viewBox="0 0 120 90" aria-hidden="true">
              <path d="M10 74 18 22l26 26L60 10l16 38 26-26 8 52z" fill="#ffd23f" stroke="#1d1a39" strokeWidth="6" strokeLinejoin="round" />
              <circle cx="60" cy="56" r="8" fill="#ff4f6d" />
            </svg>
          </span>
          <div className="who">
            <span>Last one standing</span>
            <b>{winner === null ? 'Nobody' : winner === mySeat ? 'YOU WIN!' : `${nameOf(winner)} wins`}</b>
          </div>
          <div className="dl-btns" style={{ marginTop: 0 }}>
            {onRematch && (
              <button type="button" className="dl-btn go big" data-nav data-first onClick={onRematch}>
                Rematch
              </button>
            )}
            <button type="button" className="dl-btn" data-nav data-first={onRematch ? undefined : ''} onClick={onClose}>
              Back to lobby
            </button>
          </div>
        </div>
        {awards.length > 0 && (
          <ol className="awards">
            {awards.map((a, i) => (
              <li key={a.title} className={a.tone} style={{ animationDelay: `${600 + i * 180}ms` }}>
                <svg viewBox="0 0 60 80" aria-hidden="true">
                  <path d="M18 44 10 78l16-8 6 10 4-34z" fill="#ff4f6d" stroke="#1d1a39" strokeWidth="3" strokeLinejoin="round" />
                  <path d="M42 44l8 34-16-8-6 10-4-34z" fill="#2ec4b6" stroke="#1d1a39" strokeWidth="3" strokeLinejoin="round" />
                  <circle cx="30" cy="28" r="24" fill="#ffd23f" stroke="#1d1a39" strokeWidth="4" />
                  <circle cx="30" cy="28" r="14" fill="#fff" stroke="#1d1a39" strokeWidth="3" />
                </svg>
                <span className="t">{a.title}</span>
                <b>{nameOf(a.seat)}</b>
                <span className="why">{a.why}</span>
              </li>
            ))}
          </ol>
        )}
        {posters.length > 0 ? (
          <div className="dl-cork">
            {posters.map((c, i) => (
              <WantedPoster
                key={c.seat}
                img={faces[c.seat] ?? null}
                name={nameOf(c.seat)}
                details={posterDetails(c)}
                tilt={((c.seat * 37) % 7) - 3}
                size="sm"
                index={i}
              />
            ))}
          </div>
        ) : (
          <p className="clean">Nobody was caught. Spotless.</p>
        )}
        <p className="note">Faces are made on this computer from the snapshots shared in the room, and dropped when it closes.</p>
      </div>
    </div>
  );
}
