# Independent release build

npm run build and npm run export call scripts/build-release.mjs. Release 0.1.0 remains frozen against reports/phase-c-baseline.json. Release 0.1.1 uses its explicit reviewed hash contract and exact three-word delta validation; its canonical/payload bytes change accordingly. The release envelope supplies vocabularyVersion and content-addressed sourceRevision without changing schemas.

Build A/B use different generatedAt years, require equal dictionary/payload/source-revision hashes and compare every emitted file except manifest.json. generatedAt is informational, or SOURCE_DATE_EPOCH when provided. No wall-clock value enters dictionaryHash or payloadHash.

dist and .test-output are ignored and not committed. Exact canonical/provenance bytes are committed with -text attributes so Git cannot rewrite review evidence line endings. Source code uses LF. There are no package dependencies and no parent-directory lookup, legacy importer, App parity adapter or process.cwd assumption.

SourceRevision hashes canonical bytes plus LF-normalized src/scripts/package files and the frozen baseline. Git commit IDs are reported separately to avoid a self-referential build/commit hash. Canonical input provenance retains its original B0.5 commit and dirty-input disclosure; external extraction never pretends those inputs came from a clean App HEAD.

Tests validate all stable IDs, relationship/learner ordering, review evidence and translation policy decisions. They reject status spoofing and pending-human promotion, compare all 6012 compiled words and 28562 occurrences, and build/import a detached Core copy without App files or installed dependencies. scripts/test-release.mjs adds release-envelope determinism.

VocabApp-relative import/comparison scripts are intentionally not part of this repository. Read-only cross-repository extraction evidence is stored in reports/extraction-parity.json; it is not an input to any build. Knowledge King schema and payload remain provisional and unchanged.

## Reviewed release 0.1.1

The frozen Phase C/0.1.0 baseline is never overwritten. The explicit reports/releases/0.1.1.json contract pins the new dictionary and payload hashes without changing schemas. Before release builds, auditQualityPilot reconstructs the complete original normalized dictionary from the small frozen target/metadata snapshot and checks its original dictionary hash. It then requires the exact 17 reviewed base/sense changes, derived grouping/metric/provenance changes, and exact parity for all 6009 other learner outputs. Unknown versions or unexplained changes fail closed.

Deterministic release tests compare A/B payload/source hashes and every emitted non-manifest byte with different years, as well as a standalone full release build without App files or dependencies. Reports outside the release/pilot baseline contracts are not release-source inputs, avoiding self-referential hashes.
