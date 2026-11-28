import { DEFAULT_NET } from '../../protocol/config';
import { useOnlineStore } from '../../stores/onlineStore';

const NOTE = 'rounded-2xl border-3 border-ink px-3 py-1 font-extrabold text-ink';

/** A slow-link badge, and warnings for a very slow link or rounds that keep arriving too late. */
export function ConnectionNotice({ warnBad = false }: { warnBad?: boolean }) {
  const rttMs = useOnlineStore((s) => s.rttMs);
  const late = useOnlineStore((s) => s.scheduleMissed >= DEFAULT_NET.scheduleMissedWarnCount);
  const slow = rttMs !== null && rttMs > DEFAULT_NET.rttSlowMs;
  const bad = warnBad && rttMs !== null && rttMs > DEFAULT_NET.rttBadMs;
  return (
    <div role="status" className="flex flex-col items-center gap-1">
      {slow && <p className={`${NOTE} bg-yellow`}>⚠ Slow connection</p>}
      {bad && (
        <p className={`${NOTE} bg-pop`}>
          This connection is very slow. You can still play, but reveals will lag.
        </p>
      )}
      {late && (
        <p className={`${NOTE} bg-pop`}>⚠ Rounds keep arriving too late. Check your network.</p>
      )}
    </div>
  );
}
