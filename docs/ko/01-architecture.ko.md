# 01 — 아키텍처

> 사람 확인용 한국어 번역본입니다. 기준은 영문 `docs/01-architecture.md`입니다.

## 스택 결정과 근거

| 영역 | 선택 | 이유 |
|---|---|---|
| 앱 | Kotlin + Jetpack Compose | Android가 Kotlin-first를 권장하며, 카메라·비동기·커스텀 오버레이 렌더링과 잘 맞음 [T1][T4] |
| 카메라 | CameraX `Preview` + `ImageAnalysis` | 기기별 회전·해상도 차이를 줄이고 분석 프레임을 ML 파이프라인에 공급하기 쉬움 [T2] |
| 얼굴 추적 | MediaPipe Tasks Vision — Face Landmarker | 단일 카메라에서 478개 3D 추정 랜드마크, 52개 blendshape, 얼굴 변환행렬, `LIVE_STREAM` 지원 [T3] |
| 실시간 UI | Compose `Canvas` 오버레이 | 랜드마크·삼각 메시·궤적을 미리보기 위에 직접 렌더링. 별도 엔진 불필요 |
| 앱 구조 | MVVM + UDF + Repository | 상태와 이벤트를 분리해 카메라·검사·결과 화면 테스트가 쉬움 [T4] |
| 로컬 저장 | Room + DataStore | 세션·특징은 Room, 설정·알고리즘 버전 고정은 DataStore |
| 서버 (선택, 추후) | Java 21 + Spring Boot 4.1.x | 기존 Java/Spring 역량 활용. Boot 4.1은 Java 17+ 필요 [T5] |
| 서버 저장소 | PostgreSQL + S3 호환 오브젝트 스토리지 | 구조화 결과와 선택적 연구 영상 분리 |
| 연구 분석 | Python + OpenCV + NumPy/Pandas/SciPy/scikit-learn | 오프라인 특징 검증·통계·모델 실험 |

**왜 Flutter·React Native·Unity가 아니라 Android 네이티브인가:** 어려운 부분이 실시간 카메라 좌표 변환,
프레임 처리, 오버레이 정합입니다. 브리지 계층은 지연과 함께 좌표 버그 한 무리를 더합니다. 여기서 필요한
게임 요소는 Compose 애니메이션과 `Canvas`로 충분합니다.

**왜 게임 엔진을 쓰지 않는가:** Compose Canvas로 MVP 미니게임을 모두 커버합니다. 이후 정말 복잡한 2D/3D
플레이가 필요해질 때만 Godot(MIT)를 별도 모듈로 재검토합니다 [A8].

## 처리 파이프라인

```
CameraX 프레임  →  MediaPipe 478 랜드마크  →  품질 게이트 (머리·시선·조명)
                                                    ↓ GOOD만
             좌표 정규화 (머리 강체 운동 제거, 얼굴 크기로 스케일 보정)
                                                    ↓
             특징 추출 (개구 · 편위 · 속도 · 부드러움 · 반복성)
                                                    ↓
             선별 엔진  +  증상 게이트  →  4상태 중 하나
                                                    ↓
             Room (로컬)  →  명시적 동의 시 선택적 서버 동기화
```

## 모듈

| 모듈 | 담당 | Android 의존? |
|---|---|---|
| `feature/onboarding` | 목적, 수행 동작, 중단 조건, 동의 | 예 |
| `feature/questionnaire` | 증상 문항, 통증 부위 선택, 동작 후 익숙한 통증 질문 | 예 |
| `feature/capture` | 보정 화면, 중립 유지, 개폐 5회, 최대 편안 개구 | 예 |
| `feature/game` | 동작을 유도하는 미니게임 오버레이. 순수 표현 계층 | 예 |
| `feature/result` | 4상태 결과, 주요 측정값, 재검사 안내 | 예 |
| `feature/devtools` | 전체 메시 오버레이, 머리 자세 축, FPS/누락 카운터, 특징 JSON/CSV 덤프 | 예 |
| `core/camera` | CameraX 수명주기, `ImageAnalysis`, 오버레이 좌표 변환, 프레임별 휘도 | 예 |
| `core/landmark` | Face Landmarker 래퍼, 모델 파일 고정, 랜드마크 인덱스 상수 | 예 |
| **`core/quality`** | **품질 상태 머신, 임계값, 시선·머리 자세 검사** | **아니오** |
| **`core/kinematics`** | **신호 구성, 사이클 분리, 모든 특징 계산** | **아니오** |
| **`core/screening`** | **증상 게이트, 임계값, 4상태 판정** | **아니오** |
| `core/data` | Room 엔티티/DAO, DataStore, 내보내기, 버전 스탬핑 | 예 |
| `core/designsystem` | 디자인 토큰, 테마, 공통 Composable, 임상↔게임 스킨 전환 | 예 |
| **`tools/replay`** | **CLI: 랜드마크 스트림 또는 영상 → 특징 JSON. 동일한 순수 모듈을 통과** | **아니오** |

