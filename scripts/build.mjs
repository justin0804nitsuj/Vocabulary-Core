import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { CORE_ROOT, loadCanonical, sha256, stableStringify, writeJson, arg } from './io.mjs';
import { validateCanonical } from './validate.mjs';
import { createVocabularyCore, RESOLVER_VERSION } from '../src/resolveDefinitions.js';
import { exportVocabApp, vocabAppModuleSource, VOCABAPP_EXPORT_SCHEMA_VERSION } from '../src/exporters/vocabapp.js';
import { exportKnowledgeKing, KNOWLEDGE_KING_SCHEMA, KNOWLEDGE_KING_SCHEMA_VERSION } from '../src/exporters/knowledgeKing.js';

export function buildCore({ outDir = path.join(CORE_ROOT, 'dist'), generatedAt } = {}) {
  outDir = path.resolve(outDir);
  assert(outDir === path.join(CORE_ROOT, 'dist') || outDir.startsWith(path.join(CORE_ROOT, '.test-output') + path.sep), 'Output must stay in Core dist or its owned test area');
  const model = loadCanonical(), validation = validateCanonical(model), core = createVocabularyCore(model);
  const dictionaryHash = sha256(stableStringify(model));
  const payload = exportVocabApp(model), records = exportKnowledgeKing(core);
  const runtime = Object.fromEntries(['translationPolicy.js', 'learnerDefinitions.js', 'resolveDefinitions.js', 'exporters/vocabappRuntime.js'].map((file) =>
    ['runtime/' + file, fs.readFileSync(path.join(CORE_ROOT, 'src', file), 'utf8').replace(/\r\n/g, '\n')]));
  const candidateMetadata = { vocabularyVersion: '0.0.0-candidate.' + dictionaryHash.slice(0, 12),
    schemaVersion: 'core-manifest-1', dictionaryHash, sourceRevision: model.metadata.sourceRevision };
  const adapter = vocabAppModuleSource(candidateMetadata);
  const knowledgeModule = "export { WORDS } from './data.js';\nexport const COMPATIBILITY_VERIFIED = false;\n";
  const vocabHash = sha256(stableStringify({ payload, adapter, runtime }));
  const kingHash = sha256(stableStringify({ records, schema: KNOWLEDGE_KING_SCHEMA, adapter: knowledgeModule }));
  const write = (relative, content) => { const file = path.join(outDir, relative); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, content); };
  write('vocabapp/package.json', '{"type":"module","private":true}\n');
  write('vocabapp/index.js', adapter); write('vocabapp/data.js', 'export const PAYLOAD = ' + stableStringify(payload) + ';\n');
  for (const [file, text] of Object.entries(runtime)) write('vocabapp/' + file, text);
  writeJson(path.join(outDir, 'vocabapp/words.json'), core.getWords());
  write('knowledge-king/package.json', '{"type":"module","private":true}\n');
  write('knowledge-king/index.js', knowledgeModule); write('knowledge-king/data.js', 'export const WORDS = ' + stableStringify(records) + ';\n');
  writeJson(path.join(outDir, 'knowledge-king/words.json'), records);
  writeJson(path.join(outDir, 'knowledge-king/schema.json'), KNOWLEDGE_KING_SCHEMA);
  const levelCounts = {}; for (const word of model.words) levelCounts[word.level] = (levelCounts[word.level] || 0) + 1;
  const epoch = process.env.SOURCE_DATE_EPOCH;
  const timestamp = generatedAt || (epoch === undefined ? new Date() : new Date(Number(epoch) * 1000)).toISOString();
  assert(!Number.isNaN(Date.parse(timestamp)), 'Invalid generatedAt');
  const manifest = { vocabularyVersion: '0.0.0-candidate.' + dictionaryHash.slice(0, 12), schemaVersion: 'core-manifest-1',
    wordCount: model.words.length, levelCounts, dictionaryHash, generatedAt: timestamp,
    sourceRevision: model.metadata.sourceRevision, resolverVersion: RESOLVER_VERSION,
    exports: { vocabapp: { schemaVersion: VOCABAPP_EXPORT_SCHEMA_VERSION, payloadHash: vocabHash },
      'knowledge-king': { schemaVersion: KNOWLEDGE_KING_SCHEMA_VERSION, payloadHash: kingHash, compatibilityVerified: false } } };
  writeJson(path.join(outDir, 'manifest.json'), manifest);
  return { manifest, validation };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const result = buildCore({ outDir: arg('--outDir', path.join(CORE_ROOT, 'dist')) });
  console.log(JSON.stringify({ build: 'PASS', ...result }, null, 2));
}
