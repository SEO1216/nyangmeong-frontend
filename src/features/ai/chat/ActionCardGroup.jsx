import { ClipboardCheck } from 'lucide-react';
import {
  BusyLine,
  CardButtons,
  CardStatusLines,
  ResultLine,
} from './ActionCard';
import {
  CARE_ITEM_TOOL,
  actionButton,
  isDeleteCard,
  missingFields,
} from './actionForm';
import ActionCardFields from './ActionCardFields';
import AiAvatar from './AiAvatar';

/** 블록의 반려동물 이름: 카드가 정했거나 고른 반려동물, 없으면 undefined */
const blockPetNm = (item) =>
  item.card.petNm ??
  item.card.petChoices?.find((pet) => pet.petSn === item.input.petSn)?.petNm;

/** 블록 머리: 카드가 정한 반려동물 이름, 못 정했으면 몇 번째 카드인지 */
const blockTitle = (item, index) => blockPetNm(item) ?? `${index + 1}번째`;

/** 결과 줄의 검진상세 바로가기용 검진기록 번호(B-07) */
const itemCkupRcdSn = (item) =>
  item.input.ckupRcdSn ?? item.card.input.ckupRcdSn;

/**
 * [같은 도구 카드 한 박스(FN-AIM-012-04)]: 한 응답의 같은 도구 카드 여럿을 한 박스에 반려동물 블록으로
 * - 제목은 한 번(도구 이름 · N건), 블록마다 반려동물 이름과 칸(빈 칸·칸 오류·이름 칩은 그 블록 안), 블록 사이 구분선
 * - 버튼은 한 벌(사람 결정 2026-12-01): [확인]은 모든 블록에 빈 필수 칸이 없을 때만, 누르면 순서대로 모두 실행, [취소]는 모두 취소
 * - 먼저 끝난 카드는 그 블록 자리에 결과 줄, 모두 끝나면 결과 줄을 한 말풍선에 쌓는다(케어 캘린더 바로가기는 마지막 줄 아래 한 번)
 * - 받자마자 실행하는 카드(isAuto)는 블록을 그리지 않고 결과 줄만, 실행 중에는 "처리 중이에요" 줄(ActionCard와 같은 규칙)
 */
