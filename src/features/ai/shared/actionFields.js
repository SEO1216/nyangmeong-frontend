/**
 * 확인 카드(ACTION) 칸의 표시 이름: 칸 이름은 Java 요청 DTO 그대로(ai 저장소 docs/api/chat.md ActionCard)
 * - 계약에 표시 이름이 없어 도구들의 칸을 여기에 둔다, 없는 칸은 칸 이름을 그대로 보인다
 */
export const ACTION_FIELD_NAMES = {
  petSn: '반려동물',
  /** 건강 일지 */
  dailyRcdIdctCd: '기록 지표',
  rcdDt: '기록 일시',
  rcdNvl: '수치',
  crsdSttsCd: '상태',
  /** 월 지출 한도 */
  mmExpndLimAmt: '월 지출 한도',
  /** 일정 */
  schdlKndCd: '일정 종류',
  schdlDt: '일정 일시',
  hrInptYn: '시간 입력',
  ckupTypeCd: '검진유형',
  hsptlNm: '병원명',
  schdlNm: '일정명',
  memoCn: '메모',
  cldrBadgeColrCd: '캘린더 뱃지 색상',
  /** 케어 항목 */
  careArtclNm: '항목명',
  rprsIconId: '대표 아이콘',
  careZoneCd: '반복 유형',
  careCycleCd: '주기',
  cycleDrctInptDayCnt: '주기(일)',
  lastCmptnYmd: '마지막으로 한 날',
  /** 지출 */
  expndYmd: '지출일',
  expndClsfCd: '분류',
  common: '공통 지출',
  expndAmt: '금액',
  /** 지출 등록 반려동물별 금액 줄 */
  lines: '반려동물별 금액',
  /** 입력 방식: 값이 있으면 카드에서 숨기고 비어 오면 보인다(actionForm HIDDEN_ROW_FIELDS) */
  expndInptMthCd: '입력 방식',
  dtlMttr: '상세 내용',
  expndPlcusNm: '사용처',
  /** 영수증 저장 카드(draft_receipt_save) 반려동물별 줄 */
  pets: '반려동물별 기록',
  amt: '금액',
  expenseYn: '가계부 기록',
  drugs: '처방약',
  /** 지출 여러 건·조건 전체 삭제(2026-11-27) */
  expndSn: '지출',
  expectedCnt: '삭제할 건수',
  startYmd: '시작일',
  endYmd: '종료일',
  excludeExpndSn: '빼고 지울 지출',
  /** 반려동물 */
  petNm: '이름',
  petSeCd: '종류',
  vrtyDrctInptNm: '품종(직접 입력)',
  petBrdt: '생일',
  chipNo: '동물등록번호',
  petGndrCd: '성별',
  nutrYn: '중성화',
  bdwgRngDrctInptYn: '체중 범위 입력',
  petBdwg: '몸무게',
  goalBdwg: '목표 몸무게',
  minBdwg: '최소 몸무게',
  maxBdwg: '최대 몸무게',
  colrCd: '털색',
  colrDrctInptNm: '털색(직접 입력)',
  chrcCn: '특징',
  algyCn: '알레르기',
  dssCn: '질환',
  goalBdwgReset: '목표 초기화',
  /** 반려동물 쓰기 카드(2026-11-27): 등록·공동양육 초대·착용·구매 */
  vrtySn: '품종',
  invtnTrgtEml: '초대할 이메일',
  petSns: '반려동물',
  jntBrupInvtnSn: '초대',
  hldItemSns: '착용 아이템',
  itemSns: '아이템',
  /** 회원 닉네임·프로필 사진 수정(2026-11-27) */
  mbrNcnm: '닉네임',
  profilePhoto: '프로필 사진',
  profilePhotoReset: '기본 이미지로',
  /** 플레이스 즐겨찾기 저장(2026-11-27) */
  plcSn: '장소',
  /** 검진기록·처방·기타 검사·반복 예방 등록(2026-11-27) */
  ckupYmd: '검진일',
  reptPrvntArtclCd: '예방 항목',
  reptCycleCd: '주기',
  bgngYmd: '시작일',
  /** 검사 수치 */
  ckupRcdSn: '검진기록',
  values: '검사 수치',
  inspArtclCd: '항목',
  inspArtclDrctInptNm: '항목(직접 입력)',
  rsltNvl: '수치',
  unitNm: '단위',
  refLlmtNvl: '참고 하한',
  refUplmtNvl: '참고 상한',
  /** 지속 관찰 항목 */
  obsrvArtclNm: '항목 이름',
  obsrvRegnCd: '부위',
  obsrvRegnDtlNm: '세부 위치',
  obsrvDt: '관찰 일시',
  obsrvSz: '크기',
  file: '사진',
  /** 수정 카드(2026-11-25): 건강기록 입력 창과 같은 이름 */
  ckupCn: '검진 내용',
  ckupMemoCn: '검진 메모',
  mdcnNm: '약품명',
  mdcnBgngYmd: '복용 시작일',
  mdcnEndYmd: '복용 종료일',
  dayMdcnNmtm: '1일 복용 횟수',
  prscSttsCd: '복용 상태',
  careRfltYn: '주기 체크',
  inspNm: '검사명',
  inspRsltCn: '검사 결과',
  refRange: '참고 범위',
  obsrvChgCd: '변화',
  /** 알림 설정 저장(2026-11-27): 알림 설정 화면과 같은 글 */
  emlNotiRcptnYn: '이메일로 받기',
  inappNotiRcptnYn: '앱 알림 받기',
  careSchdlNotiRcptnYn: '케어 일정 알림',
  leadTimes: '사전 알림 시점',
  mtchDlngNotiRcptnYn: '거래 상태 알림',
  cmntNotiRcptnYn: '댓글 알림',
  lostExpryNotiRcptnYn: '실종글 만료 예고',
  expndLimNotiRcptnYn: '지출 한도 초과',
};

