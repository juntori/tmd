# 03 — 특징과 선별 로직

> 사람 확인용 한국어 번역본입니다. 기준은 영문 `docs/03-features-screening.md`입니다.

이 내용은 전부 `src/core/kinematics`(특징)와 `src/core/screening`(판정)에 있으며, 둘 다 브라우저
의존성이 없는 순수 TypeScript입니다(`docs/ko/01-architecture.ko.md` → 레이어 규칙 1).

## 신호

정규화·머리 운동 제거·스무딩을 거친 스트림에서:

- `opening[t]` — 개구비 (아래 참조). 사이클 분리에 쓰는 주 1차원 신호
- `chin[t] = (x, y)` — 머리 고정 해부학 기준계의 턱 점. `x`가 좌우 축
- `t[]` — 실제 프레임 타임스탬프(ms). 프레임 콜백에서 받은 값이며 가정값이 아님

## 사이클 분리

개폐 5회를 자동으로 나눠야 합니다.

1. 중립 유지 구간을 기준선으로: `opening_baseline` = 중립 2~3초 동안 개구값의 중앙값.
2. `opening[t]`에서 `baseline + minExcursion` 이상이고 최소 간격 이상 떨어진 피크를 찾음.
3. 각 피크에서 바깥쪽으로 이동해 양옆 최소점을 찾음 → 한 사이클 = `(start, peak, end)`.
4. `minCycleMs`보다 짧거나, 피크 진폭이 `minExcursion` 미만이거나, 품질이 미달이면 그 사이클을 버림.
   품질 미달이란 **비-`GOOD` 프레임이 `maxBadFrameRatio`를 넘거나, 피크 구간(최대점 좌우 `peakWindowMs`)
   안에 비-`GOOD` 프레임이 하나라도 있는 경우**입니다. 피크에서 떨어진 곳의 깜빡임은 허용하되,
   측정이 실제로 중요한 구간의 결손은 허용하지 않습니다.
5. 5개 중 **유효 사이클 3개 이상**이어야 세션 특징 벡터를 만듦. 미만이면 `INCONCLUSIVE`.

위 상수는 전부 하나의 `SegmentationConfig`에 각각 `// PROVISIONAL`로 둡니다. `maxBadFrameRatio`와
`peakWindowMs`는 데이터 순도와 미분류율을 직접 맞바꾸는 값이므로, 한 쌍으로 조정하고 두 숫자를 항상 같이
봐야 합니다. 한쪽만 보면 안 됩니다. 사이클별 검출 경계와 불량 프레임 비율을 로그로 남겨 개발 오버레이에서
보이고 사람이 재검토할 수 있게 합니다.

## 특징 정의

사이클별로 계산한 뒤 세션 단위로 집계(유효 사이클 간 중앙값 + 산포).

| 특징 | 정의 | MVP 용도 |
|---|---|---|
| `openingRatioLip` | ‖`upperLipInner` − `lowerLipInner`‖ ÷ 세션 스케일 기준값 | 개구량. 단순하지만 입술만 벌려도 값이 오름 |
| `openingRatioChin` | 중립 위치 대비 `chinTip`의 수직 변위 ÷ 세션 스케일 기준값 | 실제 하악 운동에 더 가깝지만 연부조직 피부 이동이 섞임 |
| `maxLateralDeviation` | 사이클 동안 ｜`chin.x` − 정중선｜의 최댓값 | 동적 비대칭 |
| `terminalDeflection` | 최대 개구 시점의 `chin.x` − 정중선 | 한쪽 기능 제한 |
| `pathCurvature` | 개구 궤적이 양 끝점을 잇는 직선에서 벗어난 정도 (평균 또는 최대 수직거리 ÷ 경로 길이) | deviation / deflection 정량화 |
| `pathSeparation` | 같은 사이클의 열 때 경로와 닫을 때 경로 사이 평균 거리 | 협응 이상 |
| `velocity` | 개구·폐구 소요시간, d`opening`/dt의 최고·평균값 | 근육성 TMD 문헌의 보조 특징 [M2] |
| `smoothness` | 사이클의 normalized jerk (또는 적합 곡선 대비 잔차) | 끊김, 불규칙성 |
| `repeatability` | 유효 사이클들의 시간 정규화 궤적 간 평균 쌍거리 | 노력·운동 제어 일관성 |
| `staticChinOffset` | 중립 유지 중 `chin.x` − 정중선 | 배경 정보 전용 |

