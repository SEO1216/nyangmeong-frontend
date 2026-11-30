import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

/** 글 전체를 펼치는 프레임 수: 약 1초(60fps). 짧은 글은 한 프레임에 한 글자라 더 빨리 끝난다 */
const REVEAL_FRAMES = 60;

/** 이모지 등 두 칸 문자의 뒤 칸: 그 사이에서 자르지 않는다 */
const isLowSurrogate = (code) => code >= 0xdc00 && code <= 0xdfff;

/** 다시 마운트돼도 이어 펼치기: memoKey별 지금까지 보인 길이(확인 카드가 목록에서 자리를 옮길 때) */
const shownByKey = new Map();

/** 다른 곳(답변 말풍선)에서 이미 다 보인 글: 다시 그려도 바로 전체 */
export const markRevealed = (memoKey) =>
  shownByKey.set(memoKey, Number.POSITIVE_INFINITY);

/** 저장된 AI 메시지의 펼치기 키 */
export const messageTypingKey = (aiCnvrsMsgSn) => `message-${aiCnvrsMsgSn}`;

/** 실시간 답변 말풍선(아직 저장 메시지로 그리지 않은 답변)의 펼치기 알림 키 */
export const LIVE_ANSWER_KEY = 'live-answer';

/** 지금 펼치는 중인 글의 알림 키: 그 글 뒤 확인 카드는 다 펼칠 때까지 숨긴다(사람 요청 2026-11-30) */
const revealingKeys = new Set();
const listeners = new Set();
const notify = () => listeners.forEach((listener) => listener());
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** revealKey의 글이 아직 펼치는 중인지(키가 없으면 false) */
export const useIsRevealing = (revealKey) =>
  useSyncExternalStore(
    subscribe,
    () => revealKey != null && revealingKeys.has(revealKey),
  );

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * [AI 답변 글자 펼치기] 받은 글을 앞에서부터 조금씩 보여 준다(사람 요청 2026-11-24 "한번에 빡 보여지는데")
 * - 글이 스트림으로 늘어나면 이어서 펼치고, 한 프레임에 (전체 길이 / 60)자씩이라 긴 글도 약 1초
 * - isEnabled가 false거나 동작 줄이기 설정이면 처음부터 전체
 * - memoKey: 같은 글이 다시 마운트돼도(목록 자리 이동) 처음부터 다시 펼치지 않고 이어 간다
 * - revealKey: 펼치는 동안 이 키를 알린다(useIsRevealing). 화면에 그리기 전에 올려 뒤 카드가 먼저 보이지 않는다
 * - 반환: { text: 지금 보일 글, isRevealing: 아직 펼치는 중 }
 */
export default function useTypewriter(
  text,
  isEnabled,
  memoKey = null,
  revealKey = null,
) {
  const [isAnimated] = useState(() => isEnabled && !prefersReducedMotion());
  const [shownLength, setShownLength] = useState(() => {
    if (!isAnimated) return text.length;
    return memoKey == null ? 0 : (shownByKey.get(memoKey) ?? 0);
  });
  const shownRef = useRef(shownLength);

  useEffect(() => {
    if (!isAnimated) return undefined;
    let frame = 0;
    const tick = () => {
      const current = Math.min(shownRef.current, text.length);
      if (current >= text.length) {
        shownRef.current = current;
        setShownLength(current);
        return;
      }
      const step = Math.max(1, Math.ceil(text.length / REVEAL_FRAMES));
      let next = Math.min(text.length, current + step);
      if (next < text.length && isLowSurrogate(text.charCodeAt(next))) {
        next += 1;
      }
      shownRef.current = next;
      if (memoKey != null) shownByKey.set(memoKey, next);
      setShownLength(next);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [text, isAnimated, memoKey]);

  const length = isAnimated ? Math.min(shownLength, text.length) : text.length;
  const isRevealing = length < text.length;

  useLayoutEffect(() => {
    if (revealKey == null || !isRevealing) return undefined;
    revealingKeys.add(revealKey);
    notify();
    return () => {
      revealingKeys.delete(revealKey);
      notify();
    };
  }, [revealKey, isRevealing]);

  return { text: text.slice(0, length), isRevealing };
}
