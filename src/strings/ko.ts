/**
 * 모든 사용자 노출 문구 (docs/00-product.md의 문구 규칙 적용).
 * result_ 접두사 문구는 한 세트로 검토한다 — 추가 전 docs/00-product.md의 결과 문구 규칙을 다시 읽을 것.
 * 진단·확진 표현, 질환 확률 백분율, 치료 조언 금지.
 */
export const ko = {
  app_name: "MTMD-Screen",
  app_disclaimer: "이 검사는 진단이 아닌 위험 선별 도구입니다.",

  // 카메라 상태 (docs/02 품질 게이트 안내문)
  quality_face_lost: "얼굴이 화면 안에 들어오게 해주세요",
  quality_low_light: "조금 더 밝은 곳에서 진행해주세요",
  quality_tracking_unstable: "얼굴을 가리지 않게 하고 천천히 움직여주세요",
  quality_head_tilt: "머리를 정면으로 맞춰주세요",
  quality_look_center: "화면 중앙을 봐주세요",
  camera_unavailable: "카메라를 사용할 수 없습니다. 카메라 권한을 허용했는지 확인해주세요.",
  camera_insecure_context: "카메라는 보안 연결(HTTPS)에서만 사용할 수 있습니다.",

  // 공통
  stop_button: "중단",
} as const;

export type StringKey = keyof typeof ko;
