import { useEffect, useRef, useState } from 'react';
import {
  useAnalyzeChatReceipt,
  useSaveReceiptCard,
  useSaveReceiptResult,
} from '../queries';
import {
  SERVER_ANALYZE_GUARD_MS,
  getFailureByCode,
  isEmptyOcr,
} from '../receipt/receiptFailure';

/** 화면 실패 종류 → receipt-result 결과 */
const RESULT_BY_FAILURE = {
  empty: 'FAILED',
  timeout: 'ERROR',
  error: 'ERROR',
};

/**
 * [대화창 영수증 분석 흐름]
 * - 반려동물 되묻기 → 분석(/ai/receipts) → 결과 카드·실패·취소 (SCR-AIM-013)
 * - 사진 메시지는 image-intent가 그 방(aiCnvrsRoomSn)에 이미 저장, 분석이 끝나면 receipt-result로 요약 한 줄만 저장
 * - 인식 성공은 receipt-card로 요약 + 영수증 저장 확인 카드(onCard, 추가-3). 카드를 못 만들거나 오류면 미리보기 카드([확인 후 저장] 모달)
 * - 결과 카드 [취소]는 저장 안 함
 * - 이 말풍선이 사진·글을 같이 보여 주므로, 떠 있는 동안 afterMsgSn 뒤 저장 메시지(사진 턴 ~ 요약)는 화면에서 숨김
 * - registeredRecptSns: 대화로 검진기록을 등록한 영수증 번호. 실패 말풍선의 영수증이 들어 있으면 [직접 입력]을 거둔다('manual')
 */
