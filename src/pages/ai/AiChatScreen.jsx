import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ChatInput from '@/features/ai/chat/ChatInput';
import Skeleton from '@/components/Skeleton';
import ConversationHeader, {
  CloseButton,
  DrawerButton,
  chatHeaderClass,
} from '@/features/ai/chat/ConversationHeader';
import ConversationMessages from '@/features/ai/chat/ConversationMessages';
import AnswerBubble from '@/features/ai/chat/AnswerBubble';
import {
  LIVE_ANSWER_KEY,
  markRevealed,
  messageTypingKey,
  useIsRevealing,
} from '@/features/ai/chat/useTypewriter';
import FallbackBubble from '@/features/ai/chat/FallbackBubble';
import ConversationSidebar from '@/features/ai/chat/ConversationSidebar';
import ReceiptAnalysisBubble from '@/features/ai/chat/ReceiptAnalysisBubble';
import ImageIntentBubble from '@/features/ai/chat/ImageIntentBubble';
import CheckupPdfBubble from '@/features/ai/chat/CheckupPdfBubble';
import LesionAnalysisBubble from '@/features/ai/chat/LesionAnalysisBubble';
import CheckupCreateCard from '@/features/ai/chat/CheckupCreateCard';
import {
  RECEIPT_CHECKUP_TOOL,
  buildCheckupCard,
} from '@/features/ai/chat/checkupCard';
import { CHECKUP_TYPES } from '@/features/health/scheduleTypes';
import ReceiptResultStep from '@/features/health/diary/ReceiptResultStep';
import { useMyPets } from '@/features/health/queries';
import { notifyAiWrite } from '@/utils/aiWriteChannel';
import { IMAGE_KIND } from '@/features/ai/api';
import { AI_ROLE } from '@/features/ai/shared/aiCodes';
import {
  FALLBACK_MESSAGE,
  NO_FALLBACK,
  getFallback,
  increaseFallback,
  resetFallback,
} from '@/features/ai/shared/fallbackCount';
import { toRoute } from '@/features/ai/shared/screenPaths';
import { AiHostContext } from '@/features/ai/chat/aiHost';
import { petTagFor } from '@/features/ai/chat/petTag';
import {
  useConversation,
  useConversations,
  useJudgeImageIntent,
  useSaveActionResult,
} from '@/features/ai/queries';
import { readLastPetSn } from '@/utils/lastPetSn';
import { useActionCards } from '@/features/ai/chat/useActionCards';
import useAnswerStream from '@/features/ai/chat/useAnswerStream';
import useChatReceipt from '@/features/ai/chat/useChatReceipt';
import useChatCheckupPdf from '@/features/ai/chat/useChatCheckupPdf';
import useChatLesion, { LESION_KIND } from '@/features/ai/chat/useChatLesion';
import useChatExpenseReceipt from '@/features/ai/chat/useChatExpenseReceipt';
import AiAvatar from '@/features/ai/chat/AiAvatar';
import AnalyzingStatus from '@/components/AnalyzingStatus';
import { attachFile, fileFields } from '@/features/ai/chat/actionForm';
import { isPdfFile } from '@/utils/chatAttachment';
import RouteGuideBubble from '@/features/ai/chat/RouteGuideBubble';
import WelcomeMessage from '@/features/ai/chat/WelcomeMessage';
import { useMemberSummary } from '@/features/member/queries';
import { useCreateCharacter, usePets } from '@/features/pet/queries';
import { PATHS } from '@/routes/paths';

/** 서버 메시지 중 가장 큰 번호(가짜 메시지는 음수) */
const lastServerSn = (messages) =>
  Math.max(0, ...messages.map((message) => message.aiCnvrsMsgSn));

/** 가계부 영수증을 분석하는 동안의 사진 말풍선 상태: 칩·버튼 없이 비워 두고 분석 표시는 화면이 그린다 */
const EXPENSE_ANALYZING = 'expense-analyzing';

/**
 * 사진 턴 AGENT: 받은 카드의 빈 파일 칸에 붙인 사진을 넣을 칸(빈 칸이 있는 첫 카드만)
 * - 필수가 아닌 사진 칸(프로필 사진 수정 등)도 넣는다
 */
const emptyFileFields = (card) =>
  fileFields(card).filter(
    (field) => card.input?.[field] == null || card.input[field] === '',
  );

/** 이 창에서 받은 확인 카드의 화면 키 */
let nextCardKey = 1;

/** 맨 아래로 따라갈 거리(px): 이보다 위로 올려 읽는 중이면 끌어내리지 않음 */
const FOLLOW_GAP = 80;
/** 부드러운 스크롤이 끝났다는 신호(scrollend)가 없을 때 끝으로 볼 시간 */
const SMOOTH_LIMIT_MS = 1000;

/** 서버 저장 전 내 메시지 자리(서버 번호는 양수, 가짜는 음수) */
const PENDING_MSG_SN = 0;

/**
 * 영수증 말풍선이 떠 있는 동안 숨길 메시지: 이번 사진 턴과 분석 요약(말풍선이 사진·글·결과를 같이 표시)
 * - 요약 저장 전에는 afterMsgSn 뒤 전부(사진 턴), 저장 뒤에는 요약까지
 */
const isReceiptSaved = (receipt, message) =>
  receipt != null &&
  message.aiCnvrsMsgSn > receipt.afterMsgSn &&
  (receipt.savedUntilSn == null ||
    message.aiCnvrsMsgSn <= receipt.savedUntilSn);

/** 검사결과지 말풍선이 떠 있는 동안 숨길 메시지: 이번 PDF 턴(말풍선이 파일·글을 같이 표시) */
const isCheckupPdfShown = (pdf, message) =>
  pdf != null && message.aiCnvrsMsgSn > pdf.afterMsgSn;

/** checkup-card가 카드를 주지 않은 이유: 검진기록 0건(ai 저장소 docs/api/chat.md CheckupCardResult) */
const NO_CHECKUP = 'NO_CHECKUP';

/** 검진기록이 없어 카드가 오지 않은 분석 결과: 대화 안에서 검진기록을 만들게 */
const needsCheckup = ({ noCardReason }) => noCardReason === NO_CHECKUP;

/** 사진 판단 실패 문구: 형식·크기·입력 오류는 서버 문구, 그 밖은 공통 */
const IMAGE_SEND_FAILED = '사진을 보내지 못했어요. 잠시 뒤 다시 시도해 주세요';
const IMAGE_ERROR_CODES = [
  'FILE_TYPE_NOT_ALLOWED',
  'FILE_SIZE_EXCEEDED',
  'INVALID_REQUEST',
];

/**
 * 영수증 [확인 후 저장] 모달(카드를 못 만든 영수증) 저장 뒤 결과 줄의 도구
 * - ai는 action-result의 tool·input으로 결과 글을 만든다(카드를 냈는지는 따지지 않음). input은 그 도구의 Java 칸 이름
 */
const RECEIPT_SAVE_TOOL = 'draft_receipt_save';
const RESULT_DONE = 'DONE';

/** 빈 칸 빼기: ai는 규칙 밖 값이면 400 */
const compact = (values) =>
  Object.fromEntries(
    Object.entries(values).filter(([, value]) => value != null && value !== ''),
  );

/** [확인 후 저장] 저장의 결과 줄: 반려동물 줄은 번호·검진 종류·가계부 금액만 */
const receiptSaveLine = (recptSn, { hsptlNm, ckupYmd, pets }) => ({
  tool: RECEIPT_SAVE_TOOL,
  input: {
    recptSn,
    hsptlNm,
    ckupYmd,
    pets: pets.map((pet) =>
      compact({ petSn: pet.petSn, ckupTypeCd: pet.ckupTypeCd, amt: pet.amt }),
    ),
  },
});

/** 판정이 영수증일 때 안내(저장 안 함): 이미지 첨부로만 분석 */
const RECEIPT_GUIDE = '영수증 사진을 첨부해 주세요.';

