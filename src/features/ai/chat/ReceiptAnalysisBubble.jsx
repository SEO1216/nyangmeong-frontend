import { ReceiptText } from 'lucide-react';
import { formatDate } from '@/utils/formatDate';
import { callName } from '@/utils/josa';
import { FAILURE } from '../receipt/receiptFailure';
import PetChoiceChips from './PetChoiceChips';
import AiAvatar from './AiAvatar';
import AnalyzingStatus from '@/components/AnalyzingStatus';
import useTypewriter, { messageTypingKey } from './useTypewriter';

const EMPTY_MARK = '—';
const AI_NOTICE =
  'AI가 자동으로 인식·판정한 결과이며 실수가 있을 수 있습니다. 저장 전에 반드시 확인해 주세요.';

const bubbleClass =
  'max-w-[592px] rounded-[4px_18px_18px_18px] border border-line bg-white px-4 py-3 text-[15px] leading-relaxed text-ink';
const noteClass =
  'mt-2 border-t border-dashed border-line pt-2 text-sm text-subtle';
const buttonClass =
  'h-8 rounded-md px-3 text-base font-semibold disabled:cursor-not-allowed disabled:border-0 disabled:bg-surface-3 disabled:text-line-strong';
const primaryClass = `${buttonClass} bg-brand-500 text-white enabled:hover:bg-brand-600`;
const secondaryClass = `${buttonClass} border border-line bg-white text-ink enabled:hover:bg-surface-2`;

const formatAmount = (amount) =>
  amount == null ? EMPTY_MARK : `${amount.toLocaleString()}원`;

/** 할인 합계: 하단 할인 + 구역 안 할인 */
const sumDiscount = (ocr) =>
  (ocr.btmDscntAmt ?? 0) +
  ocr.sections.reduce((sum, section) => sum + (section.dscntAmt ?? 0), 0);

/**
 * 카드 표시 칸: 분석 응답 ocr 그대로
 * 결제 금액은 recptAmt(할인 후), 총금액은 결제 금액 + 할인 합계(할인 전)
 * 반려동물 구역별 금액은 구역 이름(없으면 고른 반려동물 이름)을 칸 제목으로, 처방 약품은 구역별 약품 수 합
 */
const buildRows = (ocr, pet) => {
  const discount = sumDiscount(ocr);
  return [
    ['병원명', ocr.hsptlNm ?? EMPTY_MARK],
    ['검진일', ocr.ckupYmd ? formatDate(ocr.ckupYmd) : EMPTY_MARK],
    [
      '총금액',
      formatAmount(ocr.recptAmt == null ? null : ocr.recptAmt + discount),
    ],
    ['할인', discount ? `-${discount.toLocaleString()}원` : '없음'],
    ['결제 금액', formatAmount(ocr.recptAmt)],
    [
      '처방 약품',
      `${ocr.sections.reduce((sum, section) => sum + section.drugs.length, 0)}건`,
    ],
    ...ocr.sections.map((section) => [
      section.sectionNm ?? pet.petNm,
      formatAmount(section.sbttlAmt),
    ]),
  ];
};

/** AI 아바타 + 내용 */
function AiRow({ avatarPet, children }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <AiAvatar pet={avatarPet} />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
        {children}
      </div>
    </div>
  );
}

/**
 * 인식 성공 요약 글: 다른 답변처럼 앞에서부터 펼친다(동작 줄이기면 바로 전체)
 * - 키는 저장된 요약 메시지 키: 펼치는 동안 뒤 저장 확인 카드를 숨기고, 대화 목록이 그 메시지를 다시 그려도 처음부터 펼치지 않는다
 */
function SummaryText({ text, summarySn }) {
  const key = summarySn == null ? null : messageTypingKey(summarySn);
  const typed = useTypewriter(text, true, key, key);
  return <p className={`${bubbleClass} whitespace-pre-wrap`}>{typed.text}</p>;
}

