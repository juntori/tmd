# 09 — References

Citation keys used throughout the docs. Sourced from the original specification
(`docs/source/original-spec.ko.md`), accessed 2026-08-14.

## Clinical

- **[M1]** Schiffman E, et al. *Diagnostic Criteria for Temporomandibular Disorders (DC/TMD) for Clinical
  and Research Applications.* J Oral Facial Pain Headache. 2014;28(1):6-27. doi:10.11607/jop.1151
- **[M2]** da Cunha DV, et al. *Real-time three-dimensional jaw tracking in temporomandibular disorders.*
  J Oral Rehabil. 2017;44(8):580-588. doi:10.1111/joor.12521
- **[M3]** Andrade RM, et al. *Reliability in Mandibular Movement Evaluation Using Photogrammetry in
  Patients With Temporomandibular Disorders.* J Manipulative Physiol Ther. 2019;42(4):267-275.
  PMID:31262580
- **[M4]** Jeon KJ, et al. *Quantitative analysis of the mouth opening movement of TMD patients according
  to disc position using computer vision.* Quant Imaging Med Surg. 2022;12(3):1909-1918.
  doi:10.21037/qims-21-629
- **[M5]** Goślińska J, et al. *Light and Affordable Vision System for Mouth Opening-Closing Movement
  Deviation Assessment in Women with Mild TMD.* Applied Sciences. 2023;13(14):8224. doi:10.3390/app13148224
- **[M6]** Tang W, et al. *3-Dimensional quantitative analysis of mandibular motion in TMD and healthy
  subjects.* J Dent. 2025;153:105534. doi:10.1016/j.jdent.2024.105534
- **[M7]** Shigemitsu R, et al. *Kinematic classification of mandibular movements in patients with TMD
  based on PCA.* Comput Biol Med. 2025;184:109441. doi:10.1016/j.compbiomed.2024.109441

## Technical

- **[T1]** *(retired — Android Kotlin reference; platform revised to web 2026-08-18)*
- **[T2]** MDN. *MediaDevices.getUserMedia, secure contexts, HTMLVideoElement.requestVideoFrameCallback.*
- **[T3]** Google AI Edge. *MediaPipe Face Landmarker for **Web/JS*** — same 478 landmarks, blendshapes,
  transformation matrices; WASM runtime with GPU/CPU delegate.
- **[T4]** *(retired — Compose/Android architecture reference; platform revised to web 2026-08-18)*
- **[T5]** Spring. *Spring Boot 4.1.0 project page and system requirements* (Java 17+). Optional server only.

## Assets

- **[A1]** Kenney. Support — all asset-page game assets are CC0; commercial use allowed, attribution not required.
- **[A2]** Kenney. UI Pack — CC0
- **[A3]** Kenney. Shape Characters — CC0
- **[A4]** Kenney. Emotes Pack — CC0
- **[A5]** Kenney. UI Audio / Interface Sounds — CC0
- **[A6]** Kenney. Input Prompts — CC0
- **[A7]** Google Fonts. Material Symbols — Apache License 2.0
- **[A8]** Godot Engine. License: MIT

## Evidence limits

The accuracy of the clinical algorithm for myogenous TMD and the accuracy of smartphone-camera-based
identification are **not the same thing**. The current literature supports the *quantifiability* of
mandibular motion; it does not establish a general-purpose model or thresholds for distinguishing
myogenous origin from smartphone video alone. This MVP must therefore be interpreted as a
risk-screening and research-data-collection stage.
