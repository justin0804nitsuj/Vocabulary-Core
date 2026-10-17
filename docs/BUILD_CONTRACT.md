# Independent release build

npm run build and npm run export call scripts/build-release.mjs. The original Phase C build remains an internal compatibility emitter. Only the release envelope gets vocabularyVersion 0.1.0 and content-addressed sourceRevision. Frozen canonical and payload metadata remain untouched; all three hashes must equal reports/phase-c-baseline.json.

Build A/B use different generatedAt years, require equal dictionary/payload/source-revision hashes and compare every emitted file except manifest.json. generatedAt is informational, or SOURCE_DATE_EPOCH when provided. No wall-clock value enters dictionaryHash or payloadHash.

dist and .test-output are ignored and not committed. Exact canonical/provenance bytes are committed with -text attributes so Git cannot rewrite review evidence line endings. Source code uses LF. There are no package dependencies and no parent-directory lookup, legacy importer, App parity adapter or process.cwd assumption.

SourceRevision hashes canonical bytes plus LF-normalized src/scripts/package files and the frozen baseline. Git commit IDs are reported separately to avoid a self-referential build/commit hash. Canonical input provenance retains its original B0.5 commit and dirty-input disclosure; external extraction never pretends those inputs came from a clean App HEAD.

Tests validate all stable IDs, relationship/learner ordering, review evidence and translation policy decisions. They reject status spoofing and pending-human promotion, compare all 6012 compiled words and 28562 occurrences, and build/import a detached Core copy without App files or installed dependencies. scripts/test-release.mjs adds release-envelope determinism.

VocabApp-relative import/comparison scripts are intentionally not part of this repository. Read-only cross-repository extraction evidence is stored in reports/extraction-parity.json; it is not an input to any build. Knowledge King schema and payload remain provisional and unchanged.
