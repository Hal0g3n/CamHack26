import { useState } from 'react';
import { GlossButton } from './GlossButton';

/** A room code in large characters, with a copy button. */
export function RoomCode({ code }: { code: string }) {
  const [message, setMessage] = useState('');
  const copy = () => {
    // The clipboard is absent on insecure pages.
    Promise.resolve()
      .then(() => navigator.clipboard.writeText(code))
      .then(
        () => setMessage('Copied!'),
        () => setMessage('Could not copy. Type the code instead.'),
      );
  };
  return (
    <div className="flex flex-col items-center gap-2">
      <p
        role="img"
        aria-label={`Room code ${code.split('').join(' ')}`}
        className="font-body text-[2.5rem] font-extrabold tracking-[0.3em] tabular-nums"
      >
        <span aria-hidden="true">{code}</span>
      </p>
      <GlossButton variant="primary" size="sm" onClick={copy}>
        Copy code
      </GlossButton>
      <p role="status">{message}</p>
    </div>
  );
}
