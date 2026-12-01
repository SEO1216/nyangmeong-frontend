import { useState } from 'react';
import ActionCard from '@/features/ai/chat/ActionCard';
import { fileFields, hasValues } from '@/features/ai/chat/actionForm';
import { hasActionFieldName } from '@/features/ai/shared/actionFields';
import { useChatPets } from '@/features/ai/queries';
import SkeletonCard from '@/components/SkeletonCard';
import { getTodayYmd } from '@/utils/formatDate';
import catalog from './actionCardCatalog.json';

/**
 * [확인 카드 모음] 개발용(IS_DEV): AI 확인 카드(CARD 도구)를 도구마다 두 장씩 실제 ActionCard로 그려 표시를 비교한다
 * - 빈 칸: 필수 칸을 비우고 반려동물은 이름 칩(가장 최근 카드처럼 카드에서 입력)
 * - 값 참: 칸 형식대로 예시 값(날짜 오늘, 코드 첫 코드, 숫자 1, 글 "예시", 목록 1줄, 반려동물 첫 아이)
 * - 버튼은 서버에 보내지 않는다. 카드가 원래 부르는 이름 조회(반려동물·초대 등)만 부른다
 * - actionCardCatalog.json 다시 만들기: 8081 GET /internal/ai/tools 응답 data.tools 중 kind CARD를
 *   { tool: name, label, verb?, domain, call, params, rules }로 옮기고, label·verb는 ai 저장소 data/tool_prompts.yaml의 같은 도구 label·verb
 *   (verb는 yaml에 있는 도구만. cancel_care_completion·cancel_last_dose의 '취소'는 ai 반영 전 가짜 값, 2026-12-01)
 */

const DOMAIN_NAMES = {
  health: '건강기록',
  expense: '가계부',
  pet: '반려동물',
  place: '플레이스',
  member: '회원',
  notification: '알림',
};

const SAMPLE_NUMBER = 1;
const SAMPLE_TEXT = '예시';

/** 칸 형식대로 예시 값 */
const sampleValue = (field, param, pet) => {
  if (field === 'petSn') return pet?.petSn ?? SAMPLE_NUMBER;
  if (hasValues(param)) {
    return param.type === 'array' ? [param.values[0]] : param.values[0];
  }
  switch (param.type) {
    case 'date':
      return getTodayYmd();
    case 'datetime':
      return `${getTodayYmd()}T10:00`;
    case 'code':
      return param.codes?.[0]?.cd ?? '';
    case 'boolean':
      return true;
    case 'int':
    case 'long':
    case 'decimal':
      return SAMPLE_NUMBER;
    case 'string':
      /** Y/N 글 칸(…Yn)은 Y */
      return /Yn$/.test(field) ? 'Y' : SAMPLE_TEXT;
    case 'array':
      return param.items ? [sampleRow(param.items, pet)] : [SAMPLE_NUMBER];
    case 'file':
      return null;
    default:
      return SAMPLE_TEXT;
  }
};

/** 목록 칸 한 줄: 서버가 만드는 칸은 뺀다 */
const sampleRow = (items, pet) =>
  Object.fromEntries(
    Object.entries(items)
      .filter(([, param]) => !param.generated)
      .map(([field, param]) => [field, sampleValue(field, param, pet)]),
  );

/** 경로 칸: 반려동물은 첫 아이, 나머지 번호는 1 */
const pathInput = (params, pet, isEmpty) =>
  Object.fromEntries(
    Object.entries(params)
      .filter(([, param]) => param.in === 'path')
      .filter(([field]) => !(isEmpty && field === 'petSn'))
      .map(([field]) => [
        field,
        field === 'petSn' ? (pet?.petSn ?? SAMPLE_NUMBER) : SAMPLE_NUMBER,
      ]),
  );

/** 카드에 보내는 입력: 빈 칸은 경로 칸만, 값 참은 서버가 만드는 칸·파일 칸 말고 모두 */
const sampleInput = (entry, pet, isEmpty) => {
  const input = pathInput(entry.params, pet, isEmpty);
  if (isEmpty) return input;
  Object.entries(entry.params).forEach(([field, param]) => {
    if (param.in === 'path' || param.generated || param.type === 'file') return;
    input[field] = sampleValue(field, param, pet);
  });
  return input;
};

