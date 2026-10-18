# Canonical model v1

| File | Universe / identity | Content |
|---|---|---|
| words.json | 6,012; wordId | Existing opaque ID, literal word, level, POS, baseMeaningZhTW. Array order retained; IDs never recomputed. |
| senses.json | 28,540; OEWN 2025 senseId | Raw sense/synset IDs, POS and label, lexical file, English definition, examples, source and edition. Shared senses must be identical. |
| word-senses.json | 28,562; (wordId, senseId) | Primary/Secondary assignment and zero-based position inside that assignment. Level is only a word attribute. |
| translations/zh-TW.json | 28,562; (wordId, senseId) | Selected Chinese (nullable), effective status, provenance, sourceArtifact references, reviewEvidence, usedFallback, notes, normalized selection inputs and audit-only rejected override. |
| learner-priority.json | 6,012; wordId | Ordered Primary/Secondary raw IDs, learner groups with representative/raw membership, and original learner priority override preferences. Unmatched words have empty arrays. |
| metadata.json | One source snapshot | Schema/policy versions, exact input hashes, dirty-input disclosure, source attribution, quality issues, metrics contract snapshot and portable review artifact mapping. |
| identity-baseline.json | Frozen B0 identity hash | Exact existing word IDs and relationship/source identities. Chinese, level and presentation order are excluded by the original identity contract. |
| provenance/files/* | Original review artifacts by byte hash | Local offline copies of the original seven review artifacts plus the G1 AI review artifact. Logical legacy source paths remain in provenance, and metadata maps them to these portable files. |

The authoritative imported view is **CURRENT verified B0.5 runtime**, not the generator rebuild that changes 16,766 generated labels to fallback and omits cell's fourth Secondary leftover. Phase B introduces no expected policy differences. This is a compatibility extraction candidate, not adoption of the separate regeneration baseline.

`src/translationPolicy.js` is the exact pure B0.5 policy, normalized to LF and pinned by SHA256. Its precedence remains verified evidence > AI-reviewed evidence > safe generated > Primary base fallback > raw fallback/pending. A label is not evidence. The build checks every selected translation against that policy and the frozen chosen value/status/provenance, and rechecks review rows against the bundled CSV/JSON artifacts offline. A historical verified claim with pending user approval stays AI-reviewed. No substring disambiguation generator or legacy heuristic is copied.

Only an override with matching trusted review text/status enters selection inputs. Historical auto/pending/unproven overrides remain in `reports/legacy-override-audit.json` and rejected-override audit metadata; no build or resolver reads that audit report as a translation source. Generated snapshot inputs remain unreviewed regardless of their old label.

The existing metrics contract is retained exactly. `verifiedCanonicalRecordCount=0` still counts human-approved **contextual-approved-senses records** in its original universe. It does not become 313 because this candidate now has a normalized canonical translations table. At extraction, that table contained 313 `verified` target records from the independently approved L1 CSVs and 347 AI-reviewed target records; G1 adds only the explicit AI reviews described below. The historical 120 contextual verified claims are not promoted. Source override/placeholder counts in metadata describe the legacy source audit, not active Core overrides. See DICTIONARY_METRICS_CONTRACT.md for the raw senseId/target counting universes.

Learner grouping preserves the original POS + normalized Chinese rule and weakest-member status. Blank Chinese does not merge unrelated raw senses. Raw sense IDs and relationship identities are retained under grouping; representative IDs are presentation metadata. Original override preferences are recorded without reapplying them, so cell's fourth preference remains Secondary under the existing cap. Samples include capital, vessel, bank, state(ment), bear and process, without repairing their existing semantic quality.

Each translation row stores resolved data **and** normalized inputs. The resolver computes selection from those inputs, rather than trusting the row's asserted status. Builds reject disagreement, invalid review rows, new heuristic inputs, identity changes or order changes. Provenance paths are historical logical references; runtime resolution never opens a VocabApp file.

## G1 canonical review evidence

The new zhTW-quality-pilot review artifact is portable AI-assisted evidence only. Validator checks exact wordId/senseId, English definition, POS, original assignment/order, review decision and humanApproved=false. No verified label is inferred from AI review. The selected translation is still recomputed by the unchanged b0-1 policy; historical generated values remain in inputs for provenance. Only cookie/queen/typhoon are in scope. Derived learner groups may split when corrected Chinese differs, but raw Primary/Secondary membership and ordering are frozen. Metrics retain their original universes; contextual human-approved canonical count remains zero.
