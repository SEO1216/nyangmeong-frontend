/**
 * 같은 도구 카드 묶기(FN-AIM-012-04): 한 응답(group)에서 바로 이어지는 같은 도구 카드를 한 덩어리로
 * - 반려동물마다 값이 다르면 서버가 같은 도구 카드를 아이마다 한 장씩 준다. 화면은 한 박스에 블록으로 보인다
 * - 덩어리: { key, items, afterSn, anchorSn, resultMsgSn, hiddenSns }
 *   - 1장이면 그 카드 자리 그대로(resultMsgSn = 그 카드 결과)
 *   - 2장 이상이고 결과 메시지가 모두 목록에 있으면 첫 결과 자리에 결과 줄을 모아 보이고 나머지 결과 메시지는 숨긴다
 *   - 아직 처리 전 카드가 있으면 카드 자리(답변 뒤)에 박스, 먼저 끝난 카드의 결과 메시지는 박스 안에 보이고 목록에서는 숨긴다
 */
export const groupSameTool = (items, messages) => {
  const chunks = [];
  items.forEach((item) => {
    const last = chunks.at(-1);
    const prev = last?.at(-1);
    if (
      prev &&
      prev.group === item.group &&
      prev.card.tool === item.card.tool
    ) {
      last.push(item);
      return;
    }
    chunks.push([item]);
  });
  const listed = new Set(messages.map((message) => message.aiCnvrsMsgSn));
  return chunks.map((chunk) => {
    const [first] = chunk;
    const base = {
      key: first.key,
      items: chunk,
      afterSn: first.afterSn,
      anchorSn: first.anchorSn,
    };
    if (chunk.length === 1) {
      return { ...base, resultMsgSn: first.resultMsgSn, hiddenSns: [] };
    }
    const resultSns = chunk
      .map((item) => item.resultMsgSn)
      .filter((sn) => sn != null && listed.has(sn));
    if (resultSns.length === chunk.length) {
      const [shown, ...rest] = [...resultSns].sort((a, b) => a - b);
      return { ...base, resultMsgSn: shown, hiddenSns: rest };
    }
    return { ...base, resultMsgSn: null, hiddenSns: resultSns };
  });
};