/** 캐릭터 생성 실패 안내: 409·403은 서버 문구, 다시 해도 같아 [캐릭터 보기]로 */
const characterFailure = (error) => {
  if (
    error.code === 'PIXEL_CHARACTER_CREATING' ||
    error.code === 'PIXEL_CHARACTER_ALREADY_EXISTS'
  ) {
    return {
      errorMessage: error.message || '이미 캐릭터를 만들었거나 만드는 중이에요',
      isRetryable: false,
    };
  }
  if (error.code === 'PET_PRIMARY_ONLY') {
    return {
      errorMessage: error.message || '주양육자만 캐릭터를 만들 수 있어요',
      isRetryable: false,
    };
  }
  return {
    errorMessage: '캐릭터를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요',
    isRetryable: true,
  };
};

/** 본창에서 넘긴 사진을 못 받았을 때 */
const ATTACH_FAILED =
  '첨부한 사진을 불러오지 못했어요. 대화창에서 다시 첨부해 주세요';

/**
 * [AI 대화 화면]
 * - 새 창(AiChatPage)·모바일 모달(AiChatModal) 공용 본문
 * - 본창 이동·펫돌봄 채팅 열기: 놓인 곳이 넘기는 onOpenMain·onOpenCareChat
 * - loadAttachment: 본창에서 넘긴 사진 받기 -> File, 못 받으면 null
 * - onBack: 있으면(모달) 대화 제목 줄 오른쪽 끝 [✕]로 닫기
 * - openRecent: 플로팅 버튼으로 열었을 때 고른 칩 기준 가장 최근 대화를 한 번 연다(없으면 새 대화)
 */
