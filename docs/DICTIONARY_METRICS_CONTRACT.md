# Dictionary metrics contract — B0.5, schema 1

Never report an unqualified “verified count”. Every value must name its counting universe. Metrics below are computed from the current working tree, not historical report headings, and are available as `dictionaryMetrics` in the readonly verifier output.

| Metric | Counting universe / unique key | Source | Deduplicated? | Runtime? | Canonical? |
|---|---|---|---|---|---|
| verifiedRawSenseCount | Raw runtime occurrences; `(wordId, senseId)` with effective verified and matching human approval | Resolver + artifact-backed review registry | No learner grouping; each relationship once | Yes | No |
| aiReviewedRawSenseCount | Raw runtime occurrences; `(wordId, senseId)` with effective ai_reviewed | Resolver + explicit AI review artifacts | No learner grouping | Yes | No |
| reviewedSemanticCount | Distinct `(source=OEWN, edition=2025, locale=zh-TW, senseId)` with at least one effective reviewed runtime target | Union of effective verified/AI-reviewed targets | Yes, across levels/words; conflicting text variants are separately rejected | Yes | No; broader than contextual canonical |
| reviewedTargetCount | Distinct `(wordId, senseId)` with effective verified or ai_reviewed | Same reviewed union | Yes by relationship, not by Chinese display string | Yes | No; broader than contextual canonical |
| verifiedCanonicalRecordCount | Contextual canonical records whose every target has matching human-approved evidence | contextual-approved-senses + review evidence | One record per senseId | No | Yes, effective status |
| runtimeResolvedDefinitionCount | Raw runtime relationships with a nonempty selected Chinese string, including generated/fallback | Resolver | No learner grouping | Yes | No; “resolved” means a value exists, not review approval |
| sourceOverrideCount | All source override entries, including unused/orphan keys; `(level, senseId)` | Six override JS maps | Yes by file key; includes non-runtime keys | No | No |
| pendingRawSenseCount | Raw runtime relationships whose effective status is pending | Resolver | No learner grouping | Yes | No |
| placeholderSourceCount | Placeholder-bearing translation records in WORDS, six generated maps and six override maps; `(file, record key)` | Production translation input/snapshot datasets | Once per source record; repeated layers count separately | No | No; historical proposal/review queues excluded |
| placeholderRuntimeCount | Raw runtime relationships whose chosen Chinese matches the shared placeholder pattern | Resolver + translationPolicy placeholder pattern | No learner grouping | Yes | No |

Additional explicit metrics:

- `runtimeRawSenseCount`: all raw runtime relationships, translated or pending (28,562 at B0).
- `claimedVerifiedCanonicalRecordCount`: the literal status label in contextual canonical (120 at B0), without asserting valid human approval.
- `sourceAutoDifferentiatedCount`: every auto_differentiated override file key, including any unlinked keys.
- `runtimeAuthoritativeAutoDifferentiatedCount`: chosen runtime raw relationships whose authoritative status is auto_differentiated; must be zero.

The B0 runtime baseline is verifiedRawSenseCount=313, aiReviewedRawSenseCount=347, reviewedSemanticCount=658 and reviewedTargetCount=660. Two reviewed senses have multiple word/level targets. All review references and raw IDs are retained when learner definitions merge.

The contextual file's 120 literal verified records point to a CSV still marked reviewed_pending_user_approval. Therefore verifiedCanonicalRecordCount=0 and claimedVerifiedCanonicalRecordCount=120, while those translations can validly contribute to aiReviewedRawSenseCount. The 313 human-approved runtime relationships come from the separate APPROVED L1 CSVs, not those 120 contextual claims. Historical override-key counts count yet another universe.

Pending flags are a fourth universe: 981 original cross-source findings, not 981 words or human review tasks. Reports preserve each occurrence with a stable finding ID, then group exact target/value/issue-family duplicates. Disposition totals partition all 981 occurrences; future review queues contain unique work items. Duplicate occurrences never create duplicate human tasks.

Baseline reconciliation approves mechanical build-policy differences only. It does not approve Chinese translations, upgrade generated data, or grant human review status. Readiness for structural extraction is separate from future terminology cleanup and human editorial decisions.

## Core 0.1.1 G1 delta

Same universes: verifiedRawSenseCount=313 (unchanged), aiReviewedRawSenseCount=361, reviewedSemanticCount=672, reviewedTargetCount=674, pendingRawSenseCount=10494, runtimeResolvedDefinitionCount=18068. verifiedCanonicalRecordCount remains 0. Source audit/claimed counters remain historical snapshots. Only the 14 exact pilot senses gain ai_reviewed evidence; the three base glosses are reviewed separately and are not counted as raw senses.
