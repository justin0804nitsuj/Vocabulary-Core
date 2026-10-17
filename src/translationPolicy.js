// Pure, platform-independent policy. A status label alone is never review evidence.
export const TRANSLATION_POLICY_VERSION = 'b0-1';
export const PLACEHOLDER_PATTERN = /[（(]?[義意]項\s*\d+[)）]?|待補|未翻譯|中文翻譯待審核|placeholder|\[Auto\]/i;
const DOMAIN_HINT_PATTERN = /[（(](?:音樂|金額\/款項|交通\/載具|軍事|法律|醫學|體育|數學|設備\/器具|人物|動物)[)）]/;

export function isSafeGeneratedTranslation(value) {
  return typeof value === 'string' && value.trim().length > 0 &&
    !PLACEHOLDER_PATTERN.test(value) && !DOMAIN_HINT_PATTERN.test(value);
}

export function resolveTranslation({ word, senseId, override, generated, rawMeaning, review, isPrimary = true }) {
  const text = (value) => typeof value === 'string' ? value.trim() : '';
  const candidate = text(override?.meaningZhTW);
  const reviewed = review && ['verified', 'ai_reviewed'].includes(review.status) &&
    review.wordId === String(word.id) && review.senseId === senseId &&
    Array.isArray(review.evidence) && review.evidence.length > 0 &&
    (review.status !== 'verified' || review.humanApproved === true) &&
    !PLACEHOLDER_PATTERN.test(text(review.meaningZhTW)) && text(review.meaningZhTW);
  const rejectedOverride = override && (!reviewed || candidate !== review.meaningZhTW || override.status !== review.status)
    ? { status: override.status || 'untrusted', meaningZhTW: candidate, reason: 'No matching trusted review at this status' }
    : null;
  const result = (meaning, status, layer, usedFallback, extra = {}) => ({
    meaningZh: meaning || null,
    chineseDefinition: meaning || null,
    translationStatus: status,
    usedFallback,
    translationProvenance: { layer, wordId: String(word.id), senseId, ...extra },
    rejectedOverride,
  });

  if (reviewed) {
    return result(review.meaningZhTW, review.status,
      candidate === review.meaningZhTW && override?.status === review.status ? 'reviewed-override' : 'reviewed-canonical',
      false, { humanApproved: review.humanApproved, evidence: review.evidence });
  }
  if (isSafeGeneratedTranslation(generated?.meaningZhTW)) {
    const baseFallback = generated.status === 'fallback';
    return result(generated.meaningZhTW, baseFallback ? 'fallback' : 'generated', 'generated-snapshot', baseFallback,
      { file: 'src/data/wordDefinitionsZhTW_L' + word.level + '.js',
        origin: generated.sourceLayer || 'legacy-generated-snapshot',
        ...(generated.inputProvenance ? { inputProvenance: generated.inputProvenance } : {}) });
  }
  // Do not invent Chinese for secondary WordNet senses from a word-wide gloss.
  if (isPrimary && isSafeGeneratedTranslation(word.meaning)) {
    return result(word.meaning, 'fallback', 'base-word-meaning', true, { file: 'src/data/words.js' });
  }
  if (isSafeGeneratedTranslation(rawMeaning)) {
    return result(rawMeaning, 'fallback', 'raw-dictionary-fallback', true, { file: 'src/data/wordDefinitions.js' });
  }
  return result(null, 'pending', 'untranslated-sense', false);
}

export function mergeLearnerTranslationMetadata(group) {
  const definitions = group.sourceDefinitions;
  const statuses = definitions.map((definition) => definition.translationStatus);
  group.usedFallback = definitions.some((definition) => definition.usedFallback);
  group.translationStatus = statuses.every((status) => status === 'verified') ? 'verified'
    : statuses.every((status) => status === 'verified' || status === 'ai_reviewed') ? 'ai_reviewed'
    : statuses.includes('fallback') ? 'fallback'
    : statuses.includes('pending') ? 'pending' : 'generated';
  group.translationProvenance = {
    layer: 'learner-group',
    sources: definitions.map((definition) => definition.translationProvenance),
  };
}
