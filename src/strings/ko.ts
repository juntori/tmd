/**
 * 모든 사용자 노출 문구 (docs/00-product.md의 문구 규칙 적용).
 * result_ 접두사 문구는 한 세트로 검토한다 — 추가 전 docs/00-product.md의 결과 문구 규칙을 다시 읽을 것.
 * 진단·확진 표현, 질환 확률 백분율, 치료 조언, 개별 수치에 정상/비정상 판정 금지.
 *
 * ⚠ 문진 문항(q_*)은 임시 표현이다. 공식 DC/TMD 도구의 사용 조건과 검증된 한국어판 확인 후
 *   확정하고, 출처를 docs/03-features-screening.md에 기록할 것 (임상 미결 사항).
 */
export const ko = {
  app_name: "MTMD-Screen",
  app_disclaimer: "이 검사는 진단이 아닌 위험 선별 도구입니다.",

  // 시작·안내 (화면 1)
  onboarding_title: "턱 움직임 검사",
  onboarding_purpose:
    "간단한 증상 질문에 답한 뒤, 카메라 앞에서 입을 편안하게 5회 벌렸다 닫고, 마지막으로 한 번 최대한 편안한 범위까지 벌립니다. 약 2분 걸립니다.",
  onboarding_safety:
    "통증이 없는 편안한 범위에서만 움직이고, 억지로 벌리지 마세요. 통증이 심해지거나, 턱이 갑자기 잠기거나, 어지러우면 즉시 중단하세요.",
  onboarding_start: "시작하기",

  // 증상 문진 (화면 2) — ⚠ 임시 표현, 상단 주석 참조
  q_recent_pain: "최근 한 달 안에 턱이나 관자놀이 부위에 통증이 있었나요?",
  q_pain_modified: "씹기, 입 벌리기, 이 악물기 같은 턱 사용으로 그 통증이 심해지거나 달라지나요?",
  q_joint_sounds: "입을 벌리거나 다물 때 턱에서 소리(딸깍/사각)가 나나요?",
  q_locking: "턱이 걸리거나 잠겨서 입이 잘 안 벌어진 적이 있나요?",
  q_pain_sites: "통증 부위를 모두 선택해주세요.",
  site_jaw_r: "오른쪽 턱",
  site_jaw_l: "왼쪽 턱",
  site_temple_r: "오른쪽 관자놀이",
  site_temple_l: "왼쪽 관자놀이",
  site_other: "그 외",
  answer_yes: "예",
  answer_no: "아니요",
  next: "다음",

  // 검사 전 안전 스크리닝 (docs/00 — 경고, 차단 아님)
  safety_title: "검사 전 확인",
  safety_q_acute_lock: "지금 턱이 잠겨서 입이 잘 벌어지지 않나요?",
  safety_q_severe_pain: "지금 통증이 심한 상태인가요?",
  safety_q_trauma: "최근 턱을 다친 적이 있나요?",
  safety_warning:
    "현재 상태에서는 입을 벌리는 검사를 권하지 않습니다. 무리하게 진행하지 마시고, 가능한 한 빨리 치과·구강내과 진료를 받아보세요. 그래도 진행하시려면 통증 없는 범위에서만 움직여주세요.",
  safety_continue: "그래도 진행하기",
  safety_skip: "검사하지 않기",

  // 카메라·품질 상태 (docs/02)
  quality_face_lost: "얼굴이 화면 안에 들어오게 해주세요",
  quality_low_light: "조금 더 밝은 곳에서 진행해주세요",
  quality_tracking_unstable: "얼굴을 가리지 않게 하고 천천히 움직여주세요",
  quality_head_tilt: "머리를 정면으로 맞춰주세요",
  quality_look_center: "화면 중앙을 봐주세요",
  camera_unavailable: "카메라를 사용할 수 없습니다. 카메라 권한을 허용했는지 확인해주세요.",
  camera_insecure_context: "카메라는 보안 연결(HTTPS)에서만 사용할 수 있습니다.",

  // 촬영 단계 (화면 3~6)
  capture_stage_calibration: "화면 중앙의 점을 바라봐 주세요",
  capture_stage_neutral: "입을 다물고 편안하게 정면을 봐주세요",
  capture_stage_cycles: "안내 리듬에 맞춰 입을 편안하게 벌렸다 닫아주세요 (5회)",
  capture_stage_max: "이제 한 번만, 편안한 범위까지 최대한 벌려주세요",
  capture_preparing: "카메라 준비 중…",
  stop_button: "중단",

  // 게임 안내 (docs/05 — 순응도용, 경쟁 요소 없음)
  game_open: "벌리기",
  game_close: "다물기",

  // 동작 후 질문 (docs/03 기준 3) — ⚠ 임시 표현
  familiar_title: "방금 입을 크게 벌렸을 때",
  familiar_q: "평소 경험하던 것과 같은 통증이 느껴졌나요?",
  familiar_site_q: "그 통증은 어디였나요?",
  familiar_site_masseter: "볼 쪽(교근) 부위",
  familiar_site_temporalis: "관자놀이(측두근) 부위",
  familiar_site_other: "그 외 부위",

  // 중단 화면 (docs/00 — 결과 화면이 아님)
  stopped_title: "검사를 중단했습니다",
  stopped_body:
    "통증이 심해졌거나 턱이 잠겼다면 무리하지 마세요. 증상이 계속되면 치과·구강내과 진료를 받아보시길 권합니다.",
  stopped_home: "처음으로",

  // 결과 (화면 7) — docs/00 허용 문구 세트. 관찰 + 연관성 + 다음 단계.
  result_title: "검사 결과",
  result_low_risk: "근육성 TMD와 관련된 통증이나 운동 소견이 뚜렷하지 않습니다.",
  result_asymmetry_only: "운동 비대칭이 관찰되었으나, 통증 문진 기준은 충족하지 않았습니다.",
  result_asymmetry_context: "좌우 차이는 증상이 없는 분에게서도 흔히 관찰됩니다.",
  result_suspected:
    "근육성 TMD와 관련될 수 있는 통증 패턴이 확인되었습니다. 영상에서 하악 운동 이상은 뚜렷하지 않았습니다.",
  result_suspected_functional:
    "근육성 TMD와 관련될 수 있는 통증 패턴이 확인되었고, 하악 운동 이상이 함께 관찰되었습니다.",
  result_inconclusive: "검사를 끝내지 못했거나 측정 품질이 부족해 판정할 수 없습니다.",
  result_inconclusive_retry: "조명이 밝은 곳에서 얼굴이 화면 중앙에 오도록 하고 다시 시도해보세요.",
  result_disclaimer: "이 결과는 진단이 아니며, 정확한 평가는 치과·구강내과 진료가 필요합니다.",
  result_priority_note: "가능한 한 우선적으로 진료를 받아보시길 권합니다.",
  result_measurements: "측정값 (관찰치)",
  result_reliability: "측정 신뢰도",
  reliability_cycles: "유효 개폐 사이클",
  reliability_frames: "분석 프레임",
  established_findings: "문진에서 확인된 내용",
  finding_recent_pain: "최근 턱·관자 부위 통증 있음",
  finding_pain_modified: "턱 사용에 따른 통증 변화 있음",
  measure_opening_lip: "개구비 (입술 기준)",
  measure_opening_chin: "개구비 (턱끝 기준)",
  measure_deflection: "최대 개구 시 좌우 치우침",
  measure_cycles: "개폐 사이클",
  retry_button: "다시 검사하기",
  home_button: "처음으로",
} as const;

export type StringKey = keyof typeof ko;
