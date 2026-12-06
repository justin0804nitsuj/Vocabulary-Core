import { auditDumplingQuality } from './dumpling-quality.mjs';
import { auditPrimaryQuality } from './primary-quality.mjs';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { buildCore } from './build.mjs';
import { CORE_ROOT, readJson, writeJson, sha256, stableStringify, arg, loadCanonical } from './io.mjs';
import { releaseContract } from './release-contract.mjs';
import { auditQualityPilot } from './quality-pilot.mjs';

export function releaseSourceRevision() {
  const files = ['package.json', 'package-lock.json', 'reports/phase-c-baseline.json'];
  const version = readJson(path.join(CORE_ROOT, 'package.json')).version;
  if (['0.1.1', '0.1.2', '0.1.3', '0.1.4'].includes(version)) files.push('reports/releases/0.1.1.json', 'reports/zhTW-quality-pilot-baseline.json');
  if (['0.1.3', '0.1.4'].includes(version)) files.push('reports/releases/0.1.3.json', 'reports/dumpling-quality-20261206-baseline.json');
  if (['0.1.2', '0.1.3', '0.1.4'].includes(version)) files.push('reports/releases/0.1.2.json', 'reports/primary-quality-20261205-baseline.json');
  if (version === '0.1.4') files.push('reports/releases/0.1.4.json');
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
    scope: 'canonical bytes, LF-normalized src/scripts, package/lock, frozen Phase C and reviewed release/pilot contracts',
    phaseCCheckpoint: readJson(path.join(CORE_ROOT, 'reports/phase-c-baseline.json')).phaseCCheckpoint };
}

export function buildRelease(options = {}) {
  const { version, baseline } = releaseContract();
  if (version === '0.1.1') auditQualityPilot(loadCanonical());
  if (['0.1.3', '0.1.4'].includes(version)) auditDumplingQuality(loadCanonical());
  if (version === '0.1.2') auditPrimaryQuality(loadCanonical());
  const result = buildCore(options);
  assert.equal(result.manifest.dictionaryHash, baseline.dictionaryHash, 'STOP: dictionary hash differs from the approved release');
  assert.deepEqual(result.manifest.exports, baseline.exports, 'STOP: payload hash differs from the approved release');
  const frozen = readJson(path.join(CORE_ROOT, 'reports/phase-c-baseline.json'));
  const canonicalSourceRevision = result.manifest.sourceRevision;
  result.manifest = { ...result.manifest, vocabularyVersion: version, canonicalSourceRevision,
    sourceRevision: releaseSourceRevision(),
    compatibilityMetadata: { frozenPayloadVocabularyVersion: '0.0.0-candidate.' + frozen.dictionaryHash.slice(0, 12),
      policy: version === '0.1.0' ? 'Phase C payload metadata stays byte-identical; this manifest is the external release envelope.' : 'The versioned contract pins the explicit reviewed delta from the frozen baseline; emitted payload hashes cover the new bytes. The release manifest is authoritative for vocabularyVersion.' } };
  writeJson(path.join(options.outDir || path.join(CORE_ROOT, 'dist'), 'manifest.json'), result.manifest);
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href)
  console.log(JSON.stringify(buildRelease({ outDir: arg('--outDir', path.join(CORE_ROOT, 'dist')) }), null, 2));
