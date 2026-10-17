import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const CORE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const CANONICAL_FILES = { words: 'words.json', senses: 'senses.json', wordSenses: 'word-senses.json',
  translations: 'translations/zh-TW.json', learnerPriority: 'learner-priority.json', metadata: 'metadata.json' };
export const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
export function stableStringify(value) {
  if (Array.isArray(value)) return '[' + value.map((item) => stableStringify(item) ?? 'null').join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.keys(value).filter((key) => value[key] !== undefined).sort().map((key) => JSON.stringify(key) + ':' + stableStringify(value[key])).join(',') + '}';
  return JSON.stringify(value);
}
export function readJson(file) { return JSON.parse(fs.readFileSync(file, 'utf8')); }
export function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // One complete JSON object per line, still an ordinary JSON array; avoids giant indented snapshots.
  fs.writeFileSync(file, Array.isArray(value) ? '[\n' + value.map((row) => '  ' + stableStringify(row)).join(',\n') + '\n]\n' : JSON.stringify(value, null, 2) + '\n');
}
export function loadCanonical(root = CORE_ROOT) {
  return Object.fromEntries(Object.entries(CANONICAL_FILES).map(([key, file]) => [key, readJson(path.join(root, 'canonical', file))]));
}
export function identityHashes(model) {
  const senses = new Map(model.senses.map((sense) => [sense.senseId, sense]));
  const relationships = model.wordSenses.map((row) => [row.wordId, row.senseId, senses.get(row.senseId).synsetId, senses.get(row.senseId).source]);
  relationships.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b), 'en'));
  return { schemaVersion: 'b0-1', wordCount: model.words.length, sourceEdition: model.metadata.dictionarySource.edition,
    wordIdsHash: sha256(JSON.stringify(model.words.map((word) => word.wordId).sort())),
    senseRelationshipsHash: sha256(JSON.stringify(relationships)) };
}
export function arg(name, fallback) { const index = process.argv.indexOf(name); return index < 0 ? fallback : process.argv[index + 1]; }
