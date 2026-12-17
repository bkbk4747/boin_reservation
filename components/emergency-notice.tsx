import { PLACE } from "@/lib/constants";

/** 급할 때 바로 도움받을 곳. 전화번호는 누르면 바로 걸린다. */
export function EmergencyNotice({ compact = false }: { compact?: boolean }) {
  return (
    <section aria-label="긴급 도움 안내" className={`rounded-2xl border border-rose-100 bg-rose-50 ${compact ? "p-4" : "p-5"}`}>
      <p className="font-bold text-rose-700">지금 많이 힘들다면</p>
      <p className="mt-1 text-[15px] leading-6 text-rose-900">
        급하면 기다리지 말고 바로 <strong>{PLACE}</strong>로 오세요.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <a href="tel:1388" className="flex min-h-14 flex-col items-center justify-center rounded-xl bg-white text-rose-700 shadow-sm">
          <span className="text-xl font-extrabold">1388</span>
          <span className="text-xs">청소년상담</span>
        </a>
        <a href="tel:109" className="flex min-h-14 flex-col items-center justify-center rounded-xl bg-white text-rose-700 shadow-sm">
          <span className="text-xl font-extrabold">109</span>
          <span className="text-xs">자살예방상담 (24시간)</span>
        </a>
      </div>
    </section>
  );
}
