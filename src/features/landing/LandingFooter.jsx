import logoWhite from '@/assets/logo-white.svg';

export default function LandingFooter() {
  return (
    <footer
      id="contact"
      className="w-full scroll-mt-20 bg-brand-600 px-6 py-8 md:px-10 md:py-10"
    >
      <div className="mx-auto flex w-full max-w-[1400px] flex-col items-center gap-4 text-center">
        <img src={logoWhite} alt="pawever" className="h-6 w-auto md:h-7" />
        <p className="text-[13px] leading-[1.6] font-normal break-keep text-white/70 md:text-[14px]">
          본 사이트는 팀 [꼬리연구소]의 공동 역량 증명을 위한 포트폴리오 용도로
          제작되었으며, 일체의 상업적 목적이 없음을 밝힙니다.
        </p>
        <p className="text-[12px] text-white/50">© 꼬리연구소</p>
      </div>
    </footer>
  );
}