/** AI 확인 카드와 같은 모양(useActionCards 항목) */
const sampleItem = (entry, pets, isEmpty) => {
  const pet = pets[0] ?? null;
  const input = sampleInput(entry, pet, isEmpty);
  const card = {
    tool: entry.tool,
    domain: entry.domain,
    label: entry.label,
    verb: entry.verb ?? null,
    call: entry.call,
    params: entry.params,
    rules: entry.rules,
    input,
    missing: [],
    petChoices: isEmpty ? pets : [],
    petNm: isEmpty ? null : (pet?.petNm ?? null),
    notice: null,
    targetText: isEmpty ? null : `${SAMPLE_TEXT} 대상`,
  };
  return {
    key: `${entry.tool}:${isEmpty ? 'empty' : 'filled'}`,
    card,
    input,
    photoFields: fileFields(card),
    status: 'pending',
    isBusy: false,
    fieldErrors: {},
    formError: null,
    unsaved: null,
    resultText: null,
    isPhotoAsked: false,
    isAuto: false,
  };
};

/** 카드에 보일 수 있는 칸인지: 경로 칸·번호 칸(…Sn)·서버가 만드는 칸은 이름을 보이지 않는다(숨기는 칸도 비어 오면 보여 센다) */
const isShownField = (field, param) =>
  param.in !== 'path' &&
  !/Sn$/.test(field) &&
  !param.generated &&
  !['schdlSrcCd', 'rprsIconId'].includes(field);

/** 이름표 없는 칸: 카드에 영어 칸 이름이 그대로 보이는 칸(목록 칸 줄 안 칸 포함, 차이 A) */
const unnamedFields = (entries) =>
  entries.flatMap((entry) =>
    Object.entries(entry.params).flatMap(([field, param]) => [
      ...(isShownField(field, param) && !hasActionFieldName(field)
        ? [{ tool: entry.tool, field }]
        : []),
      ...Object.entries(param.items ?? {})
        .filter(
          ([sub, itemParam]) =>
            isShownField(sub, itemParam) && !hasActionFieldName(sub),
        )
        .map(([sub]) => ({ tool: entry.tool, field: `${field}[].${sub}` })),
    ]),
  );

/** 카드 한 장: 칸 입력·반려동물 칩은 이 화면 안에서만 바뀐다 */
function SampleCard({ entry, pets, isEmpty }) {
  const [item, setItem] = useState(() => sampleItem(entry, pets, isEmpty));
  const changeInput = (patch) =>
    setItem((prev) => ({ ...prev, input: { ...prev.input, ...patch } }));
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p className="text-sm leading-[22px] text-subtle">
        {isEmpty ? '빈 칸' : '값 참'}
      </p>
      <ActionCard
        item={item}
        isActive
        hasCalendarLink={false}
        isChoiceDisabled={false}
        onChoosePet={(pet) => changeInput({ petSn: pet.petSn })}
        onConfirm={() => {}}
        onCancel={() => {}}
        onChangeInput={changeInput}
        onRetrySave={() => {}}
      />
    </div>
  );
}

export default function ActionCardsDevPage() {
  const { data: pets, isPending } = useChatPets();
  const domains = [...new Set(catalog.map((entry) => entry.domain))];
  const unnamed = unnamedFields(catalog);

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-8 px-5 py-8 tracking-[-0.03em]">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl leading-[1.3] font-semibold text-ink">
          확인 카드 모음
        </h1>
        <p className="text-sm leading-[22px] text-subtle">
          CARD 도구 {catalog.length}개 · 도구마다 빈 칸·값 참 두 장 · 버튼은
          서버에 보내지 않아요
        </p>
        <p
          data-testid="unnamed-fields"
          className={`text-sm leading-[22px] ${unnamed.length > 0 ? 'text-danger' : 'text-subtle'}`}
        >
          이름표 없는 칸 {unnamed.length}개
          {unnamed.length > 0 &&
            ` · ${unnamed.map(({ tool, field }) => `${tool} ${field}`).join(', ')}`}
        </p>
      </header>
      {isPending ? (
        <SkeletonCard className="h-64" />
      ) : (
        domains.map((domain) => (
          <section key={domain} className="flex flex-col gap-4">
            <h2 className="text-xl leading-[1.3] font-semibold text-ink">
              {DOMAIN_NAMES[domain] ?? domain}
            </h2>
            {catalog
              .filter((entry) => entry.domain === domain)
              .map((entry) => (
                <article
                  key={entry.tool}
                  id={entry.tool}
                  data-tool={entry.tool}
                  className="flex flex-col gap-3 border-t border-line pt-4"
                >
                  <h3 className="text-base leading-[1.3] font-semibold text-ink">
                    {entry.label}{' '}
                    <code className="text-sm font-normal text-subtle">
                      {entry.tool}
                    </code>
                  </h3>
                  <div className="grid grid-cols-2 gap-4 max-[1100px]:grid-cols-1">
                    <SampleCard entry={entry} pets={pets ?? []} isEmpty />
                    <SampleCard
                      entry={entry}
                      pets={pets ?? []}
                      isEmpty={false}
                    />
                  </div>
                </article>
              ))}
          </section>
        ))
      )}
    </div>
  );
}
