// Copies the MediaPipe WASM files into public/, so they always match the installed package.
import { cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const from = path('../node_modules/@mediapipe/tasks-vision/wasm');
const to = path('../public/mediapipe/wasm');

rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true });
console.log('Copied MediaPipe WASM to public/mediapipe/wasm.');
