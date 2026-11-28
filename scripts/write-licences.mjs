// Writes public/third-party-licences.txt from the installed packages. Run `npm run licences` after
// changing dependencies, and commit the result.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const path = (relative) => fileURLToPath(new URL(`../${relative}`, import.meta.url));
const read = (relative) => readFileSync(path(relative), 'utf8').replace(/\r\n/g, '\n').trim();

// The packages whose code or files are in the production build.
const SHIPPED = [
  '@babel/runtime',
  '@fontsource/lilita-one',
  '@fontsource/nunito',
  '@mediapipe/tasks-vision',
  '@monogrid/gainmap-js',
  '@react-three/drei',
  '@react-three/fiber',
  'its-fine',
  'peerjs',
  'peerjs-js-binarypack',
  'react',
  'react-dom',
  'react-use-measure',
  'scheduler',
  'sdp',
  'suspend-react',
  'tailwindcss', // its base styles are in the CSS
  'three',
  'three-stdlib',
  'three-stdlib/node_modules/fflate',
  'use-sync-external-store',
  'webrtc-adapter',
  'zod',
  'zustand',
];

const sections = SHIPPED.map((folder) => {
  const root = `node_modules/${folder}`;
  const pkg = JSON.parse(read(`${root}/package.json`));
  const files = readdirSync(path(root)).filter((f) => /^(licen[cs]e|notice|ofl)/i.test(f));
  const author = typeof pkg.author === 'string' ? pkg.author : pkg.author?.name;
  const text = files.length
    ? files.map((f) => read(`${root}/${f}`)).join('\n\n')
    : [
        'The package ships no licence file. See its declared licence below and the full text at the',
        'end of this file.',
        author ? `Author: ${author}` : '',
        pkg.homepage ? `Homepage: ${pkg.homepage}` : '',
      ]
        .filter(Boolean)
        .join('\n');
  return `${pkg.name} ${pkg.version} (${pkg.license})\n\n${text}`;
});

sections.push(`MediaPipe Face Landmarker model (Apache-2.0)

face_landmarker.task, by Google. Source, version and model card: public/mediapipe/README.md.`);

// The standard texts, for the packages that ship none.
const MIT = `MIT License

Copyright (c) the authors of each package listed above as MIT

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
associated documentation files (the "Software"), to deal in the Software without restriction,
including without limitation the rights to use, copy, modify, merge, publish, distribute,
sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or
substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT
OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;
const apacheFile = 'node_modules/typescript/LICENSE.txt'; // the unmodified Apache-2.0 text
if (!existsSync(path(apacheFile))) throw new Error(`Missing ${apacheFile}`);
sections.push(MIT, read(apacheFile));

const rule = `\n\n${'-'.repeat(80)}\n\n`;
writeFileSync(
  path('public/third-party-licences.txt'),
  `Third-party software, fonts and models in Look Away!${rule}${sections.join(rule)}\n`,
);
console.log('Wrote public/third-party-licences.txt.');
