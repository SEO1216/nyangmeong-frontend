/**
 * [프론트가 만드는 검진기록 등록 확인 카드] (SCR-AIM-013 추가-2·4)
 * - 대화 안 등록은 모달이 아니라 확인 카드로 보인다(사람 요청 2026-11-30). AI 응답 없이 화면이 바로 띄우는 카드라 칸 규칙을 여기 둔다
 * - 칸 이름·규칙은 Java 요청(ReceiptCheckupCreateRequest·CheckupCreateRequest)과 ai 도구 목록의 같은 도구와 같다.
 *   결과는 같은 도구 이름으로 action-result에 저장한다(ai가 tool·input을 도구 규칙으로 검사)
 * - 영수증 번호가 있으면(영수증 인식 실패 [직접 입력]) 그 영수증에 연결해 등록, 없으면 직접 등록
 * - 반려동물은 정해진 아이로 고정, 검진 내용·메모는 필수가 아니라 카드에 두지 않는다(다른 확인 카드와 같은 규칙: 빈 필수 칸만 받음)
 */

/** 영수증 [직접 입력] 검진기록 등록(Java POST /api/receipts/{recptSn}/checkups?petSn=) */
export const RECEIPT_CHECKUP_TOOL = 'draft_receipt_checkup';
/** 검진기록 직접 등록(Java POST /api/pets/{petSn}/checkups) */
export const CHECKUP_TOOL = 'draft_checkup';

/** 병원명 최대 길이(Java @Size) */
const MAX_HOSPITAL_NAME_LENGTH = 80;

/** 검진 칸: 검진일·병원명·검진 종류(HLTG01) */
const checkupParams = (checkupTypes) => ({
  ckupYmd: { type: 'date', required: true, in: 'body' },
  hsptlNm: {
    type: 'string',
    required: true,
    maxLength: MAX_HOSPITAL_NAME_LENGTH,
    in: 'body',
  },
  ckupTypeCd: {
    type: 'code',
    required: true,
    codes: checkupTypes.map(({ cd, nm }) => ({ cd, nm })),
    in: 'body',
  },
});

/** AI 확인 카드와 같은 모양의 나머지 칸 */
const cardBase = (pet) => ({
  rules: [],
  missing: ['ckupYmd', 'hsptlNm', 'ckupTypeCd'],
  petChoices: [],
  petNm: pet.petNm,
  notice: null,
  targetText: null,
});

/**
 * 검진기록 등록 카드
 * - recptSn: 연결할 영수증 번호(없으면 직접 등록), pet: { petSn, petNm }, checkupTypes: [{ cd, nm }]
 */
export const buildCheckupCard = ({ recptSn, pet, checkupTypes }) => {
  if (recptSn) {
    return {
      ...cardBase(pet),
      tool: RECEIPT_CHECKUP_TOOL,
      domain: 'expense',
      label: '영수증 검진기록 등록',
      call: { method: 'POST', path: '/api/receipts/{recptSn}/checkups' },
      params: {
        recptSn: { type: 'long', required: true, in: 'path' },
        petSn: { type: 'long', required: true, in: 'query' },
        /** 실행할 때 화면이 만드는 칸: 필수로 세지 않는다(ai 카드의 generated 칸과 같음) */
        idmptDmndId: { type: 'string', generated: 'uuid', in: 'body' },
        ...checkupParams(checkupTypes),
      },
      input: { recptSn, petSn: pet.petSn },
    };
  }
  return {
    ...cardBase(pet),
    tool: CHECKUP_TOOL,
    domain: 'health',
    label: '검진기록 등록',
    call: { method: 'POST', path: '/api/pets/{petSn}/checkups' },
    params: {
      petSn: { type: 'long', required: true, in: 'path' },
      ...checkupParams(checkupTypes),
    },
    input: { petSn: pet.petSn },
  };
};
