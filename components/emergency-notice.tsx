import { PLACE } from "@/lib/constants";

/** 급할 때 바로 도움받을 곳. 전화번호는 누르면 바로 걸린다. */
export function EmergencyNotice() {
  return (
    <section aria-label="긴급 도움 안내" className="rounded-2xl bg-[#fbe9e7] p-5 sm:p-6">
      <p className="font-display text-xl font-extrabold text-[#a3242a]">지금 많이 힘들다면</p>
      <p className="mt-1 text-[15.5px] leading-6 text-[#a3242a]">
        급하면 기다리지 말고 바로 <strong className="font-display">{PLACE}</strong>로 오세요.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <a href="tel:1388" className="flex min-h-16 flex-col items-center justify-center rounded-xl bg-white/90 py-2 text-[#a3242a] shadow-[0_1px_2px_rgba(0,0,0,0.05)] transition active:scale-[0.98]">
          <span className="font-display text-[26px] leading-tight font-extrabold">1388</span>
          <span className="text-sm">청소년상담</span>
        </a>
        <a href="tel:109" className="flex min-h-16 flex-col items-center justify-center rounded-xl bg-white/90 py-2 text-[#a3242a] shadow-[0_1px_2px_rgba(0,0,0,0.05)] transition active:scale-[0.98]">
          <span className="font-display text-[26px] leading-tight font-extrabold">109</span>
          <span className="text-sm">자살예방상담 (24시간)</span>
        </a>
      </div>
    </section>
  );
}
