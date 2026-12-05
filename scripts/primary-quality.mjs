import assert from 'node:assert/strict';
import path from 'node:path';
import { CORE_ROOT, readJson, sha256, stableStringify } from './io.mjs';
import { auditQualityPilot } from './quality-pilot.mjs';
import { createVocabularyCore } from '../src/resolveDefinitions.js';
import { resolveTranslation } from '../src/translationPolicy.js';

export const PRIMARY_ARTIFACT = 'canonical/provenance/files/primary-quality-20261205.json';
export const PRIMARY_KEYS = [
  ['airplane/plane-20', 'plane%1:25:00::'], ['front-334', 'front%1:15:01::'],
  ['active-1008', 'active%5:00:00:operational:00'], ['capital-1130', 'capital%1:10:00::'],
  ['harbor-2386', 'harbor%2:40:00::'],
];
const key = row => JSON.stringify([row.wordId, row.senseId]);
const hash = value => sha256(stableStringify(value));
const clone = value => JSON.parse(JSON.stringify(value));

export function applyPrimaryQuality(original, rows, root = CORE_ROOT) {
  assert.equal(hash(original), readJson(path.join(root, 'reports/releases/0.1.1.json')).dictionaryHash);
  auditQualityPilot(original, root);
  assert.deepEqual(rows.map(row => [row.wordId, row.senseId]), PRIMARY_KEYS);
  assert.deepEqual(readJson(path.join(root, PRIMARY_ARTIFACT)), rows);
  const model = clone(original), words = new Map(model.words.map(w => [w.wordId, w]));
  const senses = new Map(model.senses.map(s => [s.senseId, s]));
  const relations = new Map(model.wordSenses.map(r => [key(r), r]));
  const evidence = [{ file: PRIMARY_ARTIFACT, sha256: sha256(Buffer.from('[\n' + rows.map(row => '  ' + stableStringify(row)).join(',\n') + '\n]\n')), decision: 'AI_REVIEWED' }];
  for (const row of rows) {
    const translation = model.translations.find(t => key(t) === key(row));
    const sense = senses.get(row.senseId), relation = relations.get(key(row)), word = words.get(row.wordId);
    assert(translation && sense && relation && word);
    assert.equal(row.kind, 'sense'); assert.equal(row.assignment, 'primary');
    assert.equal(row.assignment, relation.assignment); assert.equal(row.order, relation.order);
    assert.equal(row.word, word.word); assert.equal(row.partOfSpeech, sense.partOfSpeech);
    assert.equal(row.englishDefinition, sense.englishDefinition);
    assert.equal(row.previousValue, translation.meaningZhTW); assert.equal(row.previousStatus, 'fallback');
    assert.equal(translation.translationStatus, 'fallback'); assert.equal(row.status, 'ai_reviewed');
    assert.equal(row.reviewDecision, 'AI_REVIEWED'); assert.equal(row.humanApproved, false);
    assert(row.newValue && row.newValue.trim() && row.reason);
    translation.inputs.review = { wordId: row.wordId, senseId: row.senseId, meaningZhTW: row.newValue, status: 'ai_reviewed', humanApproved: false, evidence };
    const selected = resolveTranslation({ word: { id: word.wordId, word: word.word, level: word.level, meaning: word.baseMeaningZhTW }, senseId: row.senseId, isPrimary: true, ...translation.inputs });
    assert.equal(selected.chineseDefinition, row.newValue);
    translation.meaningZhTW = selected.chineseDefinition; translation.translationStatus = selected.translationStatus;
    translation.translationProvenance = selected.translationProvenance; translation.usedFallback = selected.usedFallback;
    translation.reviewEvidence = evidence; translation.sourceArtifact.push(PRIMARY_ARTIFACT);
    translation.notes.push('AI-assisted Primary review 2026-12-05: ' + row.reason + ' No human verification claimed.');
  }
  const wordIds = new Set(rows.map(row => row.wordId)), core = createVocabularyCore(model);
  for (const priority of model.learnerPriority) if (wordIds.has(priority.wordId)) {
    const resolved = core.resolveDefinitions(priority.wordId);
    for (const tier of ['primary', 'secondary']) priority[tier + 'Groups'] = resolved[tier + 'Definitions'].map(g => ({ primarySenseId: g.primarySenseId, sourceSenseIds: g.sourceSenseIds }));
  }
  const reviewed = model.translations.filter(t => ['verified', 'ai_reviewed'].includes(t.translationStatus));
  Object.assign(model.metadata.metricsContract, {
    verifiedRawSenseCount: model.translations.filter(t => t.translationStatus === 'verified').length,
    aiReviewedRawSenseCount: model.translations.filter(t => t.translationStatus === 'ai_reviewed').length,
    reviewedTargetCount: reviewed.length, reviewedSemanticCount: new Set(reviewed.map(t => t.senseId)).size,
    pendingRawSenseCount: model.translations.filter(t => t.translationStatus === 'pending').length,
    runtimeResolvedDefinitionCount: model.translations.filter(t => t.meaningZhTW?.trim()).length,
  });
  model.metadata.reviewArtifacts.push({ sourceArtifact: PRIMARY_ARTIFACT, sha256: evidence[0].sha256, localArtifact: 'provenance/files/primary-quality-20261205.json' });
  model.metadata.primaryQuality = { id: 'primary-quality-20261205', version: '0.1.2', wordIds: [...wordIds], reviewArtifact: PRIMARY_ARTIFACT, reviewStatus: 'ai_reviewed', humanApproved: false, secondaryChanges: 0, policyChanged: false };
  return model;
}

export function auditPrimaryQuality(model, root = CORE_ROOT) {
  const before = readJson(path.join(root, 'reports/primary-quality-20261205-baseline.json'));
  const rows = readJson(path.join(root, PRIMARY_ARTIFACT));
  const restore = (list, old, identity) => list.map(row => clone(old.find(previous => identity(previous) === identity(row)) || row));
  const original = { ...model, translations: restore(model.translations, before.translationsBefore, key), learnerPriority: restore(model.learnerPriority, before.prioritiesBefore, p => p.wordId), metadata: before.metadataBefore };
  assert.equal(hash(model), hash(applyPrimaryQuality(original, rows, root)), 'UNEXPECTED_CHANGE: Primary review differs from approved transformation');
  const previous = createVocabularyCore(original), current = createVocabularyCore(model), affected = new Set(rows.map(row => row.wordId));
  let unaffected = 0;
  for (const word of model.words) {
    const a = previous.resolveDefinitions(word.wordId), b = current.resolveDefinitions(word.wordId);
    assert.deepEqual(b.rawSecondaryDefinitions, a.rawSecondaryDefinitions, 'Secondary changed');
    if (!affected.has(word.wordId)) { assert.deepEqual(b, a, 'Off-scope learner change'); unaffected++; }
  }
  assert.equal(unaffected, 6007); assert.deepEqual(model.words, original.words); assert.deepEqual(model.senses, original.senses); assert.deepEqual(model.wordSenses, original.wordSenses);
  for (let i = 0; i < model.learnerPriority.length; i++) for (const field of ['wordId', 'primarySenseIds', 'secondarySenseIds']) assert.deepEqual(model.learnerPriority[i][field], original.learnerPriority[i][field]);
  return { result: 'PASS', expectedChanges: rows, unexpectedChanges: 0, unaffectedWords: unaffected, wordIds: 6012, relationships: 28562, rawSenseIdentity: 'PASS', primarySecondaryOrdering: 'PASS', secondaryChanges: 0, metricsBefore: original.metadata.metricsContract, metricsAfter: model.metadata.metricsContract };
}
