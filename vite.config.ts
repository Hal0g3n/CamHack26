import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import mediapipe from './node_modules/@mediapipe/tasks-vision/package.json' with { type: 'json' };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Names the WASM folder that scripts/copy-mediapipe.mjs writes.
  define: { __MEDIAPIPE_VERSION__: JSON.stringify(mediapipe.version) },
  build: {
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
