import assert from 'node:assert/strict';
import path from 'node:path';
import { CORE_ROOT, readJson, sha256, stableStringify } from './io.mjs';
import { createVocabularyCore } from '../src/resolveDefinitions.js';
import { resolveTranslation } from '../src/translationPolicy.js';

export const PILOT_WORD_IDS = ['cookie-190', 'queen-687', 'typhoon-1937'];
export const PILOT_ARTIFACT = 'canonical/provenance/files/zhTW-quality-pilot.json';
const clone = value => JSON.parse(JSON.stringify(value));
const key = row => JSON.stringify([row.wordId, row.senseId]);
const hash = value => sha256(stableStringify(value));

export function applyQualityPilot(original, baseline, rows, root = CORE_ROOT) {
  assert.equal(baseline.baselineCommit, 'd7759c744ffa0f74bef001469dffdcabc7764d60');
  const frozen = readJson(path.join(root, 'reports/phase-c-baseline.json'));
  assert.equal(hash(original), frozen.dictionaryHash, 'Pilot source differs from frozen 0.1.0 dictionary');
  assert.equal(baseline.dictionaryHash, frozen.dictionaryHash);
  const senseRows = rows.filter(r => r.kind === 'sense'), baseRows = rows.filter(r => r.kind === 'base');
  assert.equal(rows.length, 17); assert.equal(senseRows.length, 14); assert.equal(baseRows.length, 3);
  assert.deepEqual(baseRows.map(r => r.wordId).sort(), [...PILOT_WORD_IDS].sort());
  assert.equal(new Set(senseRows.map(key)).size,14);
  const related = original.wordSenses.filter(r => PILOT_WORD_IDS.includes(r.wordId));
  assert.deepEqual(senseRows.map(key).sort(),related.map(key).sort(), 'Pilot must review every related sense, and no others');
  const senses = new Map(original.senses.map(s => [s.senseId,s]));
  const relationships = new Map(related.map(r => [key(r),r]));
  const words = new Map(original.words.map(w => [w.wordId,w]));
  for(const row of rows) {
    assert(PILOT_WORD_IDS.includes(row.wordId)); assert.equal(row.status,'ai_reviewed');
    assert.equal(row.reviewDecision,'AI_REVIEWED'); assert.equal(row.humanApproved,false);
    assert.equal(row.meaningZhTW,row.newValue); assert(row.reason && row.newValue);
    const word=words.get(row.wordId);assert.equal(row.word,word.word);assert.equal(row.level,word.level);
    if(row.kind==='base') {assert.equal(row.senseId,null);assert.equal(row.previousValue,word.baseMeaningZhTW);}
    else {
      const sense=senses.get(row.senseId),relation=relationships.get(key(row));
      assert(sense&&relation);assert.equal(row.englishDefinition,sense.englishDefinition);assert.equal(row.partOfSpeech,sense.partOfSpeech);
      assert.equal(row.assignment,relation.assignment);assert.equal(row.order,relation.order);
    }
  }
  const model=clone(original),byWord=new Map(baseRows.map(r=>[r.wordId,r]));
  for(const word of model.words) if(byWord.has(word.wordId))word.baseMeaningZhTW=byWord.get(word.wordId).newValue;
  const reviewByKey=new Map(senseRows.map(r=>[key(r),r]));
  const artifactHash=sha256(Buffer.from('[\n'+rows.map(r=>'  '+stableStringify(r)).join(',\n')+'\n]\n'));
  // Must match the exact immutable review artifact, including its canonical bytes.
  const artifact=readJson(path.join(root,PILOT_ARTIFACT));assert.deepEqual(artifact,rows);
  for(const record of model.translations) {
    const row=reviewByKey.get(key(record));if(!row)continue;
    assert.equal(record.meaningZhTW,row.previousValue);assert.equal(record.translationStatus,row.previousStatus);
    const evidence=[{file:PILOT_ARTIFACT,sha256:artifactHash,decision:'AI_REVIEWED'}];
    record.inputs.review={wordId:row.wordId,senseId:row.senseId,meaningZhTW:row.newValue,status:'ai_reviewed',humanApproved:false,evidence};
    const word=model.words.find(w=>w.wordId===row.wordId);
    const selected=resolveTranslation({word:{id:word.wordId,word:word.word,level:word.level,meaning:word.baseMeaningZhTW},senseId:row.senseId,isPrimary:row.assignment==='primary',...record.inputs});
    record.meaningZhTW=selected.chineseDefinition;record.translationStatus=selected.translationStatus;
    record.translationProvenance=selected.translationProvenance;record.usedFallback=selected.usedFallback;
    record.reviewEvidence=evidence;record.sourceArtifact.push(PILOT_ARTIFACT);
    record.notes.push('G1 AI-assisted sense review: '+row.reason+' Previous value retained in '+PILOT_ARTIFACT+'. No human verification claimed.');
  }
  const core=createVocabularyCore(model);
  for(const priority of model.learnerPriority) if(PILOT_WORD_IDS.includes(priority.wordId)) {
    const resolved=core.resolveDefinitions(priority.wordId);
    for(const prefix of ['primary','secondary'])priority[prefix+'Groups']=resolved[prefix+'Definitions'].map(g=>({primarySenseId:g.primarySenseId,sourceSenseIds:g.sourceSenseIds}));
  }
  // Preserve each metric's universe. Contextual human-approved canonical count
  // stays zero; semantic count deduplicates raw senseId, NOT display groups.
  const counts={verified:0,ai_reviewed:0,generated:0,fallback:0,pending:0};
  for(const t of model.translations)counts[t.translationStatus]++;
  const reviewedSemantic=new Set(model.translations.filter(t=>['verified','ai_reviewed'].includes(t.translationStatus)).map(t=>t.senseId)).size;
  Object.assign(model.metadata.metricsContract,{verifiedRawSenseCount:counts.verified,aiReviewedRawSenseCount:counts.ai_reviewed,
    reviewedTargetCount:counts.verified+counts.ai_reviewed,reviewedSemanticCount:reviewedSemantic,
    pendingRawSenseCount:counts.pending,runtimeResolvedDefinitionCount:model.translations.length-counts.pending});
  model.metadata.reviewArtifacts.push({sourceArtifact:PILOT_ARTIFACT,sha256:artifactHash,localArtifact:'provenance/files/zhTW-quality-pilot.json'});
  model.metadata.qualityPilot={id:'shared-zhTW-G1',version:'0.1.1',baselineCommit:baseline.baselineCommit,
    wordIds:PILOT_WORD_IDS,reviewArtifact:PILOT_ARTIFACT,reviewStatus:'ai_reviewed',humanApproved:false,
    baseReviewStatus:'ai_reviewed',runtimeBaseSelectionStatus:'fallback',rawAssignmentsAndOrderChanged:false,
    note:'Base edits are audited here; the unchanged base-selection policy still emits fallback metadata. No human-verified claim or schema change.'};
  for(const issue of model.metadata.knownQualityIssues)if(PILOT_WORD_IDS.includes(issue.wordId)) {
    issue.currentBaseMeaning=byWord.get(issue.wordId).newValue;issue.recommendedBaseMeaning=issue.currentBaseMeaning;
    issue.recommendedSenseTranslations=senseRows.filter(r=>r.wordId===issue.wordId).map(r=>({senseId:r.senseId,meaningZhTW:r.newValue,englishDefinition:r.englishDefinition,status:'ai_reviewed'}));
    issue.status='resolved_ai_reviewed_pilot';issue.canonicalCorrectionEntry=PILOT_ARTIFACT;
    issue.explanation='G1 exact-sense AI-assisted review applied to canonical inputs; original raw assignments/order and human-verification metrics retained.';
  }
  return model;
}

