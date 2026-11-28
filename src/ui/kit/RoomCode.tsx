import { useState } from 'react';
import { Button } from './Button';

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
        className="dl-card px-6 py-3 font-display text-[2.25rem] tracking-[0.3em]"
      >
        <span aria-hidden="true">{code}</span>
      </p>
      <Button variant="plain" size="sm" onClick={copy}>
        Copy code
      </Button>
      <p role="status">{message}</p>
    </div>
  );
}
