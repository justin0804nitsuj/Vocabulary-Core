# Shared zh-TW Quality Pilot — G1

Core release 0.1.1 is ready. **READY_TO_SYNC_BOTH_APPS=false** for the unmodified App repositories: both exact pins are still 0.1.0 and KK also hardcodes 0.1.0 plus the F1 legacy profile/output hashes. This phase changes no App file, performs no real App sync, and does not push/deploy.

Branch: codex/zh-tw-quality-pilot. Baseline: d7759c744ffa0f74bef001469dffdcabc7764d60. The local commit is created after checks with message: fix: improve shared zh-TW meanings for pilot words. Its SHA is reported in the final response.

## Exact-sense decisions

All 14 related senses are reviewed independently against the unchanged OEWN 2025 English definitions/POS and original raw learner priority. New status is ai_reviewed, humanApproved=false. None is automatically human verified.

| wordId | senseId | Assignment/order | English definition | Before | After | Status | Reason |
| --- | --- | --- | --- | --- | --- | --- | --- |
| cookie-190 | cookie%1:13:00:: | primary/0 | any of various small flat sweet cakes | 餅幹 | 餅乾 | ai_reviewed | Food: small flat sweet cakes; Taiwan spelling 餅乾. |
| cookie-190 | cookie%1:18:00:: | primary/1 | the cook on a ranch or at a camp | 餅幹 | 牧場或營地的廚師 | ai_reviewed | Person: a ranch/camp cook, not a baked food. |
| cookie-190 | cookie%1:10:00:: | primary/2 | a short line of text that a web site puts on your computer's hard drive when you access the web site | 餅幹 | Cookie（網站儲存在使用者電腦的文字資料） | ai_reviewed | Computing: a website-stored text record, not food. |
| queen-687 | queen%1:05:01:: | primary/0 | the only fertile female in a colony of social insects such as bees and ants and termites; its function is to lay eggs | 王後 | 蜂后；蟻后等群居昆蟲的繁殖雌體 | ai_reviewed | Animal: reproductive female of a social-insect colony, not a sovereign or consort. |
| queen-687 | queen%1:18:00:: | primary/1 | a female sovereign ruler | 王後 | 女王 | ai_reviewed | Female sovereign ruler; distinguish from the wife/widow of a king. |
| queen-687 | queen%1:18:01:: | primary/2 | the wife or widow of a king | 王後 | 王后（國王的妻子或遺孀） | ai_reviewed | Consort/dowager sense explicitly includes wife or widow; not a female sovereign. |
| queen-687 | queen%1:18:04:: | secondary/0 | something personified as a woman who is considered the best or most important of her kind | null | 同類中的翹楚（女性擬人稱呼） | ai_reviewed | Metaphorical personification of the best/most important of its kind. |
| queen-687 | queen%1:18:02:: | secondary/1 | offensive term for a homosexual man | null | 男同性戀者（貶稱） | ai_reviewed | Metalinguistic gloss retains the offensive register in the source definition; remains Secondary. |
| queen-687 | queen%1:06:01:: | secondary/2 | one of four face cards in a deck bearing a picture of a queen | null | Q牌（撲克牌） | ai_reviewed | Playing-card face card, not a monarch or chess piece. |
| queen-687 | queen%1:06:00:: | secondary/3 | (chess) the most powerful piece | null | 后（西洋棋棋子） | ai_reviewed | Chess piece, distinct from the playing-card Q. |
| queen-687 | queen%1:05:02:: | secondary/4 | an especially large mole rat and the only member of a colony of naked mole rats to bear offspring which are sired by only a few males | null | 裸鼴鼠群體中的繁殖雌體 | ai_reviewed | Naked-mole-rat reproductive female, distinct from insect queen. |
| queen-687 | queen%1:05:03:: | secondary/5 | female cat | null | 母貓 | ai_reviewed | Female-cat sense; no sovereign/consort gloss. |
| queen-687 | queen%1:18:05:: | secondary/6 | a female competitor who holds a preeminent position | null | 頂尖女選手 | ai_reviewed | Preeminent female competitor; does not require an explicitly won championship. |
| typhoon-1937 | typhoon%1:19:00:: | primary/0 | a tropical cyclone occurring in the western Pacific or Indian oceans | 臺風 | 颱風 | ai_reviewed | Existing meteorological tropical-cyclone sense; standard Taiwan spelling. |

Base changes: cookie 餅幹 → 餅乾; queen 王後 → 女王；王后; typhoon 臺風 → 颱風. Queen's consort sense includes a king's wife or widow, not a female sovereign. No headword-wide replacement is used. The computing/person/animal/card/chess/metaphorical senses retain their own translations. Secondary remains Secondary, including the metalinguistic offensive-register gloss.

