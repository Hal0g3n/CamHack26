// Copies the MediaPipe WASM files into public/, so they always match the installed package.
// The folder is named by package version, so that a new version is never served from a cache.
import { cpSync, readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const from = path('../node_modules/@mediapipe/tasks-vision/wasm');
const to = path('../public/mediapipe/wasm');

const { version } = JSON.parse(
  readFileSync(path('../node_modules/@mediapipe/tasks-vision/package.json'), 'utf8'),
);

rmSync(to, { recursive: true, force: true });
cpSync(from, `${to}/${version}`, { recursive: true });
console.log(`Copied MediaPipe WASM to public/mediapipe/wasm/${version}.`);
