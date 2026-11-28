import type { ReactNode } from 'react';
import type { Role } from '../../engine';

const TONE = {
  tangerine: 'bg-tangerine',
  lime: 'bg-lime',
  gold: 'bg-gold',
  magenta: 'bg-magenta',
} as const;

/** A tilted label. Give it a changing `key` to make it straighten briefly. */
export function Badge({
  tone,
  icon,
  children,
}: {
  tone: keyof typeof TONE;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <span
      className={`badge inline-flex items-center gap-2 rounded-pill border-4 border-ink px-4 py-1 font-display text-2xl text-ink shadow-hard-sm ${TONE[tone]}`}
    >
      {icon && (
        <svg viewBox="0 0 24 24" className="h-6 w-6 fill-ink" aria-hidden="true">
          {icon}
        </svg>
      )}
      {children}
    </span>
  );
}

// A pointing arrow for the Attacker and a shield for the Defender.
const ROLE = {
  ATTACKER: { tone: 'tangerine', label: 'ATTACK!', icon: <path d="M3 9h10V4l9 8-9 8v-5H3z" /> },
  DEFENDER: {
    tone: 'lime',
    label: 'DODGE!',
    icon: <path d="M12 2l9 3v6c0 5.5-3.8 9.5-9 11-5.2-1.5-9-5.5-9-11V5z" />,
  },
} as const;

/** Role colour, always with its word and icon. */
export function RoleBadge({ role }: { role: Role }) {
  const { tone, label, icon } = ROLE[role];
  return (
    <Badge key={role} tone={tone} icon={icon}>
      {label}
    </Badge>
  );
}