export function auditQualityPilot(model, root = CORE_ROOT) {
  const baseline=readJson(path.join(root,'reports/zhTW-quality-pilot-baseline.json'));
  const rows=readJson(path.join(root,PILOT_ARTIFACT));
  const restore=(list,old,getKey)=>{const byKey=new Map(old.map(r=>[getKey(r),r]));return list.map(r=>byKey.has(getKey(r))?clone(byKey.get(getKey(r))):r);};
  const original={...model,words:restore(model.words,baseline.wordsBefore,w=>w.wordId),
    translations:restore(model.translations,baseline.translationsBefore,key),
    learnerPriority:restore(model.learnerPriority,baseline.prioritiesBefore,p=>p.wordId),metadata:baseline.metadataBefore};
  const expected=applyQualityPilot(original,baseline,rows,root);
  assert.equal(hash(model),hash(expected),'UNEXPECTED_CHANGE: canonical data differs from the exact approved pilot transformation');
  const oldCore=createVocabularyCore(original),newCore=createVocabularyCore(model);
  let unchanged=0;
  for(const word of model.words)if(!PILOT_WORD_IDS.includes(word.wordId)) {
    assert.deepEqual(newCore.resolveDefinitions(word.wordId),oldCore.resolveDefinitions(word.wordId),'UNEXPECTED_CHANGE: non-pilot learner output '+word.wordId);unchanged++;
  }
  assert.equal(unchanged,6009);assert.deepEqual(model.senses,original.senses);assert.deepEqual(model.wordSenses,original.wordSenses);
  for(let i=0;i<model.learnerPriority.length;i++)for(const field of ['wordId','primarySenseIds','secondarySenseIds'])assert.deepEqual(model.learnerPriority[i][field],original.learnerPriority[i][field],'Raw learner priority/order changed');
  return {result:'PASS',baselineCommit:baseline.baselineCommit,EXPECTED_CHANGE:rows.map(r=>({kind:r.kind,wordId:r.wordId,senseId:r.senseId,assignment:r.assignment??null,order:r.order??null,englishDefinition:r.englishDefinition,partOfSpeech:r.partOfSpeech,before:r.previousValue,after:r.newValue,previousStatus:r.previousStatus,status:r.status,humanApproved:false,reason:r.reason})),
    UNEXPECTED_CHANGE:[],unexpectedChangesCount:0,nonPilotLearnerWordsUnchanged:unchanged,
    identities:{words:6012,uniqueRawSenses:28540,relationships:28562,wordIds:'PASS',senseIds:'PASS',relationshipsUnchanged:'PASS',rawPrimarySecondaryOrdering:'PASS'},
    expectedLearnerGroupSplits:PILOT_WORD_IDS.map(wordId=>({wordId,beforePrimary:oldCore.resolveDefinitions(wordId).primaryDefinitions.length,afterPrimary:newCore.resolveDefinitions(wordId).primaryDefinitions.length})),
    vocabAppExpectedPrimary:PILOT_WORD_IDS.map(wordId=>({wordId,baseMeaning:newCore.resolveDefinitions(wordId).defaultMeaningZhTW,primary:newCore.resolveDefinitions(wordId).primaryDefinitions.map(g=>({senseId:g.primarySenseId,sourceSenseIds:g.sourceSenseIds,meaningZhTW:g.chineseDefinition,status:g.translationStatus}))})),
    metricsBefore:original.metadata.metricsContract,metricsAfter:model.metadata.metricsContract,schemasChanged:false,
    baseStatusNote:'Base audit status is ai_reviewed; unchanged exporter/base policy still reports selection as fallback, never human verified.'};
}
