import { ArrowRight } from 'lucide-react';
import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import kittenPhoto from '@/assets/landing/top/MainBanner3.webp';
import dogFace from '@/assets/pets/default-character-dog.png';
import kittenPixel from '@/assets/pets/profile2.png';
import useInView from '@/hooks/useInView';
import FadeIn from './FadeIn';
import { AI_FEATURES, DOT_FEATURES } from './landingData';

const BUBBLE_GAP_MS = 700;

// 사진에서 새끼고양이 얼굴을 자르는 범위(원본 864×575 기준)
const CROP = { x: 303, y: 143, size: 230 };
const CANVAS_SIZE = 560;

const clamp = (value) => Math.min(1, Math.max(0, value));
const ease = (t) => t * t * (3 - 2 * t);
const segment = (value, from, to) => clamp((value - from) / (to - from));

const avatarClass =
  'size-9 shrink-0 rounded-full border border-line bg-brand-50 object-cover [image-rendering:pixelated]';

// 마운트된 다음 틱에 보이게 해서, 기능을 바꿀 때마다 대화가 처음부터 다시 나온다
function Bubble({ message, index, isActive, isFirstAi }) {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsMounted(true), 30);
    return () => clearTimeout(timer);
  }, []);

  const isShown = isMounted && isActive;
  const motion = `transition-[opacity,transform] duration-700 ease-out motion-reduce:transition-none ${
    isShown ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'
  }`;
  const style = { transitionDelay: `${300 + index * BUBBLE_GAP_MS}ms` };

  if (message.from === 'me') {
    return (
      <div style={style} className={`flex justify-end ${motion}`}>
        <p className="max-w-[80%] rounded-[18px_4px_18px_18px] bg-brand-600 px-4 py-3 text-[14px] leading-relaxed break-keep text-white lg:text-[15px]">
          {message.text}
        </p>
      </div>
    );
  }
  if (message.from === 'action') {
    return (
      <div style={style} className={`pl-12 ${motion}`}>
        <span className="inline-flex h-8 items-center gap-1 rounded-full bg-brand-50 px-3 text-sm font-medium text-brand-500">
          {message.text}
          <ArrowRight aria-hidden="true" className="size-4" />
        </span>
      </div>
    );
  }
  return (
    <div style={style} className={`flex items-start gap-3 ${motion}`}>
      <img
        src={dogFace}
        alt=""
        width="36"
        height="36"
        data-ai-avatar={isFirstAi ? '' : undefined}
        className={`${avatarClass} group-data-[flying=true]:invisible`}
      />
      <p className="max-w-[80%] rounded-[4px_18px_18px_18px] border border-line bg-white px-4 py-3 text-[14px] leading-relaxed break-keep text-ink lg:text-[15px]">
        {message.text}
      </p>
    </div>
  );
}

const AUTO_MS = 6000;

