# 01 — 아키텍처

> 사람 확인용 한국어 번역본입니다. 기준은 영문 `docs/01-architecture.md`입니다.

## 플랫폼 결정 — 웹앱 (2026-08-18 수정)

원본 명세는 Android 네이티브를 전제했습니다. 사용자가 이를 **웹앱**으로 수정했고, 네이티브 Android/iOS
앱은 **보류하고 추후 별도 논의**합니다. 수정 근거:

- **MediaPipe Tasks Vision에 공식 Web API가 있습니다.** Android 태스크와 동일한 478 랜드마크, 52개
  blendshape, 얼굴 변환행렬을 제공합니다 [T3]. 핵심 측정 능력이 그대로 이전됩니다.
- 코드베이스 하나로 Android와 iPhone 모두 브라우저를 통해 도달합니다 — 스토어 설치가 없어 선별·연구
  참가자 모집에 유리합니다.
- 네이티브를 택했던 무거운 우려(브리지 지연, 좌표 버그)는 *크로스플랫폼 앱 프레임워크*에 해당하는
  것이었지 브라우저에는 해당하지 않습니다: 웹에는 브리지가 없습니다 — 카메라, 추론, 캔버스가 모두
  하나의 JS 런타임에 있습니다.

정직한 비용은 `docs/ko/08-risks.ko.md`에서 추적합니다: 브라우저 성능 편차(특히 iOS Safari), CameraX보다
거친 카메라 제어, 브라우저의 저장소 회수 가능성, 백그라운드 탭 스로틀링.

## 스택 결정과 근거

| 영역 | 선택 | 이유 |
|---|---|---|
| 언어 | TypeScript, `strict` | UI·코어 알고리즘·replay CLI가 한 언어. 순수 코어는 DOM 없이 타입 검사됨 |
| UI | React 18 + Vite | 위저드형 흐름 + 캔버스 오버레이. 단방향 데이터 흐름이 상태 머신형 화면과 맞음. Vite는 빠른 개발 + 카메라용 HTTPS 개발 서버 |
| 얼굴 추적 | MediaPipe Tasks Vision Web — Face Landmarker | 네이티브와 동일한 478 랜드마크 / blendshape / 변환행렬. WASM 런타임, GPU 또는 CPU delegate [T3] |
| 카메라 | `getUserMedia` + `<video>` + `requestVideoFrameCallback` | 표준, 권한 게이트, 실제 타임스탬프의 프레임별 콜백 [T2] |
| 실시간 오버레이 | 비디오 위에 얹은 `<canvas>` | 랜드마크·메시·궤적을 직접 렌더링. 엔진 불필요 |
| 상태 | React `useReducer` + context | 앱이 선형 검사 흐름이라 스토어 라이브러리는 아직 불필요 |
| 로컬 저장 | IndexedDB(`idb`), 설정은 `localStorage` | 세션·특징을 구조화, 로컬 우선 |
| 테스트 | Vitest (코어는 Node 환경) + 픽스처 | 순수 코어가 브라우저 없이 돌아감 — 그게 핵심 |
| 서버 (선택, 추후) | Java 21 + Spring Boot 4.1.x | 명세 그대로. 기존 Java/Spring 역량 활용 [T5] |
| 연구 분석 | Python + NumPy/Pandas/SciPy/scikit-learn | 명세 그대로 |

**게임 엔진 없음.** 이전과 같이 Canvas로 MVP 미니게임을 커버합니다 [A8].

## 처리 파이프라인

```
getUserMedia 프레임  →  MediaPipe 478 랜드마크 (WASM)  →  품질 게이트 (머리/시선/조명/추적)
                                                              ↓ GOOD만
                 좌표 정규화 (머리 강체 운동 제거, 세션 스케일 기준값)
                                                              ↓
                 특징 추출 (개구 · 편위 · 속도 · 부드러움 · 반복성)
                                                              ↓
                 선별 엔진  +  증상 게이트  →  4상태 중 하나 (+ INCONCLUSIVE)
                                                              ↓
                 IndexedDB (로컬)  →  명시적 동의 시 선택적 서버 동기화
```

## 모듈

| 모듈 | 담당 | 브라우저 의존? |
|---|---|---|
| `src/features/onboarding` | 목적, 수행 동작, 중단 조건, 동의 | 예 |
| `src/features/questionnaire` | 증상 문항, 통증 부위 선택, 안전 스크리닝, 동작 후 익숙한 통증 질문 | 예 |
| `src/features/capture` | 보정, 중립 유지, 개폐 5회, 최대 편안 개구 | 예 |
| `src/features/game` | 동작을 유도하는 미니게임 오버레이. 순수 표현 계층 | 예 |
| `src/features/result` | 4상태 결과, 주요 측정값, 신뢰도 안내, 재검사 안내 | 예 |
| `src/features/devtools` | 전체 메시 오버레이, 머리 자세 축, FPS/누락 카운터, 특징 JSON/CSV 덤프 | 예 |
| `src/platform/camera` | getUserMedia 수명주기, 프레임 루프, 실제 타임스탬프, 휘도 스칼라 | 예 |
| `src/platform/landmarker` | Face Landmarker 래퍼, 모델 파일 고정 + 체크섬, 설정 일원화 | 예 |
| `src/platform/storage` | IndexedDB 스키마, 내보내기, 버전 스탬핑 | 예 |
| **`src/core/types`** | **FrameSample 등 공용 데이터 타입, 랜드마크 인덱스 상수** | **아니오** |
| **`src/core/quality`** | **품질 상태 머신, 임계값, 시선·머리 자세 검사** | **아니오** |
| **`src/core/kinematics`** | **신호 구성, 사이클 분리, 모든 특징 계산** | **아니오** |
| **`src/core/screening`** | **증상 게이트, 임계값, 4상태 판정** | **아니오** |
| `src/strings` | 모든 사용자 노출 한국어 문구 (`result_*`는 한 세트로 검토) | 아니오 |
| `tools/replay` | Node CLI: 랜드마크 스트림·픽스처 → 특징 JSON. 동일한 core 통과 | 아니오 (Node) |

