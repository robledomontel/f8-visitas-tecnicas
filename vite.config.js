import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const publicImages = [
  'f8-logo.svg', 'f8-logo-login.svg', 'f8-atalho-192-v5.png',
  'logos/arklok.png', 'logos/executive-lake-center.jpg',
  'logos/mirante-da-peninsula.webp', 'logos/patio-norte-shopping.png',
  'logos/shopping-da-ilha.png',
];
const destinations = { js: 'script', css: 'style', svg: 'image', png: 'image', jpg: 'image', webp: 'image' };

let output;
export default defineConfig({
  plugins: [{
    name: 'f8-static-cache',
    apply: 'build',
    configResolved(config) {
      output = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const out = output;
      const assets = readdirSync(resolve(out, 'assets'))
        .filter(name => /-[\w-]+\.(js|css)$/.test(name)).sort().map(name => 'assets/' + name);
      const files = Object.fromEntries([...assets, ...publicImages].map(file => {
        const digest = createHash('sha256').update(readFileSync(resolve(out, file))).digest('hex').slice(0, 20);
        return ['/' + file, { digest, destination: destinations[file.split('.').at(-1)] }];
      }));
      const html = readFileSync(resolve(out, 'index.html'), 'utf8');
      const startup = assets.map(file => '/' + file).filter(file => html.includes('"' + file + '"'));
      const worker = resolve(out, 'agenda-sw.js');
      const source = readFileSync(worker, 'utf8');
      const marker = 'const STATIC_FILES = {}; const STARTUP_FILES = [];';
      if (!source.includes(marker) || !startup.length) throw new Error('F8 static cache build manifest not generated');
      writeFileSync(worker, source.replace(marker, () =>
        'const STATIC_FILES = ' + JSON.stringify(files) + '; const STARTUP_FILES = ' + JSON.stringify(startup) + ';'
      ));
    },
  }],
});
