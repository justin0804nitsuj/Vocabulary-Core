import { normalizeChineseMeaning } from '../learnerDefinitions.js';

export const KNOWLEDGE_KING_SCHEMA_VERSION = 'knowledge-king-provisional-1';
export const SELECTION_POLICY_VERSION = 'legacy-base-exact-primary-1';

// Provisional contract only: no Knowledge King repository has been inspected or integrated.
export function exportKnowledgeKing(core) {
  return core.getWords().map((word) => {
    const result = core.resolveDefinitions(word.id);
    const matching = result.primaryDefinitions.filter((definition) => normalizeChineseMeaning(definition.chineseDefinition) === normalizeChineseMeaning(result.defaultMeaningZhTW));
    const main = matching.length === 1 ? matching[0] : null;
    return { id: word.id, word: word.word, level: word.level, partOfSpeech: word.partOfSpeech,
      mainMeaningZhTW: result.defaultMeaningZhTW, mainSenseId: main?.primarySenseId || null,
      definitionMetadata: { englishDefinition: main?.englishDefinition || null, sourceSenseIds: main?.sourceSenseIds || [],
        translationStatus: result.defaultMeaningStatus, source: 'legacy-base-word-meaning', usedFallback: result.usedFallback,
        selectionPolicyVersion: SELECTION_POLICY_VERSION, matchedSenseStatus: main?.translationStatus || null } };
  });
}

export const KNOWLEDGE_KING_SCHEMA = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', title: 'Knowledge King provisional vocabulary candidate',
  description: 'Provisional; compatibility with Knowledge King is NOT verified. Main sense may be null. Base meaning is unreviewed fallback even when text matches a reviewed sense.',
  type: 'array', items: { type: 'object', additionalProperties: false,
    required: ['id', 'word', 'level', 'partOfSpeech', 'mainMeaningZhTW', 'mainSenseId', 'definitionMetadata'],
    properties: { id: { type: 'string' }, word: { type: 'string' }, level: { type: 'integer', minimum: 1, maximum: 6 },
      partOfSpeech: { type: 'string' }, mainMeaningZhTW: { type: 'string' }, mainSenseId: { type: ['string', 'null'] },
      definitionMetadata: { type: 'object', additionalProperties: false,
        required: ['englishDefinition', 'sourceSenseIds', 'translationStatus', 'source', 'usedFallback', 'selectionPolicyVersion', 'matchedSenseStatus'],
        properties: { englishDefinition: { type: ['string', 'null'] }, sourceSenseIds: { type: 'array', items: { type: 'string' } },
          translationStatus: { const: 'fallback' }, source: { const: 'legacy-base-word-meaning' }, usedFallback: { const: true },
          selectionPolicyVersion: { const: SELECTION_POLICY_VERSION }, matchedSenseStatus: { type: ['string', 'null'], enum: ['verified', 'ai_reviewed', 'generated', 'fallback', 'pending', null] } } } } }
};
