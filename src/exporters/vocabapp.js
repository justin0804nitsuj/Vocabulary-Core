import { RESOLVER_VERSION, DEFAULT_MEANING_POLICY_VERSION } from '../resolveDefinitions.js';
import { TRANSLATION_POLICY_VERSION } from '../translationPolicy.js';

export const VOCABAPP_EXPORT_SCHEMA_VERSION = 'vocabapp-candidate-2';

function stableKey(value) {
  if (Array.isArray(value)) return '[' + value.map(stableKey).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + stableKey(value[key])).join(',') + '}';
  return JSON.stringify(value);
}

// A data payload plus a portable ESM adapter; it never writes to the App's src/data.
export function exportVocabApp(canonical) {
  const senses = canonical.senses.map(sense => [sense.senseId, sense.synsetId, sense.partOfSpeech, sense.partOfSpeechLabel,
    sense.lexicalFile, sense.englishDefinition, sense.examples, sense.source, sense.sourceEdition]);
  const senseIndex = new Map(canonical.senses.map((sense, index) => [sense.senseId, index]));
  const translations = new Map(canonical.translations.map(row => [JSON.stringify([row.wordId, row.senseId]), row]));
  const provenance = [], templateIds = new Map(), entries = {};
  function compile(wordId, senseId) {
    const record = translations.get(JSON.stringify([wordId, senseId]));
    const { wordId: proofWordId, senseId: proofSenseId, ...template } = record.translationProvenance;
    if (proofWordId !== wordId || proofSenseId !== senseId) throw new Error('Compiled provenance identity mismatch');
    const key = stableKey(template);
    if (!templateIds.has(key)) { templateIds.set(key, provenance.length); provenance.push(template); }
    return [senseIndex.get(senseId), record.meaningZhTW, record.translationStatus, record.usedFallback,
      templateIds.get(key), record.audit.rejectedOverride];
  }
  for (const priority of canonical.learnerPriority) entries[priority.wordId] = {
    p: priority.primarySenseIds.map(id => compile(priority.wordId, id)), s: priority.secondarySenseIds.map(id => compile(priority.wordId, id)),
  };
  return { schemaVersion: VOCABAPP_EXPORT_SCHEMA_VERSION,
    words: canonical.words.map(word => ({ id: word.wordId, word: word.word, level: word.level, partOfSpeech: word.partOfSpeech, meaning: word.baseMeaningZhTW })),
    senses, entries, provenance, metadata: { ...canonical.metadata, resolverVersion: RESOLVER_VERSION,
      translationPolicyVersion: TRANSLATION_POLICY_VERSION, defaultMeaningPolicy: DEFAULT_MEANING_POLICY_VERSION } };
}

export function vocabAppModuleSource(candidateMetadata) {
  return `import { PAYLOAD } from './data.js';
import { createVocabAppRuntime } from './runtime/exporters/vocabappRuntime.js';
const core = createVocabAppRuntime(PAYLOAD);
export const WORDS = core.getWords();
export const getWordDefinitions = core.getWordDefinitions;
export const resolveDefinitions = core.resolveDefinitions;
export const getLearnerDefinitions = core.getWordDefinitions;
export const getDefaultMeaningZhTW = (wordId) => core.resolveDefinitions(typeof wordId === 'object' ? wordId?.id : wordId)?.defaultMeaningZhTW || '';
export const getVocabularyMetadata = core.getMetadata;
export const EXPORT_SCHEMA_VERSION = PAYLOAD.schemaVersion;
export const CANDIDATE_METADATA = ${JSON.stringify(candidateMetadata)};
`;
}
