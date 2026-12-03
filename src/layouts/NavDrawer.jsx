import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronRight, LogOut, X } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import userAvatar from '@/assets/user.svg';
import Skeleton from '@/components/Skeleton';
import { useMemberSummary } from '@/features/member/queries';
import { PATHS } from '@/routes/paths';
import { GNB_MENUS } from './gnbMenus';

/**
 * [전체 메뉴 drawer]
 * - 1100px 미만 헤더 햄버거로 열림 -> 회원 요약·메뉴·로그아웃
 * - 딤 클릭·ESC·메뉴 이동·화면 확대로 닫힘
 * - 열고 닫을 때 오른쪽에서 미끄러짐(시안 .drawer-panel 0.25s). 메뉴 이동·로그아웃·화면 확대는 바로 닫음
 * - 열린 동안 Tab·Shift+Tab은 drawer 안에서만 돈다
 */

/** 헤더 햄버거가 사라지는 폭 */
const WIDE_QUERY = '(width >= 1100px)';

/** 동작 줄이기 설정 */
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/** 닫는 전환이 끝나지 않을 때(탭 전환 등) 기다리는 최대 시간: 시안 0.25s + 여유 */
const CLOSE_FALLBACK_MS = 400;

const FOCUSABLE =
  'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** 2차 메뉴와 별개인 보조 메뉴 */
const ETC_LINKS = [
  { label: '마이페이지', to: { pathname: PATHS.MYPAGE } },
  { label: '고객센터', to: { pathname: PATHS.NOTICES } },
  { label: '설정', to: { pathname: PATHS.SETTINGS_NOTIFICATIONS } },
];

const linkClass =
  '-mx-3 flex min-h-12 items-center rounded-lg px-3 text-lg font-semibold text-ink-2 hover:bg-surface-2 aria-[current=page]:bg-surface-3 aria-[current=page]:text-brand-500';

const sectionClass =
  'mx-8 grid grid-cols-[76px_minmax(0,1fr)] items-start gap-x-3 py-4';

