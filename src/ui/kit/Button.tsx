import type { ComponentPropsWithRef } from 'react';
import { playSound } from '../../audio/play';
import { buttonPop } from '../../audio/sfx';

export type ButtonProps = ComponentPropsWithRef<'button'> & {
  /** `go` is the main action (pink); `plain` is any other (white). */
  variant?: 'go' | 'plain';
  size?: 'md' | 'sm';
};

/** The main menu's button (`dl-btn`), with the click sound. */
export function Button({
  variant = 'go',
  size = 'md',
  className = '',
  onClick,
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      className={`dl-btn ${variant === 'go' ? 'go' : ''} ${size === 'sm' ? 'sm' : ''} ${className}`}
      onClick={(event) => {
        playSound(buttonPop);
        onClick?.(event);
      }}
      {...props}
    />
  );
}
