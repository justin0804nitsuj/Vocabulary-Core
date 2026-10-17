import { deduplicateLearnerDefinitions } from '../learnerDefinitions.js';
import { DEFAULT_MEANING_POLICY_VERSION } from '../resolveDefinitions.js';

const clone = value => JSON.parse(JSON.stringify(value));
const STATUSES = new Set(['verified', 'ai_reviewed', 'generated', 'fallback', 'pending']);

// A build-validated, lossless representation of the canonical resolver's selected output.
// No input guessing, review promotion or heuristic is performed by the compiled runtime.
export function createVocabAppRuntime(payload) {
  if (payload.schemaVersion !== 'vocabapp-candidate-2') throw new Error('Unsupported VocabApp payload');
  const data = clone(payload), words = new Map(data.words.map(word => [String(word.id), word]));
  function expand(word, row) {
    const [senseIndex, meaning, status, usedFallback, templateIndex, rejectedOverride] = row;
    const [id, synsetId, partOfSpeech, partOfSpeechLabel, lexicalFile, englishDefinition, examples, source, sourceEdition] = data.senses[senseIndex];
    const template = data.provenance[templateIndex];
    if (!STATUSES.has(status) || (status === 'fallback') !== usedFallback) throw new Error('Invalid compiled translation status');
    if (['verified', 'ai_reviewed'].includes(status) && !template.evidence?.length) throw new Error('Missing compiled review evidence');
    if (status === 'verified' && template.humanApproved !== true) throw new Error('Compiled human approval missing');
    return { id, synsetId, partOfSpeech, partOfSpeechLabel, lexicalFile, englishDefinition, examples, source, sourceEdition,
      chineseDefinition: meaning, meaningZh: meaning, meaningZhTW: meaning, translationStatus: status, usedFallback,
      translationProvenance: { ...template, wordId: String(word.id), senseId: id }, rejectedOverride, definition: englishDefinition };
  }
  function resolveDefinitions(wordId) {
    const word = words.get(String(wordId)); if (!word) return null;
    const entry = data.entries[word.id]; if (!entry) throw new Error('Missing compiled word relationship');
    const rawPrimaryDefinitions = entry.p.map(row => expand(word, row)), rawSecondaryDefinitions = entry.s.map(row => expand(word, row));
    const primaryDefinitions = deduplicateLearnerDefinitions(rawPrimaryDefinitions), secondaryDefinitions = deduplicateLearnerDefinitions(rawSecondaryDefinitions);
    const rawDefinitions = rawPrimaryDefinitions.concat(rawSecondaryDefinitions);
    return clone({ rawPrimaryDefinitions, rawSecondaryDefinitions, primaryDefinitions, secondaryDefinitions,
      rawDefinitions, definitions: primaryDefinitions.concat(secondaryDefinitions), defaultMeaningZhTW: word.meaning,
      defaultMeaningStatus: 'fallback', usedFallback: true,
      defaultMeaningProvenance: { layer: 'base-word-meaning', wordId: String(word.id), file: 'src/data/words.js', selectionPolicyVersion: DEFAULT_MEANING_POLICY_VERSION },
      definitionsUsedFallback: rawDefinitions.some(definition => definition.usedFallback), hasDictionaryEntry: rawDefinitions.length > 0 });
  }
  return Object.freeze({ resolveDefinitions,
    getWordDefinitions: wordId => { const result = resolveDefinitions(wordId); return result?.hasDictionaryEntry ? result : null; },
    getWords: () => clone(data.words), getMetadata: () => clone(data.metadata) });
}