**두 개구 지표에 대해:** 이 둘은 서로 다른 것을 측정합니다 — 하악을 거의 안 움직여도 입술은 벌어질 수 있고,
턱끝은 뼈 위의 연부조직입니다. 스마트폰 영상에서 어느 쪽이 더 재현성이 좋은지는 미리 알 수 없으므로,
**두 값을 모두 계산해 매 세션 저장**하고 주 지표는 지금 추측하지 않고 Phase 3의 실측 재현성으로 정합니다.
그때까지 사이클 분리에 쓰는 1차원 신호 `opening[t]`는 `openingRatioLip`입니다 — 진폭이 크고 깨끗해
피크 검출에 유리합니다. Phase 3에서 결정이 나면 이 파일에 기록하세요.

중요한 점:

- 모든 거리는 **이미 스케일 정규화**되어 있습니다(`docs/ko/02-vision-pipeline.ko.md` 5단계). 픽셀 단위 특징도,
  밀리미터 단위 특징도 없습니다.
- 속도는 실제 타임스탬프를 씁니다. `docs/ko/02-vision-pipeline.ko.md` 1단계 참조.
- `staticChinOffset`은 근거가 아니라 맥락입니다. 안정 시 얼굴 비대칭은 흔하며 소견이 아닙니다.
- 좌우 특징의 부호 규약은 `docs/ko/02-vision-pipeline.ko.md`에 선언한 해부학 기준계와 일치해야 합니다.
  규약은 하나, 모든 곳에 동일하게.

## 증상 게이트

`symptomPositive`는 **세 조건이 모두** 참일 때만 true입니다:

1. 최근 턱 또는 관자 부위에 통증이 있었다.
2. 씹기, 입 벌리기, 이 악물기 등 턱 사용으로 통증이 변한다.
3. 최대 편안 개구 과정에서 교근·측두근 영역에 **익숙한** 통증이 재현된다.

3번은 동작 *이후*에, 방금 한 동작을 기준으로 묻습니다. 평소 느끼던 통증과 같은지, 어디였는지 둘 다 묻습니다.

> 정확한 문항 표현은 공식 DC/TMD 도구의 사용 조건과 검증된 한국어판을 확인한 뒤 확정해야 합니다.
> 임상 문항을 임의로 바꿔 쓰지 마세요. 최종 문구의 출처를 확정 시점에 이 파일에 기록하세요.

게이트에는 넣지 않지만 함께 수집할 것: 통증 부위 지도, 관절음, 잠김 병력. 파일럿에서 관절성 TMD와의 오분류를
분석하는 데 필요합니다(`docs/ko/08-risks.ko.md`).

### 3번 조건은 평가 불가일 수 있고, 평가 불가는 "거짓"이 아니다

3번 조건은 최대 개구 시도가 실제로 이루어져야 평가됩니다. 그런데 이를 막는 경로가 여럿 있습니다 —
사용자가 중단을 누름, 통증으로 중단, 검사 전 안전 경고를 받아들여 미진행, 시도가 품질 게이트 미달.

이 경우 3번은 **거짓이 아니라 미상(unknown)**입니다. 미상을 거짓으로 처리하면 `symptomPositive`가 false로
무너지고 이어서 `LOW_RISK`가 됩니다 — 턱 통증을 호소하며 아파서 검사를 중단한 사람에게 "낮은 위험"을
주게 됩니다. 운동 데이터 쪽에서 금지한 실수가 문진을 통해 그대로 되돌아오는 것입니다.

**규칙:** 3번 조건이 평가 불가이면 `INCONCLUSIVE`를 반환하고, 그때까지 *확인된* 문진 소견을 함께 보여줍니다.
예: "최근 통증 있음, 턱 사용에 따른 변화 있음. 다만 검사를 끝내지 못해 판정할 수 없습니다."
평가되지 않은 게이트에서 파생된 상태는 절대 보고하지 않습니다.

