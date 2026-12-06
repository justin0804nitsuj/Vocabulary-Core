import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { CORE_ROOT, loadCanonical, readJson, sha256, stableStringify, writeJson } from './io.mjs';
import { buildCore } from './build.mjs';
import { validateCanonical } from './validate.mjs';
import { createVocabularyCore } from '../src/resolveDefinitions.js';
import { resolveTranslation } from '../src/translationPolicy.js';

function directoryHashes(root) {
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

function copyTree(source, destination) {
  const entry = fs.lstatSync(source); assert(!entry.isSymbolicLink(), 'Portable fixture cannot contain symlinks');
  if (entry.isDirectory()) {
    fs.mkdirSync(destination, { recursive: true });
    for (const name of fs.readdirSync(source)) copyTree(path.join(source, name), path.join(destination, name));
  } else fs.copyFileSync(source, destination);
}

export async function runCoreTests() {
  const model = loadCanonical(), validation = validateCanonical(model), core = createVocabularyCore(model);
  assert.equal(core.resolveDefinitions('missing-id'), null); assert.equal(core.getWordDefinitions('a/an-1'), null);
  assert.equal(core.resolveDefinitions('a/an-1').defaultMeaningStatus, 'fallback');
  const before = sha256(stableStringify(model));
  const cell = core.resolveDefinitions('cell-1136');
  cell.rawPrimaryDefinitions[0].chineseDefinition = 'mutated result';
  cell.rawPrimaryDefinitions[0].translationProvenance.evidence[0].file = 'mutated proof';
  assert.deepEqual(core.resolveDefinitions('cell-1136').rawPrimaryDefinitions.map((definition) => definition.chineseDefinition), ['細胞', '電池', '牢房']);
  assert.equal(sha256(stableStringify(model)), before, 'Resolver mutated canonical input');
  const originalBase = model.words[0].baseMeaningZhTW;
  model.words[0].baseMeaningZhTW = 'mutated input after factory';
  assert.equal(core.resolveDefinitions(model.words[0].wordId).defaultMeaningZhTW, originalBase, 'Factory retained a mutable caller reference');
  model.words[0].baseMeaningZhTW = originalBase;

  const unreviewed = model.translations.find((row) => row.translationStatus === 'generated' && !row.inputs.review);
  const originalStatus = unreviewed.translationStatus;
  unreviewed.translationStatus = 'ai_reviewed';
  assert.throws(() => validateCanonical(model), /status/); unreviewed.translationStatus = originalStatus;
  const oldOverride = unreviewed.inputs.override;
  unreviewed.inputs.override = { meaningZhTW: '農業（音樂）', status: 'auto_differentiated' };
  assert.throws(() => validateCanonical(model), /Quarantined override/); unreviewed.inputs.override = oldOverride;
  const pendingHuman = model.translations.find((row) => row.inputs.review?.evidence.some((item) => item.decision === 'reviewed_pending_user_approval'));
  assert(pendingHuman); const oldProof = JSON.parse(JSON.stringify(pendingHuman.inputs.review));
  pendingHuman.inputs.review.status = 'verified'; pendingHuman.inputs.review.humanApproved = true;
  assert.throws(() => validateCanonical(model)); pendingHuman.inputs.review = oldProof;
  const oldRelationship = model.wordSenses[0].senseId;
  model.wordSenses[0].senseId = 'new-identity%1:00:00::';
  assert.throws(() => validateCanonical(model)); model.wordSenses[0].senseId = oldRelationship;
  const order = model.learnerPriority.find((row) => row.wordId === 'cell-1136');
  order.primarySenseIds.reverse(); assert.throws(() => validateCanonical(model)); order.primarySenseIds.reverse();
  const word = { id: 'policy-probe', word: 'probe', level: 1, meaning: '安全基礎' };
  for (const status of ['auto_differentiated', 'pending', 'needs_human_review']) {
    const selected = resolveTranslation({ word, senseId: 'probe%1:00:00::', override: { status, meaningZhTW: '錯誤高優先翻譯' }, generated: { meaningZhTW: '安全生成' } });
    assert.equal(selected.chineseDefinition, '安全生成'); assert.equal(selected.translationStatus, 'generated');
  }
  for (const status of ['verified', 'ai_reviewed']) assert.equal(resolveTranslation({ word, senseId: 'probe%1:00:00::', generated: { meaningZhTW: '生成非審核', status } }).translationStatus, 'generated');

  const sourceRoot = path.join(CORE_ROOT, 'src');
  const sourceFiles = [];
  function inspect(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) { inspect(file); continue; }
      sourceFiles.push(path.relative(sourceRoot, file).split(path.sep).join('/'));
      const source = fs.readFileSync(file, 'utf8');
      assert(!/\brequire\s*\(|\bimport\s*\(|\bfetch\s*\(|\bXMLHttpRequest\b|\bDate\s*\(|\bMath\.random\s*\(/.test(source), 'Runtime must remain offline, static and deterministic');
      // Ignore the exporter adapter's template literal, which describes emitted modules.
      const declarations = source.replace(/`(?:\\.|[^`])*`/g, '');
      for (const match of declarations.matchAll(/^(?:import|export)\b[^;\n]*\bfrom\s+['"]([^'"]+)['"]/gm)) {
        assert(match[1].startsWith('.'), 'External runtime dependency: ' + match[1]);
        const resolved = path.resolve(path.dirname(file), match[1]);
        assert(resolved.startsWith(sourceRoot + path.sep), 'Runtime import escapes Core src'); assert(fs.existsSync(resolved));
      }
      assert(!/autoDifferentiateSense|\.includes\(['"](?:sing|fee)['"]\)/.test(source), 'Legacy substring heuristic copied into runtime');
    }
  }
  inspect(sourceRoot);
  const testParent = path.join(CORE_ROOT, '.test-output'); fs.mkdirSync(testParent, { recursive: true });
  const owned = fs.mkdtempSync(path.join(testParent, 'phase-b-'));
  let deterministic, portable;
  try {
    const aRoot = path.join(owned, 'A'), bRoot = path.join(owned, 'B');
    const a = buildCore({ outDir: aRoot, generatedAt: '2000-01-01T00:00:00.000Z' });
    const b = buildCore({ outDir: bRoot, generatedAt: '2001-01-01T00:00:00.000Z' });
    assert.notEqual(a.manifest.generatedAt, b.manifest.generatedAt);
    assert.equal(a.manifest.dictionaryHash, b.manifest.dictionaryHash);
    assert.deepEqual(a.manifest.exports, b.manifest.exports);
    assert.deepEqual(directoryHashes(aRoot), directoryHashes(bRoot), 'Export bytes differ beyond generatedAt');
    const currentManifest = readJson(path.join(CORE_ROOT, 'dist/manifest.json'));
    assert.equal(currentManifest.dictionaryHash, a.manifest.dictionaryHash); assert.deepEqual(currentManifest.exports, a.manifest.exports, 'Main candidate dist is stale');
    const king = readJson(path.join(aRoot, 'knowledge-king/words.json'));
    const app = await import(pathToFileURL(path.join(aRoot, 'vocabapp/index.js')).href);
    for (const key of ['vocabularyVersion', 'schemaVersion', 'dictionaryHash', 'sourceRevision']) assert.deepEqual(app.CANDIDATE_METADATA[key], a.manifest[key]);
    assert.deepEqual(app.WORDS, core.getWords());
    let compiledRawParity = 0;
    for (const word of app.WORDS) {
      const actual = app.getWordDefinitions(word.id), expected = core.getWordDefinitions(word.id);
      assert.deepEqual(actual, expected, 'Compiled export differs from canonical resolver: ' + word.id);
      compiledRawParity += actual?.rawDefinitions.length || 0;
    }
    assert.equal(compiledRawParity, 28562);
    assert.equal(king.length, 6012);
    const relationSet = new Set(model.wordSenses.map((row) => JSON.stringify([row.wordId, row.senseId])));
    for (const record of king) {
      const resolved = core.resolveDefinitions(record.id);
      assert.equal(record.mainMeaningZhTW, resolved.defaultMeaningZhTW); assert.equal(record.definitionMetadata.translationStatus, 'fallback');
      assert.equal(record.definitionMetadata.usedFallback, true);
      if (record.mainSenseId) assert(relationSet.has(JSON.stringify([record.id, record.mainSenseId])));
      for (const senseId of record.definitionMetadata.sourceSenseIds) assert(relationSet.has(JSON.stringify([record.id, senseId])));
    }
    const standalone = path.join(owned, 'standalone'); fs.mkdirSync(standalone);
    for (const item of ['package.json', 'package-lock.json', 'canonical', 'src', 'scripts']) copyTree(path.join(CORE_ROOT, item), path.join(standalone, item));
    for (const item of ['reports/phase-c-baseline.json', 'reports/zhTW-quality-pilot-baseline.json', 'reports/releases/0.1.1.json', 'reports/releases/0.1.2.json', 'reports/primary-quality-20261205-baseline.json', 'reports/releases/0.1.3.json', 'reports/releases/0.1.4.json', 'reports/dumpling-quality-20261206-baseline.json']) {
      const source = path.join(CORE_ROOT, item); if (!fs.existsSync(source)) continue;
      fs.mkdirSync(path.dirname(path.join(standalone,item)), { recursive:true }); copyTree(source,path.join(standalone,item));
    }
    execFileSync(process.execPath, ['scripts/build-release.mjs'], { cwd: standalone, encoding: 'utf8', stdio: 'pipe', maxBuffer: 2 * 1024 * 1024 });
    execFileSync(process.execPath, ['--input-type=module', '-e',
      "import assert from 'node:assert/strict'; import {WORDS,getWordDefinitions} from './dist/vocabapp/index.js'; import {WORDS as K,COMPATIBILITY_VERIFIED} from './dist/knowledge-king/index.js'; assert.equal(WORDS.length,6012); assert.deepEqual(getWordDefinitions('cell-1136').rawPrimaryDefinitions.map(x=>x.chineseDefinition),['細胞','電池','牢房']); assert.equal(K.length,6012); assert.equal(COMPATIBILITY_VERIFIED,false);"],
      { cwd: standalone, encoding: 'utf8', stdio: 'pipe', maxBuffer: 2 * 1024 * 1024 });
    const detachedManifest = readJson(path.join(standalone, 'dist/manifest.json'));
    assert.equal(detachedManifest.dictionaryHash, a.manifest.dictionaryHash); assert.deepEqual(detachedManifest.exports, a.manifest.exports);
    portable = { result: 'PASS', noAppFilesCopied: true, dependenciesInstalled: false, offlineBuildAndBothExportImports: 'PASS' };
    deterministic = { dictionaryHash: 'PASS', vocabAppPayload: 'PASS', knowledgeKingPayload: 'PASS', exportBytesExceptManifest: 'PASS',
      generatedAtDeliberatelyDifferent: true, hashes: { dictionaryHash: a.manifest.dictionaryHash,
        vocabAppPayloadHash: a.manifest.exports.vocabapp.payloadHash, knowledgeKingPayloadHash: a.manifest.exports['knowledge-king'].payloadHash },
      comparedExportFileCount: Object.keys(directoryHashes(aRoot)).length, compiledWordParity: app.WORDS.length, compiledRawParity };
  } finally {
    const resolved = fs.realpathSync(owned);
    assert.equal(path.dirname(resolved), fs.realpathSync(testParent)); assert(path.basename(resolved).startsWith('phase-b-'));
    assert(!fs.lstatSync(owned).isSymbolicLink()); fs.rmSync(resolved, { recursive: true, force: true });
  }
  const report = { coreTests: 'PASS', validation, negativeTests: ['review status spoof', 'auto override selection', 'pending human approval promotion',
    'stable identity mutation', 'learner order mutation', 'generated review-label spoof', 'output mutation', 'caller input mutation'],
    sourceFiles, runtimeExternalImports: 0, deterministic, portable, knowledgeKingCompatibilityVerified: false };
  writeJson(path.join(CORE_ROOT, 'reports/core-validation.json'), report); return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) console.log(JSON.stringify(await runCoreTests(), null, 2));
