import { mergeLearnerTranslationMetadata } from './translationPolicy.js';

// B0.5 grouping semantics: POS + normalized Chinese; untranslated senses remain separate.
export function normalizeChineseMeaning(meaning) {
  return meaning ? meaning.trim().replace(/\s+/g, ' ').replace(/[，、；;。.]$/g, '').trim() : '';
}

export function deduplicateLearnerDefinitions(definitions) {
  const groups = [], byKey = new Map();
  for (const definition of definitions) {
    const pos = definition.partOfSpeechLabel || definition.partOfSpeech || 'other';
    const chinese = definition.chineseDefinition || definition.meaningZh || '';
    const normalized = normalizeChineseMeaning(chinese);
    const key = normalized ? `${pos}:${normalized}` : `${pos}:raw:${definition.id}`;
    if (!byKey.has(key)) {
      const group = { ...definition, meaningZhTW: chinese, chineseDefinition: chinese,
        partOfSpeechLabel: pos, primarySenseId: definition.id, sourceSenseIds: [definition.id],
        englishDefinition: definition.englishDefinition || definition.definition, sourceDefinitions: [definition] };
      byKey.set(key, group); groups.push(group);
    } else {
      const group = byKey.get(key);
      group.sourceSenseIds.push(definition.id); group.sourceDefinitions.push(definition);
      mergeLearnerTranslationMetadata(group);
    }
  }
  return groups;
}