Authoritative changes are canonical/words.json and exact canonical/translations/zh-TW.json review inputs, with frozen evidence in canonical/provenance/files/zhTW-quality-pilot.json. Old generated inputs, old human evidence and the Phase C hash baseline are retained. The existing pure policy/resolver/exporter src files are byte-identical. Base audit evidence is AI-reviewed, while the unchanged base selection policy still emits fallback metadata; it is not relabeled verified.

## Regression and metrics

UNEXPECTED_CHANGE=0. All 6012 word IDs, 28540 unique raw sense IDs and 28562 relationships remain unchanged. Raw Primary/Secondary membership and order are unchanged. The corrected text splits cookie/queen's old single deduplicated Primary group into three each under the unchanged grouping rule; resulting Primary group count is 8556, Secondary count 10504. Other 6009 compiled VocabApp learner outputs and next-sync KK records are exactly unchanged. Questions that use one of the pilot words as a distractor may intentionally reflect the new pilot meanings; no broader question/UI parity claim is made.

Metrics Contract uses raw senseId, not display-group count: verifiedRawSenseCount=313 unchanged; aiReviewedRawSenseCount 347→361; reviewedSemanticCount 658→672; reviewedTargetCount 660→674; pendingRawSenseCount 10501→10494; nonempty raw definitions 18061→18068. Contextual verifiedCanonicalRecordCount remains 0; claimed/source historical counters are not redefined.

The regression tool restores the small frozen pilot/metadata snapshot and must reconstruct the original dictionary hash exactly. It then requires the exact reviewed transformation. Negative probes reject another word's text edit, human-status spoofing, raw sense definition changes, raw priority reordering and extra pilot fields.

## Release hashes and checks

- dictionaryHash: 13f8d3d86c82b3b0c23cc8d6495eea7cfe7f5c1857aa893531a76bca40bceffd
- VocabApp payloadHash: 129a56515f639223eb51a98c56faff133bf4f4b0d2c039b2d3ee8423e612a229
- Knowledge King payloadHash: dd21199eb11bf944b7900f27c0ff4a54e8d62ebc6b50d540079e17cc4012eaa4
- sourceRevision: sha256:19f64daac75a20244f51c0845dc3e76efa2fe5a708f588232ed3e4754c4196af

Canonical/manifest/VocabApp/KK schemas remain core-canonical-1 / core-manifest-1 / vocabapp-candidate-2 / knowledge-king-provisional-1. The frozen 0.1.0 contract is unchanged; explicit reports/releases/0.1.1.json pins the new reviewed release hashes. No hash is copied onto different bytes.

- npm run build: PASS
- npm run validate: PASS
- npm run test: PASS
- npm run build: PASS
- npm run lint: PASS

Normal builds with SOURCE_DATE_EPOCH produce identical bytes for every dist file. A/B release tests use different generatedAt years and confirm identical export bytes and dictionary/payload/source hashes. Standalone full release build and imports of both exports pass without App files or dependencies.

## App compatibility analysis only

The actual VocabApp verifyPayload function accepts the new export with its proposed hash/schema; compiled Core API and all non-pilot outputs pass. Its real pin was not edited.

KK: **RETIRE 6 pilot entries** (cookie and queen fallbackMeaning, preferredMeaning and primaryDefinitions); **KEEP 588 other-word entries**. No current typhoon entry exists, and a new 臺風 override must not be added. Review cookie's expanded semantic set, queen's corrected mappings/seven translated Secondary meanings, and typhoon's intended spelling update. The pure current KK adapter passes in memory after retiring the six entries: 9160 definitions (9139 primary + 21 secondary), with all 6009 other records unchanged. The old profile correctly fails its old-Core-value check, so simply changing a pin is insufficient.

Next App phase must update exact commit/version/hashes, KK's version guard/profile and accepted legacy/effective-artifact baseline, and verify intended PvP/question effects. No bad legacy translation should be permanently kept to make the old F1 equality check pass. See zhTW-quality-pilot-app-impact.json for each KEEP/RETIRE/REVIEW decision and the in-memory pilot records.

App preservation: VocabApp 691 files and Knowledge King 163 files have identical before/after hashes, branch/HEAD and dirty/untracked state. VocabApp's pre-existing dirty files and KK's six untracked F0 reports remain intact.

## Review references

Translations are AI-assisted interpretations of the local OEWN sense definitions. Taiwan spelling/terminology references: [教育部 餅乾](https://dict.revised.moe.edu.tw/dictView.jsp?ID=19663&la=1&powerMode=0), [教育部 女王](https://dict.revised.moe.edu.tw/dictView.jsp?ID=58999&la=1&powerMode=0), [中央氣象署 颱風](https://pweb.cwa.gov.tw/PopularScience/wt/wt_14.html), [臺南市文化局 Cookie 政策](https://soulangh.tnc.gov.tw/index.php?inter=cookiePolicy). External references do not constitute human approval.
