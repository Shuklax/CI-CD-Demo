import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const IGNORE_DIRS = new Set(['node_modules', 'dist', '.git']);

const errors = [];

function walk(dir) {
  const results = [];
  for (const entry of readdirSync(dir)) {
    if (IGNORE_DIRS.has(entry)) continue;
    const fullPath = join(dir, entry);
    const stats = statSync(fullPath);
    if (stats.isDirectory()) {
      results.push(...walk(fullPath));
    } else {
      results.push(fullPath);
    }
  }
  return results;
}

const files = walk(ROOT);

for (const file of files) {
  const ext = extname(file);
  const rel = file.slice(ROOT.length + 1);

  if (ext === '.js' || ext === '.mjs') {
    const check = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    if (check.status !== 0) {
      errors.push(`Syntax error in ${rel}:\n${check.stderr.trim()}`);
    }

    const source = readFileSync(file, 'utf8');
    if (rel.startsWith('src/')) {
      const codeOnly = source
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|[^:])\/\/.*$/gm, '$1');
      if (/\beval\s*\(/.test(codeOnly)) {
        errors.push(`Forbidden eval() usage in ${rel}`);
      }
      if (/\bnew\s+Function\b/.test(codeOnly)) {
        errors.push(`Forbidden new Function() usage in ${rel}`);
      }
      if (/\binnerHTML\s*=/.test(codeOnly)) {
        errors.push(`Avoid unsafe innerHTML assignment in ${rel}; use DOM APIs/textContent instead.`);
      }
    }
  }

  if (ext === '.json') {
    try {
      JSON.parse(readFileSync(file, 'utf8'));
    } catch (err) {
      errors.push(`Invalid JSON in ${rel}: ${err.message}`);
    }
  }
}

// Validate required workflow files exist and stay separated
const workflowsDir = join(ROOT, '.github', 'workflows');
try {
  const workflowFiles = readdirSync(workflowsDir).filter((f) => f.endsWith('.yml') || f.endsWith('.yaml'));
  if (!workflowFiles.includes('ci.yml')) {
    errors.push('Missing .github/workflows/ci.yml');
  }
  if (!workflowFiles.includes('cd.yml')) {
    errors.push('Missing .github/workflows/cd.yml');
  }
  for (const wf of workflowFiles) {
    const content = readFileSync(join(workflowsDir, wf), 'utf8');
    if (!/^name:/m.test(content)) errors.push(`Workflow ${wf} is missing a top-level "name:" field.`);
    if (!/^on:/m.test(content)) errors.push(`Workflow ${wf} is missing a top-level "on:" trigger.`);
    if (!/^jobs:/m.test(content)) errors.push(`Workflow ${wf} is missing a top-level "jobs:" section.`);
  }
} catch {
  errors.push('Missing .github/workflows directory.');
}

if (errors.length > 0) {
  console.error('Lint failed:\n');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(`Lint passed (${files.length} files checked).`);
