import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CORE_ROOT, identityHashes, readJson, sha256, stableStringify } from './io.mjs';
import { createVocabularyCore } from '../src/resolveDefinitions.js';
import { PLACEHOLDER_PATTERN } from '../src/translationPolicy.js';

// RFC4180 reader used only to verify the bundled review artifacts offline; no runtime dependency.
function csv(text) {
  const rows = []; let row = [], value = '', quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (char === '"') { if (quoted && text[index + 1] === '"') { value += '"'; index++; } else quoted = !quoted; }
    else if (!quoted && char === ',') { row.push(value); value = ''; }
    else if (!quoted && (char === '\n' || char === '\r')) {
      if (char === '\r' && text[index + 1] === '\n') index++;
      row.push(value); if (row.some(Boolean)) rows.push(row); row = []; value = '';
    } else value += char;
  }
  assert(!quoted, 'Unterminated review CSV quote');
  row.push(value); if (row.some(Boolean)) rows.push(row);
  const headers = rows.shift();
  return rows.map((values) => Object.fromEntries(headers.map((header, index) => [header, values[index] || ''])));
}

export function validateCanonical(model, root = CORE_ROOT) {
  assert.equal(model.metadata.schemaVersion, 'core-canonical-1');
  const key = (row) => JSON.stringify([row.wordId, row.senseId]);
  const unique = (rows, getKey) => { assert.equal(new Set(rows.map(getKey)).size, rows.length, 'Duplicate canonical identity'); };
  unique(model.words, (row) => row.wordId); unique(model.senses, (row) => row.senseId);
  unique(model.wordSenses, key); unique(model.translations, key); unique(model.learnerPriority, (row) => row.wordId);
  assert.deepEqual(identityHashes(model), readJson(path.join(root, 'canonical/identity-baseline.json')), 'Stable identity contract failed');
  const words = new Map(model.words.map((word) => [word.wordId, word]));
  const senses = new Map(model.senses.map((sense) => [sense.senseId, sense]));
  const relations = new Map(model.wordSenses.map((row) => [key(row), row]));
  const relationCounts = new Map();
  for (const row of model.wordSenses) relationCounts.set(row.wordId, (relationCounts.get(row.wordId) || 0) + 1);
  const priorityByWord = new Map(model.learnerPriority.map((row) => [row.wordId, row]));
  assert.equal(model.translations.length, relations.size);
  for (const word of model.words) {
    for (const field of ['wordId', 'word', 'partOfSpeech', 'baseMeaningZhTW']) assert.equal(typeof word[field], 'string');
    assert(Number.isInteger(word.level) && word.level >= 1 && word.level <= 6);
  }
  for (const sense of model.senses) {
    for (const field of ['senseId', 'synsetId', 'partOfSpeech', 'partOfSpeechLabel', 'lexicalFile', 'englishDefinition', 'source', 'sourceEdition']) assert(sense[field], 'Missing sense field: ' + field);
    assert(Array.isArray(sense.examples));
  }
  assert.equal(model.learnerPriority.length, model.words.length);
  for (const priority of model.learnerPriority) {
    assert(words.has(priority.wordId));
    for (const [assignment, ids] of [['primary', priority.primarySenseIds], ['secondary', priority.secondarySenseIds]]) {
      for (const [order, senseId] of ids.entries()) assert.deepEqual(relations.get(key({ wordId: priority.wordId, senseId })), { wordId: priority.wordId, senseId, assignment, order });
    }
    assert.equal(priority.primarySenseIds.length + priority.secondarySenseIds.length,
      relationCounts.get(priority.wordId) || 0);
  }
  const artifacts = new Map();
  for (const artifact of model.metadata.reviewArtifacts) {
    const canonicalRoot = path.resolve(root, 'canonical'), local = path.resolve(canonicalRoot, artifact.localArtifact);
    assert(local.startsWith(canonicalRoot + path.sep), 'Review artifact escapes canonical directory');
    const bytes = fs.readFileSync(local); assert.equal(sha256(bytes), artifact.sha256, 'Changed review artifact');
    artifacts.set(artifact.sourceArtifact, { ...artifact, rows: artifact.localArtifact.endsWith('.csv') ? csv(bytes.toString('utf8')) : JSON.parse(bytes) });
  }
  for (const translation of model.translations) {
    assert(words.has(translation.wordId) && senses.has(translation.senseId)); assert(relations.has(key(translation)));
    assert(translation.sourceArtifact.length); assert(Array.isArray(translation.notes));
    const proof = translation.inputs.review;
    assert(!translation.inputs.override || ['verified', 'ai_reviewed'].includes(translation.inputs.override.status), 'Quarantined override entered canonical selection');
    if (!proof) { assert.deepEqual(translation.reviewEvidence, []); continue; }
    assert.equal(proof.wordId, translation.wordId); assert.equal(proof.senseId, translation.senseId);
    assert.equal(proof.meaningZhTW, translation.meaningZhTW); assert(proof.evidence.length);
    assert.deepEqual(translation.reviewEvidence, proof.evidence);
    const word = words.get(translation.wordId), sense = senses.get(translation.senseId);
    const support = proof.evidence.map((evidence) => {
      const artifact = artifacts.get(evidence.file); assert(artifact, 'Missing portable review artifact'); assert.equal(evidence.sha256, artifact.sha256);
      if (evidence.file === 'canonical/provenance/files/zhTW-quality-pilot.json' || evidence.file === 'canonical/provenance/files/primary-quality-20261205.json' || evidence.file === 'canonical/provenance/files/dumpling-quality-20261206.json') {
        const row = artifact.rows.find(item => item.kind === 'sense' && item.wordId === proof.wordId && item.senseId === proof.senseId && item.newValue === proof.meaningZhTW);
        assert(row, 'Missing exact pilot review row'); assert.equal(row.englishDefinition, sense.englishDefinition);
        assert.equal(row.partOfSpeech, sense.partOfSpeech); assert.equal(row.status, 'ai_reviewed');
        assert.equal(row.humanApproved, false); assert.equal(row.reviewDecision, 'AI_REVIEWED');
        assert.equal(evidence.decision, 'AI_REVIEWED');
        const relationship = relations.get(key(translation));
        assert.equal(row.assignment, relationship.assignment); assert.equal(row.order, relationship.order);
        return 'ai_reviewed';
      }
      if (evidence.file.includes('final-human-review-reviewed-senses')) {
        const row = artifact.rows.find((item) => item.senseId === proof.senseId && item.word === word.word && Number(item.level) === word.level && item.finalZhTw === proof.meaningZhTW);
        assert(row); assert.equal(evidence.decision, row.status);
        assert(['APPROVED', 'human_approved', 'reviewed_pending_user_approval'].includes(row.status));
        return ['APPROVED', 'human_approved'].includes(row.status) ? 'verified' : 'ai_reviewed';
      }
      if (evidence.file.endsWith('.csv')) {
        const row = artifact.rows.find((item) => item.wordId === proof.wordId && item.senseId === proof.senseId &&
          (item.finalMeaningZhTW || item.suggestedMeaningZhTW)?.trim() === proof.meaningZhTW && item.reviewStatus === 'APPROVED' &&
          ['APPROVE', 'REVISE', 'KEEP_MERGED'].includes(item.decision?.trim()));
        assert(row, 'Human proof does not match an approved CSV row'); assert.equal(evidence.decision, row.reviewStatus + ':' + row.decision);
        return 'verified';
      }
      if (evidence.file.endsWith('dictionary-safety-reviewed-senses.json')) {
        const row = artifact.rows.find((item) => item.wordId === proof.wordId && item.senseId === proof.senseId && item.meaningZhTW === proof.meaningZhTW);
        assert(row); assert.equal(row.englishDefinition, sense.englishDefinition); assert.equal(row.status, 'ai_reviewed');
        assert.equal(evidence.decision, row.reviewDecision); assert.equal(row.reviewDecision, 'AI_REVIEWED'); return 'ai_reviewed';
      }
      const row = artifact.rows.find((item) => item.senseId === proof.senseId && item.meaningZhTW === proof.meaningZhTW &&
        item.targets.some((target) => target.word === word.word && target.level === word.level));
      assert(row); assert.equal(row.status, 'ai_reviewed'); assert.equal(evidence.decision, row.reviewDecision);
      assert(['APPROVE', 'REVISE'].includes(row.reviewDecision) || row.sourceBatch === 'conflict-resolution'); return 'ai_reviewed';
    });
    assert.equal(proof.status, support.includes('verified') ? 'verified' : 'ai_reviewed');
    assert.equal(proof.humanApproved, support.includes('verified'));
  }
  assert.equal(sha256(fs.readFileSync(path.join(root, 'src/translationPolicy.js'), 'utf8').replace(/\r\n/g, '\n')), model.metadata.policySourceSha256LF, 'B0.5 policy changed');
  const core = createVocabularyCore(model);
  const statusCounts = { verified: 0, ai_reviewed: 0, generated: 0, fallback: 0, pending: 0 };
  let primary = 0, secondary = 0, placeholders = 0;
  const translations = new Map(model.translations.map((row) => [key(row), row]));
  for (const word of model.words) {
    const result = core.resolveDefinitions(word.wordId), priority = priorityByWord.get(word.wordId);
    primary += result.primaryDefinitions.length; secondary += result.secondaryDefinitions.length;
    for (const [field, expected] of [['primaryDefinitions', priority.primaryGroups], ['secondaryDefinitions', priority.secondaryGroups]]) {
      assert.deepEqual(result[field].map((group) => ({ primarySenseId: group.primarySenseId, sourceSenseIds: group.sourceSenseIds })), expected, 'Learner grouping/order changed');
    }
    for (const definition of result.rawDefinitions) {
      const record = translations.get(key({ wordId: word.wordId, senseId: definition.id }));
      assert.equal(definition.chineseDefinition, record.meaningZhTW, 'Canonical selection changed text');
      assert.equal(definition.translationStatus, record.translationStatus, 'Canonical selection changed status');
      assert.equal(definition.usedFallback, record.usedFallback);
      assert.equal(stableStringify(definition.translationProvenance), stableStringify(record.translationProvenance));
      assert(Object.hasOwn(statusCounts, definition.translationStatus)); statusCounts[definition.translationStatus]++;
      if (PLACEHOLDER_PATTERN.test(definition.chineseDefinition || '')) placeholders++;
    }
  }
  assert.equal(placeholders, 0);
  assert.equal(statusCounts.verified, model.metadata.metricsContract.verifiedRawSenseCount);
  assert.equal(statusCounts.ai_reviewed, model.metadata.metricsContract.aiReviewedRawSenseCount);
  const reviewed = model.translations.filter(row => ['verified','ai_reviewed'].includes(row.translationStatus));
  assert.equal(new Set(reviewed.map(row => row.senseId)).size, model.metadata.metricsContract.reviewedSemanticCount, 'Reviewed semantic universe must use raw senseId');
  assert.equal(reviewed.length, model.metadata.metricsContract.reviewedTargetCount);
  assert.equal(statusCounts.pending, model.metadata.metricsContract.pendingRawSenseCount);
  assert.equal(model.translations.filter(row => typeof row.meaningZhTW === 'string' && row.meaningZhTW.trim()).length, model.metadata.metricsContract.runtimeResolvedDefinitionCount);
  return { words: model.words.length, uniqueRawSenses: model.senses.length, rawSenseOccurrences: model.wordSenses.length,
    translations: model.translations.length, primaryLearnerDefinitions: primary, secondaryLearnerDefinitions: secondary,
    statusCounts, runtimePlaceholders: placeholders, verifiedCanonicalRecordCount: model.metadata.metricsContract.verifiedCanonicalRecordCount,
    claimedVerifiedCanonicalRecordCount: model.metadata.metricsContract.claimedVerifiedCanonicalRecordCount, identities: identityHashes(model) };
}