## 판정

```
symptom_evaluable = familiar_muscle_pain_on_opening is not UNKNOWN
symptom_positive  = recent_pain AND pain_modified_by_jaw_use AND familiar_muscle_pain_on_opening
motion_abnormal   = feature_score >= provisional_threshold

IF NOT quality_pass_session OR NOT symptom_evaluable:   INCONCLUSIVE
IF NOT symptom_positive AND NOT motion_abnormal:        LOW_RISK
IF NOT symptom_positive AND     motion_abnormal:        MOVEMENT_ASYMMETRY_ONLY
IF     symptom_positive AND NOT motion_abnormal:        MYOGENOUS_PAIN_PATTERN_SUSPECTED
IF     symptom_positive AND     motion_abnormal:        SUSPECTED_WITH_FUNCTIONAL_ABNORMALITY
```

`quality_pass_session` = 유효 사이클 3개 이상 **그리고** 유효한 최대 개구 시도 1회.

MVP의 `feature_score`는 단순하고 들여다볼 수 있는 조합입니다 — 잠정 정상 범위를 벗어난 특징의 개수를 세거나,
가중치를 전부 1로 둔 가중합. **학습된 모델로 시작하지 마세요.** 임상 라벨이 충분히 쌓일 때까지 규칙 기반을
유지하고, 그다음 해석 가능한 모델(로지스틱 회귀부터)을 규칙과 비교합니다 [M7].

## 임계값 정책

전용 광학장비 문헌의 cutoff를 스마트폰 앱에 그대로 옮기지 **마세요** [M2].

1. **잠정 단계.** 스마트폰으로 수집한 무증상 표본의 분포와, 이 프로젝트 자체의 반복 측정 오차로 범위를 만듭니다.
   측정 오차보다 큰 폭으로 그 범위를 벗어날 때 "이상"으로 봅니다.
2. **보정 단계.** 파일럿에서 임상 DC/TMD 결과와 비교해 재조정 (`docs/ko/06-roadmap.ko.md` Phase 6).
3. 모든 임계값 상수에 `// PROVISIONAL`과 유래한 표본, 날짜를 함께 남깁니다.
4. 임계값이 바뀌면 `algorithmVersion`을 올립니다. 과거 세션은 원래 버전 스탬프를 유지해 결과 비교 가능성을
   지키고, 재채점은 명시적으로 수행합니다.

## 데이터 부족

다음 중 하나라도 해당하면 `INCONCLUSIVE`를 반환합니다: 유효 사이클 3개 미만, 최대 개구 시도 실패,
누락률이 세션 한계 초과, **또는 3번 조건이 평가 불가**. 무엇이 잘못됐는지(조명, 머리 움직임, 얼굴 이탈,
검사 미완료)를 보여주고, 문진에서 확인된 내용은 계속 노출한 채 재검사를 제안합니다.

**절대** `LOW_RISK`로 떨어뜨리지 마세요. "측정하지 못했다"와 "측정했고 정상이었다"는 다른 결과이며,
운동 경로로든 문진 경로로든 절대 뭉뚱그리면 안 됩니다.

## 불변 조건 — 테스트로 단언할 것

- `symptomPositive == false`인 세션은 절대 `MYOGENOUS_PAIN_PATTERN_SUSPECTED`나
  `SUSPECTED_WITH_FUNCTIONAL_ABNORMALITY`가 될 수 없다.
- 3번 조건이 평가 불가이면 항상 `INCONCLUSIVE`이며 절대 `LOW_RISK`가 아니다 — 나머지 두 조건과 운동
  특징의 모든 조합에 대해 단언한다.
- 특징에 사용된 어떤 사이클에도 `GOOD`이 아닌 프레임이 포함되지 않는다.
- 같은 입력 프레임은 실행할 때마다 완전히 동일한 특징을 만든다 (`src/core/kinematics`에 `Date.now()`,
  객체 키 순회 순서 의존, 시드 없는 난수가 없다).
- 산출되는 모든 결과에 null이 아닌 `algorithmVersion`과 `modelVersion`이 있다.
