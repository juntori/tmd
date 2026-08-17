# 04 — Data Model, Storage, Privacy

## Storage policy

| Data group | Stored items | Default policy |
|---|---|---|
| Questionnaire | Pain location, change with use, familiar pain, locking | Structured values, local |
| Quality | Lighting, head pose, gaze state, face size, FPS | Session summary, local |
| Landmarks | Selected reference points or all 478 | **Features only by default** — raw landmarks are a dev-mode option |
| Motion features | Opening ratio, deviation, velocity, smoothness, repeatability | `FeatureVector` per session, local |
| Raw video | Test recording | **Not stored.** Only with explicit research consent |

Local-first: nothing leaves the device unless the user consents to research participation.

## IndexedDB entities (shape, not final schema)

```
Session
  id, startedAt, completedAt, algorithmVersion, modelVersion,
  appVersion, deviceInfo (user agent, screen, browser), resultState, consentResearch

QuestionnaireResponse
  sessionId, recentPain, painModifiedByJawUse, familiarPainOnOpening,
  painSites[], jointSounds, lockingHistory, symptomPositive,
  safetyFlags[], safetyWarningShown, continuedAfterWarning

QualitySummary
  sessionId, medianFps, framesTotal, framesGood,
  droppedByReason{FACE_LOST|LOW_LIGHT|TRACKING_UNSTABLE|HEAD_TILT|LOOK_CENTER}, calibrationOk

CycleFeature
  sessionId, cycleIndex, valid, invalidReason,
  startTs, peakTs, endTs,
  openingRatioLip, openingRatioChin, maxLateralDeviation, terminalDeflection,
  pathCurvature, pathSeparation, badFrameRatio,
  openDurationMs, closeDurationMs, peakVelocity, meanVelocity, smoothness

SessionFeatureVector
  sessionId, validCycleCount, repeatability, staticChinOffset,
  <median and spread of every CycleFeature field>, featureScore, motionAbnormal

MaxOpeningTrial
  sessionId, openingRatioLip, openingRatioChin, terminalDeflection,
  familiarPainReported {YES | NO | UNKNOWN}, painSite, valid, notCompletedReason
```

`familiarPainReported` is **three-valued on purpose**. `UNKNOWN` is what a stopped or skipped trial
produces, and `docs/03-features-screening.md` turns it into `INCONCLUSIVE` rather than a negative. A
boolean here would silently destroy that distinction at the storage layer — do not "simplify" it.

Every row that can produce a result carries the version stamp. Never re-score an old session in place —
write a new derived record referencing the original.

## Export

`src/features/devtools` and the research path both write the same structures:

- **JSON** — one object per session: session meta, quality summary, questionnaire, cycles, feature vector,
  result. This is the golden-video regression fixture format (`docs/07-testing.md`).
- **CSV** — one row per cycle plus one row per session, for the Python analysis path.

Rules: field names are `camelCase` and stable; numbers are plain decimals with fixed precision (no locale
formatting); timestamps are ISO-8601 UTC; a schema version field is present and bumped on any change.

## Privacy defaults

- Video off by default. When consent is given: record separately, store the consent record with timestamp
  and version of the consent text, and make deletion possible from within the app.
- No name, phone number, email, or resident registration number. Research participants get a
  pseudonymous token issued outside the app.
- Landmark coordinate dumps are a debug-build capability, not a release feature.
- Nothing that could identify a person goes into logs. Log session ids, never raw frames.
- Deleting a session deletes its features, its quality summary, and its video if any — verify with a test.

`.claude/settings.json` denies reads under `data/sessions/` and `data/video/` so real capture data is not
pulled into a model context by accident. Keep any local test captures under those paths.

## Version stamping

Four independent versions, all recorded on every session:

| Field | Changes when |
|---|---|
| `algorithmVersion` | Any feature formula, threshold, or decision rule changes |
| `modelVersion` | The MediaPipe `.task` model file or the Tasks Vision library version changes |
| `appVersion` | Normal release versioning |
| `schemaVersion` | The export/DB shape changes |

Bumping `modelVersion` requires re-running the golden-video regression suite before release — a model
update can shift landmark behaviour under the app without any code change.