export default function ActionCardGroup({
  items,
  isActive,
  hasCalendarLink,
  isChoiceDisabled,
  onChoosePet,
  onConfirm,
  onCancel,
  onChangeInput,
  onRetrySave,
  avatarPet,
}) {
  const [{ card }] = items;
  const label = card.label ?? '요청';
  const isCareItem = card.tool === CARE_ITEM_TOOL;
  const button = actionButton(card);

  const isBlockShown = (item) =>
    item.status === 'pending' &&
    !item.resultText &&
    !(item.isAuto && !item.unsaved) &&
    (isActive || Boolean(item.unsaved) || item.isBusy);
  const shownBlocks = items.filter(isBlockShown);
  const results = items.filter((item) => item.resultText);
  /** 바로 실행 중이거나 차례를 기다리는 카드: 결과 줄 아래 "처리 중이에요" 한 줄(추가-1) */
  const isAutoRunning = items.some(
    (item) =>
      item.isAuto &&
      item.status === 'pending' &&
      !item.resultText &&
      !item.unsaved,
  );

  if (shownBlocks.length === 0) {
    if (results.length === 0 && !isAutoRunning) return null;
    const firstPetSn = items[0].input.petSn ?? items[0].card.input.petSn;
    const isAllDone = results.length === items.length;
    return (
      <div className="flex min-w-0 items-start gap-3">
        <AiAvatar pet={avatarPet} />
        <div className="flex max-w-[592px] flex-col gap-2 rounded-[4px_18px_18px_18px] border border-line bg-white px-4 py-3 tracking-[-0.03em]">
          {results.map((item, index) => (
            <ResultLine
              key={item.key}
              status={item.status}
              text={item.resultText}
              hasCalendarLink={
                isAllDone && hasCalendarLink && index === results.length - 1
              }
              petSn={firstPetSn}
              ckupRcdSn={itemCkupRcdSn(item)}
              isCareItem={isCareItem}
              memoKey={`action-result-${item.key}`}
            />
          ))}
          {isAutoRunning && <BusyLine label={label} />}
        </div>
      </div>
    );
  }

  const actable = items.filter(
    (item) => item.status === 'pending' && !item.resultText && !item.unsaved,
  );
  const isLocked =
    isChoiceDisabled || items.some((item) => item.isBusy || item.unsaved);
  const isConfirmDisabled =
    isLocked ||
    actable.length === 0 ||
    actable.some((item) => missingFields(item.card, item.input).length > 0);
  const keys = actable.map((item) => item.key);
  const hasButtons = isActive && actable.length > 0;

  return (
    <div className="flex min-w-0 items-start gap-3 tracking-[-0.03em]">
      <AiAvatar pet={avatarPet} />
      <section
        aria-label={`${label} 확인 카드 ${items.length}건`}
        aria-busy={items.some((item) => item.isBusy)}
        className="flex min-w-0 max-w-[592px] flex-1 flex-col gap-3 rounded-[4px_18px_18px_18px] border border-line bg-white px-4 py-3"
      >
        <h3 className="flex items-center gap-2 text-base font-semibold leading-[1.3] text-ink">
          <ClipboardCheck
            aria-hidden="true"
            className="size-[18px] shrink-0 text-brand-600"
          />
          {label}
          <span className="text-sm font-normal text-subtle">
            {items.length}건
          </span>
        </h3>
        {card.notice && (
          <p className="rounded-[10px] bg-tone-amber-bg px-3 py-2 text-sm leading-[22px] text-tone-amber-fg">
            {card.notice}
          </p>
        )}
        <ul className="flex flex-col">
          {items.map((item, index) => {
            if (item.resultText) {
              return (
                <li
                  key={item.key}
                  className="border-t border-line py-3 first:border-t-0 first:pt-0"
                >
                  <ResultLine
                    status={item.status}
                    text={item.resultText}
                    hasCalendarLink={false}
                    petSn={item.input.petSn}
                    ckupRcdSn={itemCkupRcdSn(item)}
                    isCareItem={isCareItem}
                    memoKey={`action-result-${item.key}`}
                  />
                </li>
              );
            }
            if (!isBlockShown(item)) return null;
            const isItemLocked =
              item.isBusy || Boolean(item.unsaved) || isChoiceDisabled;
            return (
              <li
                key={item.key}
                className="flex flex-col gap-3 border-t border-line py-3 first:border-t-0 first:pt-0 last:pb-0"
              >
                <p className="text-base font-semibold leading-[1.3] text-ink">
                  {blockTitle(item, index)}
                </p>
                {isDeleteCard(item.card) ? (
                  <p className="text-base leading-6 break-keep text-ink-2">
                    {item.card.targetText ?? '무엇을 지울지 말로 알려 주세요'}
                  </p>
                ) : (
                  <ActionCardFields
                    card={item.card}
                    input={item.input}
                    fieldErrors={item.fieldErrors}
                    isActive={isActive}
                    isDisabled={isItemLocked}
                    onChoosePet={onChoosePet}
                    onChangeInput={(patch) => onChangeInput(item.key, patch)}
                    photoFields={item.photoFields}
                    isPhotoAsked={item.isPhotoAsked}
                    isPetInTitle={blockPetNm(item) != null}
                  />
                )}
                <CardStatusLines
                  item={item}
                  onRetrySave={() => onRetrySave(item.key)}
                />
              </li>
            );
          })}
        </ul>
        {hasButtons && (
          <CardButtons
            button={button}
            isLocked={isLocked}
            isConfirmDisabled={isConfirmDisabled}
            onCancel={() => onCancel(keys)}
            onConfirm={() => onConfirm(keys)}
          />
        )}
      </section>
    </div>
  );
}