export default function AiChatScreen({
  initialMessage = null,
  loadAttachment = null,
  onOpenMain,
  onOpenCareChat,
  onBack = null,
  openRecent = false,
  className = 'h-dvh',
}) {
  /** 사이드바 기본 접힘(사람 요청 2026-11-11) */
  const [isCollapsed, setIsCollapsed] = useState(true);
  /** 1100px 미만 대화 목록 drawer */
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);
  const petsQuery = usePets();
  /** 반려동물 목록: 받기 전 undefined, 못 받으면 빈 목록([전체]만) */
  const pets = petsQuery.data ?? (petsQuery.isError ? [] : undefined);
  const { data: member, isPending: isMemberPending } = useMemberSummary();
  /** 칩을 정할 준비: 반려동물 목록과 회원 정보(마지막 선택을 회원 번호로 읽음)를 받은 뒤 */
  const isPetsReady = pets !== undefined && !isMemberPending;
  /** 고른 칩: undefined면 아직 안 고름 */
  const [pickedPetSn, setPickedPetSn] = useState(undefined);
  /** 건강기록에서 마지막으로 고른 반려동물(읽기만, AI 칩 변경은 저장하지 않음) */
  const lastPetSn = readLastPetSn(member?.mbrSn);
  /**
   * 선택한 칩: 고르기 전에는 마지막으로 고른 반려동물(목록에 있을 때) → 대표 반려동물 → [전체](null)
   * - 준비 전 undefined(저장값을 읽기 전에 대표로 정했다가 칩이 바뀌지 않게)
   */
  const defaultPetSn = isPetsReady
    ? (pets.find((pet) => pet.petSn === lastPetSn)?.petSn ??
      pets.find((pet) => pet.rprsPetYn)?.petSn ??
      null)
    : undefined;
  /**
   * 고른 칩이 목록에서 사라지면(대화창 카드로 삭제·공동양육 연동 해제) 고르기 전처럼 기본 칩으로 돌아간다
   * - 목록을 받기 전·[전체](null)는 고른 그대로
   */
  const isPickedGone =
    pickedPetSn != null &&
    pets !== undefined &&
    !pets.some((pet) => pet.petSn === pickedPetSn);
  const selectedPetSn =
    pickedPetSn !== undefined && !isPickedGone ? pickedPetSn : defaultPetSn;
  /** 선택된 대화 번호 */
  const [selectedRoomSn, setSelectedRoomSn] = useState(null);
  /** 사이드바 등에서 방을 고른 횟수: 같은 방을 다시 골라도 보관한 카드를 다시 되살린다 */
  const [roomOpenCount, setRoomOpenCount] = useState(0);
  /** 첫 메시지 */
  const [firstMessage, setFirstMessage] = useState(initialMessage);
  /** 본창 검색창에서 넘긴 사진 받기 함수 */
  const [loadFile] = useState(() => loadAttachment);
  const [isAttachFailed, setIsAttachFailed] = useState(false);

  const { data: conversation, isError } = useConversation(selectedRoomSn);
  /** 확인 카드(2단계 쓰기) */
  /** 카드 묶음이 다 끝나면 에이전트 이어 가기(done.pending), 함수는 아래에서 정의 */
  const actions = useActionCards({
    onAgentReady: (params) => handleAgentReady(params),
  });
  /** 영수증 저장 카드를 받은 방: onSaved 바로 뒤 onCard라 화면 상태(selectedRoomSn)보다 먼저 안다 */
  const receiptRoomRef = useRef(null);
  const answer = useAnswerStream();
  /** 영수증 파일 고르기 창 */
  const fileInputRef = useRef(null);
  /** 대화로 검진기록을 등록한 영수증 번호(AI 카드·[직접 입력] 카드 모두): 실패 말풍선의 [직접 입력]을 거둔다 */
  const registeredRecptSns = actions.actionCards
    .filter(
      (item) =>
        item.status === 'done' && item.card.tool === RECEIPT_CHECKUP_TOOL,
    )
    .map((item) => Number(item.input.recptSn));
  const receipt = useChatReceipt({
    registeredRecptSns,
    onSaved: ({ aiCnvrsRoomSn }) => {
      receiptRoomRef.current = aiCnvrsRoomSn;
      setFirstMessage(null);
      setSelectedRoomSn(aiCnvrsRoomSn);
    },
    /** 인식 성공: receipt-card의 영수증 저장 확인 카드를 요약 아래에(추가-3) */
    onCard: ({ action, afterMsgSn, anchorSn }) =>
      actions.add([
        {
          key: nextCardKey++,
          aiCnvrsRoomSn: receiptRoomRef.current,
          card: action,
          afterSn: afterMsgSn,
          anchorSn,
        },
      ]),
  });
  /**
   * 가계부 영수증 분석(EXPENSE_RECEIPT): expense-card 요약은 저장 메시지로, 지출 등록 카드는 그 요약 뒤
   * - 카드를 못 만들거나(NO_TOOL) 결과 저장이 실패하면 사진 말풍선이 [가계부 열기]를 보인다
   */
  const expenseReceipt = useChatExpenseReceipt({
    onSaved: ({ aiCnvrsRoomSn }) => {
      setFirstMessage(null);
      setSelectedRoomSn(aiCnvrsRoomSn);
    },
    onCard: ({ aiCnvrsRoomSn, action, afterMsgSn, anchorSn }) =>
      actions.add([
        {
          key: nextCardKey++,
          aiCnvrsRoomSn,
          card: action,
          afterSn: afterMsgSn,
          anchorSn,
        },
      ]),
    onNoCard: () =>
      setImage((prev) =>
        prev?.status === EXPENSE_ANALYZING
          ? { ...prev, status: 'expense', isChosen: false }
          : prev,
      ),
  });
  /**
   * 영수증 인식 실패 [직접 입력]: 실패 말풍선 아래 검진기록 등록 확인 카드(추가-2)
   * - 영수증 번호가 있으면(추출 0건) 그 영수증에 연결, 없으면(시간 초과·오류) 직접 등록
   * - anchorSn은 말풍선이 대신 보이는 요약 메시지: 말풍선이 떠 있는 동안은 말풍선 뒤, 대화가 다시 그려지면 그 요약 뒤(요약 저장 실패면 없는 번호)
   */
  const handleManualCheckup = () => {
    const target = receipt.receipt;
    actions.add([
      {
        key: nextCardKey++,
        aiCnvrsRoomSn: target.aiCnvrsRoomSn ?? selectedRoomSn,
        card: buildCheckupCard({
          recptSn: target.result?.recptSn,
          pet: target.pet,
          checkupTypes: CHECKUP_TYPES,
        }),
        afterSn: target.afterMsgSn,
        anchorSn: target.savedUntilSn ?? -1,
      },
    ]);
    receipt.markManual();
  };
  /**
   * 대화창 안 영수증 인식 결과 확인 모달: null이면 닫힘
   * - { type: 'result', result: { recptSn, petSn, ocr } } 저장 카드를 못 만든 영수증의 미리보기 [확인 후 저장]
   * - 두 도메인(ai·health) 조립은 이 화면이 한다(건강 일지 HealthDiaryPage와 같은 모달)
   */
  const [receiptModal, setReceiptModal] = useState(null);
  /** 건강 일지 모달이 쓰는 반려동물 목록(건강 일지와 같은 조회) */
  const { data: healthPets } = useMyPets();
  /** 모달 저장 뒤 결과 줄: { aiCnvrsRoomSn, tool, input, isFailed }, 저장되면 null */
  const [receiptLine, setReceiptLine] = useState(null);
  const saveReceiptLine = useSaveActionResult();
  /** 결과 줄 저장: 성공하면 영수증 말풍선을 거두고 저장된 대화(사진 턴·요약·결과 줄)를 그대로 보인다 */
  const saveLine = (line) => {
    setReceiptLine({ ...line, isFailed: false });
    saveReceiptLine.mutate(
      {
        aiCnvrsRoomSn: line.aiCnvrsRoomSn,
        tool: line.tool,
        status: RESULT_DONE,
        input: line.input,
      },
      {
        onSuccess: () => {
          setReceiptLine(null);
          receipt.reset();
        },
        onError: () => setReceiptLine({ ...line, isFailed: true }),
      },
    );
  };
  /** 모달 저장 성공: 모달을 닫고 본창을 새로고침, 대화에 결과 줄을 남긴다 */
  const handleReceiptModalSaved = (line) => {
    setReceiptModal(null);
    notifyAiWrite({
      domain: 'expense',
      petSn: line.input.pets?.[0]?.petSn ?? null,
    });
    const aiCnvrsRoomSn = receipt.receipt?.aiCnvrsRoomSn ?? selectedRoomSn;
    if (!aiCnvrsRoomSn) {
      receipt.reset();
      return;
    }
    saveLine({ ...line, aiCnvrsRoomSn });
  };
  /** 검사결과지 PDF 분석: 저장되면 요약 메시지 뒤에 확인 카드(있으면) */
  const checkupPdf = useChatCheckupPdf({
    onSaved: (saved) => {
      setFirstMessage(null);
      setSelectedRoomSn(saved.aiCnvrsRoomSn);
      if (needsCheckup(saved)) {
        setCheckupDraft({
          aiCnvrsRoomSn: saved.aiCnvrsRoomSn,
          pet: saved.pet,
          request: saved.request,
          afterMsgSn: saved.afterMsgSn,
          /** 검진기록을 먼저 등록할지 묻는 요약 메시지: 등록 카드·결과 줄을 그 뒤에 */
          anchorSn: saved.messages.at(-1)?.aiCnvrsMsgSn ?? -1,
        });
        return;
      }
      addCheckupCard(saved);
    },
  });
  /** 피부·눈 사진 분석: 저장되면 요약 메시지 뒤에 지속 관찰 확인 카드(있으면, 분석한 사진을 붙임) */
  const lesion = useChatLesion({
    onSaved: ({ aiCnvrsRoomSn, messages, action, afterMsgSn, file }) => {
      setFirstMessage(null);
      setSelectedRoomSn(aiCnvrsRoomSn);
      if (!action) return;
      actions.add([
        {
          key: nextCardKey++,
          aiCnvrsRoomSn,
          card: action,
          afterSn: afterMsgSn,
          anchorSn: messages.at(-1)?.aiCnvrsMsgSn ?? null,
          files: attachFile(action, file),
        },
      ]);
    },
  });
  /** 검진기록 없음 뒤 대화 안 검진기록 만들기: { aiCnvrsRoomSn, pet, request, afterMsgSn }, 버튼은 요약 메시지 바로 아래 */
  const [checkupDraft, setCheckupDraft] = useState(null);
  /**
   * 검사결과지 [검진기록 등록하기]: 버튼 아래 검진기록 등록 확인 카드(추가-4)
   * - anchorSn은 검진기록 없음 요약 메시지: 말풍선이 떠 있는 동안은 버튼 뒤, 대화가 다시 그려지면 그 요약 뒤(결과 줄이 뒤에 받은 검사 수치 카드보다 앞)
   */
  const handleOpenCheckupCard = () => {
    const key = nextCardKey++;
    actions.add([
      {
        key,
        aiCnvrsRoomSn: checkupDraft.aiCnvrsRoomSn,
        card: buildCheckupCard({
          pet: checkupDraft.pet,
          checkupTypes: CHECKUP_TYPES,
        }),
        afterSn: checkupDraft.afterMsgSn,
        anchorSn: checkupDraft.anchorSn,
      },
    ]);
    setCheckupDraft({ ...checkupDraft, cardKey: key });
  };
  /** checkup-card가 준 확인 카드를 요약 메시지 뒤에 */
  const addCheckupCard = ({ aiCnvrsRoomSn, messages, action, afterMsgSn }) => {
    if (!action) return;
    actions.add([
      {
        key: nextCardKey++,
        aiCnvrsRoomSn,
        card: action,
        afterSn: afterMsgSn,
        anchorSn: messages.at(-1)?.aiCnvrsMsgSn ?? null,
      },
    ]);
  };
  const judgeImage = useJudgeImageIntent();
  const createCharacter = useCreateCharacter();
  /** 지금 사진 말풍선의 번호: 지난 판단 응답이 새 말풍선을 고치지 않게 */
  const imageIdRef = useRef(0);
  /** 본문 스크롤: 맨 아래를 따라갈지(보낼 때·방을 열 때 켬, 위로 올려 읽으면 끔) */
  const scrollRef = useRef(null);
  const followRef = useRef(true);
  /** 부드럽게 내려가는 중: 도중의 위치로 따라가기를 끄지 않고, 늘어난 내용도 부드럽게 이어 감 */
  const isSmoothRef = useRef(false);
  const smoothTimerRef = useRef(null);
  /**
   * 맨 아래로: 보낼 때는 부드럽게(smooth), 방을 열 때·동작 줄이기 설정이면 바로
   * - 부드럽게는 끝(scrollend·맨 아래 도착)·사용자 조작·1초 뒤 중 먼저 오는 때 끝남
   */
  const followBottom = ({ smooth = false } = {}) => {
    followRef.current = true;
    const el = scrollRef.current;
    if (!el) return;
    const isReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    if (!smooth || isReduced) {
      isSmoothRef.current = false;
      el.scrollTop = el.scrollHeight;
      return;
    }
    isSmoothRef.current = true;
    clearTimeout(smoothTimerRef.current);
    smoothTimerRef.current = setTimeout(() => {
      isSmoothRef.current = false;
    }, SMOOTH_LIMIT_MS);
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  };
  /**
   * 첨부 사진 흐름(진료 영수증은 receipt가 이어 받음)
   * - { id, file, text, previewUrl, status, pet, characterStatus, errorMessage, isRetryable, aiCnvrsRoomSn, replySn, beforeSn }
   * - aiCnvrsRoomSn: image-intent가 사진 턴을 저장한 방(저장 전 null), beforeSn: 보내기 전 마지막 서버 메시지 번호, replySn: 판단 안내 AI 메시지 번호
   */
  const [image, setImage] = useState(null);
  /** 이번에 보낸 사진 미리보기: 저장된 사진 메시지 번호 → 주소 */
  const [photoPreviews, setPhotoPreviews] = useState({});
  /** 만든 미리보기 주소: 저장 메시지가 계속 쓰므로 화면을 떠날 때 한꺼번에 해제 */
  const previewUrlsRef = useRef([]);
  /**
   * 이동 안내 상태 { path, label, isModal, id, status, msgSn }
   * - msgSn: 서버가 이 턴에 저장한 이동 안내 메시지. 이동 안내 말풍선이 떠 있는 동안은 목록에서 숨긴다(같은 안내가 두 번 보이지 않게)
   */
  const [route, setRoute] = useState(null);
  /** 저장하지 않는 안내: 변환표에 없는 화면(fallback)·영수증 판정(receipt) */
  const [notice, setNotice] = useState(null);
  /** 보내기 전 마지막 서버 메시지 번호: 이보다 큰 내 메시지가 오면 임시 말풍선을 제거 */
  const [pendingAfterSn, setPendingAfterSn] = useState(0);
  /** 선택된 대화의 연속 실패 횟수·마지막 실패 메시지 번호 */
  const [fallback, setFallback] = useState(NO_FALLBACK);
  /** 사진 판단 안내 글(replySn)이 목록에 나와 다 펼쳐진 뒤에 칩·버튼을 보인다(사람 요청 2026-11-30) */
  const imageReplySn = image?.replySn ?? null;
  const isImageReplyRevealing = useIsRevealing(
    imageReplySn == null ? null : messageTypingKey(imageReplySn),
  );
  const isImageReplyWaiting =
    imageReplySn != null &&
    (isImageReplyRevealing ||
      !(conversation?.messages ?? []).some(
        (message) => message.aiCnvrsMsgSn === imageReplySn,
      ));
  const isAnswering =
    answer.status === 'waiting' ||
    answer.status === 'streaming' ||
    answer.status === 'silent';
  /** 판정만 받았거나 스트림 전 오류면 말풍선 없음 */
  const hasAnswerBubble = !['idle', 'silent', 'failed'].includes(answer.status);
  /** 보낸 뒤 서버가 저장한 내 메시지가 아직 안 보이면 임시 말풍선 */
  const isPendingShown =
    Boolean(answer.pendingText) &&
    !(conversation?.messages ?? []).some(
      (message) =>
        message.roleCd === AI_ROLE.USER &&
        message.aiCnvrsMsgSn > pendingAfterSn,
    );
  const latestCardKey = actions.actionCards.at(-1)?.key ?? null;
  /** 가장 최근 카드 묶음(한 응답으로 받은 카드들): 묶음 카드가 모두 [확인]·[취소]를 보인다 */
  const latestGroupKey = actions.actionCards.at(-1)?.group ?? null;

  const updateImage = (id, patch) =>
    setImage((prev) => (prev?.id === id ? { ...prev, ...patch } : prev));

  const resetImage = () => {
    imageIdRef.current += 1;
    setImage(null);
  };

  /** 미리보기 주소 해제 */
  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  /** 대화를 옮기거나 지울 때 카드·영수증·사진 상태 초기화 */
  const resetCards = () => {
    actions.reset();
    receipt.reset();
    checkupPdf.reset();
    lesion.reset();
    expenseReceipt.reset();
    setCheckupDraft(null);
    resetImage();
  };

  const selectedPet = pets?.find((pet) => pet.petSn === selectedPetSn);
  /**
   * AI 말풍선 얼굴: 열린 방이면 그 방 펫 태그, 새 대화면 고른 칩의 반려동물(없으면 기본 강아지 얼굴)
   * - 방 상세를 받기 전(새 대화에서 방이 막 생겼을 때 등)에는 바로 앞 얼굴을 그대로 둔다(기본 강아지로 한 번 바뀌지 않게)
   */
  const isAvatarKnown = selectedRoomSn === null || conversation !== undefined;
  const nextAvatarPetSn =
    (selectedRoomSn !== null ? conversation?.petSn : selectedPetSn) ?? null;
  const [shownAvatarPetSn, setShownAvatarPetSn] = useState(nextAvatarPetSn);
  if (isAvatarKnown && nextAvatarPetSn !== shownAvatarPetSn) {
    setShownAvatarPetSn(nextAvatarPetSn);
  }
  const avatarPetSn = isAvatarKnown ? nextAvatarPetSn : shownAvatarPetSn;
  const avatarPet = pets?.find((pet) => pet.petSn === avatarPetSn) ?? null;
  /** 분석·생성할 반려동물: 고른 칩, 1마리면 그 아이, 아니면 되묻기(null) */
  const autoPet = selectedPet ?? (pets?.length === 1 ? pets[0] : null);

  /** 연 대화가 지워졌을 때: 새 대화 화면으로 */
  const handleOpenRoomDeleted = () => {
    answer.reset();
    setRoute(null);
    setNotice(null);
    resetCards();
    setSelectedRoomSn(null);
    setFallback(NO_FALLBACK);
  };

  /**
   * 서버 판정별 화면 처리: 검색 답변은 말풍선 담당
   * - sentKeys: 이번 요청에 실은 확인 카드 번호들, 카드 없이 답하면(취소 말 등) 그 카드를 모두 버림
   * - attachedByKey: 이번에 입력창으로 보내 카드에 붙인 사진 { 카드 번호: { 칸: File } }(상태 반영 전이라 따로 받음)
   */
  /**
   * photo: 사진 턴 AGENT에서 붙인 사진. 빈 파일 칸이 있는 첫 카드에 넣고, 사진 줄을 보여 붙은 사진을 확인하게 한다
   */
  const handleResult = (
    result,
    afterSn,
    sentKeys = [],
    attachedByKey = {},
    photo = null,
  ) => {
    if (!result) return;
    const { aiCnvrsRoomSn, intent } = result;
    if (sentKeys.length > 0 && result.actions.length === 0) {
      actions.drop(sentKeys);
    }
    /** 확인 카드 묶음: ACTION 판정, 또는 검색 답변 끝(요약 글 메시지 뒤 자리) */
    if (result.actions.length > 0) {
      setFallback(resetFallback(aiCnvrsRoomSn));
      /** 보낸 카드와 같은 도구면 붙인 파일(분석한 사진)을 이어 붙임: 같은 도구 카드끼리 순서대로 */
      const sentCards = actions.actionCards.filter((item) =>
        sentKeys.includes(item.key),
      );
      const group = nextCardKey;
      let photoLeft = photo;
      const paramsList = result.actions.map((card, index) => {
        const sameTool = result.actions
          .slice(0, index)
          .filter((prev) => prev.tool === card.tool).length;
        const sentCard = sentCards.filter(
          (item) => item.card.tool === card.tool,
        )[sameTool];
        const photoTargets = photoLeft ? emptyFileFields(card) : [];
        const photoFiles = Object.fromEntries(
          photoTargets.map((field) => [field, photoLeft]),
        );
        if (photoTargets.length > 0) photoLeft = null;
        const sentFiles = sentCard
          ? { ...actions.filesOf(sentCard.key), ...attachedByKey[sentCard.key] }
          : {};
        return {
          key: nextCardKey++,
          aiCnvrsRoomSn,
          group,
          agentToken: result.pending?.agentToken ?? null,
          card,
          afterSn,
          anchorSn: result.message?.aiCnvrsMsgSn ?? null,
          ...(sentCard && {
            files: sentFiles,
            photoFields: actions.photoFieldsOf(sentCard.key),
          }),
          ...(photoTargets.length > 0 && {
            files: { ...sentFiles, ...photoFiles },
            photoFields: fileFields(card),
          }),
        };
      });
      /** 확인 말("등록해 줘")·동사형 명령: 서버가 다시 검증한 카드를 바로 실행 */
      if (result.execute) actions.execute(aiCnvrsRoomSn, paramsList);
      else actions.add(paramsList);
    }
    if (intent?.kind === 'ROUTE') {
      const nextRoute = toRoute(intent);
      if (nextRoute) {
        const msgSn = result.message?.aiCnvrsMsgSn ?? null;
        /** 숨겼다가 나중에(다음 메시지·방 다시 열기) 보일 때 글자를 다시 펼치지 않게 */
        if (msgSn != null) markRevealed(messageTypingKey(msgSn));
        setRoute({ ...nextRoute, id: Date.now(), status: 'waiting', msgSn });
        setFallback(resetFallback(aiCnvrsRoomSn));
      } else {
        setNotice('fallback');
      }
    }
    if (intent?.kind === 'FALLBACK') {
      setFallback(
        increaseFallback(aiCnvrsRoomSn, result.message?.aiCnvrsMsgSn),
      );
    }
    if (intent?.kind === 'RECEIPT') setNotice('receipt');
  };

  /**
   * 에이전트 이어 가기: 카드 묶음 결과를 AI 서버에 돌려주고 이어 간 답을 결과 줄 뒤에
   * - 다른 방으로 옮겼거나 다른 답변을 받는 중이면 하지 않는다
   * - 이어 간 답에 새 카드·pending이 오면 같은 길(handleResult)로 한 번 더
   */
  const handleAgentReady = async ({
    aiCnvrsRoomSn,
    agentToken,
    results,
    afterSn,
  }) => {
    if (aiCnvrsRoomSn !== selectedRoomSn || isAnswering) return;
    followBottom({ smooth: true });
    setRoute(null);
    setNotice(null);
    const result = await answer.resume({ aiCnvrsRoomSn, agentToken, results });
    handleResult(result, afterSn);
  };

  /** 다음 메시지에 실을 카드 묶음: 이름 칩으로 고른 아이(choicePetSn)는 반려동물이 빈 카드에(1장이면 그 카드에) */
  const sendingActions = (choicePetSn, attachedByKey) => {
    const pending = actions.pendingActions(latestCardKey, attachedByKey);
    if (choicePetSn == null) return pending;
    return {
      ...pending,
      actions: pending.actions.map((action) =>
        pending.actions.length === 1 || action.input.petSn == null
          ? { ...action, input: { ...action.input, petSn: choicePetSn } }
          : action,
      ),
    };
  };

  /**
   * 메시지 전송: 처리 전 가장 최근 확인 카드 묶음을 함께 전송
   * - choicePetSn: 카드의 반려동물 이름 칩으로 고른 아이, 실을 카드의 petSn으로(같은 이름이 둘이어도 고른 아이)
   * - attachedByKey: 입력창으로 보내 카드에 붙인 사진 { 카드 번호: { 칸: File } }
   */
  const handleSend = async (cnvrsCn, choicePetSn = null, attachedByKey) => {
    followBottom({ smooth: true });
    setFirstMessage(null);
    setIsAttachFailed(false);
    setRoute(null);
    setNotice(null);
    receipt.reset();
    checkupPdf.reset();
    lesion.reset();
    expenseReceipt.reset();
    resetImage();
    const afterSn = lastServerSn(conversation?.messages ?? []);
    setPendingAfterSn(afterSn);
    /** 새 방의 태그: 글에 이름이 나온 반려동물, 새 방이 목록에 보이게 칩도 함께 변경 */
    const newRoomPetSn =
      selectedRoomSn === null
        ? petTagFor(cnvrsCn, pets, selectedPetSn)
        : undefined;
    if (
      newRoomPetSn !== undefined &&
      newRoomPetSn !== (selectedPetSn ?? null)
    ) {
      setPickedPetSn(newRoomPetSn);
    }
    const sending = sendingActions(choicePetSn, attachedByKey);
    /** 새 메시지는 새 턴: 기다리던 이어 가기는 버린다 */
    actions.discardAgents();
    const result = await answer.start({
      aiCnvrsRoomSn: selectedRoomSn,
      /** 펫 태그는 새 방을 만들 때만: 열린 방은 늘 방 태그 기준 */
      ...(newRoomPetSn !== undefined && { petSn: newRoomPetSn }),
      cnvrsCn,
      actions: sending.actions,
      onRoom: setSelectedRoomSn,
    });
    handleResult(result, afterSn, sending.keys, attachedByKey);
  };

  /** [다시 시도]·[다시 생성]: 방의 마지막 사용자 메시지에 재답변 */
  const handleAnswerAgain = async (replaceMsgSn) => {
    followBottom({ smooth: true });
    setRoute(null);
    setNotice(null);
    /** 카드가 오면 마지막 사용자 메시지 뒤에 추가 */
    const lastUserSn =
      conversation?.messages.findLast(
        (message) => message.roleCd === AI_ROLE.USER,
      )?.aiCnvrsMsgSn ?? 0;
    const sending = actions.pendingActions(latestCardKey);
    actions.discardAgents();
    const result = await answer.start({
      aiCnvrsRoomSn: selectedRoomSn,
      actions: sending.actions,
      replaceMsgSn,
    });
    handleResult(result, lastUserSn - 1, sending.keys);
  };

  /**
   * 사진 턴 AGENT: image-intent가 사진 턴을 저장한 방에 /messages를 글 없이 불러(마지막 내 메시지에 답) 답·카드를 받는다
   * - 받은 카드의 빈 사진 칸에 붙인 사진을 넣는다(ai docs/api/chat.md image-intent AGENT)
   */
  const handleImageAgent = async (target) => {
    const sending = actions.pendingActions(latestCardKey);
    actions.discardAgents();
    const result = await answer.start({
      aiCnvrsRoomSn: target.aiCnvrsRoomSn,
      actions: sending.actions,
    });
    handleResult(result, target.beforeSn, sending.keys, {}, target.file);
  };

  /**
   * 판단한 종류의 흐름으로: 진료 영수증은 영수증 분석(1마리면 자동 선택)이 이어 받음
   * - 반려동물: 글에 이름이 나온 아이가 하나뿐이면 그 아이, 아니면 칩·한 마리 기준
   */
  const goImageKind = (target, kind) => {
    const namedPetSn = petTagFor(target.text, pets, null);
    const namedPet = pets?.find((pet) => pet.petSn === namedPetSn);
    if (kind === IMAGE_KIND.MEDICAL_RECEIPT) {
      setImage(null);
      /** 사진 턴은 image-intent가 저장한 방에 이어서 요약만 저장 */
      receipt.start({
        file: target.file,
        text: target.text,
        aiCnvrsRoomSn: target.aiCnvrsRoomSn,
        afterMsgSn: target.beforeSn,
        pet: namedPet ?? autoPet,
      });
      return;
    }
    if (kind === IMAGE_KIND.CHECKUP_PDF) {
      setImage(null);
      /** PDF 턴은 image-intent가 저장한 방에 이어서 checkup-card로 요약·카드 저장 */
      checkupPdf.start({
        file: target.file,
        text: target.text,
        aiCnvrsRoomSn: target.aiCnvrsRoomSn,
        afterMsgSn: target.beforeSn,
        pet: namedPet ?? autoPet,
      });
      return;
    }
    if (kind === IMAGE_KIND.SKIN || kind === IMAGE_KIND.EYE) {
      setImage(null);
      /** 사진 턴은 image-intent가 저장한 방에 이어서 lesion-card로 요약·카드 저장 */
      lesion.start({
        kind: kind === IMAGE_KIND.EYE ? LESION_KIND.EYE : LESION_KIND.SKIN,
        file: target.file,
        aiCnvrsRoomSn: target.aiCnvrsRoomSn,
        afterMsgSn: target.beforeSn,
        pet: namedPet ?? autoPet,
      });
      return;
    }
    if (kind === IMAGE_KIND.AGENT) {
      setImage(null);
      handleImageAgent(target);
      return;
    }
    if (kind === IMAGE_KIND.EXPENSE_RECEIPT) {
      updateImage(target.id, {
        status: EXPENSE_ANALYZING,
        isChosen: target.isChosen ?? false,
      });
      expenseReceipt.start({
        file: target.file,
        aiCnvrsRoomSn: target.aiCnvrsRoomSn,
        afterMsgSn: target.beforeSn,
        petSn: (namedPet ?? autoPet)?.petSn ?? null,
      });
      return;
    }
    if (kind === IMAGE_KIND.CHARACTER) {
      updateImage(target.id, {
        status: 'character',
        pet: namedPet ?? autoPet,
        characterStatus: 'ready',
      });
      return;
    }
    updateImage(target.id, {
      status: 'asking',
      /** 칩으로 고른 종류는 서버 안내 글이 없어 말풍선이 안내 */
      isChosen: target.isChosen ?? false,
    });
  };

  /** 사진 첨부 전송: 사진+글로 종류를 판단한 뒤 그 흐름으로, 판단 실패면 종류 칩 */
  const handleSendImage = (file, text) => {
    /** 사진을 기다리는 확인 카드가 있으면 그 카드에 붙이고, 함께 보낸 글은 그 카드와 함께 보냄(용도 판단 없음) */
    const photoKey = isPdfFile(file)
      ? null
      : actions.photoCardKey(latestCardKey);
    if (photoKey != null) {
      const attached = actions.attachPhoto(photoKey, file);
      if (text.trim()) handleSend(text, null, { [photoKey]: attached });
      return;
    }
    followBottom({ smooth: true });
    setFirstMessage(null);
    setIsAttachFailed(false);
    answer.reset();
    setRoute(null);
    setNotice(null);
    receipt.reset();
    checkupPdf.reset();
    lesion.reset();
    expenseReceipt.reset();
    imageIdRef.current += 1;
    const previewUrl = URL.createObjectURL(file);
    previewUrlsRef.current.push(previewUrl);
    /** 새 방의 태그: 글 질문과 같은 규칙(글에 이름이 나온 반려동물), 칩도 함께 변경 */
    const newRoomPetSn =
      selectedRoomSn === null
        ? petTagFor(text, pets, selectedPetSn)
        : undefined;
    if (
      newRoomPetSn !== undefined &&
      newRoomPetSn !== (selectedPetSn ?? null)
    ) {
      setPickedPetSn(newRoomPetSn);
    }
    const target = {
      id: imageIdRef.current,
      file,
      text,
      previewUrl,
      status: 'judging',
      pet: null,
      characterStatus: null,
      errorMessage: null,
      isRetryable: false,
      aiCnvrsRoomSn: null,
      beforeSn: lastServerSn(conversation?.messages ?? []),
    };
    setImage(target);
    judgeImage.mutate(
      {
        file,
        cnvrsCn: text,
        petSn: newRoomPetSn ?? null,
        aiCnvrsRoomSn: selectedRoomSn,
      },
      {
        onSuccess: ({ kind, aiCnvrsRoomSn, messages }) => {
          if (target.id !== imageIdRef.current) return;
          /** 화면에만 둔 사진 대신 저장 메시지를 그림: 사진 메시지에 미리보기를 붙임 */
          const photoMsg = messages.find(
            (message) => message.roleCd === AI_ROLE.USER,
          );
          if (photoMsg) {
            setPhotoPreviews((prev) => ({
              ...prev,
              [photoMsg.aiCnvrsMsgSn]: previewUrl,
            }));
          }
          setFirstMessage(null);
          setSelectedRoomSn(aiCnvrsRoomSn);
          /** 사진 종류를 알아들음: 매칭 성공으로 보고 연속 실패 횟수 초기화(사람 결정 2026-11-30) */
          setFallback(resetFallback(aiCnvrsRoomSn));
          const replySn =
            messages.findLast((message) => message.roleCd !== AI_ROLE.USER)
              ?.aiCnvrsMsgSn ?? null;
          updateImage(target.id, { aiCnvrsRoomSn, replySn });
          goImageKind({ ...target, aiCnvrsRoomSn }, kind);
        },
        onError: (error) => {
          if (target.id !== imageIdRef.current) return;
          /** 열린 방이 사라짐(남의 방·없는 번호) */
          if (error?.code === 'NOT_FOUND') {
            handleOpenRoomDeleted();
            return;
          }
          updateImage(target.id, {
            status: 'failed',
            errorMessage: IMAGE_ERROR_CODES.includes(error?.code)
              ? error.message
              : IMAGE_SEND_FAILED,
          });
        },
      },
    );
  };

  /** 캐릭터 만들기 요청: 사진은 첨부한 그대로 */
  const handleCreateCharacter = () => {
    const target = image;
    updateImage(target.id, { characterStatus: 'creating' });
    createCharacter.mutate(
      { petSn: target.pet.petSn, photo: target.file },
      {
        onSuccess: () => updateImage(target.id, { characterStatus: 'created' }),
        onError: (error) =>
          updateImage(target.id, {
            characterStatus: 'failed',
            ...characterFailure(error),
          }),
      },
    );
  };

  /** 실패 안내에서 다시 올리기 */
  const handleRetryReceipt = () => {
    receipt.reset();
    fileInputRef.current.click();
  };

  /** 검색 답변 완료 시 실패 횟수 초기화 */
  useEffect(() => {
    if (answer.status !== 'done') return;
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- 답변 완료 시점에 맞춘 초기화 */
    setFallback(resetFallback(answer.aiCnvrsRoomSn));
  }, [answer.status, answer.aiCnvrsRoomSn]);

  /** 유예 종료 후 본창 이동 */
  const handleRouteElapsed = () => {
    if (route.isModal) onOpenCareChat();
    else onOpenMain(route.path);
  };

  /**
   * 첫 메시지 전송: StrictMode가 effect를 정리했다 다시 돌리면(그때 답변 스트림도 취소) 예약을 지우고 새로 잡아 한 번만 전송
   * 본창에서 넘긴 사진이 있으면 사진+글로, 못 받으면 안내 후 글만 전송
   */
  useEffect(() => {
    if ((!firstMessage && !loadFile) || !isPetsReady) return;
    const timer = setTimeout(async () => {
      const text = firstMessage?.slice(0, 1000) ?? '';
      if (!loadFile) return handleSend(text);
      const file = await loadFile();
      if (file) return handleSendImage(file, text);
      /** handleSend가 지운 안내 다시 켜기(같은 렌더에 묶여 마지막 값이 남음) */
      if (text) handleSend(text);
      setIsAttachFailed(true);
    });
    return () => clearTimeout(timer);
    /* eslint-disable-next-line react-hooks/exhaustive-deps -- 창을 열고 반려동물 목록을 받은 뒤 한 번만 전송 */
  }, [isPetsReady]);

  /** 사이드바에서 지운 방이 지금 연 방일 때만 화면을 비움 */
  const handleRoomDeleted = (aiCnvrsRoomSn) => {
    if (aiCnvrsRoomSn === selectedRoomSn) handleOpenRoomDeleted();
  };

  /**
   * 방을 열면(새로고침 뒤 다시 고름·방 이동) 그 방 상세를 받은 뒤 한 번 서버가 준 처리 전 카드(pendingActions)를 되살린다
   * - 방 상세는 방 번호별 캐시라 받은 상세는 지금 방의 것
   */
  const restoredRoomRef = useRef(null);
  useEffect(() => {
    if (selectedRoomSn === null) {
      restoredRoomRef.current = null;
      return;
    }
    /** 같은 방을 다시 골라도(카드를 비웠으니) 다시 되살린다 */
    const openKey = `${selectedRoomSn}:${roomOpenCount}`;
    if (!conversation || restoredRoomRef.current === openKey) return;
    restoredRoomRef.current = openKey;
    actions.restore(
      selectedRoomSn,
      conversation.messages,
      conversation.pendingActions,
      () => nextCardKey++,
    );
    /* eslint-disable-next-line react-hooks/exhaustive-deps -- 방 상세를 처음 받은 시점에 한 번만 */
  }, [selectedRoomSn, conversation, roomOpenCount]);

  const handleSelectRoom = (aiCnvrsRoomSn) => {
    setRoomOpenCount((count) => count + 1);
    answer.reset();
    setRoute(null);
    setNotice(null);
    resetCards();
    setFirstMessage(null);
    setSelectedRoomSn(aiCnvrsRoomSn);
    setFallback(getFallback(aiCnvrsRoomSn));
    setIsDrawerOpen(false);
  };

  /** 새 대화 화면으로: 답변·이동 안내·카드·사진 상태 초기화(입력창의 글은 유지) */
  const goNewChat = () => {
    answer.reset();
    setRoute(null);
    setNotice(null);
    resetCards();
    setFirstMessage(null);
    setSelectedRoomSn(null);
    setFallback(NO_FALLBACK);
  };

  const handleNewChat = () => {
    goNewChat();
    setIsDrawerOpen(false);
  };

  /** 플로팅 버튼 진입: 고른 칩 기준 목록(사이드바와 같은 캐시)이 오면 맨 위 방을 한 번만 연다 */
  const conversationsQuery = useConversations(selectedPetSn);
  const isRecentPendingRef = useRef(openRecent);
  useEffect(() => {
    if (!isRecentPendingRef.current) return;
    if (conversationsQuery.isError) {
      isRecentPendingRef.current = false;
      return;
    }
    const rooms = conversationsQuery.data;
    if (!rooms) return;
    isRecentPendingRef.current = false;
    /** 목록이 오기 전에 이미 보냈거나 방을 골랐으면 그대로 */
    if (rooms.length === 0 || selectedRoomSn !== null || answer.pendingText) {
      return;
    }
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- 서버 목록이 처음 온 시점에 한 번 방을 고름 */
    handleSelectRoom(rooms[0].aiCnvrsRoomSn);
    /* eslint-disable-next-line react-hooks/exhaustive-deps -- 목록이 처음 올 때 한 번만 */
  }, [conversationsQuery.data, conversationsQuery.isError]);

  /** 내용이 바뀔 때(답변 글자·카드·말풍선) 따라가는 중이면 맨 아래로 */
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const gap = () => el.scrollHeight - el.scrollTop - el.clientHeight;
    const endSmooth = () => {
      isSmoothRef.current = false;
      clearTimeout(smoothTimerRef.current);
    };
    const handleScroll = () => {
      if (isSmoothRef.current) {
        if (gap() <= 1) endSmooth();
        return;
      }
      followRef.current = gap() <= FOLLOW_GAP;
    };
    const observer = new MutationObserver(() => {
      if (!followRef.current) return;
      if (isSmoothRef.current) {
        el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      } else {
        el.scrollTop = el.scrollHeight;
      }
    });
    observer.observe(el, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    el.addEventListener('scroll', handleScroll, { passive: true });
    el.addEventListener('scrollend', endSmooth);
    /** 사용자가 직접 굴리면 부드럽게를 멈추고 위치로 다시 판단 */
    const userEvents = ['wheel', 'touchstart', 'keydown'];
    userEvents.forEach((name) =>
      el.addEventListener(name, endSmooth, { passive: true }),
    );
    return () => {
      observer.disconnect();
      endSmooth();
      el.removeEventListener('scroll', handleScroll);
      el.removeEventListener('scrollend', endSmooth);
      userEvents.forEach((name) => el.removeEventListener(name, endSmooth));
    };
  }, []);
  /** 방을 열거나 옮기면 맨 아래부터(보낸 뒤 새 방이 생긴 때는 이어지는 부드러운 스크롤 유지) */
  useEffect(() => {
    if (isSmoothRef.current) followRef.current = true;
    else followBottom();
  }, [selectedRoomSn]);

  /**
   * 칩은 대화 목록 필터: 열린 방이 고른 칩 목록에 남으면([전체]이거나 방 태그와 같음) 그대로,
   * 빠지면 그 반려동물의 새 대화로(상세를 받기 전이면 새 대화로). drawer는 열린 채 유지
   */
  const handleSelectPet = (petSn) => {
    setPickedPetSn(petSn);
    if (selectedRoomSn === null || petSn === null) return;
    if (conversation?.petSn !== petSn) goNewChat();
  };

  const openDrawer = () => setIsDrawerOpen(true);

  /** 말풍선·카드 안 본창 이동 방법 */
  const hostValue = useMemo(() => ({ openMain: onOpenMain }), [onOpenMain]);

  return (
    <AiHostContext.Provider value={hostValue}>
      <div className={`flex bg-page-bg font-sans ${className}`}>
        <ConversationSidebar
          pets={pets}
          nickname={member?.mbrNcnm ?? ''}
          selectedPetSn={selectedPetSn}
          selectedRoomSn={selectedRoomSn}
          isCollapsed={isCollapsed}
          isDrawerOpen={isDrawerOpen}
          onTogglePanel={() => setIsCollapsed((prev) => !prev)}
          onOpenDrawer={openDrawer}
          onCloseDrawer={closeDrawer}
          onSelectPet={handleSelectPet}
          onSelectRoom={handleSelectRoom}
          onNewChat={handleNewChat}
          onRoomDeleted={handleRoomDeleted}
        />

        <main className="flex min-w-0 flex-1 flex-col">
          {selectedRoomSn === null && (
            <header className={chatHeaderClass}>
              <DrawerButton onClick={openDrawer} />
              <h1 className="text-lg font-bold text-ink max-[760px]:text-base">
                새 대화
              </h1>
              <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-500">
                {selectedPet?.petNm ?? '전체'}
              </span>
              {onBack && <CloseButton onClick={onBack} />}
            </header>
          )}
          {/** 방이 생겼거나 골랐는데 상세를 받기 전·못 받음: 헤더 틀과 닫기 유지 */}
          {selectedRoomSn !== null && !conversation && (
            <header className={chatHeaderClass}>
              <DrawerButton onClick={openDrawer} />
              {!isError && <Skeleton className="h-6 w-48" />}
              {onBack && <CloseButton onClick={onBack} />}
            </header>
          )}
          {conversation && (
            <ConversationHeader
              conversation={conversation}
              pets={pets}
              onOpenDrawer={openDrawer}
              onNewChat={handleNewChat}
              onBack={onBack}
              onDeleted={handleOpenRoomDeleted}
            />
          )}
          <div
            ref={scrollRef}
            className="min-h-0 flex-1 overflow-y-auto px-6 py-8 max-[760px]:px-4 max-[760px]:py-5"
          >
            {isError && (
              <p role="alert" className="text-center text-subtle">
                대화를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요
              </p>
            )}
            {(conversation ||
              receipt.receipt ||
              checkupPdf.pdf ||
              lesion.lesion ||
              image ||
              isPendingShown) && (
              <ConversationMessages
                messages={[
                  ...(conversation?.messages ?? []).filter(
                    (message) =>
                      !answer.hiddenMsgSns.includes(message.aiCnvrsMsgSn) &&
                      message.aiCnvrsMsgSn !== route?.msgSn &&
                      !isReceiptSaved(receipt.receipt, message) &&
                      !isCheckupPdfShown(checkupPdf.pdf, message),
                  ),
                  ...(isPendingShown
                    ? [
                        {
                          aiCnvrsMsgSn: PENDING_MSG_SN,
                          roleCd: AI_ROLE.USER,
                          cnvrsCn: answer.pendingText,
                        },
                      ]
                    : []),
                ]}
                fallbackCount={fallback.count}
                fallbackMsgSn={fallback.msgSn}
                actionCards={actions.actionCards}
                latestGroupKey={latestGroupKey}
                onRegenerate={(message) =>
                  handleAnswerAgain(message.aiCnvrsMsgSn)
                }
                photoPreviews={photoPreviews}
                isChoiceDisabled={isAnswering}
                onChoosePet={(pet) => handleSend(pet.petNm, pet.petSn)}
                onConfirmAction={(key) => actions.confirm(selectedRoomSn, key)}
                onCancelAction={(key) => actions.cancel(selectedRoomSn, key)}
                onChangeAction={actions.changeInput}
                onRetryAction={(key) => actions.retrySave(selectedRoomSn, key)}
                avatarPet={avatarPet}
              >
                {hasAnswerBubble && (
                  <AnswerBubble
                    status={answer.status}
                    text={answer.text}
                    shortcuts={answer.shortcuts}
                    step={answer.step}
                    revealKey={LIVE_ANSWER_KEY}
                    onRetry={() => handleAnswerAgain()}
                    avatarPet={avatarPet}
                    onRegenerate={() =>
                      handleAnswerAgain(answer.hiddenMsgSns.at(-1))
                    }
                  />
                )}
                {notice === 'fallback' && (
                  <FallbackBubble
                    text={FALLBACK_MESSAGE}
                    hasActions
                    hasFaqGuide={false}
                    avatarPet={avatarPet}
                  />
                )}
                {notice === 'receipt' && (
                  <AnswerBubble
                    status="done"
                    text={RECEIPT_GUIDE}
                    avatarPet={avatarPet}
                  />
                )}
                {image && !isImageReplyWaiting && (
                  <ImageIntentBubble
                    image={image}
                    pets={pets ?? []}
                    onChooseKind={(kind) =>
                      goImageKind({ ...image, isChosen: true }, kind)
                    }
                    onChoosePet={(pet) => updateImage(image.id, { pet })}
                    onCreateCharacter={handleCreateCharacter}
                    onCancelCharacter={resetImage}
                    onOpenCharacters={() => onOpenMain(PATHS.MYPAGE_CHARACTERS)}
                    onOpenExpenses={() => onOpenMain(PATHS.MYPAGE_EXPENSES)}
                    avatarPet={avatarPet}
                  />
                )}
                {receipt.receipt && (
                  <ReceiptAnalysisBubble
                    receipt={receipt.receipt}
                    pets={pets ?? []}
                    onChoosePet={receipt.choosePet}
                    onCancel={receipt.cancel}
                    onConfirm={() =>
                      setReceiptModal({
                        type: 'result',
                        result: {
                          recptSn: receipt.receipt.result.recptSn,
                          petSn: receipt.receipt.pet.petSn,
                          ocr: receipt.receipt.result.ocr,
                        },
                      })
                    }
                    onDismiss={receipt.dismiss}
                    avatarPet={avatarPet}
                    onRetry={handleRetryReceipt}
                    onManualInput={handleManualCheckup}
                  />
                )}
                {expenseReceipt.isBusy && !isImageReplyWaiting && (
                  <div className="flex min-w-0 items-start gap-3">
                    <AiAvatar pet={avatarPet} />
                    <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
                      <p
                        role="status"
                        className="max-w-[592px] rounded-[4px_18px_18px_18px] border border-line bg-white px-4 py-3 text-[15px] leading-relaxed text-ink"
                      >
                        <AnalyzingStatus>
                          영수증을 분석하고 있어요
                        </AnalyzingStatus>
                      </p>
                      {expenseReceipt.status === 'analyzing' && (
                        <button
                          type="button"
                          className="h-8 rounded-md border border-line bg-white px-3 text-base font-semibold text-ink hover:bg-surface-2"
                          onClick={expenseReceipt.cancel}
                        >
                          취소
                        </button>
                      )}
                    </div>
                  </div>
                )}
                {receiptLine?.isFailed && (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center gap-2 pl-[52px] text-sm text-danger"
                  >
                    <p>저장은 됐지만 대화에 결과를 남기지 못했어요.</p>
                    <button
                      type="button"
                      className="h-8 rounded-md border border-line bg-white px-3 text-sm font-semibold text-ink hover:bg-surface-2"
                      onClick={() => saveLine(receiptLine)}
                    >
                      다시 시도
                    </button>
                  </div>
                )}
                {checkupPdf.pdf && (
                  <CheckupPdfBubble
                    pdf={checkupPdf.pdf}
                    pets={pets ?? []}
                    onChoosePet={checkupPdf.choosePet}
                    onCancel={checkupPdf.cancel}
                    onRetrySave={checkupPdf.retrySave}
                    avatarPet={avatarPet}
                  />
                )}
                {lesion.lesion && (
                  <LesionAnalysisBubble
                    lesion={lesion.lesion}
                    pets={pets ?? []}
                    onChoosePet={lesion.choosePet}
                    onCancel={lesion.cancel}
                    onRetrySave={lesion.retrySave}
                    avatarPet={avatarPet}
                  />
                )}
                {checkupDraft && (
                  <CheckupCreateCard
                    key={checkupDraft.afterMsgSn}
                    draft={checkupDraft}
                    cardItem={
                      actions.actionCards.find(
                        (item) => item.key === checkupDraft.cardKey,
                      ) ?? null
                    }
                    onOpenCard={handleOpenCheckupCard}
                    onDone={(saved) => {
                      addCheckupCard({
                        ...saved,
                        aiCnvrsRoomSn:
                          saved?.aiCnvrsRoomSn ?? checkupDraft.aiCnvrsRoomSn,
                        afterMsgSn: checkupDraft.afterMsgSn,
                      });
                      setCheckupDraft(null);
                    }}
                    onCancel={() => setCheckupDraft(null)}
                  />
                )}
                {route && (
                  <RouteGuideBubble
                    key={route.id}
                    label={route.label}
                    isModal={route.isModal}
                    status={route.status}
                    onCancel={() => setRoute({ ...route, status: 'cancelled' })}
                    onElapsed={handleRouteElapsed}
                    avatarPet={avatarPet}
                  />
                )}
              </ConversationMessages>
            )}
            {selectedRoomSn === null &&
              !receipt.receipt &&
              !checkupPdf.pdf &&
              !lesion.lesion &&
              !image &&
              !answer.pendingText && (
                <div className="flex min-h-full items-center justify-center">
                  <WelcomeMessage
                    nickname={member?.mbrNcnm ?? ''}
                    petNm={selectedPet?.petNm}
                  />
                </div>
              )}
          </div>
          {isAttachFailed && (
            <p role="alert" className="pb-2 text-center text-sm text-danger">
              {ATTACH_FAILED}
            </p>
          )}
          {answer.status === 'failed' && (
            <p role="alert" className="pb-2 text-center text-sm text-danger">
              메시지를 보내지 못했어요. 잠시 뒤 다시 시도해 주세요
            </p>
          )}
          <ChatInput
            petNm={selectedPet?.petNm}
            isDisabled={
              isAnswering ||
              receipt.isBusy ||
              expenseReceipt.isBusy ||
              checkupPdf.isBusy ||
              lesion.isBusy ||
              judgeImage.isPending ||
              image?.characterStatus === 'creating'
            }
            fileInputRef={fileInputRef}
            onSubmit={handleSend}
            onSubmitReceipt={handleSendImage}
          />
        </main>
      </div>
      {receiptModal?.type === 'result' && healthPets && (
        <ReceiptResultStep
          result={receiptModal.result}
          pets={healthPets}
          onRetake={() => {
            setReceiptModal(null);
            handleRetryReceipt();
          }}
          onSaved={(_, request) =>
            handleReceiptModalSaved(
              receiptSaveLine(receiptModal.result.recptSn, request),
            )
          }
          onClose={() => setReceiptModal(null)}
        />
      )}
    </AiHostContext.Provider>
  );
}
