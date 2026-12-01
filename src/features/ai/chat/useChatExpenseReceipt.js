import { useEffect, useRef, useState } from 'react';
import { useAnalyzeChatExpenseReceipt, useSaveExpenseCard } from '../queries';
import {
  SERVER_ANALYZE_GUARD_MS,
  getFailureByCode,
  isEmptyOcr,
} from '../receipt/receiptFailure';

/** 가계부 영수증 추출 0건: 진료 영수증 빈 결과이고 사용처도 없음 */
const isEmptyExpenseOcr = (ocr) => isEmptyOcr(ocr) && ocr.expndPlcusNm == null;

/** 화면 실패 종류 → expense-card 결과 */
const RESULT_BY_FAILURE = {
  empty: 'FAILED',
  timeout: 'ERROR',
  error: 'ERROR',
};

/**
 * [대화창 가계부 영수증 분석 흐름] (FN-AIM-013-13, ai 저장소 docs/api/chat.md expense-card)
 * - image-intent가 EXPENSE_RECEIPT로 판단해 사진 턴을 저장한 방에서: 분석(/ai/receipts, 가계부 출처) → expense-card
 * - expense-card가 요약 AI 메시지를 저장하고 지출 등록 확인 카드(draft_expense)를 준다: 요약은 저장 메시지로 보이고 카드는 onCard
 * - 추출 0건·시간 초과·오류·취소도 expense-card에 결과만 보내 요약 글을 남긴다(카드 없음)
 * - 카드를 못 만들면(NO_TOOL) 또는 결과 저장이 실패하면 onNoCard: 화면은 [가계부 열기]를 보인다
 * - status: 'analyzing' | 'saving' | 'done' | null
 */
export default function useChatExpenseReceipt({ onSaved, onCard, onNoCard }) {
  const analyze = useAnalyzeChatExpenseReceipt();
  const saveCard = useSaveExpenseCard();
  const abortRef = useRef(null);
  const timerRef = useRef(null);
  const isTimedOutRef = useRef(false);
  /** 지금 분석의 번호: 지난 분석의 응답이 새 분석을 고치지 않게 */
  const idRef = useRef(0);
  /** { id, aiCnvrsRoomSn, afterMsgSn, petSn, status } */
  const [expense, setExpense] = useState(null);
  const status = expense?.status ?? null;

  /** 화면을 떠날 때 진행 중인 분석 중단 */
  useEffect(
    () => () => {
      clearTimeout(timerRef.current);
      abortRef.current?.abort();
    },
    [],
  );

  const update = (id, patch) =>
    setExpense((prev) => (prev?.id === id ? { ...prev, ...patch } : prev));

  /** 분석 결과를 expense-card로 저장: 요약 메시지 + 카드(인식 성공일 때만) */
  const save = (target, result, analysis) => {
    update(target.id, { status: 'saving' });
    saveCard.mutate(
      {
        aiCnvrsRoomSn: target.aiCnvrsRoomSn,
        result,
        petSn: target.petSn,
        ...(result === 'RECOGNIZED' && {
          recptSn: analysis.recptSn,
          ocr: analysis.ocr,
        }),
      },
      {
        onSuccess: ({ aiCnvrsRoomSn, messages, action, noCardReason }) => {
          if (target.id !== idRef.current) return;
          update(target.id, { status: 'done' });
          onSaved({ aiCnvrsRoomSn });
          if (action) {
            onCard({
              aiCnvrsRoomSn,
              action,
              afterMsgSn: target.afterMsgSn,
              anchorSn: messages.at(-1)?.aiCnvrsMsgSn ?? null,
            });
          } else if (noCardReason) {
            onNoCard();
          }
        },
        onError: () => {
          if (target.id !== idRef.current) return;
          update(target.id, { status: 'done' });
          onNoCard();
        },
      },
    );
  };

  /**
   * 분석 시작
   * - aiCnvrsRoomSn: image-intent가 사진 턴을 저장한 방, afterMsgSn: 사진 턴 앞 마지막 메시지 번호
   * - petSn: 글에 이름이 나온 아이 또는 한 마리(없으면 null = 공용 지출)
   */
  const start = ({ file, aiCnvrsRoomSn, afterMsgSn, petSn }) => {
    clearTimeout(timerRef.current);
    abortRef.current?.abort();
    idRef.current += 1;
    const target = {
      id: idRef.current,
      aiCnvrsRoomSn,
      afterMsgSn,
      petSn: petSn ?? null,
      status: 'analyzing',
    };
    setExpense(target);
    const controller = new AbortController();
    abortRef.current = controller;
    isTimedOutRef.current = false;
    timerRef.current = setTimeout(() => {
      isTimedOutRef.current = true;
      controller.abort();
    }, SERVER_ANALYZE_GUARD_MS);
    analyze.mutate(
      { file, signal: controller.signal },
      {
        onSuccess: (analysis) => {
          clearTimeout(timerRef.current);
          if (target.id !== idRef.current) return;
          if (isEmptyExpenseOcr(analysis.ocr)) {
            return save(target, RESULT_BY_FAILURE.empty);
          }
          save(target, 'RECOGNIZED', analysis);
        },
        onError: (error) => {
          clearTimeout(timerRef.current);
          if (target.id !== idRef.current) return;
          if (isTimedOutRef.current) {
            return save(target, RESULT_BY_FAILURE.timeout);
          }
          /** [취소]: 서버가 영수증 상태를 '취소'로 기록, 대화에는 취소 글 */
          if (controller.signal.aborted) return save(target, 'CANCELED');
          save(target, RESULT_BY_FAILURE[getFailureByCode(error.code)]);
        },
      },
    );
  };

  /** 분석 중 [취소] */
  const cancel = () => abortRef.current?.abort();

  /** 대화를 옮기거나 새 첨부: 진행 중인 분석은 끊고 저장하지 않는다 */
  const reset = () => {
    clearTimeout(timerRef.current);
    idRef.current += 1;
    abortRef.current?.abort();
    setExpense(null);
  };

  return {
    expense,
    status,
    isBusy: status === 'analyzing' || status === 'saving',
    start,
    cancel,
    reset,
  };
}
