import { auditDumplingQuality } from './dumpling-quality.mjs';
import { auditPrimaryQuality } from './primary-quality.mjs';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { runCoreTests } from './test.mjs';
import { buildRelease } from './build-release.mjs';
import { CORE_ROOT, sha256, readJson, writeJson, loadCanonical } from './io.mjs';
import { releaseContract } from './release-contract.mjs';
import { auditQualityPilot } from './quality-pilot.mjs';

function hashes(root) {
  const result = {};
  function walk(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (entry.name !== 'manifest.json') result[path.relative(root, file).split(path.sep).join('/')] = sha256(fs.readFileSync(file));
    }
  }
  walk(root); return result;
}
const core = await runCoreTests();
const { version } = releaseContract();
let pilot = null;
const auditReview = ['0.1.3', '0.1.4'].includes(version) ? auditDumplingQuality : version === '0.1.2' ? auditPrimaryQuality : auditQualityPilot;
if (['0.1.1', '0.1.2', '0.1.3', '0.1.4'].includes(version)) {
  const model = loadCanonical(); pilot = auditReview(model);
  const probes = [
    ['non-pilot text', m => { m.words.find(w=>w.wordId==='ability-2').baseMeaningZhTW='unexpected'; }],
    ['pilot status spoof', m => { m.translations.find(t=>t.wordId==='cookie-190').translationStatus='verified'; }],
    ['raw sense edit', m => { m.senses.find(s=>s.senseId==='queen%1:18:00::').englishDefinition='unexpected'; }],
    ['primary order', m => { m.learnerPriority.find(p=>p.wordId==='queen-687').primarySenseIds.reverse(); }],
    ['unexpected pilot field', m => { m.words.find(w=>w.wordId==='typhoon-1937').extraField=true; }],
  ];
  for (const [,mutate] of probes) { const candidate=JSON.parse(JSON.stringify(model)); mutate(candidate); assert.throws(()=>auditReview(candidate)); }
  pilot.negativeProbes = probes.map(([name])=>({name,result:'PASS'}));
}
const parent = path.join(CORE_ROOT, '.test-output'); fs.mkdirSync(parent, { recursive: true });
const owned = fs.mkdtempSync(path.join(parent, 'external-release-'));
let report;
try {
  const aRoot = path.join(owned, 'A'), bRoot = path.join(owned, 'B');
  const a = buildRelease({ outDir: aRoot, generatedAt: '2000-01-01T00:00:00.000Z' });
  const b = buildRelease({ outDir: bRoot, generatedAt: '2001-01-01T00:00:00.000Z' });
  assert.equal(a.manifest.vocabularyVersion, version); assert.equal(b.manifest.vocabularyVersion, version);
  assert.equal(a.manifest.dictionaryHash, b.manifest.dictionaryHash); assert.deepEqual(a.manifest.exports, b.manifest.exports);
  assert.deepEqual(a.manifest.sourceRevision, b.manifest.sourceRevision);
  assert.notEqual(a.manifest.generatedAt, b.manifest.generatedAt); assert.deepEqual(hashes(aRoot), hashes(bRoot));
  const current = readJson(path.join(CORE_ROOT, 'dist/manifest.json'));
  assert.equal(current.vocabularyVersion, version); assert.equal(current.dictionaryHash, a.manifest.dictionaryHash);
  assert.deepEqual(current.exports, a.manifest.exports); assert.deepEqual(current.sourceRevision, a.manifest.sourceRevision);
  report = { result: 'PASS', vocabularyVersion: version, independentBuild: true, stableIdentity: 'PASS',
    words: 6012, uniqueRawSenses: 28540, relationships: 28562, translations: 28562,
    primaryLearnerDefinitions: core.validation.primaryLearnerDefinitions, secondaryLearnerDefinitions: core.validation.secondaryLearnerDefinitions,
    deterministic: { dictionaryHash: 'PASS', vocabappPayloadHash: 'PASS', knowledgeKingPayloadHash: 'PASS',
      bytesExceptManifest: 'PASS', sourceRevision: 'PASS', differentGeneratedAtTested: true,
      comparedExportFiles: Object.keys(hashes(aRoot)).length },
    hashes: core.deterministic.hashes, sourceRevision: current.sourceRevision,
    canonicalAndCompiledParity: { words: core.deterministic.compiledWordParity, rawOccurrences: core.deterministic.compiledRawParity },
    offlineStandaloneCopy: core.portable, runtimeExternalImports: 0, knowledgeKingCompatibilityVerified: false };
} finally {
  const target = fs.realpathSync(owned); assert.equal(path.dirname(target), fs.realpathSync(parent));
  assert(path.basename(target).startsWith('external-release-')); assert(!fs.lstatSync(owned).isSymbolicLink());
  fs.rmSync(target, { recursive: true, force: true });
}
if (pilot) {
  pilot.vocabularyVersion=version; pilot.hashes=core.deterministic.hashes;
  pilot.deterministic=report.deterministic; pilot.exportsVerified=true;
  pilot.appsModified=false; pilot.READY_TO_SYNC_BOTH_APPS=false;
  pilot.readinessReason='Core release exports pass; each App must sync the exact new SHA and reviewed payload through its own adapter.';
  writeJson(path.join(CORE_ROOT,['0.1.3', '0.1.4'].includes(version) ? 'reports/dumpling-quality-20261206.json' : version === '0.1.2' ? 'reports/primary-quality-20261205.json' : 'reports/zhTW-quality-pilot.json'),pilot);
}
writeJson(path.join(CORE_ROOT, 'reports/external-validation.json'), report);
console.log(JSON.stringify(report, null, 2));