### 레이어 규칙

1. `core/quality`, `core/kinematics`, `core/screening`, `tools/replay`는 **순수 JVM 모듈**로 컴파일되어야
   합니다. `android.*` 없음, MediaPipe 타입 없음. `List<FrameSample>`(평범한 데이터 클래스)을 받아
   품질 상태·특징·판정 객체를 반환합니다.
   Gradle 플러그인 타입으로 강제: `java-library` / `kotlin("jvm")`, `com.android.library` 아님.

   품질 게이트가 필요로 하는 Android 성격의 입력은 프레임 휘도 하나뿐입니다. `core/camera`가 프레임마다
   휘도 스칼라 하나로 줄여서 넘깁니다. 게이트가 쓰는 나머지(랜드마크, 머리 자세, 신뢰도, 얼굴 크기)는
   이미 전부 숫자입니다. 게이트를 순수하게 유지해야 저장된 픽스처를 **다른 임계값으로 오프라인 재채점**할
   수 있습니다. 그게 안 되면 `maxBadFrameRatio`와 `peakWindowMs`를 실측 데이터로 조정할 방법이 없습니다
   (`docs/ko/03-features-screening.ko.md`).
2. `feature/*`는 `core/*`에 의존. `core/*`는 절대 `feature/*`에 의존하지 않음.
3. `core/landmark`가 MediaPipe 랜드마크 인덱스를 아는 **유일한** 모듈입니다. 하류는 전부 이름 있는 점
   (`chinTip`, `upperLipInner`, …)으로만 다룹니다.
4. UI는 특징을 계산하지 않습니다. Composable이 숫자가 필요하면 `core/kinematics`에서 받은 ViewModel을 통합니다.

규칙 1이 `docs/ko/07-testing.ko.md`의 골든 영상 회귀 테스트를 가능하게 하고, `tools/replay`가 그것을 실제로
돌리는 곳입니다. 기기에서 도는 것과 **같은 순수 모듈**을 노트북에서 CLI로 돌릴 수 있으므로, "같은 녹화본 →
같은 숫자"가 말이 아니라 실행 가능한 명령이 됩니다. 이 프로젝트에서 가장 중요한 구조적 결정이므로,
편의를 이유로 완화하지 마세요.

## 선택적 서버 (Phase 1~5에는 없음)

로컬 우선. 앱은 오프라인에서 완전히 동작합니다. 서버는 연구 집계 목적으로만 존재합니다:

- `POST /sessions` — 구조화된 세션 요약 + 특징 벡터 (영상 없음)
- `POST /sessions/{id}/video` — 연구 동의가 기록된 경우에만, 오브젝트 스토리지로
- 인증: 등록 시 발급하는 가명 참가자 토큰. 앱 DB에 개인 식별자 없음

Phase 6 계획 전에는 만들지 마세요. `docs/ko/06-roadmap.ko.md` 참조.

## 빌드 구성 (Phase 0에서 정하고 고정)

- `minSdk` 26 — MediaPipe Tasks Vision은 24+ 필요. 26이면 구형 카메라 스택 문제를 피할 수 있음.
- `compileSdk` / `targetSdk` — 스캐폴딩 시점의 최신 안정판 (≥ 36). 실제 값을 여기 기록할 것.
- JDK toolchain 17, Kotlin 2.x + Compose Compiler Gradle 플러그인.
- Gradle 버전 카탈로그(`gradle/libs.versions.toml`) — 모든 버전을 한 파일에, **정확히 고정, `+` 금지**.
- MediaPipe `face_landmarker.task` 모델 파일을 저장소에 고정(또는 체크섬 다운로드)하고 그 버전을
  `modelVersion`에 기록. Preview API 위험은 `docs/ko/08-risks.ko.md` 참조.

## 미결정 사항 — Phase 0 전에 확정 필요

| 결정 | 제안 기본값 | 비고 |
|---|---|---|
| Application id | `com.mtmdscreen.app` | 임시값. 실제 제품·조직명 필요 |
| 앱 표시명 | MTMD-Screen | 한국어 표시명 필요 |
| 기본 문자열 로케일 | `values/` = 한국어, `values-en/` 추후 추가 | 1차 시장이 한국. 바뀌면 영어 기본으로 전환 |
| 최소 기기 목표 | 중급 Android, 분석 ≥15 FPS | `docs/ko/07-testing.ko.md`의 기기 매트릭스를 결정 |
| 모델 파일 버전 관리 | `face_landmarker.task`를 저장소에 직접 커밋 | 수 MB짜리라 Git LFS로 갈지 체크섬 다운로드로 갈지 Phase 0에서 결정 |
