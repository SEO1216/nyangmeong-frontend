import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import processBg from '@/assets/landing/banner/petStory.png';
import useInView from '@/hooks/useInView';
import useMediaQuery from '@/hooks/useMediaQuery';
import FadeIn from './FadeIn';
import SectionTitle from './SectionTitle';
import { PROCESS_STEPS } from './landingData';

const STEP_MS = 600;

// 차례가 된 카드는 흰색으로 바뀌어 그대로 남고, 아직인 카드는 사진 위에 뜬 반투명 유리 카드
function ProcessCard({ item, index, activeIndex, isDesktop }) {
  const ref = useRef(null);
  const isCardInView = useInView(ref, { threshold: 0.6 });
  const isActive = isDesktop ? index <= activeIndex : isCardInView;
  return (
    <FadeIn
      delay={300 + index * 200}
      className="w-[280px] shrink-0 snap-center xl:w-auto"
    >
      <div
        ref={ref}
        className={`relative flex h-[360px] w-full flex-col rounded-[20px] border p-7 text-left transition-[background-color,border-color,color,transform,box-shadow] duration-700 ${
          isActive
            ? '-translate-y-2 border-white bg-white text-ink shadow-[0_20px_50px_rgba(0,0,0,0.25)]'
            : 'border-white/25 bg-white/10 text-white backdrop-blur-md'
        }`}
      >
        <span
          className={`text-[13px] font-semibold tracking-wider transition-colors duration-700 ${
            isActive ? 'text-brand-600' : 'text-white/70'
          }`}
        >
          {item.step}
        </span>
        <div className="mt-4 size-[88px] overflow-hidden rounded-2xl bg-white p-1">
          <img src={item.icon} alt="" className="size-full object-contain" />
        </div>
        <h3 className="mt-6 text-[20px] font-semibold break-keep">
          {item.title}
        </h3>
        <p
          className={`mt-2 text-[14px] leading-relaxed break-keep transition-colors duration-700 ${
            isActive ? 'text-ink-2' : 'text-white/75'
          }`}
        >
          {item.description}
        </p>
        <span
          aria-hidden="true"
          className={`absolute right-5 bottom-5 flex size-9 items-center justify-center rounded-full border transition-colors duration-700 ${
            isActive
              ? 'border-transparent bg-brand-600 text-white'
              : 'border-white/40 text-white/80'
          }`}
        >
          <ArrowRight className="size-4" />
        </span>
      </div>
    </FadeIn>
  );
}

export default function ProcessSection() {
  const sectionRef = useRef(null);
  const trackRef = useRef(null);
  const isDesktop = useMediaQuery('(min-width: 1280px)');
  const isInView = useInView(sectionRef, { threshold: 0.3, isOnce: true });
  const [activeIndex, setActiveIndex] = useState(-1);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!isInView || !isDesktop) return undefined;
    const timers = PROCESS_STEPS.map((_, index) =>
      setTimeout(() => setActiveIndex(index), (index + 1) * STEP_MS),
    );
    return () => timers.forEach(clearTimeout);
  }, [isInView, isDesktop]);

  const handleScroll = () => {
    const el = trackRef.current;
    const max = el.scrollWidth - el.clientWidth;
    setProgress(max > 0 ? (el.scrollLeft / max) * 100 : 0);
  };

  return (
    <section
      id="process"
      ref={sectionRef}
      className="relative isolate flex w-full scroll-mt-20 flex-col items-center justify-center overflow-hidden min-h-dvh snap-start py-24"
    >
      {/* 사진은 흐리게 깔고 어두운 막을 얹어, 해상도가 낮아도 글이 잘 읽히게 한다 */}
      <img
        src={processBg}
        alt=""
        className="absolute inset-0 -z-20 size-full scale-110 object-cover blur-[6px]"
      />
      <div className="absolute inset-0 -z-10 bg-black/60" />

      <div className="mx-auto w-full max-w-[1440px]">
        <SectionTitle
          isLight
          label="Service Process"
          title="pawever 서비스 과정"
          desc={
            <>
              가입부터 기록, 미션, 커뮤니티까지
              <br />네 단계로 시작해요.
            </>
          }
          className="mb-16 lg:mb-20"
        />

        <div>
          <div
            ref={trackRef}
            onScroll={handleScroll}
            className="flex snap-x snap-mandatory gap-4 overflow-x-auto px-6 pt-4 pb-4 [scrollbar-width:none] xl:grid xl:grid-cols-4 xl:gap-x-6 xl:overflow-x-visible xl:px-10 xl:pb-0 [&::-webkit-scrollbar]:hidden"
          >
            {PROCESS_STEPS.map((item, index) => (
              <ProcessCard
                key={item.step}
                item={item}
                index={index}
                activeIndex={activeIndex}
                isDesktop={isDesktop}
              />
            ))}
          </div>
        </div>

        <div className="mt-8 flex w-full flex-col items-center px-10 xl:hidden">
          <div className="flex w-full max-w-[280px] items-center gap-3">
            <ChevronLeft className="size-3 text-white/60" aria-hidden="true" />
            <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-white/25">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-white"
                style={{ width: `${progress}%` }}
              />
            </div>
            <ChevronRight className="size-3 text-white/60" aria-hidden="true" />
          </div>
        </div>
      </div>
    </section>
  );
}
