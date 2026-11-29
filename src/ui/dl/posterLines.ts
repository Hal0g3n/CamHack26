// The mean lines on a WANTED poster: the charge under WANTED, matched to the mistake, and a jab
// from the player's own numbers. Picked once, when the poster is made, and kept with it.
import type { ShameDetails } from '../../stores/profileStore';

const SAME = [
  'for following the finger like a sheep',
  'for looking exactly where you were told',
  'for being a very obedient head',
  'for perfect teamwork with the enemy',
  'for turning on command like a good boy',
];
const EARLY = [
  'for turning before LOOK! Patience, please',
  'for flinching first and thinking never',
  "for a false start. This isn't the Olympics",
];
const FROZE = [
  'for being a statue',
  'for buffering in real life',
  'for forgetting you have a neck',
  'for a world-class lamppost impression',
];
const TAGS: Record<string, string[]> = {
  LAG: ['for losing to a laggy finger. Blame the Wi-Fi'],
  LIAR: ['for believing a liar. Trust no one'],
  OFFBEAT: ['for dancing to the wrong beat'],
  DESYNC: ['for trusting your ears. Big mistake'],
  'KNOCKED OUT': ['for getting knocked out. Better luck next time'],
};
const RARE = {
  cap: 'for being a propeller head',
  plain: 'No edits needed. The face says it all.',
};

const ORDINAL = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth'];
const at = <T>(list: readonly T[], n: number): T => list[Math.abs(Math.floor(n)) % list.length]!;

/** The line under WANTED. `n` picks among the lines (any whole number). */
export function chargeFor(d: Partial<ShameDetails>, n: number): string {
  if (d.rare) return RARE[d.rare];
  const tag = d.tag ? TAGS[d.tag] : undefined;
  if (tag) return at(tag, n);
  if (d.looked === 'EARLY') return at(EARLY, n);
  if (d.looked === 'FROZE') return at(FROZE, n);
  return at(SAME, n);
}

/** A jab from the numbers. `catchNo` is this catch's number in the game (1 for the first). */
export function quipFor(d: Partial<ShameDetails>, catchNo: number, n: number): string {
  if (d.rare) return d.rare === 'cap' ? 'Rare poster! Frame this one' : 'Rare poster! No edits needed';
  if (catchNo >= 2 && catchNo <= 10 && n % 3 === 0) return `${ORDINAL[catchNo]} catch this game. Again?`;
  if (d.round === 1) return 'Caught in round 1. Impressive.';
  if (d.looked === 'EARLY') return at(["Couldn't wait. Literally.", 'The finger had not even moved'], n);
  if (d.looked === 'FROZE') {
    return d.round && d.round >= 10 ? `Made it to round ${d.round}, then gave up` : at(["Didn't move. At all.", 'Still loading…'], n);
  }
  const ms = d.reactionMs ?? null;
  if (ms === null) return 'Caught on camera';
  const s = (Math.max(0, ms) / 1000).toFixed(2);
  if (ms < 200) return 'Fast. Fast the wrong way.';
  if (ms < 350) return `Quick to be wrong: ${s} s`;
  return `${s} s. A sloth would've dodged.`;
}
