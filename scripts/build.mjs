import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const DIST = join(ROOT, 'dist');

const REQUIRED_INPUTS = [
  'index.html',
  'src/engine.js',
  'src/main.js',
  'src/styles.css',
  'public/favicon.svg',
];

for (const rel of REQUIRED_INPUTS) {
  if (!existsSync(join(ROOT, rel))) {
    console.error(`Build failed: missing required file ${rel}`);
    process.exit(1);
  }
}

rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, 'src'), { recursive: true });

cpSync(join(ROOT, 'index.html'), join(DIST, 'index.html'));
cpSync(join(ROOT, 'src', 'engine.js'), join(DIST, 'src', 'engine.js'));
cpSync(join(ROOT, 'src', 'main.js'), join(DIST, 'src', 'main.js'));
cpSync(join(ROOT, 'src', 'styles.css'), join(DIST, 'src', 'styles.css'));
cpSync(join(ROOT, 'public', 'favicon.svg'), join(DIST, 'favicon.svg'));

// Adjust favicon path inside built index.html for flat dist/ output
const indexHtml = readFileSync(join(DIST, 'index.html'), 'utf8')
  .replaceAll('./public/favicon.svg', './favicon.svg');
writeFileSync(join(DIST, 'index.html'), indexHtml, 'utf8');

// Add a build manifest with SHA-256 digests for verification in CI/CD
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const builtFiles = ['index.html', 'favicon.svg', 'src/engine.js', 'src/main.js', 'src/styles.css'];
const integrity = {};

for (const rel of builtFiles) {
  const bytes = readFileSync(join(DIST, rel));
  integrity[rel] = `sha256-${createHash('sha256').update(bytes).digest('hex')}`;
}

const manifest = {
  name: pkg.name,
  version: pkg.version,
  builtAt: new Date().toISOString(),
  commit: process.env.GITHUB_SHA || 'local',
  files: integrity,
};

writeFileSync(join(DIST, 'build-manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log(`Build succeeded: ${builtFiles.length} assets written to dist/`);
