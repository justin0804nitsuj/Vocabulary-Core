import assert from 'node:assert/strict';
import path from 'node:path';
import { CORE_ROOT, readJson, sha256, stableStringify } from './io.mjs';
import { auditPrimaryQuality } from './primary-quality.mjs';
import { createVocabularyCore } from '../src/resolveDefinitions.js';
import { resolveTranslation } from '../src/translationPolicy.js';
const ARTIFACT = 'canonical/provenance/files/dumpling-quality-20261206.json';
const clone = value => JSON.parse(JSON.stringify(value));
const hash = value => sha256(stableStringify(value));
const key = row => JSON.stringify([row.wordId,row.senseId]);
export function applyDumplingQuality(original, rows, root=CORE_ROOT) {
  assert.equal(hash(original),readJson(path.join(root,'reports/releases/0.1.2.json')).dictionaryHash);
  auditPrimaryQuality(original,root);
  assert.deepEqual(rows.map(row=>row.senseId),['dumpling%1:13:01::','dumpling%1:13:02::']);
  assert.deepEqual(rows,readJson(path.join(root,ARTIFACT)));
  const model=clone(original), word=model.words.find(row=>row.wordId==='dumpling-2272');
  const evidence=[{file:ARTIFACT,sha256:sha256(Buffer.from('[\n'+rows.map(row=>'  '+stableStringify(row)).join(',\n')+'\n]\n')),decision:'AI_REVIEWED'}];
  word.baseMeaningZhTW='餃子；麵糰團子';
  for(const row of rows) {
    const translation=model.translations.find(t=>key(t)===key(row));
    const sense=model.senses.find(s=>s.senseId===row.senseId);
    assert.equal(row.wordId,word.wordId); assert.equal(row.englishDefinition,sense.englishDefinition);
    assert.equal(row.previousValue,translation.meaningZhTW); assert.equal(row.status,'ai_reviewed'); assert.equal(row.humanApproved,false);
    translation.inputs.review={wordId:word.wordId,senseId:row.senseId,meaningZhTW:row.newValue,status:'ai_reviewed',humanApproved:false,evidence};
    const selected=resolveTranslation({word:{id:word.wordId,word:word.word,level:word.level,meaning:word.baseMeaningZhTW},senseId:row.senseId,isPrimary:true,...translation.inputs});
    translation.meaningZhTW=selected.chineseDefinition; translation.translationStatus=selected.translationStatus;
    translation.translationProvenance=selected.translationProvenance; translation.usedFallback=selected.usedFallback;
    translation.reviewEvidence=evidence; translation.sourceArtifact.push(ARTIFACT);
    translation.notes.push('AI-assisted dumpling review 2026-12-06: '+row.reason+' No human verification claimed.');
  }
  const priority=model.learnerPriority.find(row=>row.wordId===word.wordId), definitions=createVocabularyCore(model).resolveDefinitions(word.wordId);
  for(const tier of ['primary','secondary']) priority[tier+'Groups']=definitions[tier+'Definitions'].map(g=>({primarySenseId:g.primarySenseId,sourceSenseIds:g.sourceSenseIds}));
  const reviewed=model.translations.filter(t=>['verified','ai_reviewed'].includes(t.translationStatus));
  model.metadata.metricsContract.aiReviewedRawSenseCount=model.translations.filter(t=>t.translationStatus==='ai_reviewed').length;
  model.metadata.metricsContract.reviewedTargetCount=reviewed.length;
  model.metadata.metricsContract.reviewedSemanticCount=new Set(reviewed.map(t=>t.senseId)).size;
  model.metadata.reviewArtifacts.push({sourceArtifact:ARTIFACT,sha256:evidence[0].sha256,localArtifact:'provenance/files/dumpling-quality-20261206.json'});
  model.metadata.dumplingQuality={version:'0.1.3',reviewArtifact:ARTIFACT,reviewStatus:'ai_reviewed',humanApproved:false};
  return model;
}
export function auditDumplingQuality(model,root=CORE_ROOT) {
  const before=readJson(path.join(root,'reports/dumpling-quality-20261206-baseline.json'));
  const original={...model,words:model.words.map(row=>row.wordId==='dumpling-2272'?clone(before.word):row),translations:model.translations.map(row=>before.translations.find(old=>key(old)===key(row))||row),learnerPriority:model.learnerPriority.map(row=>row.wordId==='dumpling-2272'?clone(before.priority):row),metadata:before.metadata};
  const rows=readJson(path.join(root,ARTIFACT));
  assert.equal(hash(model),hash(applyDumplingQuality(original,rows,root)),'UNEXPECTED_CHANGE: dumpling review differs from the scoped transformation');
  const oldCore=createVocabularyCore(original), core=createVocabularyCore(model);
  for(const word of model.words) if(word.wordId!=='dumpling-2272') assert.deepEqual(core.resolveDefinitions(word.wordId),oldCore.resolveDefinitions(word.wordId),'Off-scope learner change');
  return {result:'PASS',expectedChanges:rows,unexpectedChanges:0,unaffectedWords:6011,wordIds:6012,reviewStatus:'ai_reviewed',humanApproved:false};
}
