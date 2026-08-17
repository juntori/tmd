# Original Specification — text extract (Korean)

> Auto-extracted from `근육성_TMD_위험선별_MVP_개발명세서.docx` (MVP Spec v1.0, 2026-08-14).
> Tables are rendered as `[TABLE] … [/TABLE]` blocks with `|` separators. Figures are not included —
> open the .docx for the four diagrams. The .docx remains the source of truth.

```
근육성 TMD 위험 선별
MVP 개발 명세서
모바일 카메라 · 안면 랜드마크 · 시선 품질관리 · 게임형 검사 UX

[TABLE]
목표 근육성 TMD 위험 선별 | 플랫폼 Android Native | 핵심 입력 증상 + 움직임 | 출력 4상태 분류
[/TABLE]



[TABLE]
가장 중요한 전제 근육성 TMD의 DC/TMD 임상 진단 알고리즘 자체는 높은 정확도를 보이지만, 그 핵심은 “턱 움직임에 의해 변하는 통증”과 “최대 개구 또는 촉진으로 재현되는 익숙한 통증”이다. 카메라는 통증을 직접 볼 수 없으므로 MVP는 카메라 단독 진단이 아니라 증상 문진과 움직임 분석을 결합한 위험 선별 도구로 정의한다.[M1]
[/TABLE]



그림 1. MVP 사용자 검사 흐름
문서 범위
본 문서는 의료기기 규제·인허가 내용은 제외하고, MVP 기능·기술 스택·아키텍처·랜드마크 시각화·시선 추적·게임 에셋·개발 단계·검증 기준만 다룬다.
작성 기준일: 2026-08-14 | 버전: MVP Spec v1.0


# 1. MVP 목표와 의학적 근거의 정확한 해석

[TABLE]
결론 MVP의 제품 목표는 “근육성 TMD 판별”보다 “근육성 TMD 관련 통증 패턴 위험 선별”이 정확하다. 양성 결과는 증상 문진이 충족될 때만 허용하고, 카메라 특징은 기능 이상 동반 여부와 신뢰도 보강에 사용한다.
[/TABLE]


## 1.1 왜 근육성 TMD를 목표로 할 수 있는가
DC/TMD의 myalgia 알고리즘은 임상가가 정해진 병력과 검사를 시행했을 때 민감도 0.90, 특이도 0.99로 보고됐다. 진단 조건에는 저작근 부위 통증, 턱 운동·기능·이상기능에 따른 통증 변화, 최대 개구 또는 근육 촉진으로 익숙한 통증이 재현되는지가 포함된다.[M1]
앱으로 수집 가능: 최근 턱·관자 부위 통증, 씹기·입 벌리기 등에 따른 변화, 최대 편안 개구 시 익숙한 통증 여부와 위치.
카메라로 수집 가능: 개구량, 좌우 편위, 움직임 속도, 부드러움, 반복성, 머리 자세.
카메라로 수집 불가: 통증의 원인이 실제 근육인지 관절인지, 촉진 압력과 조직 반응.
## 1.2 카메라 근거는 어느 정도인가
광학 추적 연구에서는 근육성 TMD(myopathy)군이 무증상군과 비교해 개폐 시 좌우 편위와 속도에서 유의한 차이를 보였다. 다만 표본이 작고 전용 광학장비를 사용했으므로 스마트폰 카메라에 그대로 적용할 수 있는 확정 cutoff는 아니다.[M2]
사진측량 기반 하악 운동 평가는 높은 검사자 내·검사자 간 신뢰도를 보였고, 일반 TMD군에서도 궤적의 부드러움·개폐 경로 분리·좌우 대칭성이 정상군과 달랐다.[M3][M6]
## 1.3 MVP 결과는 4상태로 분리

[TABLE]
증상 게이트 | 영상 운동 특징 | 표시 결과 | 해석
음성 | 정상 | 낮은 위험 | 근육성 TMD 관련 통증·운동 소견이 뚜렷하지 않음
음성 | 이상 | 운동 비대칭 관찰 | 근육성 TMD 양성으로 처리하지 않음
양성 | 정상 | 근육성 통증 패턴 의심 | 영상 기능 이상은 뚜렷하지 않음
양성 | 이상 | 의심 + 기능 이상 동반 | 우선 평가 대상
[/TABLE]



[TABLE]
금지되는 결과 문구 “카메라 분석 결과 근육성 TMD로 확진되었습니다.” 대신 “근육성 TMD와 관련될 수 있는 통증 패턴이 확인되었고, 하악 운동 이상이 함께 관찰되었습니다.”처럼 표현한다.
[/TABLE]




# 2. MVP 기능 요구사항

[TABLE]
화면/모듈 | 필수 기능 | MVP 완료 기준
1. 시작·안내 | 검사 목적, 수행 동작, 중단 조건 안내 | 사용자가 검사 흐름을 한 화면에서 이해
2. 증상 문진 | 통증 부위, 최근 통증, 움직임에 따른 변화 | 증상 게이트 계산 가능
3. 카메라 보정 | 얼굴 위치·거리·조명·정면 주시 확인 | GOOD 상태에서만 검사 시작
4. 기술 개발 화면 | 478 랜드마크, 삼각 메시 랩핑, 머리 자세 축, 턱 궤적 | 실제 얼굴 위 실시간 오버레이
5. 개폐 검사 | 편안한 개폐 5회 자동 구간 분리 | 각 사이클 특징 벡터 생성
6. 최대 편안 개구 | 1회 최대 편안 개구 및 통증 위치 확인 | 익숙한 통증 응답 + 개구 특징 저장
7. 결과 | 4상태 결과, 주요 측정값, 재검사 안내 | 질환 확진 문구 없이 표시
8. 개발자 로그 | FPS, 누락률, 품질 점수, 특징 JSON/CSV | 알고리즘 디버깅 가능
[/TABLE]


## 2.1 검사 프로토콜
중립 상태 2~3초: 얼굴 기준선과 초기 랜드마크를 산출한다.
편안한 개폐 5회: 일정한 안내 리듬에 맞춰 통증 없는 범위에서 시행한다.
최대 편안 개구 1회: 힘으로 억지로 벌리지 않고 사용자가 가능한 범위에서만 시행한다.
동작 후 질문: 평소 경험하던 것과 같은 통증인지, 교근·측두근 부위인지 선택한다.
통증 증가·급성 잠김·어지러움이 발생하면 검사를 즉시 종료한다.
## 2.2 핵심 데이터

[TABLE]
데이터군 | 저장 항목 | 기본 저장 정책
문진 | 통증 위치·변화·익숙한 통증·잠김 여부 | 구조화 값
품질 | 조명, 머리 자세, 시선 상태, 얼굴 크기, FPS | 세션 요약
랜드마크 | 선택된 기준점 또는 전체 478점 | 기본은 특징값만 보관
운동 특징 | 개구비, 편위, 속도, 부드러움, 반복성 | 세션별 FeatureVector
원본 영상 | 검사 동영상 | 기본 미저장, 연구 동의 시 선택 저장
[/TABLE]




# 3. 권장 언어·라이브러리·프레임워크

[TABLE]
영역 | 권장 기술 | 추천 이유
Android 앱 | Kotlin + Jetpack Compose | Android가 Kotlin-first를 권장하며 카메라·비동기 처리·Compose 샘플 생태계와 결합이 좋음.[T1][T4]
카메라 | CameraX Preview + ImageAnalysis | 기기별 회전·해상도 차이를 줄이고 분석 프레임을 ML 파이프라인에 공급하기 쉬움.[T2]
얼굴 추적 | MediaPipe Tasks Vision Face Landmarker | 단일 카메라에서 478개 3D 추정 랜드마크, 52개 blendshape, 얼굴 변환행렬 및 LIVE_STREAM 지원.[T3]
실시간 UI | Compose Canvas 또는 OverlayView | 랜드마크·삼각 메시·궤적을 카메라 미리보기 위에 직접 렌더링
앱 구조 | MVVM + UDF + Repository | 상태와 이벤트를 분리해 카메라·검사·결과 화면 테스트가 쉬움.[T4]
로컬 저장 | Room + DataStore | 세션·설정·알고리즘 버전 저장에 적합
서버(선택) | Java 21 + Spring Boot 4.1.x | 사용자의 Java/Spring 역량을 활용하고 독립 실행형 REST API 구축이 쉬움. Spring Boot 4.1은 Java 17 이상 지원.[T5]
DB/파일 | PostgreSQL + S3 호환 저장소 | 구조화 결과와 선택적 연구 영상 분리
연구 분석 | Python + OpenCV + NumPy/Pandas/SciPy/scikit-learn | 오프라인 특징 검증·통계·모델 실험에 유리
[/TABLE]



[TABLE]
핵심 선택 MVP는 Flutter·React Native·Unity보다 Android 네이티브를 우선한다. 실시간 카메라 좌표 변환, 프레임 처리, 랜드마크 오버레이가 핵심이므로 브리지 계층을 줄이는 편이 빠르고 안정적이다. 단순 게임 요소는 Compose 애니메이션과 Canvas로 충분하다.
[/TABLE]



그림 2. 권장 시스템 아키텍처


# 4. 안면 랜드마크·랩핑 구현

그림 3. 기술 개발 단계의 실시간 face mesh 디버그 화면 개념
## 4.1 개발 화면에서 반드시 보여줄 것
전체 478개 랜드마크 점과 삼각형 연결선: 모델이 얼굴 표면에 랩핑되는 상태 확인.
안정 기준점: 양 눈꼬리·코 중심·콧등을 별도로 표시해 머리 움직임 보정 여부 확인.
하악 관심점: 윗입술, 아랫입술, 턱끝, 좌우 턱선을 강조.
얼굴 좌표축: yaw·pitch·roll 및 정면 허용 범위를 실시간 표시.
하악 궤적 trail: 개구 시 턱 중심점의 프레임별 경로를 선으로 누적.
품질 상태: GOOD / LOOK CENTER / HEAD TILT / LOW LIGHT / FACE LOST.
## 4.2 좌표 처리 순서
CameraX 분석 좌표와 PreviewView 표시 좌표는 회전·크롭·미러링이 다를 수 있으므로 CameraX의 변환정보를 적용한 뒤 오버레이해야 한다.[T2]

[TABLE]
단계 | 처리
1. 프레임 수신 | ImageAnalysis에서 최신 프레임만 유지
2. 랜드마크 추론 | FaceLandmarker LIVE_STREAM, num_faces=1
3. 좌표 변환 | 분석 좌표 → PreviewView 좌표, 전면카메라 미러 반영
4. 머리 자세 보정 | 얼굴 변환행렬 또는 안정 기준점으로 rigid motion 제거
5. 크기 정규화 | 양 눈 사이 거리 또는 얼굴 폭으로 거리 보정
6. 스무딩 | EMA/One Euro Filter로 미세 떨림 완화
7. 특징 계산 | 개구·편위·속도·부드러움·반복성
[/TABLE]



[TABLE]
주의 MediaPipe의 3D 랜드마크는 단안 카메라에서 모델이 추정한 얼굴 표면 좌표다. 깊이센서로 측정한 절대 mm가 아니므로 초기 MVP에서는 정규화된 상대값을 사용하고, 절대 길이가 필요하면 기준 마커나 카메라 보정을 추가한다.[T3]
[/TABLE]




# 5. 측정 특징과 선별 로직

[TABLE]
특징 | 계산 개념 | MVP 용도
개구비 | 윗입술-아랫입술 또는 상악 기준-턱끝 거리 / 얼굴 기준거리 | 개구 제한·노력 차이 보조
최대 좌우 편위 | 턱 중심의 얼굴 정중선 대비 최대 x 이동 | 동적 비대칭
최종 편향 | 최대 개구 시 남은 좌우 offset | 한쪽 기능 제한 보조
경로 곡률 | 개구 궤적의 직선 대비 휘어짐 | deviation/deflection 정량화
개폐 경로 분리 | 열 때와 닫을 때 경로 사이 평균 거리 | 협응 이상
속도 | 개구·폐구 시간 및 최고/평균 속도 | 근육성 TMD 연구의 보조 특징
부드러움 | normalized jerk 또는 곡선 잔차 | 끊김·불규칙성
반복성 | 5개 사이클 간 정규화 궤적 거리 | 노력·운동 제어 일관성
정적 턱끝 offset | 중립 상태에서 턱끝의 정중선 이탈 | 보조 배경 정보
[/TABLE]


## 5.1 증상 게이트
아래 세 조건을 모두 충족할 때만 근육성 TMD 관련 통증 패턴을 “의심”으로 분류한다. 정확한 문항은 공식 DC/TMD 문항의 사용 조건과 한국어판을 확인해 적용한다.
최근 턱·관자 부위에 통증이 있었다.
씹기, 입 벌리기, 이를 악무는 행동 등으로 통증이 변한다.
최대 편안 개구 과정에서 평소와 같은 통증이 교근·측두근 영역에 재현된다.
## 5.2 초기 규칙 기반 의사코드
symptom_positive = recent_pain AND pain_modified_by_jaw_use AND familiar_muscle_pain_on_opening
motion_abnormal = feature_score >= provisional_threshold AND quality_pass

IF NOT symptom_positive AND NOT motion_abnormal: LOW_RISK
IF NOT symptom_positive AND motion_abnormal: MOVEMENT_ASYMMETRY_ONLY
IF symptom_positive AND NOT motion_abnormal: MYOGENOUS_PAIN_PATTERN_SUSPECTED
IF symptom_positive AND motion_abnormal: SUSPECTED_WITH_FUNCTIONAL_ABNORMALITY

[TABLE]
cutoff 원칙 문헌의 전용 장비 수치를 스마트폰 cutoff로 그대로 옮기지 않는다. 최초에는 정상군 내부 분포와 반복 측정 오차를 기반으로 잠정 임계값을 만들고, 임상 DC/TMD 결과와 비교해 재조정한다.
[/TABLE]




# 6. 모바일 카메라 시선 추적 방안

[TABLE]
역할 정의 시선 추적은 근육성 TMD 판별 특징이 아니다. 사용자가 카메라 정면을 보고 머리를 고정했는지 확인해 턱 좌표의 오차를 줄이는 품질관리 기능으로 사용한다.
[/TABLE]



그림 4. 홍채 상대 위치와 머리 자세를 결합한 품질 상태 판정
## 6.1 구현 절차
Face Landmarker의 눈·홍채 주변 랜드마크에서 좌우 홍채 중심을 계산한다.
각 눈의 안쪽·바깥쪽 눈꼬리와 위·아래 눈꺼풀로 정규화된 eye box를 만든다.
홍채 중심의 eye box 내 상대 위치를 중앙 보정값과 비교한다.
얼굴 변환행렬의 yaw·pitch·roll을 함께 사용해 눈동자 이동과 머리 회전을 구분한다.
검사 시작 전 화면 중앙을 1초 바라보게 해 1점 calibration을 수행한다.
허용 범위를 벗어나면 분석을 일시정지하고 중앙 주시·머리 정렬 안내를 표시한다.
## 6.2 MVP 수준과 확장 수준

[TABLE]
수준 | 가능 기능 | 판단
MVP | 중앙 응시 / 화면 이탈 / 눈 가림 / 깜빡임 / 머리 기울임 | MediaPipe만으로 구현 가능
고도화 | 화면상의 연속 gaze point 추정 | 사용자별 5~9점 calibration과 전용 gaze model 필요
비권장 | 시선값을 TMD 진단 점수에 직접 반영 | 의학적 근거 없음
[/TABLE]




# 7. 게임형 UX와 에셋 제작 방안
## 7.1 MVP 게임 루프

[TABLE]
미니게임 | 입력 | 목적
중앙선 따라가기 | 턱 중심의 좌우 이동 | 정면 유지와 동적 편위 측정
게이지 맞추기 | 개구량 | 편안한 범위의 목표 동작 유도
5회 리듬 | 개폐 사이클 | 속도·반복성 표준화
중앙 캐릭터 주시 | 홍채·머리 자세 | 시선 품질 유지
[/TABLE]


게임은 치료가 아니라 검사 순응도를 높이는 인터페이스로 설계한다. 빠른 반복, 최대 힘, 오래 버티기, 통증을 참고 수행하는 경쟁 요소는 넣지 않는다.
## 7.2 에셋 제작
2D 우선: 버튼·게이지·캐릭터·궤적 효과는 SVG/PNG로 제작하고 Compose에서 애니메이션한다.
자체 제작 도구: Figma 또는 Inkscape로 벡터 UI, Blender는 추후 3D 얼굴·캐릭터가 필요할 때만 사용.
얼굴 메시 자체는 이미지 에셋이 아니라 실시간 랜드마크를 Canvas/OpenGL로 그린다.
색상·두께·캐릭터는 디자인 토큰으로 관리해 임상형 UI와 게임형 UI를 쉽게 전환한다.
라이선스 정보는 assets/NOTICE.md에 파일 단위로 기록한다.
## 7.3 MVP에 적합한 무료 에셋

[TABLE]
에셋 | 용도 | 라이선스/주의
Kenney UI Pack | 버튼·패널·슬라이더 | CC0, 상업적 사용 가능, 표기 불필요.[A1][A2]
Kenney Shape Characters | 중앙 주시 캐릭터·마스코트 | CC0.[A3]
Kenney Emotes Pack | 결과·피드백 아이콘 | CC0.[A4]
Kenney UI Audio / Interface Sounds | 성공·재시도·카운트 사운드 | CC0.[A5]
Kenney Input Prompts | 터치·동작 안내 아이콘 | CC0.[A6]
Material Symbols | 설정·카메라·주의·결과 아이콘 | Apache 2.0.[A7]
[/TABLE]



[TABLE]
게임 엔진 선택 MVP에는 별도 게임 엔진을 넣지 않는다. Compose Canvas로 충분하다. 복잡한 2D/3D 게임으로 확장할 때만 Godot를 별도 모듈로 검토하며, Godot 자체는 MIT 라이선스다.[A8]
[/TABLE]




# 8. 개발 Phase

[TABLE]
Phase | 산출물 | 통과 조건
Phase 1. 카메라·메시 시연 | 전면 카메라, 478점, 삼각 메시, 머리축, FPS | 실제 얼굴에 안정적으로 랩핑되고 회전·미러 오류 없음
Phase 2. 품질 게이트 | 거리·조명·머리 자세·중앙 주시 상태 | GOOD 상태에서만 기록 시작
Phase 3. 운동 측정 | 5회 개폐 자동 분리, 궤적·속도·부드러움 | 동일 영상 재분석 시 동일 특징값
Phase 4. 증상 선별 | 문진 + 최대 개구 통증 응답 + 4상태 결과 | 영상 단독으로 myalgia 양성 판정하지 않음
Phase 5. 게임형 UX | 중앙선·게이지·리듬·캐릭터 피드백 | 측정값을 방해하지 않고 완료율 향상
Phase 6. 파일럿 검증 | DC/TMD 임상 결과와 앱 결과 비교 | 임계값·오류 유형·기기 차이 보고서
[/TABLE]


## 8.1 기술 수용 기준
중급 Android 기기에서 실시간 분석 FPS 15 이상을 유지하고 UI가 멈추지 않는다.
카메라 미리보기와 랜드마크 오버레이의 위치가 회전·전면 미러 상태에서도 일치한다.
얼굴이 사라지거나 머리 자세가 기준을 벗어나면 잘못된 프레임을 특징 계산에서 제외한다.
5회 개폐 사이클의 시작·최대 개구·종료 시점을 자동 검출하고 수동 재검토 로그를 제공한다.
동일 사용자의 동일 조건 반복 검사에서 핵심 특징의 변동계수를 기록해 재현성을 확인한다.
알고리즘 버전·모델 버전·기기 모델·FPS·품질 점수를 모든 결과에 함께 저장한다.
## 8.2 임상 파일럿에서 확인할 것
임상 DC/TMD myalgia 결과를 기준 라벨로 사용하고 정상·관절성 TMD도 대조군에 포함한다.
증상 문진만, 카메라 특징만, 결합 모델의 성능을 분리해 비교한다.
민감도·특이도뿐 아니라 미분류율, 재촬영률, 기기별 성능 차이를 함께 본다.
카메라 이상 특징이 관절성 TMD에서도 나타나는지 확인해 근육성 원인 오분류를 분석한다.
초기에는 규칙 기반을 유지하고, 충분한 임상 라벨이 쌓인 뒤 로지스틱 회귀 등 해석 가능한 모델부터 비교한다.


# 9. 프로젝트 구조와 주요 위험
## 9.1 권장 Android 모듈
app/
 ├─ feature/onboarding
 ├─ feature/questionnaire
 ├─ feature/capture
 ├─ feature/game
 ├─ feature/result
 ├─ core/camera
 ├─ core/landmark
 ├─ core/quality
 ├─ core/kinematics
 ├─ core/screening
 ├─ core/data
 └─ core/designsystem
## 9.2 핵심 위험과 대응

[TABLE]
위험 | 문제 | 대응
통증 원인 구분 불가 | 치통·관절통·두통도 유사 응답 가능 | 통증 위치·관절음·잠김 문진, 임상 파일럿에서 오분류 분석
연부조직 추적 | 입술·턱 피부가 실제 하악골과 동일하지 않음 | 여러 랜드마크 조합, 상대값, 반복 측정
머리 움직임 | 턱 편위를 과대평가 | 얼굴 변환행렬과 품질 게이트
기기 차이 | 초점거리·프레임률·왜곡 차이 | 정규화, 기기 메타데이터, 기기별 테스트
사용자 노력 차이 | 최대 개구·속도 변화 | 안내 리듬, 편안한 범위, 5회 반복
랜드마크 Preview API | 모델·인덱스 변경 가능 | 의존성·모델 파일 버전 고정, 회귀 테스트
게임이 측정을 왜곡 | 목표를 맞추려 과도한 동작 | 검사 범위 제한, 점수 경쟁 최소화
[/TABLE]


## 9.3 MVP 제외 범위
MRI·CT를 대체하는 관절원판·골성 변화 확진
카메라만으로 근육성 TMD 원인 확정
정밀 mm 단위 3D 하악 운동 측정
개인화 치료·운동 처방
iOS 동시 개발과 복잡한 3D 게임 엔진 통합

[TABLE]
최종 권장 MVP Android 네이티브 앱에서 실시간 478점 face mesh를 시각화하고, 증상 게이트와 5회 하악 개폐의 정규화 운동 특징을 결합해 4상태 위험 결과를 제공한다. 시선은 중앙 주시·머리 고정 품질관리로만 사용하며, 게임은 짧은 검사 동작을 자연스럽게 유도하는 수준으로 제한한다.
[/TABLE]




# 참고문헌 및 공식 기술 자료
[M1] Schiffman E, et al. Diagnostic Criteria for Temporomandibular Disorders (DC/TMD) for Clinical and Research Applications. J Oral Facial Pain Headache. 2014;28(1):6-27. doi:10.11607/jop.1151.
[M2] da Cunha DV, et al. Real-time three-dimensional jaw tracking in temporomandibular disorders. J Oral Rehabil. 2017;44(8):580-588. doi:10.1111/joor.12521.
[M3] Andrade RM, et al. Reliability in Mandibular Movement Evaluation Using Photogrammetry in Patients With Temporomandibular Disorders. J Manipulative Physiol Ther. 2019;42(4):267-275. PMID:31262580.
[M4] Jeon KJ, et al. Quantitative analysis of the mouth opening movement of TMD patients according to disc position using computer vision. Quant Imaging Med Surg. 2022;12(3):1909-1918. doi:10.21037/qims-21-629.
[M5] Goślińska J, et al. Light and Affordable Vision System for Mouth Opening-Closing Movement Deviation Assessment in Women with Mild TMD. Applied Sciences. 2023;13(14):8224. doi:10.3390/app13148224.
[M6] Tang W, et al. 3-Dimensional quantitative analysis of mandibular motion in TMD and healthy subjects. J Dent. 2025;153:105534. doi:10.1016/j.jdent.2024.105534.
[M7] Shigemitsu R, et al. Kinematic classification of mandibular movements in patients with TMD based on PCA. Comput Biol Med. 2025;184:109441. doi:10.1016/j.compbiomed.2024.109441.
[T1] Android Developers. Kotlin and Android / Kotlin-first approach. Accessed 2026-08-14.
[T2] Android Developers. CameraX overview, Image analysis, Transform output. Accessed 2026-08-14.
[T3] Google AI Edge. MediaPipe Face Landmarker for Android and task overview. 478 landmarks, blendshapes, transformation matrices, LIVE_STREAM. Accessed 2026-08-14.
[T4] Android Developers. Compose UI Architecture and Guide to App Architecture. Accessed 2026-08-14.
[T5] Spring. Spring Boot 4.1.0 project page and system requirements. Accessed 2026-08-14.
[A1] Kenney. Support: all asset-page game assets are CC0; commercial use allowed and attribution not required. Accessed 2026-08-14.
[A2] Kenney. UI Pack, CC0. Accessed 2026-08-14.
[A3] Kenney. Shape Characters, CC0. Accessed 2026-08-14.
[A4] Kenney. Emotes Pack, CC0. Accessed 2026-08-14.
[A5] Kenney. UI Audio / Interface Sounds, CC0. Accessed 2026-08-14.
[A6] Kenney. Input Prompts, CC0. Accessed 2026-08-14.
[A7] Google Fonts. Material Symbols, Apache License 2.0. Accessed 2026-08-14.
[A8] Godot Engine. License: MIT. Accessed 2026-08-14.

[TABLE]
근거 한계 근육성 TMD의 임상 알고리즘 정확도와 스마트폰 카메라 기반 판별 정확도는 같은 개념이 아니다. 현재 문헌은 하악 운동의 정량화 가능성을 지지하지만, 스마트폰 영상만으로 근육성 원인을 구분하는 범용 모델과 임계값은 확립되지 않았다. 따라서 본 MVP는 위험 선별·연구 데이터 수집 단계로 해석해야 한다.
[/TABLE]


```
