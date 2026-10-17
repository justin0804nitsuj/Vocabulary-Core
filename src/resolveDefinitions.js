import { resolveTranslation, TRANSLATION_POLICY_VERSION } from './translationPolicy.js';
import { deduplicateLearnerDefinitions } from './learnerDefinitions.js';

export const RESOLVER_VERSION = 'core-candidate-b1';
export const DEFAULT_MEANING_POLICY_VERSION = 'legacy-base-word-meaning-b05';
const clone = (value) => JSON.parse(JSON.stringify(value));
const relationKey = (wordId, senseId) => JSON.stringify([String(wordId), senseId]);

function index(rows, key) {
  const result = new Map();
  for (const row of rows) {
    const id = key(row);
    if (result.has(id)) throw new Error('Duplicate canonical identity: ' + id);
    result.set(id, row);
  }
  return result;
}

// Pure factory: snapshots JSON input once; later caller mutations cannot alter this resolver.
// A bound resolver takes only wordId. No file access, network, clock, App imports or global state.
export function createVocabularyCore(canonical) {
  const model = clone(canonical);
  const words = index(model.words, (row) => row.wordId);
  const senses = index(model.senses, (row) => row.senseId);
  const translations = index(model.translations, (row) => relationKey(row.wordId, row.senseId));
  const relationships = index(model.wordSenses, (row) => relationKey(row.wordId, row.senseId));
  const priority = index(model.learnerPriority, (row) => row.wordId);
  const legacyWords = model.words.map((row) => ({ id: row.wordId, word: row.word,
    partOfSpeech: row.partOfSpeech, meaning: row.baseMeaningZhTW, level: row.level }));

  function expand(word, senseId, isPrimary) {
    const sense = senses.get(senseId), key = relationKey(word.wordId, senseId);
    const record = translations.get(key), relationship = relationships.get(key);
    if (!sense || !record || !relationship) throw new Error('Missing canonical relationship: ' + key);
    if (relationship.assignment !== (isPrimary ? 'primary' : 'secondary')) throw new Error('Inconsistent learner priority: ' + key);
    const selected = resolveTranslation({ word: { id: word.wordId, word: word.word, level: word.level, meaning: word.baseMeaningZhTW },
      senseId, isPrimary, ...record.inputs });
    return { id: senseId, synsetId: sense.synsetId, partOfSpeech: sense.partOfSpeech,
      partOfSpeechLabel: sense.partOfSpeechLabel, lexicalFile: sense.lexicalFile,
      englishDefinition: sense.englishDefinition, examples: sense.examples, source: sense.source,
      sourceEdition: sense.sourceEdition, ...selected, meaningZhTW: selected.chineseDefinition,
      definition: sense.englishDefinition,
      // Historical rejection is audit metadata only; it is never passed back into selection.
      rejectedOverride: record.audit.rejectedOverride };
  }

  function resolveDefinitions(wordId) {
    const word = words.get(String(wordId)); if (!word) return null;
    const order = priority.get(word.wordId);
    if (!order) throw new Error('Missing canonical learner priority: ' + word.wordId);
    const rawPrimaryDefinitions = order.primarySenseIds.map((id) => expand(word, id, true));
    const rawSecondaryDefinitions = order.secondarySenseIds.map((id) => expand(word, id, false));
    const primaryDefinitions = deduplicateLearnerDefinitions(rawPrimaryDefinitions);
    const secondaryDefinitions = deduplicateLearnerDefinitions(rawSecondaryDefinitions);
    const rawDefinitions = rawPrimaryDefinitions.concat(rawSecondaryDefinitions);
    return clone({ rawPrimaryDefinitions, rawSecondaryDefinitions, primaryDefinitions, secondaryDefinitions,
      rawDefinitions, definitions: primaryDefinitions.concat(secondaryDefinitions),
      defaultMeaningZhTW: word.baseMeaningZhTW, defaultMeaningStatus: 'fallback', usedFallback: true,
      defaultMeaningProvenance: { layer: 'base-word-meaning', wordId: word.wordId,
        file: 'src/data/words.js', selectionPolicyVersion: DEFAULT_MEANING_POLICY_VERSION },
      definitionsUsedFallback: rawDefinitions.some((definition) => definition.usedFallback),
      hasDictionaryEntry: rawDefinitions.length > 0 });
  }

  function getWordDefinitions(wordId) {
    const result = resolveDefinitions(wordId);
    return result?.hasDictionaryEntry ? result : null; // Preserve legacy null for 92 unmatched words.
  }
  return Object.freeze({ resolveDefinitions, getWordDefinitions,
    getWords: () => clone(legacyWords), getCanonicalWords: () => clone(model.words),
    getMetadata: () => clone({ ...model.metadata, resolverVersion: RESOLVER_VERSION,
      translationPolicyVersion: TRANSLATION_POLICY_VERSION, defaultMeaningPolicy: DEFAULT_MEANING_POLICY_VERSION }) });
}