export default function useChatReceipt({
  onSaved,
  onCard,
  registeredRecptSns = [],
}) {
  const analyze = useAnalyzeChatReceipt();
  const saveResult = useSaveReceiptResult();
  const saveCard = useSaveReceiptCard();
  const abortRef = useRef(null);
  const timerRef = useRef(null);
  const isTimedOutRef = useRef(false);
  /** 지금 말풍선의 번호: 지난 분석의 응답이 새 말풍선을 고치지 않게 */
  const idRef = useRef(0);
  /** { id, file, text, previewUrl, aiCnvrsRoomSn, afterMsgSn, pet, status, result, failure, savedUntilSn, summary } */
  const [stored, setStored] = useState(null);
  /** 말로 등록한 영수증이면 [직접 입력]을 누른 것과 같이 본다(같은 영수증 두 번 등록은 409) */
  const isRegistered =
    stored?.status === 'failed' &&
    stored.result?.recptSn != null &&
    registeredRecptSns.includes(Number(stored.result.recptSn));
  const receipt = isRegistered ? { ...stored, status: 'manual' } : stored;
  const setReceipt = setStored;
  /**
   * 'choosing' | 'analyzing' | 'carding'(저장 카드 받는 중) | 'carded'(요약 + 저장 카드) | 'result'(미리보기)
   * | 'failed' | 'manual'(실패 뒤 [직접 입력] 카드를 띄움) | 'cancelled' | 'dismissed'
   */
  const status = receipt?.status ?? null;

  /** 미리보기 주소 해제 */
  const previewUrl = receipt?.previewUrl;
  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  /** 화면을 떠날 때 진행 중인 분석 중단 */
  useEffect(
    () => () => {
      clearTimeout(timerRef.current);
      abortRef.current?.abort();
    },
    [],
  );

  const update = (id, patch) =>
    setReceipt((prev) => (prev?.id === id ? { ...prev, ...patch } : prev));

  /** 분석 결과를 대화 이력에 저장: recptSn은 영수증을 만든 실패일 때만 */
  const save = (target, result, ocr, recptSn) =>
    saveResult.mutate(
      { aiCnvrsRoomSn: target.aiCnvrsRoomSn, result, ocr, recptSn },
      {
        onSuccess: ({ aiCnvrsRoomSn, messages }) => {
          update(target.id, {
            aiCnvrsRoomSn,
            savedUntilSn: messages.at(-1)?.aiCnvrsMsgSn ?? null,
          });
          onSaved({ aiCnvrsRoomSn });
        },
      },
    );

  /**
   * 인식 성공: receipt-card로 요약 + 저장 카드. 카드 없음(NEEDS_FORM·NO_TOOL)은 미리보기, 오류면 receipt-result로 요약만 저장하고 미리보기
   */
  const card = (target, result) =>
    saveCard.mutate(
      {
        aiCnvrsRoomSn: target.aiCnvrsRoomSn,
        recptSn: result.recptSn,
        petSn: target.pet.petSn,
        ocr: result.ocr,
      },
      {
        onSuccess: ({ aiCnvrsRoomSn, messages, action }) => {
          const last = messages.at(-1);
          update(target.id, {
            aiCnvrsRoomSn,
            savedUntilSn: last?.aiCnvrsMsgSn ?? null,
            status: action ? 'carded' : 'result',
            summary: last?.cnvrsCn ?? null,
          });
          onSaved({ aiCnvrsRoomSn });
          if (action) {
            onCard({
              action,
              afterMsgSn: target.afterMsgSn,
              anchorSn: last?.aiCnvrsMsgSn ?? null,
            });
          }
        },
        onError: () => {
          update(target.id, { status: 'result' });
          save(target, 'RECOGNIZED', result.ocr);
        },
      },
    );

  const run = (target) => {
    const controller = new AbortController();
    abortRef.current = controller;
    isTimedOutRef.current = false;
    timerRef.current = setTimeout(() => {
      isTimedOutRef.current = true;
      controller.abort();
    }, SERVER_ANALYZE_GUARD_MS);
    analyze.mutate(
      {
        petSn: target.pet.petSn,
        file: target.file,
        signal: controller.signal,
      },
      {
        onSuccess: (result) => {
          clearTimeout(timerRef.current);
          /** 추출 0건도 영수증은 만들어짐: 직접 입력에 recptSn 전달 */
          if (isEmptyOcr(result.ocr)) {
            update(target.id, { status: 'failed', failure: 'empty', result });
            return save(
              target,
              RESULT_BY_FAILURE.empty,
              undefined,
              result.recptSn,
            );
          }
          update(target.id, { status: 'carding', result });
          card(target, result);
        },
        onError: (error) => {
          clearTimeout(timerRef.current);
          if (isTimedOutRef.current) {
            update(target.id, { status: 'failed', failure: 'timeout' });
            return save(target, RESULT_BY_FAILURE.timeout);
          }
          if (controller.signal.aborted) {
            /** 화면을 떠나며 끊은 것은 저장 없음 */
            if (target.id !== idRef.current) return;
            update(target.id, { status: 'cancelled' });
            return save(target, 'CANCELED');
          }
          const failure = getFailureByCode(error.code);
          update(target.id, { status: 'failed', failure });
          save(target, RESULT_BY_FAILURE[failure]);
        },
      },
    );
  };

  /**
   * 첨부 전송: 반려동물이 정해지면 바로 분석, 아니면 되묻기
   * afterMsgSn: 보내기 전 대화의 마지막 메시지 번호(없으면 0)
   * aiCnvrsRoomSn: image-intent가 사진 턴을 저장한 방, pet: 분석할 반려동물
   */
  const start = ({ file, text, aiCnvrsRoomSn, afterMsgSn, pet }) => {
    if (analyze.isPending) return;
    idRef.current += 1;
    const next = {
      id: idRef.current,
      file,
      text,
      previewUrl: URL.createObjectURL(file),
      aiCnvrsRoomSn,
      afterMsgSn,
      pet,
      status: pet ? 'analyzing' : 'choosing',
      result: null,
      failure: null,
      savedUntilSn: null,
      summary: null,
    };
    setReceipt(next);
    if (pet) run(next);
  };

  /** 되묻기 칩 선택 */
  const choosePet = (pet) => {
    if (status !== 'choosing') return;
    update(receipt.id, { pet, status: 'analyzing' });
    run({ ...receipt, pet });
  };

  /** 분석 중 [취소]: 요청을 끊으면 서버가 영수증 상태를 '취소'로 기록 */
  const cancel = () => abortRef.current?.abort();

  /** 실패 뒤 [직접 입력]: 검진기록 등록 카드를 띄웠으니 버튼을 거둔다 */
  const markManual = () => update(receipt.id, { status: 'manual' });

  /** 결과 카드 [취소]: 저장 없이 '취소됨' 표시 */
  const dismiss = () => update(receipt.id, { status: 'dismissed' });

  const reset = () => {
    clearTimeout(timerRef.current);
    idRef.current += 1;
    abortRef.current?.abort();
    setReceipt(null);
  };

  return {
    receipt,
    status,
    isBusy:
      status === 'choosing' || status === 'analyzing' || status === 'carding',
    start,
    choosePet,
    cancel,
    dismiss,
    markManual,
    reset,
  };
}
