/**
 * [매칭 실패 폴백]
 * - 실패 안내 문구와 연속 실패 횟수
 * - 횟수와 마지막 실패 메시지 번호는 브라우저 sessionStorage에 대화별로 보관 -> 새로고침 유지, 창을 닫으면 초기화
 */

/** 실패 안내 문구 */
export const FALLBACK_MESSAGE =
  '질문을 이해하지 못했어요. 다시 입력하거나 아래에서 선택해 주세요.';

/** 고객센터 안내를 보이는 연속 실패 횟수 */
export const FAQ_FAIL_COUNT = 2;

const storageKey = (aiCnvrsRoomSn) => `aiFallbackCount:${aiCnvrsRoomSn}`;
/** 마지막 실패 AI 메시지 번호: ai가 실패 안내 글을 LLM으로 써서 글로는 실패 말풍선을 가릴 수 없다 */
const msgSnKey = (aiCnvrsRoomSn) => `aiFallbackMsgSn:${aiCnvrsRoomSn}`;

/** 실패 없음 */
export const NO_FALLBACK = { count: 0, msgSn: null };

/** 연속 실패 횟수·마지막 실패 메시지 번호 조회 */
export const getFallback = (aiCnvrsRoomSn) => {
  try {
    const msgSn = Number(sessionStorage.getItem(msgSnKey(aiCnvrsRoomSn)));
    return {
      count: Number(sessionStorage.getItem(storageKey(aiCnvrsRoomSn))) || 0,
      msgSn: msgSn || null,
    };
  } catch {
    return NO_FALLBACK;
  }
};

/** 연속 실패 횟수 증가 + 이번 실패 안내 메시지 번호 보관 */
export const increaseFallback = (aiCnvrsRoomSn, msgSn) => {
  const next = {
    count: getFallback(aiCnvrsRoomSn).count + 1,
    msgSn: msgSn ?? null,
  };
  try {
    sessionStorage.setItem(storageKey(aiCnvrsRoomSn), String(next.count));
    if (next.msgSn == null) sessionStorage.removeItem(msgSnKey(aiCnvrsRoomSn));
    else sessionStorage.setItem(msgSnKey(aiCnvrsRoomSn), String(next.msgSn));
  } catch {
    /** 저장소 사용 불가 시 화면 상태로만 집계 */
  }
  return next;
};

/** 연속 실패 횟수·메시지 번호 초기화 */
export const resetFallback = (aiCnvrsRoomSn) => {
  try {
    sessionStorage.removeItem(storageKey(aiCnvrsRoomSn));
    sessionStorage.removeItem(msgSnKey(aiCnvrsRoomSn));
  } catch {
    /** 저장소 사용 불가 시 화면 상태로만 집계 */
  }
  return NO_FALLBACK;
};