export default function NavDrawer({ onClose, onLogout }) {
  const { data: summary } = useMemberSummary();
  const location = useLocation();
  const closeRef = useRef(null);
  const panelRef = useRef(null);
  const isClosingRef = useRef(false);
  const closeTimerRef = useRef(null);
  const [isShown, setIsShown] = useState(false);

  /** 닫기 전환이 끝나면 한 번만 닫는다 */
  const finishClose = useCallback(() => {
    clearTimeout(closeTimerRef.current);
    onClose();
  }, [onClose]);

  /** 닫기 버튼·딤·ESC: 미끄러져 나간 뒤 닫는다(동작 줄이기면 바로) */
  const requestClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    if (window.matchMedia(REDUCED_MOTION_QUERY).matches) {
      onClose();
      return;
    }
    setIsShown(false);
    closeTimerRef.current = setTimeout(finishClose, CLOSE_FALLBACK_MS);
  }, [onClose, finishClose]);

  /** Tailwind 4 translate-x-*는 translate 속성을 바꾼다(transform도 받는다) */
  const handleTransitionEnd = (event) => {
    if (
      isClosingRef.current &&
      event.target === event.currentTarget &&
      (event.propertyName === 'translate' || event.propertyName === 'transform')
    ) {
      finishClose();
    }
  };

  /** 처음 그린 다음 프레임에 열린 상태로 바꿔 들어오는 전환을 보인다 */
  useEffect(() => {
    let innerFrame;
    const outerFrame = requestAnimationFrame(() => {
      innerFrame = requestAnimationFrame(() => setIsShown(true));
    });
    return () => {
      cancelAnimationFrame(outerFrame);
      cancelAnimationFrame(innerFrame);
      clearTimeout(closeTimerRef.current);
    };
  }, []);

  /** 열린 동안 포커스 이동·ESC·Tab 가두기·화면 확대 감지·배경 스크롤 잠금 */
  useEffect(() => {
    closeRef.current.focus();
    const wideQuery = window.matchMedia(WIDE_QUERY);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    /** Tab이 drawer 밖(뒤 화면)으로 나가지 않게 처음과 끝을 잇는다 */
    const trapTab = (event) => {
      const focusables = panelRef.current.querySelectorAll(FOCUSABLE);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      const isInside = panelRef.current.contains(active);
      if (event.shiftKey && (active === first || !isInside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !isInside)) {
        event.preventDefault();
        first.focus();
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') requestClose();
      if (event.key === 'Tab') trapTab(event);
    };
    const handleWideChange = (event) => {
      if (event.matches) onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    wideQuery.addEventListener('change', handleWideChange);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      wideQuery.removeEventListener('change', handleWideChange);
    };
  }, [onClose, requestClose]);

  /** 쿼리스트링까지 같은 메뉴만 현재 화면으로 표시(플레이스 탭 구분) */
  const getCurrent = (to) =>
    location.pathname === to.pathname &&
    (to.search ?? '') === (location.search ?? '')
      ? 'page'
      : undefined;

  return (
    <div id="nav-drawer" className="fixed inset-0 z-50">
      <div
        className={`absolute inset-0 bg-dim/45 transition-opacity duration-[250ms] ease-[ease] motion-reduce:transition-none ${isShown ? 'opacity-100' : 'opacity-0'}`}
        aria-hidden="true"
        onClick={requestClose}
      />
      <nav
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="전체 메뉴"
        className={`absolute inset-y-0 right-0 flex w-[min(360px,88vw)] flex-col overflow-hidden bg-white shadow-lg transition-transform duration-[250ms] ease-[ease] motion-reduce:transition-none max-[760px]:w-full ${isShown ? 'translate-x-0' : 'translate-x-full'}`}
        onTransitionEnd={handleTransitionEnd}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-line pl-8 pr-3">
          <b className="text-lg font-bold text-ink">전체 메뉴</b>
          <button
            ref={closeRef}
            type="button"
            aria-label="메뉴 닫기"
            className="grid size-8 place-items-center rounded-full text-ink-2 hover:bg-surface-3 max-[760px]:size-11"
            onClick={requestClose}
          >
            <X size={24} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <Link
            to={PATHS.MYPAGE_PROFILE}
            aria-label="회원 정보로 이동"
            className="flex items-center gap-4 bg-surface-2 py-5 pl-8 pr-5"
            onClick={onClose}
          >
            <span className="size-16 shrink-0 overflow-hidden rounded-full border border-line bg-white">
              <img
                src={userAvatar}
                alt=""
                aria-hidden="true"
                className="size-full object-cover"
              />
            </span>
            <div className="min-w-0 grow">
              <div className="flex items-center gap-0.5 text-xl font-bold leading-[1.4] text-ink">
                {summary ? (
                  summary.mbrNcnm
                ) : (
                  <Skeleton className="my-1 h-5 w-24" />
                )}
                <ChevronRight size={24} className="text-subtle" />
              </div>
              <div className="mt-0.5 truncate text-sm text-subtle">
                {summary ? (
                  summary.maskedAcntEml
                ) : (
                  <Skeleton className="my-0.5 h-4 w-36" />
                )}
              </div>
            </div>
          </Link>

          <div className="pb-6 pt-2">
            {GNB_MENUS.map((menu) => (
              <section
                key={menu.label}
                aria-label={menu.label}
                className={`${sectionClass} border-t border-line first:border-t-0`}
              >
                <h3 className="pt-3.5 text-sm font-bold leading-[1.4] text-subtle">
                  {menu.label}
                </h3>
                <div className="flex min-w-0 flex-col">
                  {menu.items.map((item) => (
                    <Link
                      key={item.label}
                      to={item.to}
                      aria-current={getCurrent(item.to)}
                      className={linkClass}
                      onClick={onClose}
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </section>
            ))}

            <div
              className={`${sectionClass} border-t border-line [&>a]:col-start-2`}
            >
              {ETC_LINKS.map((item) => (
                <Link
                  key={item.label}
                  to={item.to}
                  aria-current={getCurrent(item.to)}
                  className={linkClass}
                  onClick={onClose}
                >
                  {item.label}
                </Link>
              ))}
            </div>

            <div className="mx-8 flex justify-end border-t border-line pt-2">
              <button
                type="button"
                className="flex min-h-12 items-center gap-1.5 rounded-lg px-3 text-base font-semibold text-muted hover:bg-surface-2"
                onClick={onLogout}
              >
                로그아웃
                <LogOut size={20} />
              </button>
            </div>
          </div>
        </div>
      </nav>
    </div>
  );
}
