# 08 — Risk Register

| Risk | Problem | Mitigation |
|---|---|---|
| Pain origin is indistinguishable | Toothache, joint pain, and headache can produce similar questionnaire answers | Ask pain location, joint sounds, and locking; analyse misclassification against arthrogenous TMD in the pilot |
| Soft-tissue tracking | Lip and chin skin do not move identically to the mandible | Combine several landmarks, use relative values, repeat the measurement |
| Head movement | Head rotation is read as jaw deviation and overestimates it | Facial transformation matrix + the quality gate; cross-check against stable reference points |
| Device differences | Focal length, frame rate, and lens distortion vary | Normalization, device metadata on every record, per-device testing |
| User effort varies | Maximum opening and speed differ run to run and person to person | Guided rhythm, comfortable range only, 5 repetitions, report repeatability |
| Landmark Preview API | The model and its indices can change between versions | Pin the dependency and model file exactly; golden-video regression on every `modelVersion` bump |
| Game distorts measurement | Users overshoot to hit a target | Bound the test range, minimize scoring competition, A/B feature distributions in Phase 5 |

## Additional risks worth tracking

| Risk | Problem | Mitigation |
|---|---|---|
| Threshold overfitting | Provisional cutoffs tuned on a tiny sample look accurate and generalize badly | Derive bands from the normative distribution and measurement error, not from separating the first few cases; keep `algorithmVersion` on every result |
| Result over-reading | Users read "의심" as a diagnosis regardless of the wording | Fixed approved copy set (`docs/00-product.md`), always paired with a next step; test the copy with real users before the pilot |
| Quality gate too strict | Too many `INCONCLUSIVE` results make the app unusable | Track the inconclusive and retest rates as first-class metrics from Phase 2 onward |
| Quality gate too lenient | Bad frames enter features and inflate abnormality | Per-reason drop counts on every session; review the distribution, not just the mean |
| Reproducibility drift | A library or model update silently changes the numbers | Golden-video regression; version stamping on every stored result |
| Consent and data handling | Research video is personal data | Off by default, explicit consent record with text version, in-app deletion, no identifiers in the app DB (`docs/04-data-model.md`) |

## Not covered here

Medical device regulation and approval are explicitly out of scope for this specification. That does not
mean they are irrelevant — it means they are a separate track that must be decided before anything is
distributed to patients outside a research protocol.