### 레이어 규칙

1. `src/core/**`는 **순수 TypeScript**여야 합니다: DOM 없음, 브라우저 API 없음, `@mediapipe` import 없음,
   측정 경로에 `Date.now()`/`Math.random()` 없음. 세 겹으로 강제합니다:
   - `tsconfig.core.json`이 `src/core`를 `lib: ["ES2022"]`(DOM lib 없음)로 컴파일 — `npm run check:core`;
   - ESLint `no-restricted-imports`가 `src/core` 안에서 `@mediapipe/*`와 `src/platform/*`을 금지;
   - 코어 테스트는 Vitest의 Node 환경에서 실행.
   품질 게이트가 필요로 하는 브라우저 성격의 입력은 프레임 휘도 하나뿐 — `src/platform/camera`가
   프레임마다 스칼라 하나로 줄여 넘깁니다. 게이트를 순수하게 유지해야 저장된 픽스처를 **다른 임계값으로
   재채점**할 수 있습니다 (`docs/ko/03-features-screening.ko.md`).
2. `features → platform → core`, `features → core`. `core`는 위 계층을 절대 import하지 않습니다.
3. `src/core/types`가 MediaPipe 랜드마크 인덱스가 등장하는 **유일한** 곳입니다. 하류는 전부 이름 있는 점
   (`chinTip`, `upperLipInner`, …)으로 다룹니다. (`platform/landmarker`의 래퍼가 그 상수로 MediaPipe
   출력을 `FrameSample`로 변환합니다.)
4. UI는 특징을 계산하지 않습니다. 컴포넌트가 숫자가 필요하면 `core`가 만든 상태에서 받습니다.

규칙 1이 `docs/ko/07-testing.ko.md`의 골든 픽스처 회귀 테스트를 가능하게 하고, `tools/replay`가 그것을
실행하는 곳입니다. 브라우저에서 도는 것과 **같은 순수 모듈**이 CLI에서도 돌므로, "같은 녹화본 → 같은
숫자"가 실행 가능한 명령이 됩니다. 완화하지 마세요.

## 선택적 서버 (Phase 1~5에는 없음)

로컬 우선. 첫 로드 이후 앱은 오프라인에서 완전히 동작합니다. 서버는 연구 집계 목적으로만 존재하며
원본 명세 그대로입니다(`POST /sessions`, 동의 게이트 영상 업로드, 가명 참가자 토큰).
Phase 6 계획 전에는 만들지 마세요.

## 빌드 구성 (Phase 0에서 정하고 고정)

- Node LTS, npm `save-exact=true` — 모든 의존성을 정확한 버전으로 고정.
- TypeScript `strict: true`. 코어의 DOM 제외 컴파일용 `tsconfig.core.json`.
- Vite 개발 서버는 HTTPS 또는 localhost (getUserMedia는 보안 컨텍스트 필요).
- MediaPipe: `@mediapipe/tasks-vision` 정확히 고정. `face_landmarker.task` 모델 파일을 저장소에 커밋하고
  SHA-256을 `src/platform/landmarker`에 기록해 `modelVersion`으로 노출.
- 브라우저 지원 기준선: Android 최신 Chrome/Edge, **iOS Safari 16.4+** (WASM SIMD), 개발은 데스크톱
  Chrome. 브라우저별 실측 결과는 `docs/ko/07-testing.ko.md`에 기록.

## 미결정 사항 — Phase 0에서 확정 (2026-08-18, 별도 표기 제외)

| 결정 | 채택 | 비고 |
|---|---|---|
| 패키지명 | `mtmd-screen` | 작업용 이름. 최종 제품명으로 출시 전 변경 가능 |
| 앱 표시명 | MTMD-Screen | 한국어 표시명은 아직 필요 — **미정**, 사용자 결정 사항 |
| 기본 로케일 | 한국어만 (`src/strings/ko.ts`), 영어는 추후 | 1차 시장이 한국 |
| 최소 성능 목표 | 중급 폰 브라우저, 분석 ≥15 FPS | `docs/ko/07-testing.ko.md`의 브라우저 매트릭스를 결정 |
| 모델 파일 버전 관리 | `face_landmarker.task`(~4 MB)를 저장소에 직접 커밋 | Phase 1에서 SHA-256 고정과 함께 반영 |
| 호스팅 | **미정** — 정적 호스팅으로 충분 (MVP에 서버 없음) | 카메라 때문에 HTTPS 필수. 파일럿 전 결정 |
