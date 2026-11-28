import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Import boundaries: docs/ARCHITECTURE.md §2.
// Flat config replaces (does not merge) a rule's options, so every block repeats the dev ban.
const devBan = {
  group: ['**/dev/**'],
  message: 'Only src/app may import dev code, and only by dynamic import.',
};

// Matches imports of the named src/ folders by relative path.
const folders = (...names) => names.flatMap((n) => [`**/${n}`, `**/${n}/**`]);

const APP_FOLDERS = [
  'match',
  'net',
  'input',
  'vision',
  'face',
  'scene',
  'audio',
  'stores',
  'ui',
  'styles',
  'app',
];

const restrictImports = (...patterns) => ({
  'no-restricted-imports': ['error', { patterns: [devBan, ...patterns] }],
});

// no-restricted-imports ignores import(), so ban dynamic imports of dev code separately.
const dynamicDevBan = {
  selector: 'ImportExpression[source.value=/\\/dev\\//]',
  message: devBan.message,
};

export default tseslint.config(
  { ignores: ['dist/', 'node_modules/', 'public/'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    languageOptions: { globals: globals.browser },
    rules: reactHooks.configs.recommended.rules,
  },
  {
    files: ['scripts/**/*.mjs', '*.config.{js,ts}'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/app/**'],
    rules: {
      ...restrictImports(),
      'no-restricted-syntax': ['error', dynamicDevBan],
    },
  },
  {
    files: ['src/engine/**/*.{ts,tsx}'],
    rules: {
      ...restrictImports(
        {
          group: [
            'react',
            'react/**',
            'react-dom',
            'react-dom/**',
            'three',
            'three/**',
            '@react-three/**',
            '@mediapipe/**',
            'zustand',
            'zustand/**',
          ],
          message: 'engine/ is pure: no UI, 3D, vision, store or other app imports.',
        },
        {
          // engine/ is flat, so any parent path leaves it. (A folder glob would also ban ./match.)
          regex: '(^|/)\\.\\.(/|$)',
          message: 'engine/ may not import from other folders.',
        },
      ),
      'no-restricted-globals': ['error', 'window', 'document', 'performance', 'Date'],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Pass the RNG in.' },
      ],
    },
  },
  {
    files: ['src/protocol/**/*.{ts,tsx}'],
    rules: restrictImports({
      // Allow only relative paths, engine/ and zod.
      regex: '^(?!\\.{1,2}/|zod(/|$))|(^|/)\\.\\./(server|' + APP_FOLDERS.join('|') + ')(/|$)',
      message: 'protocol/ may import only engine/ and zod.',
    }),
  },
  {
    files: ['server/**/*.{ts,tsx}'],
    rules: {
      ...restrictImports({
        group: folders(...APP_FOLDERS),
        message: 'server/ may import only src/engine and src/protocol.',
      }),
      'no-restricted-syntax': ['error', dynamicDevBan],
    },
  },
  prettier,
);
