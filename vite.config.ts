import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import mediapipe from './node_modules/@mediapipe/tasks-vision/package.json' with { type: 'json' };

/**
 * GitHub Pages sets no custom headers, so the policy is a `<meta>` tag. It also blocks, on
 * purpose, the usage log that @mediapipe/tasks-vision tries to send to odml.pa.googleapis.com.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'", // MediaPipe's WASM
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self'",
  // The PeerJS broker. WebRTC itself (STUN, TURN and the data channel) is not covered by CSP.
  "connect-src 'self' https://0.peerjs.com wss://0.peerjs.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

/** Only in builds: the dev server's hot reload needs inline scripts. */
const contentSecurityPolicy: Plugin = {
  name: 'lookaway-csp',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP },
      injectTo: 'head-prepend',
    },
  ],
};

export default defineConfig({
  plugins: [react(), tailwindcss(), contentSecurityPolicy],
  // Names the WASM folder that scripts/copy-mediapipe.mjs writes.
  define: { __MEDIAPIPE_VERSION__: JSON.stringify(mediapipe.version) },
  build: {
    assetsInlineLimit: 0, // the policy allows no data: fonts
    rolldownOptions: {
      output: {
        // Libraries change less often than the game, so they stay cached across deploys.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'three', test: /node_modules[\\/]three[\\/]/ },
          ],
        },
      },
    },
  },
});