/** 결과 미리보기 카드 */
function ResultCard({ result, pet, isDismissed, onConfirm, onDismiss }) {
  return (
    <section
      aria-label="영수증 분석 결과"
      className="w-full max-w-[520px] rounded-[14px] border border-line bg-white p-5"
    >
      <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
        <ReceiptText aria-hidden="true" className="size-5 text-brand-500" />
        영수증을 이렇게 읽었어요.
      </h2>

      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 rounded-[10px] bg-surface-2 p-4">
        {buildRows(result.ocr, pet).map(([label, value], index) => (
          <div key={index} className="min-w-0">
            <dt className="text-sm text-subtle">{label}</dt>
            <dd className="break-words text-base font-semibold text-ink tabular-nums">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <p className={noteClass}>{AI_NOTICE}</p>

      {isDismissed ? (
        <p className={noteClass}>취소됨</p>
      ) : (
        <div className="mt-4 flex gap-2">
          <button type="button" className={primaryClass} onClick={onConfirm}>
            확인 후 저장
          </button>
          <button type="button" className={secondaryClass} onClick={onDismiss}>
            취소
          </button>
        </div>
      )}
    </section>
  );
}

/**
 * [대화창 영수증 분석 말풍선]
 * - 보낸 이미지·글 + 단계별 AI 말풍선 (SCR-AIM-013), 글은 분석에 쓰지 않음
 * - 인식 성공은 AI 요약(summary) 아래 영수증 저장 확인 카드(대화 목록이 그림, 추가-3). 카드를 못 만들면 미리보기 카드 [확인 후 저장] → 인식 결과 확인 모달
 * - 실패 [직접 입력]은 검진기록 등록 확인 카드를 띄우고 버튼을 거둔다('manual', 추가-2)
 */
export default function ReceiptAnalysisBubble({
  receipt,
  pets,
  onChoosePet,
  onCancel,
  onConfirm,
  onDismiss,
  onRetry,
  onManualInput,
  avatarPet,
}) {
  const { status, pet, result, failure } = receipt;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-end gap-2">
        <img
          src={receipt.previewUrl}
          alt={receipt.file.name}
          width="160"
          height="120"
          className="h-[120px] w-40 rounded-[10px] border border-line object-cover"
        />
        {receipt.text && (
          <p className="max-w-[592px] whitespace-pre-wrap rounded-[18px_4px_18px_18px] border border-fab-line bg-accent-300 px-4 py-3 text-[15px] leading-relaxed text-ink">
            {receipt.text}
          </p>
        )}
      </div>

      {status === 'choosing' && (
        <>
          <AiRow avatarPet={avatarPet}>
            <p className={bubbleClass}>어느 반려동물의 영수증인가요?</p>
          </AiRow>
          <PetChoiceChips
            pets={pets}
            isDisabled={false}
            onSelect={onChoosePet}
          />
        </>
      )}

      {(status === 'analyzing' ||
        status === 'carding' ||
        status === 'cancelled') && (
        <AiRow avatarPet={avatarPet}>
          <div role="status" className={bubbleClass}>
            <p>
              <AnalyzingStatus>
                {callName(pet.petNm)}의 영수증을 분석하고 있어요
              </AnalyzingStatus>
            </p>
            {status === 'cancelled' && <p className={noteClass}>취소됨</p>}
          </div>
          {status === 'analyzing' && (
            <button type="button" className={secondaryClass} onClick={onCancel}>
              취소
            </button>
          )}
        </AiRow>
      )}

      {status === 'carded' && receipt.summary && (
        <AiRow avatarPet={avatarPet}>
          <SummaryText
            text={receipt.summary}
            summarySn={receipt.savedUntilSn}
          />
        </AiRow>
      )}

      {(status === 'result' || status === 'dismissed') && (
        <AiRow avatarPet={avatarPet}>
          <ResultCard
            result={result}
            pet={pet}
            isDismissed={status === 'dismissed'}
            onConfirm={onConfirm}
            onDismiss={onDismiss}
          />
        </AiRow>
      )}

      {(status === 'failed' || status === 'manual') && (
        <AiRow avatarPet={avatarPet}>
          <div role="alert" className={bubbleClass}>
            <p className="font-semibold">{FAILURE[failure].title}</p>
            <p>{FAILURE[failure].message}</p>
          </div>
          {status === 'failed' && (
            <div className="flex gap-2">
              <button type="button" className={primaryClass} onClick={onRetry}>
                다시 올리기
              </button>
              <button
                type="button"
                className={secondaryClass}
                onClick={onManualInput}
              >
                직접 입력
              </button>
            </div>
          )}
        </AiRow>
      )}
    </div>
  );
}
