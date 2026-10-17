# Knowledge King — provisional export v1

No Knowledge King repository has been read. No downstream consumer, framework or UI integration has been tested. `compatibilityVerified=false` is emitted in the manifest and module.

The UTF-8 `words.json` payload and `data.js` module contain one record for each frozen VocabApp word ID. `schema.json` is the provisional JSON Schema.

Required fields: `id`, `word`, `level`, `partOfSpeech`, `mainMeaningZhTW`, nullable `mainSenseId`, and `definitionMetadata`.

The selection policy `legacy-base-exact-primary-1` preserves the existing base default. It sets mainSenseId only if exactly one Primary learner group has the same normalized Chinese; otherwise it emits null and an empty sourceSenseIds array. The ID, if present, is the raw representative sense ID, never an invented learner group ID. It does not choose the first unrelated sense to fill an ID.

definitionMetadata includes nullable English definition, all matching sourceSenseIds, translationStatus, source, usedFallback and selectionPolicyVersion. Default translationStatus remains `fallback`, source is `legacy-base-word-meaning`, and usedFallback is true. `matchedSenseStatus` separately describes the matching group's review status. Matching Chinese does not confer its sense evidence on a word-wide default.

Cell's main meaning therefore stays 單元 and mainSenseId is null; its three reviewed Primary meanings remain available through the Core resolver/VocabApp export. A future Knowledge King integration must explicitly choose a main-meaning policy after inspecting that repository. Such a change belongs to a later phase and must receive its own default-meaning parity report.
