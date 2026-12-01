import { useEffect, useRef, useState } from 'react';
import { BTN_PRIMARY, BTN_SECONDARY } from '@/components/buttonStyles';
import { useSaveCheckupCard } from '../queries';

const REQUEST_FAILED = '잠시 뒤 다시 시도해 주세요.';

/** 검진기록 등록 카드가 끝났는데 저장되지 않은 상태: 다시 [검진기록 등록하기]를 보인다 */
const RETRY_STATUSES = ['cancelled', 'failed', 'dropped'];

/**
 * [대화창 검진기록 만들기] (SCR-AIM-013 추가-1·2, 추가-4)
 * - 검사결과지 분석 뒤 검진기록이 없을 때: 서버 요약 말풍선(먼저 등록할지 묻는 글은 ai가 저장) 바로 아래 버튼
 * - [검진기록 등록하기]면 대화 안에 검진기록 등록 확인 카드(onOpenCard, 대화 안 등록은 모달이 아니라 카드: 사람 요청 2026-11-30)
 * - 카드 저장이 끝나면(cardItem.status done) 같은 분석 결과로 checkup-card를 다시 불러 검사 수치 확인 카드를 받는다(onDone), PDF는 다시 분석하지 않음
 * - 카드를 취소·실패하면 버튼을 다시 보인다
 * - draft: { aiCnvrsRoomSn, pet, request }, cardItem: 이 버튼이 띄운 확인 카드 항목(없으면 null), onCancel: [나중에]
 */
export default function CheckupCreateCard({
  draft,
  cardItem,
  onOpenCard,
  onDone,
  onCancel,
}) {
  const saveCard = useSaveCheckupCard();
  const [errorMessage, setErrorMessage] = useState(null);
  /** 카드 하나당 한 번만 검사 수치 카드를 다시 받는다 */
  const requestedKeyRef = useRef(null);

  /** 같은 분석 결과로 확인 카드 다시 받기 */
  const requestCard = async () => {
    setErrorMessage(null);
    try {
      const saved = await saveCard.mutateAsync({
        aiCnvrsRoomSn: draft.aiCnvrsRoomSn,
        petSn: draft.pet.petSn,
        ...draft.request,
      });
      onDone(saved);
    } catch {
      setErrorMessage(
        `검진기록은 만들었어요. 검사 수치 카드를 받지 못했어요. ${REQUEST_FAILED}`,
      );
    }
  };

  const isCardDone = cardItem?.status === 'done';
  useEffect(() => {
    if (!isCardDone || requestedKeyRef.current === cardItem.key) return;
    requestedKeyRef.current = cardItem.key;
    requestCard();
    /* eslint-disable-next-line react-hooks/exhaustive-deps -- 카드가 저장된 시점에 한 번 */
  }, [isCardDone]);

  const isButtonShown =
    cardItem == null || RETRY_STATUSES.includes(cardItem.status);

  return (
    <div className="pl-12 tracking-[-0.03em]">
      {isButtonShown && (
        <div className="flex gap-2">
          <button type="button" className={BTN_PRIMARY} onClick={onOpenCard}>
            검진기록 등록하기
          </button>
          <button type="button" className={BTN_SECONDARY} onClick={onCancel}>
            나중에
          </button>
        </div>
      )}
      {errorMessage && (
        <p
          role="alert"
          className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm leading-[22px] text-danger"
        >
          {errorMessage}
          <button
            type="button"
            disabled={saveCard.isPending}
            className="font-semibold text-brand-600 underline disabled:opacity-60"
            onClick={requestCard}
          >
            다시 시도
          </button>
        </p>
      )}
    </div>
  );
}
