import assert from 'node:assert/strict';
import path from 'node:path';
import {CORE_ROOT,readJson} from './io.mjs';

export function releaseContract(root=CORE_ROOT) {
  const version=readJson(path.join(root,'package.json')).version;
  const frozen=readJson(path.join(root,'reports/phase-c-baseline.json'));
  if(version==='0.1.0')return {version,baseline:frozen};
  assert(['0.1.1', '0.1.2', '0.1.3', '0.1.4'].includes(version), 'Unsupported release; add an explicit reviewed release contract');
  const baseline=readJson(path.join(root,'reports/releases/' + version + '.json'));
  assert.equal(baseline.vocabularyVersion,version);assert.equal(baseline.baselineDictionaryHash,frozen.dictionaryHash);
  assert.equal(baseline.schemaVersion,'core-release-hashes-1');
  for(const name of ['vocabapp','knowledge-king'])assert.equal(baseline.exports[name].schemaVersion,frozen.exports[name].schemaVersion,'Export schema changed');
  assert.equal(baseline.exports['knowledge-king'].compatibilityVerified,false);
  return {version,baseline};
}