// isInView: 화면에 보이는 동안만 기능을 자동으로 돌린다. 사람이 직접 누르면 멈춘다
function ChatBlock({ isInView }) {
  const [activeId, setActiveId] = useState(AI_FEATURES[0].id);
  const [isPaused, setIsPaused] = useState(false);
  const active = AI_FEATURES.find((feature) => feature.id === activeId);

  useEffect(() => {
    if (!isInView || isPaused) return undefined;
    const timer = setTimeout(() => {
      const index = AI_FEATURES.findIndex((feature) => feature.id === activeId);
      setActiveId(AI_FEATURES[(index + 1) % AI_FEATURES.length].id);
    }, AUTO_MS);
    return () => clearTimeout(timer);
  }, [isInView, isPaused, activeId]);
  const firstAiIndex = active.chat.findIndex((m) => m.from === 'ai');

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col-reverse items-center gap-10 px-6 lg:flex-row lg:justify-between lg:gap-8">
      <FadeIn delay={400} className="w-full max-w-[460px] lg:max-w-[440px]">
        {/* 채팅은 연출한 예시 대화라서 보조기기에는 오른쪽 기능 설명으로 전한다 */}
        <div
          aria-hidden="true"
          className="rounded-[28px] border border-[#e3ebea] bg-white p-5 shadow-[0_20px_50px_rgba(20,60,60,0.1)] md:p-7"
        >
          <div className="flex items-center gap-2 border-b border-[#eef2f2] pb-4">
            <img
              src={dogFace}
              alt=""
              width="32"
              height="32"
              className="size-8 rounded-full border border-line bg-brand-50 object-cover [image-rendering:pixelated]"
            />
            <span className="text-[15px] font-semibold text-ink">
              AI 매니저
            </span>
          </div>
          <div
            key={activeId}
            className="flex min-h-[250px] flex-col justify-center gap-3 pt-5 md:min-h-[290px]"
          >
            {active.chat.map((message, index) => (
              <Bubble
                key={message.text}
                message={message}
                index={index}
                isActive={isInView}
                isFirstAi={index === firstAiIndex}
              />
            ))}
          </div>
        </div>
      </FadeIn>

      <FadeIn
        delay={100}
        className="flex w-full flex-col items-center text-center lg:w-[400px] lg:items-start lg:text-left"
      >
        <span className="text-[14px] font-medium tracking-wider text-[#2c6669] uppercase md:text-[18px] lg:text-[20px]">
          AI Manager
        </span>
        <h2 className="mt-4 text-[28px] leading-tight font-normal break-keep text-black md:text-[40px] lg:text-[48px]">
          물어보면,
          <br />
          알아서 안내해요
        </h2>
        <div role="tablist" className="mt-8 flex w-full flex-col gap-3">
          {AI_FEATURES.map((feature) => {
            const Icon = feature.icon;
            const isSelected = feature.id === activeId;
            return (
              <button
                key={feature.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  setIsPaused(true);
                  setActiveId(feature.id);
                }}
                className={`flex items-center gap-4 rounded-2xl px-5 py-4 text-left transition-colors duration-300 ${
                  isSelected ? 'bg-[#f3f8f7]' : 'hover:bg-[#f7f9f9]'
                }`}
              >
                <span
                  className={`flex size-10 shrink-0 items-center justify-center rounded-full transition-colors duration-300 ${
                    isSelected
                      ? 'bg-brand-600 text-white'
                      : 'bg-[#eef2f2] text-[#2c6669]'
                  }`}
                >
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-[15px] font-semibold text-ink lg:text-[17px]">
                    {feature.title}
                  </span>
                  <span className="mt-0.5 block text-[13px] break-keep text-ink-2 lg:text-[14px]">
                    {feature.desc}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </FadeIn>
    </div>
  );
}

function CharacterCopy() {
  return (
    <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
      <span className="text-[14px] font-medium tracking-wider text-[#2c6669] uppercase md:text-[18px] lg:text-[20px]">
        Pixel Character
      </span>
      <h2 className="mt-4 text-[28px] leading-tight font-normal break-keep text-black md:text-[40px] lg:text-[48px]">
        사진 한 장이
        <br />
        도트 캐릭터로
      </h2>
      <p className="mt-4 text-[14px] leading-relaxed break-keep text-black md:text-[18px] lg:text-[20px]">
        우리 아이를 닮은 캐릭터가 만들어져
        <br />앱 곳곳에서 함께해요.
      </p>
    </div>
  );
}

function DotFeature({ feature, style, className = '' }) {
  const Icon = feature.icon;
  return (
    <li style={style} className={`flex items-start gap-4 ${className}`}>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#eef2f2] text-[#2c6669]">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span>
        <span className="block text-[15px] font-semibold text-ink lg:text-[17px]">
          {feature.title}
        </span>
        <span className="mt-0.5 block text-[13px] break-keep text-ink-2 lg:text-[14px]">
          {feature.desc}
        </span>
      </span>
    </li>
  );
}

const STEPS = ['사진', '변환 중', '도트 캐릭터'];

// 앞 30%: 사진 카드가 슬라이드로 들어와 카드 자리에 얹힌다
const SLIDE_END = 0.3;

const loadImage = (src, onLoad) => {
  const image = new Image();
  image.onload = () => onLoad(image);
  image.src = src;
};

// 실물 사진이 슬라이드로 들어와 카드 자리에 얹히면, 그 자리에서 도트 캐릭터로 바뀐다
// ref.set(c): c는 0(시작)~1(완성). 부모가 시간에 맞춰 부른다
function PixelConverter({ ref, className = '' }) {
  const canvasRef = useRef(null);
  const cardRef = useRef(null);
  const artRef = useRef(null);
  const photoRef = useRef(null);
  const progressRef = useRef(0);
  const [step, setStep] = useState(0);

  const paint = () => {
    const photo = photoRef.current;
    const canvas = canvasRef.current;
    if (!photo || !canvas) return;
    const pixel = segment(progressRef.current, SLIDE_END, 0.9);
    const block = Math.round(16 ** pixel);
    const count = Math.max(1, Math.round(CANVAS_SIZE / block));
    const small = document.createElement('canvas');
    small.width = count;
    small.height = count;
    small
      .getContext('2d')
      .drawImage(
        photo,
        CROP.x,
        CROP.y,
        CROP.size,
        CROP.size,
        0,
        0,
        count,
        count,
      );
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = count >= CANVAS_SIZE;
    ctx.drawImage(small, 0, 0, count, count, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
  };

  useEffect(() => {
    loadImage(kittenPhoto, (image) => {
      photoRef.current = image;
      paint();
    });
  }, []);

  useImperativeHandle(ref, () => ({
    set(c) {
      progressRef.current = c;
      paint();
      const slide = ease(segment(c, 0, SLIDE_END));
      const card = cardRef.current;
      card.style.opacity = String(Math.min(1, slide * 3));
      card.style.transform = `translateX(${(1 - slide) * -200}px)`;
      artRef.current.style.opacity = String(segment(c, 0.85, 1));
      setStep(c < SLIDE_END ? 0 : c < 0.98 ? 1 : 2);
    },
  }));

  return (
    <div className="flex flex-col items-center gap-5">
      <div aria-hidden="true" className={`relative ${className}`}>
        {/* 사진이 얹힐 카드 자리 */}
        <div className="absolute inset-0 rounded-[28px] border-2 border-dashed border-[#cfe0de] bg-[#f7faf9]" />
        <div
          ref={cardRef}
          style={{ opacity: 0 }}
          className="absolute inset-0 overflow-hidden rounded-[28px] border border-[#e3ebea] bg-white shadow-[0_20px_50px_rgba(20,60,60,0.14)]"
        >
          <canvas
            ref={canvasRef}
            width={CANVAS_SIZE}
            height={CANVAS_SIZE}
            className="absolute inset-0 size-full"
          />
          <img
            ref={artRef}
            src={kittenPixel}
            alt=""
            style={{ opacity: 0 }}
            className="absolute inset-0 size-full bg-white object-cover [image-rendering:pixelated]"
          />
        </div>
      </div>
      <ol className="flex items-center gap-2" aria-label="변환 단계">
        {STEPS.map((label, index) => (
          <li
            key={label}
            className={`rounded-full px-3 py-1 text-[12px] font-medium transition-colors duration-300 md:text-[13px] ${
              index === step
                ? 'bg-brand-600 text-white'
                : 'bg-[#eef2f2] text-ink-2'
            }`}
          >
            {label}
          </li>
        ))}
      </ol>
    </div>
  );
}

const PLAY_MS = 2200;

// 섹션이 화면에 들어오면 스크롤과 상관없이 바로 재생한다
export default function AiManagerSection() {
  const chatRef = useRef(null);
  const isChatInView = useInView(chatRef, { threshold: 0.4 });
  const photoRef = useRef(null);
  const converterRef = useRef(null);
  const isPhotoInView = useInView(photoRef, { threshold: 0.3, isOnce: true });
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    if (!isPhotoInView) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      converterRef.current.set(1);
      const frame = requestAnimationFrame(() => setIsDone(true));
      return () => cancelAnimationFrame(frame);
    }
    let frame = 0;
    const startAt = performance.now() + 100;
    const tick = (now) => {
      const t = clamp((now - startAt) / PLAY_MS);
      converterRef.current.set(ease(t));
      if (t < 1) frame = requestAnimationFrame(tick);
      else setIsDone(true);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isPhotoInView]);

  return (
    <section id="ai" className="w-full scroll-mt-20 bg-white">
      <div
        ref={chatRef}
        className="flex min-h-dvh scroll-mt-20 snap-start items-center py-16 lg:py-0"
      >
        <ChatBlock isInView={isChatInView} />
      </div>

      {/* 도트 격자 무늬: 가장자리로 갈수록 사라지게 해서 질감만 준다 */}
      <div className="relative isolate">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,rgba(44,102,105,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(44,102,105,0.07)_1px,transparent_1px)] bg-size-[28px_28px] mask-[radial-gradient(ellipse_70%_60%_at_50%_50%,black_30%,transparent_100%)]"
        />
        <div className="mx-auto flex min-h-dvh max-w-6xl scroll-mt-20 snap-start items-center px-6 pt-8 pb-20 lg:py-0">
          <div className="flex w-full flex-col items-center gap-10 lg:flex-row lg:justify-between lg:gap-8">
            <div ref={photoRef} className="flex justify-center lg:order-2">
              <PixelConverter
                ref={converterRef}
                className="size-[240px] md:size-[300px]"
              />
            </div>
            <div className="flex w-full flex-col items-center lg:order-1 lg:w-auto lg:max-w-[460px] lg:items-start">
              <FadeIn delay={100}>
                <CharacterCopy />
              </FadeIn>
              <ul className="mt-8 w-full max-w-md space-y-5 lg:w-auto lg:max-w-none">
                {DOT_FEATURES.map((feature, index) => (
                  <DotFeature
                    key={feature.title}
                    feature={feature}
                    style={{ transitionDelay: `${index * 80}ms` }}
                    className={`transition-[opacity,transform] duration-500 ease-out motion-reduce:transition-none ${
                      isDone
                        ? 'translate-y-0 opacity-100'
                        : 'translate-y-4 opacity-0'
                    }`}
                  />
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
