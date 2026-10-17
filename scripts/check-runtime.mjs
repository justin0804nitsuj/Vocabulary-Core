import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { CORE_ROOT } from './io.mjs';
const files = [];
function walk(directory) {
  for (const entry of fs.readdirSync(path.join(CORE_ROOT, directory), { withFileTypes: true })) {
    const file = directory + '/' + entry.name;
    if (entry.isDirectory()) walk(file); else if (/\.m?js$/.test(file)) files.push(file);
  }
}
walk('src'); walk('scripts');
for (const file of files) {
  const source = fs.readFileSync(path.join(CORE_ROOT, file), 'utf8');
  execFileSync(process.execPath, ['--check', path.join(CORE_ROOT, file)], { stdio: 'pipe' });
  assert(!/process\.cwd\s*\(/.test(source), 'A build must resolve its own repository root');
  const declarations = source.replace(/\x60(?:\\.|[^\x60])*\x60/g, '');
  for (const match of declarations.matchAll(/^(?:import|export)\b[^;\n]*\bfrom\s+['"]([^'"]+)['"]/gm)) {
    const specifier = match[1];
    assert(specifier.startsWith('.') || specifier.startsWith('node:'), 'External dependency: ' + specifier);
    if (specifier.startsWith('.')) {
      const target = path.resolve(CORE_ROOT, path.dirname(file), specifier);
      assert(target.startsWith(CORE_ROOT + path.sep), 'Import escapes this repository: ' + file);
      assert(fs.existsSync(target), 'Missing import: ' + target);
    }
  }
  if (file.startsWith('src/')) {
    assert(!/\bfetch\s*\(|XMLHttpRequest|\brequire\s*\(|\bimport\s*\(/.test(source), 'Runtime must stay pure and offline');
    assert(!/from\s+['"]node:/.test(source), 'Runtime cannot import Node-specific APIs');
  }
}
console.log(JSON.stringify({ lint: 'PASS', syntaxAndDependencyChecks: files.length, externalPackageDependencies: 0 }));
