import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { buildCore } from './build.mjs';
import { CORE_ROOT, readJson, writeJson, sha256, stableStringify, arg } from './io.mjs';

export function releaseSourceRevision() {
  const files = ['package.json', 'package-lock.json', 'reports/phase-c-baseline.json'];
  function walk(directory) {
    for (const entry of fs.readdirSync(path.join(CORE_ROOT, directory), { withFileTypes: true })) {
      const relative = directory + '/' + entry.name;
      assert(!entry.isSymbolicLink(), 'Release source cannot contain symlinks');
      if (entry.isDirectory()) walk(relative); else files.push(relative);
    }
  }
  for (const directory of ['canonical', 'src', 'scripts']) walk(directory);
  const entries = files.sort().map(file => {
    const bytes = fs.readFileSync(path.join(CORE_ROOT, file));
    return [file, sha256(file.startsWith('canonical/') ? bytes : bytes.toString('utf8').replace(/\r\n/g, '\n'))];
  });
  return { schemaVersion: 'external-source-revision-1', kind: 'content-addressed',
    revision: 'sha256:' + sha256(stableStringify(entries)),
    scope: 'canonical bytes, LF-normalized src/scripts, package/lock and frozen Phase C baseline',
    phaseCCheckpoint: readJson(path.join(CORE_ROOT, 'reports/phase-c-baseline.json')).phaseCCheckpoint };
}

export function buildRelease(options = {}) {
  const result = buildCore(options), baseline = readJson(path.join(CORE_ROOT, 'reports/phase-c-baseline.json'));
  assert.equal(result.manifest.dictionaryHash, baseline.dictionaryHash, 'STOP: dictionary hash differs from Phase C');
  assert.deepEqual(result.manifest.exports, baseline.exports, 'STOP: payload hash differs from Phase C');
  const version = readJson(path.join(CORE_ROOT, 'package.json')).version;
  assert.equal(version, '0.1.0');
  const canonicalSourceRevision = result.manifest.sourceRevision;
  result.manifest = { ...result.manifest, vocabularyVersion: version, canonicalSourceRevision,
    sourceRevision: releaseSourceRevision(),
    compatibilityMetadata: { frozenPayloadVocabularyVersion: '0.0.0-candidate.' + baseline.dictionaryHash.slice(0, 12),
      policy: 'Phase C payload metadata stays byte-identical; this manifest is the external release envelope.' } };
  writeJson(path.join(options.outDir || path.join(CORE_ROOT, 'dist'), 'manifest.json'), result.manifest);
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href)
  console.log(JSON.stringify(buildRelease({ outDir: arg('--outDir', path.join(CORE_ROOT, 'dist')) }), null, 2));
