// The online dev tools: `?netdelay=250&jitter=50` and `?bot=random`. Nothing in production.
import type { WrapLink } from '../net/socket';

export interface OnlineDevTools {
  wrapLink?: WrapLink;
  startBot?: (actions: { lobbyReady(): void; rematch(): void }) => () => void;
}

export async function loadOnlineDevTools(): Promise<OnlineDevTools> {
  const tools: OnlineDevTools = {};
  if (import.meta.env.DEV) {
    const params = new URLSearchParams(window.location.search);
    const delayMs = Number(params.get('netdelay')) || 0;
    const jitterMs = Number(params.get('jitter')) || 0;
    if (delayMs > 0 || jitterMs > 0) {
      const { delayLink } = await import('../net/dev/delayLink');
      tools.wrapLink = (link) => delayLink(link, { delayMs, jitterMs });
    }
    if (params.get('bot') === 'random') {
      tools.startBot = (await import('../net/dev/botReady')).startBotReady;
    }
  }
  return tools;
}
