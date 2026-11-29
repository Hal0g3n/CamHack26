import type { ReactNode } from 'react';
import { HandArt } from '../dl/Hand';

// Small original drawings for the rule cards, in the same ink-outline style as the home tiles.
const INK = '#1d1a39';
const SKIN = '#ffcf9e';
const YELLOW = '#ffd23f';
const POP = '#ff4f6d';
const MINT = '#2ec4b6';

const svg = (viewBox: string, children: ReactNode) => (
  <svg className="art" viewBox={viewBox} aria-hidden="true">
    {children}
  </svg>
);

const face = (cx: number, cy: number, r: number, fill = SKIN) => (
  <g key={`${cx}-${cy}`}>
    <circle cx={cx} cy={cy} r={r} fill={fill} stroke={INK} strokeWidth="5" />
    <circle cx={cx - r * 0.35} cy={cy - r * 0.1} r={r * 0.12} fill={INK} />
    <circle cx={cx + r * 0.35} cy={cy - r * 0.1} r={r * 0.12} fill={INK} />
    <path d={`M${cx - r * 0.35} ${cy + r * 0.35} q${r * 0.35} ${r * 0.3} ${r * 0.7} 0`} stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" />
  </g>
);

export const RULE_ART = {
  crowd: svg('0 0 120 80', [face(30, 46, 22, '#fff'), face(90, 46, 22, YELLOW), face(60, 38, 26)]),
  hand: <HandArt className="art hand" />,
  heart: svg(
    '0 0 110 90',
    <>
      <path d="M55 82 14 42a22 22 0 0 1 41-24 22 22 0 0 1 41 24z" fill={POP} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <path d="M55 22 46 40l14 8-10 18" fill="none" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
    </>,
  ),
  shield: svg(
    '0 0 90 100',
    <>
      <path d="M45 6 82 20v28c0 24-16 38-37 46C24 86 8 72 8 48V20z" fill={MINT} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <path d="m28 50 12 12 24-26" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
    </>,
  ),
  out: svg(
    '0 0 100 100',
    <>
      <circle cx="50" cy="52" r="40" fill="#d9d9e3" stroke={INK} strokeWidth="6" />
      <path d="m26 36 14 14m0-14L26 50m34-14 14 14m0-14L60 50" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      <path d="M34 74h32" stroke={INK} strokeWidth="6" strokeLinecap="round" />
    </>,
  ),
  crown: svg(
    '0 0 120 90',
    <>
      <path d="M10 74 18 22l26 26L60 10l16 38 26-26 8 52z" fill={YELLOW} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <circle cx="60" cy="56" r="8" fill={POP} />
    </>,
  ),
  vs: svg(
    '0 0 110 70',
    <text x="55" y="52" textAnchor="middle" fontFamily="Bungee, Impact, sans-serif" fontSize="46" fill={YELLOW} stroke={INK} strokeWidth="4" paintOrder="stroke">
      VS
    </text>,
  ),
  swap: svg(
    '0 0 100 90',
    <g fill="none" stroke={INK} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 34a32 32 0 0 1 58-12" stroke="#fff" strokeWidth="14" />
      <path d="M18 34a32 32 0 0 1 58-12" />
      <path d="m66 12 12 10-14 8" />
      <path d="M82 56a32 32 0 0 1-58 12" stroke="#fff" strokeWidth="14" />
      <path d="M82 56a32 32 0 0 1-58 12" />
      <path d="m34 78-12-10 14-8" />
    </g>,
  ),
  dodge: svg(
    '0 0 120 90',
    <>
      {face(60, 46, 28)}
      <path d="M24 46H8m8-8-8 8 8 8M96 46h16m-8-8 8 8-8 8" stroke={INK} strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>,
  ),
  boom: svg(
    '0 0 100 100',
    <>
      <path d="m50 4 10 24 24-12-8 26 22 10-22 10 8 26-24-12-10 24-10-24-24 12 8-26L2 52l22-10-8-26 24 12z" fill={YELLOW} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <text x="50" y="66" textAnchor="middle" fontFamily="Bungee, Impact, sans-serif" fontSize="38" fill={POP} stroke={INK} strokeWidth="3" paintOrder="stroke">
        !
      </text>
    </>,
  ),
  trophy: svg(
    '0 0 100 100',
    <g stroke={INK} strokeWidth="6" strokeLinejoin="round">
      <path d="M24 18h52v18a26 26 0 0 1-52 0z" fill={YELLOW} />
      <path d="M24 24H10v6a16 16 0 0 0 16 16M76 24h14v6a16 16 0 0 1-16 16" fill="none" />
      <path d="M44 62h12v14H44z" fill={YELLOW} />
      <rect x="30" y="76" width="40" height="12" rx="3" fill="#fff" />
    </g>,
  ),
} as const;

export type RuleArt = keyof typeof RULE_ART;
export type Rule = readonly [title: string, text: string, art: RuleArt];

/**
 * "How it works" as a row of sticker cards in the home tiles' style: a coloured card, a numbered
 * badge, a drawing, and white Bungee text with an ink drop shadow.
 */
export function RuleCards({ rules, note }: { rules: readonly Rule[]; note: string }) {
  return (
    <section className="dl-howto" aria-labelledby="how-it-works">
      <h3 id="how-it-works">How it works</h3>
      <ol>
        {rules.map(([title, line, art], i) => (
          <li key={title} className={`c${i % 6}`}>
            <span className="n" aria-hidden="true">
              {i + 1}
            </span>
            {RULE_ART[art]}
            <b>{title}</b>
            <span className="t">{line}</span>
          </li>
        ))}
      </ol>
      <p className="note">
        <span className="tape" aria-hidden="true" />
        {note}
      </p>
    </section>
  );
}
