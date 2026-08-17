# 04 — 데이터 모델, 저장, 프라이버시

> 사람 확인용 한국어 번역본입니다. 기준은 영문 `docs/04-data-model.md`입니다.

## 저장 정책

| 데이터군 | 저장 항목 | 기본 정책 |
|---|---|---|
| 문진 | 통증 위치, 사용에 따른 변화, 익숙한 통증, 잠김 | 구조화 값, 로컬 |
| 품질 | 조명, 머리 자세, 시선 상태, 얼굴 크기, FPS | 세션 요약, 로컬 |
| 랜드마크 | 선택된 기준점 또는 전체 478점 | **기본은 특징값만** — 원시 랜드마크는 개발 모드 옵션 |
| 운동 특징 | 개구비, 편위, 속도, 부드러움, 반복성 | 세션별 `FeatureVector`, 로컬 |
| 원본 영상 | 검사 동영상 | **미저장.** 명시적 연구 동의가 있을 때만 |

로컬 우선: 사용자가 연구 참여에 동의하지 않는 한 어떤 것도 기기를 떠나지 않습니다.

## IndexedDB 엔티티 (최종 스키마가 아니라 형태)

```
Session
  id, startedAt, completedAt, algorithmVersion, modelVersion,
  appVersion, deviceInfo (user agent·화면·브라우저), resultState, consentResearch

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
  <모든 CycleFeature 필드의 중앙값과 산포>, featureScore, motionAbnormal

MaxOpeningTrial
  sessionId, openingRatioLip, openingRatioChin, terminalDeflection,
  familiarPainReported {YES | NO | UNKNOWN}, painSite, valid, notCompletedReason
```

`familiarPainReported`가 **3값인 것은 의도적입니다.** 중단되거나 건너뛴 시도는 `UNKNOWN`을 만들고,
`docs/ko/03-features-screening.ko.md`가 이를 음성이 아니라 `INCONCLUSIVE`로 바꿉니다. 여기서 boolean을
쓰면 저장 계층에서 그 구분이 조용히 사라집니다 — "단순화"하지 마세요.

결과를 만들 수 있는 모든 행에 버전 스탬프가 붙습니다. 과거 세션을 제자리에서 재채점하지 말고, 원본을 참조하는
새 파생 레코드를 쓰세요.

## 내보내기

`src/features/devtools`와 연구 경로가 같은 구조를 씁니다:

- **JSON** — 세션당 객체 하나: 세션 메타, 품질 요약, 문진, 사이클, 특징 벡터, 결과.
  이것이 골든 영상 회귀 테스트의 픽스처 형식입니다(`docs/ko/07-testing.ko.md`).
- **CSV** — 사이클당 한 행 + 세션당 한 행. Python 분석 경로용.

규칙: 필드명은 `camelCase`이고 안정적으로 유지. 숫자는 고정 소수 자릿수의 일반 십진수(로케일 포맷 금지).
타임스탬프는 ISO-8601 UTC. 스키마 버전 필드를 두고 변경 시마다 올립니다.

## 프라이버시 기본값

- 영상은 기본 꺼짐. 동의 시: 별도로 녹화하고, 동의 시각과 동의 문구 버전을 함께 기록하며, 앱 안에서 삭제할 수
  있게 합니다.
- 이름, 전화번호, 이메일, 주민등록번호 없음. 연구 참가자는 앱 외부에서 발급한 가명 토큰을 씁니다.
- 랜드마크 좌표 덤프는 디버그 빌드 기능이지 릴리스 기능이 아닙니다.
- 개인 식별 가능한 어떤 것도 로그에 넣지 않습니다. 세션 id만 로깅하고 원시 프레임은 절대 금지.
- 세션을 삭제하면 그 특징, 품질 요약, 영상(있다면)까지 함께 삭제 — 테스트로 검증하세요.

`.claude/settings.json`이 `data/sessions/`와 `data/video/` 하위 읽기를 차단하므로, 실제 촬영 데이터가
실수로 모델 컨텍스트에 들어가지 않습니다. 로컬 테스트 촬영본은 그 경로 아래에 두세요.

## 버전 스탬핑

독립적인 네 가지 버전을 모든 세션에 기록합니다:

| 필드 | 언제 바뀌는가 |
|---|---|
| `algorithmVersion` | 특징 계산식, 임계값, 판정 규칙이 바뀔 때 |
| `modelVersion` | MediaPipe `.task` 모델 파일이나 Tasks Vision 라이브러리 버전이 바뀔 때 |
| `appVersion` | 일반 릴리스 버저닝 |
| `schemaVersion` | 내보내기/DB 형태가 바뀔 때 |

`modelVersion`을 올리면 릴리스 전에 골든 영상 회귀 스위트를 반드시 다시 돌려야 합니다. 코드 변경 없이도
모델 업데이트만으로 앱 아래의 랜드마크 거동이 달라질 수 있기 때문입니다.