/** 칸 표시 이름 */
export const actionFieldName = (field) => ACTION_FIELD_NAMES[field] ?? field;

/** 표시 이름이 있는 칸인지(확인 카드 모음 화면이 이름표 없는 칸을 찾는다) */
export const hasActionFieldName = (field) => field in ACTION_FIELD_NAMES;

/**
 * 칸 값 단위: 칸 이름에 두지 않고 값 뒤에 붙인다("4.2kg"·"30,000원")
 * - 관찰 크기는 건강 일지 관찰 기록과 같은 mm, 검사 수치는 단위 칸이 따로 있어 두지 않는다
 */
export const ACTION_FIELD_UNITS = {
  mmExpndLimAmt: '원',
  expndAmt: '원',
  amt: '원',
  petBdwg: 'kg',
  goalBdwg: 'kg',
  minBdwg: 'kg',
  maxBdwg: 'kg',
  obsrvSz: 'mm',
};

/**
 * 건강 일지 수치(rcdNvl) 단위: 칸이 아니라 기록 지표(dailyRcdIdctCd)로 정한다(건강 일지 위젯과 같음)
 * - 체중 kg, 식사량 g, 음수량 ml, 산책 분. 배변상태는 수치가 없다
 * - 수정 카드(draft_daily_health_record_update)는 지표 칸이 오지 않아 단위 없이 보인다
 */
const INDICATOR_UNITS = {
  HLTC0014: 'kg',
  HLTC0015: 'g',
  HLTC0016: 'ml',
  HLTC0018: '분',
};

/** 칸 값 단위: 없으면 빈 글, 건강 일지 수치는 같은 카드의 기록 지표로 */
export const actionFieldUnit = (field, input) => {
  if (field === 'rcdNvl') {
    return INDICATOR_UNITS[input?.dailyRcdIdctCd] ?? '';
  }
  return ACTION_FIELD_UNITS[field] ?? '';
};

/**
 * 값 목록 칸(values)의 값 표시 이름: 도구 목록은 enum 상수 이름만 준다
 * - 알림 설정 사전 알림 시점은 알림 설정 화면(BEFORE_DAYS)과 같은 글
 */
export const ACTION_VALUE_NAMES = {
  leadTimes: { TODAY: '당일', D1: '1일 전', D3: '3일 전', D7: '7일 전' },
};

/** 값 표시 이름: 없으면 상수 이름 그대로 */
export const actionValueName = (field, value) =>
  ACTION_VALUE_NAMES[field]?.[value] ?? String(value);
