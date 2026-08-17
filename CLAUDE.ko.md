# MTMD-Screen — 근육성 TMD 위험 선별 (웹 MVP)

> 이 파일은 **사람이 확인하기 위한 한국어 번역본**입니다. Claude는 `CLAUDE.md`(영문)를 읽습니다.
> 내용이 다를 경우 **영문이 기준**입니다.

**증상 문진**과 **카메라 기반 하악 운동 분석**을 결합해 근육성 TMD와 관련된 통증 패턴을 선별하는 웹 앱.
**진단 기기가 아니라 위험 선별·연구 데이터 수집 도구**입니다.

모바일·데스크톱 브라우저에서 동작합니다. **네이티브 Android/iOS 앱은 보류 — 추후 별도 논의**
(플랫폼 결정 2026-08-18 수정, `docs/ko/01-architecture.ko.md` 참조).

요구사항 원본: `근육성_TMD_위험선별_MVP_개발명세서.docx` (텍스트 추출본: `docs/source/original-spec.ko.md`).
명세는 Android 네이티브를 전제했으나, 임상 내용은 유효하고 플랫폼 선택만 수정되었습니다.

## 무엇보다 우선하는 4가지 규칙

1. **진단을 주장하지 않는다.** UI 문구·로그·내보내기 어디에서도 질환이 확진되었다고 표현하지 않는다.
   허용/금지 문구는 `docs/ko/00-product.ko.md` 참조.
2. **증상 게이트는 필수다.** "의심" 결과는 문진을 통과했을 때만 나온다.
   카메라 특징만으로는 절대 양성이 될 수 없고, "기능 이상 동반" 정보만 추가한다.
3. **품질 게이트가 데이터보다 앞선다.** 품질 상태가 `GOOD`인 동안의 프레임만 특징 계산에 쓴다.
   불량 프레임은 **제외하고 개수를 기록**하며, 보간하거나 조용히 버리지 않는다.
4. **원본 영상은 기본적으로 저장하지 않는다.** 녹화는 명시적 연구 동의가 있을 때만 하고, 동의 기록과 함께
   저장하며 앱 안에서 삭제할 수 있어야 한다. 기본값은 `docs/ko/04-data-model.ko.md` 참조.

## 기술 스택 (확정 — 바꾸려면 `docs/ko/01-architecture.ko.md`를 먼저 수정)

TypeScript (strict) · React · Vite · MediaPipe Tasks Vision **Web** (Face Landmarker) ·
getUserMedia + Canvas 오버레이 · IndexedDB (idb) · Vitest
이후 선택: Java 21 + Spring Boot · PostgreSQL. 게임 엔진 미사용 — Canvas만 사용.

## 모듈 구조

```
src/
  core/      types · quality · kinematics · screening   ← 순수 TS, 레이어 규칙 참조
  platform/  camera · landmarker · storage · luminance   ← 브라우저 API는 여기에만
  features/  onboarding · questionnaire · capture · game · result · devtools
  strings/   ko.ts — 모든 사용자 노출 문구
tools/replay/  Node CLI: 랜드마크 스트림 → 특징 JSON. 동일한 core 모듈 사용
```

**레이어 규칙 (타협 불가):** `src/core/**`는 **순수 TypeScript — DOM 없음, 브라우저 API 없음,
`@mediapipe` import 없음.** DOM 제외 tsconfig(`tsconfig.core.json`, `lib: ["ES2022"]`)로 컴파일되어
`document`/`window` 참조가 빌드 오류가 되고, Vitest는 Node 환경에서 테스트합니다. 이것이 알고리즘을
브라우저 밖에서 재현 가능하게 만듭니다. 브라우저 종속 코드는 전부 `src/platform/`에 둡니다.

의존 방향: `features → platform → core`, `features → core`. `core`는 위 계층을 절대 import하지 않는다.

## 명령어

`npm run dev` · `npm test` (Vitest) · `npm run build` (tsc + vite build) ·
`npm run check:core` (src/core의 DOM 제외 컴파일) · `npm run replay -- <픽스처>` (오프라인 재분석)

## 컨벤션

- 코드, 식별자, 주석, 문서 파일명: **영어**. 커밋 메시지: **한국어**.
- 사용자 노출 문구: **한국어**, 전부 `src/strings/ko.ts`에. 컴포넌트에 문자열을 직접 박지 않는다.
- 저장되는 모든 결과에 포함: `algorithmVersion`, `modelVersion`, `deviceInfo`, `medianFps`, `qualityScore`.
- 잠정 임계값 상수는 한 곳에 모으고 `// PROVISIONAL` 주석과 보정 근거를 함께 남긴다.
- 의존성 버전은 정확히 고정(`save-exact`). MediaPipe 모델 파일은 버전 고정 + 체크섬.

## 어디를 봐야 하나

| 필요한 것 | 읽을 문서 |
|---|---|
| 제품 범위, 4상태 출력, 결과 문구 규칙, 중단 조건 | `docs/ko/00-product.ko.md` |
| 스택 선정 근거, 모듈, 레이어 경계, 미결정 사항 | `docs/ko/01-architecture.ko.md` |
| 카메라↔MediaPipe 연결, 좌표 변환, 랜드마크 인덱스, 품질 상태 | `docs/ko/02-vision-pipeline.ko.md` |
| 특징 계산식, 사이클 분리, 증상 게이트, 4상태 규칙 | `docs/ko/03-features-screening.ko.md` |
| IndexedDB 엔티티, FeatureVector 스키마, 내보내기, 프라이버시 기본값 | `docs/ko/04-data-model.ko.md` |
| 화면 흐름, 검사 프로토콜 타이밍, 미니게임, 에셋·라이선스 | `docs/ko/05-ux-assets.ko.md` |
| 다음에 만들 것, Phase별 통과 조건, 진행 상태 | `docs/ko/06-roadmap.ko.md` |
| 테스트 전략, 골든 픽스처 회귀, 브라우저 매트릭스 | `docs/ko/07-testing.ko.md` |
| 알려진 위험과 대응 | `docs/ko/08-risks.ko.md` |
| 임상·기술 문헌과 근거의 한계 | `docs/ko/09-references.ko.md` |

## 하네스 유지관리

이 파일이 곧 하네스이며, 앱을 만들어 가면서 계속 바뀌는 것을 전제로 합니다.

- 약 120줄 이하로 유지한다. 어떤 절이 길어지면 상세 내용은 `docs/`로 옮기고 여기엔 한 줄만 남긴다.
- 더 이상 사실이 아닌 규칙은 지운다. 낡은 하네스는 없는 것만 못하다.
- 영문이 기준이다. 한국어 미러(`CLAUDE.ko.md`, `docs/ko/*.ko.md`)는 사람 확인용이며 **Phase가 끝날 때
  한 번에 일괄 동기화**한다. 매 수정마다 맞추지 않으므로 Phase 진행 중에는 뒤처져 있을 수 있다.
- `docs/ko/06-roadmap.ko.md`의 Phase를 닫는다는 것은: 그 표의 상태를 갱신하고, **그리고** 영문과 모든
  한국어 미러를 대조해 맞추는 것까지다. 다음 세션이 진행 상황을 아는 유일한 근거다.
