/**
 * [처리 전 확인 카드 보관] 브라우저 sessionStorage에 회원·대화별로 보관 (※신규 정책, 사람 결정 2026-11-30)
 * - 카드는 서버에 저장되지 않아(AI 계약) 새로고침·방 이동이면 사라진다. 같은 탭에서 다시 열면 되살린다
 * - 창(탭)을 닫으면 사라진다. 나중에 AI 서버가 카드를 저장하면 이 파일은 빠진다
 * - 이어 가기 토큰(agentToken)·붙인 파일(Blob)·오류 상태는 보관하지 않는다
 */

const storageKey = (mbrSn, aiCnvrsRoomSn) =>
  `aiPendingCards:${mbrSn}:${aiCnvrsRoomSn}`;

/** 보관 모양: 카드 값과 자리만 */
const toStored = (item) => ({
  key: item.key,
  group: item.group,
  card: item.card,
  input: Object.fromEntries(
    Object.entries(item.input).filter(([, value]) => !(value instanceof Blob)),
  ),
  afterSn: item.afterSn,
  anchorSn: item.anchorSn,
  generated: item.generated,
});

/** 보관한 카드 목록: 없거나 읽을 수 없으면 [] */
export const readPendingCards = (mbrSn, aiCnvrsRoomSn) => {
  if (mbrSn == null || aiCnvrsRoomSn == null) return [];
  try {
    const parsed = JSON.parse(
      sessionStorage.getItem(storageKey(mbrSn, aiCnvrsRoomSn)),
    );
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

/** 그 대화의 처리 전 카드로 덮어쓰기: 0장이면 지운다 */
export const writePendingCards = (mbrSn, aiCnvrsRoomSn, items) => {
  if (mbrSn == null || aiCnvrsRoomSn == null) return;
  try {
    const key = storageKey(mbrSn, aiCnvrsRoomSn);
    if (items.length === 0) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(items.map(toStored)));
  } catch {
    /** 저장소 사용 불가·용량 초과면 화면 상태로만 둔다 */
  }
};

/** 그 대화의 보관 지우기(대화 삭제) */
export const clearPendingCards = (mbrSn, aiCnvrsRoomSn) =>
  writePendingCards(mbrSn, aiCnvrsRoomSn, []);
