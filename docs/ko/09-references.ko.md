# 09 — 참고문헌

> 사람 확인용 한국어 번역본입니다. 기준은 영문 `docs/09-references.md`입니다.

문서 전체에서 쓰는 인용 키. 원본 명세(`docs/source/original-spec.ko.md`)에서 가져왔으며 2026-08-14 접근 기준입니다.

## 임상

- **[M1]** Schiffman E, et al. *Diagnostic Criteria for Temporomandibular Disorders (DC/TMD) for Clinical
  and Research Applications.* J Oral Facial Pain Headache. 2014;28(1):6-27. doi:10.11607/jop.1151
- **[M2]** da Cunha DV, et al. *Real-time three-dimensional jaw tracking in temporomandibular disorders.*
  J Oral Rehabil. 2017;44(8):580-588. doi:10.1111/joor.12521
- **[M3]** Andrade RM, et al. *Reliability in Mandibular Movement Evaluation Using Photogrammetry in
  Patients With Temporomandibular Disorders.* J Manipulative Physiol Ther. 2019;42(4):267-275. PMID:31262580
- **[M4]** Jeon KJ, et al. *Quantitative analysis of the mouth opening movement of TMD patients according
  to disc position using computer vision.* Quant Imaging Med Surg. 2022;12(3):1909-1918. doi:10.21037/qims-21-629
- **[M5]** Goślińska J, et al. *Light and Affordable Vision System for Mouth Opening-Closing Movement
  Deviation Assessment in Women with Mild TMD.* Applied Sciences. 2023;13(14):8224. doi:10.3390/app13148224
- **[M6]** Tang W, et al. *3-Dimensional quantitative analysis of mandibular motion in TMD and healthy
  subjects.* J Dent. 2025;153:105534. doi:10.1016/j.jdent.2024.105534
- **[M7]** Shigemitsu R, et al. *Kinematic classification of mandibular movements in patients with TMD
  based on PCA.* Comput Biol Med. 2025;184:109441. doi:10.1016/j.compbiomed.2024.109441

## 기술

- **[T1]** *(폐기 — Android Kotlin 참고자료. 2026-08-18 웹으로 플랫폼 수정)*
- **[T2]** MDN. *MediaDevices.getUserMedia, 보안 컨텍스트, HTMLVideoElement.requestVideoFrameCallback.*
- **[T3]** Google AI Edge. *MediaPipe Face Landmarker for **Web/JS*** — 동일한 478 랜드마크, blendshape,
  변환행렬. GPU/CPU delegate의 WASM 런타임.
- **[T4]** *(폐기 — Compose/Android 아키텍처 참고자료. 2026-08-18 웹으로 플랫폼 수정)*
- **[T5]** Spring. *Spring Boot 4.1.0 project page and system requirements* (Java 17+). 선택적 서버 전용.

## 에셋

- **[A1]** Kenney. Support — 에셋 페이지의 게임 에셋은 모두 CC0. 상업적 사용 가능, 표기 불필요.
- **[A2]** Kenney. UI Pack — CC0
- **[A3]** Kenney. Shape Characters — CC0
- **[A4]** Kenney. Emotes Pack — CC0
- **[A5]** Kenney. UI Audio / Interface Sounds — CC0
- **[A6]** Kenney. Input Prompts — CC0
- **[A7]** Google Fonts. Material Symbols — Apache License 2.0
- **[A8]** Godot Engine. License: MIT

## 근거의 한계

근육성 TMD의 임상 알고리즘 정확도와 스마트폰 카메라 기반 판별 정확도는 **같은 개념이 아닙니다**. 현재 문헌은
하악 운동의 *정량화 가능성*을 지지하지만, 스마트폰 영상만으로 근육성 기원을 구분하는 범용 모델이나 임계값을
확립하지는 않았습니다. 따라서 이 MVP는 위험 선별 및 연구 데이터 수집 단계로 해석해야 합니다.
