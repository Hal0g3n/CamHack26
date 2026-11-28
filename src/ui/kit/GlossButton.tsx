import type { ButtonHTMLAttributes } from 'react';

const FILL = { action: 'fill-action', primary: 'fill-primary', plain: 'fill-plain' } as const;
const SIZE = { md: 'px-8 text-2xl', sm: 'px-4 text-xl' } as const;

export type GlossButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof FILL;
  size?: keyof typeof SIZE;
};

export function GlossButton({
  variant = 'action',
  size = 'md',
  className = '',
  ...props
}: GlossButtonProps) {
  return (
    <button
      type="button"
      className={`gloss gloss-button min-h-12 rounded-pill py-1 font-display text-ink ${FILL[variant]} ${SIZE[size]} ${className}`}
      {...props}
    />
  );
}
