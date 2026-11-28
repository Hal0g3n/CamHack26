// Theme colours for Three.js. The values stay in theme.css; the full variable names are written
// out so that Tailwind keeps them in the built CSS.
const VARIABLES = {
  cyan: '--color-cyan',
  sky: '--color-sky',
  cobalt: '--color-cobalt',
  tangerine: '--color-tangerine',
  magenta: '--color-magenta',
  lime: '--color-lime',
  gold: '--color-gold',
  white: '--color-white',
  ink: '--color-ink',
} as const;

export type ThemeColours = Record<keyof typeof VARIABLES, string>;

let cache: ThemeColours | null = null;

export function themeColours(): ThemeColours {
  if (!cache) {
    const style = getComputedStyle(document.documentElement);
    cache = Object.fromEntries(
      Object.entries(VARIABLES).map(([key, name]) => [key, style.getPropertyValue(name).trim()]),
    ) as ThemeColours;
  }
  return cache;
}
