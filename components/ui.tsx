import Link from "next/link";

/** 상단 바: 잎 로고 + 학교 이름, 오른쪽 위 잎 장식 */
export function SiteHeader({ right, href = "/", wide = false }: { right?: React.ReactNode; href?: string; wide?: boolean }) {
  return (
    <header className="relative border-b border-[var(--line)]">
      <LeafCorner />
      <div className={`relative z-10 mx-auto flex ${wide ? "max-w-5xl" : "max-w-2xl"} items-center justify-between gap-3 px-5 safe-top pb-4`}>
        <Link href={href} className="font-display flex items-center gap-2.5 text-[17px] font-bold tracking-tight sm:text-lg">
          <LeafLogo />
          <span>보인고등학교 <span className="text-[var(--muted)]">·</span> Wee Class</span>
        </Link>
        {right}
      </div>
    </header>
  );
}

/** 큰 제목 + 붓 터치 밑줄 */
export function Hero({ title, subtitle, action }: { title: string; subtitle?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="relative z-10 pt-8 pb-2 sm:pt-10">
      <h1 className="font-display relative inline-block text-[32px] leading-tight font-extrabold tracking-tight sm:text-[40px]">
        {title}
        <BrushUnderline />
      </h1>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        {subtitle && <p className="text-[16px] text-[var(--muted)] sm:text-[17px]">{subtitle}</p>}
        {action}
      </div>
    </div>
  );
}

/** "상담 시간 ─────" 처럼 제목 뒤로 선이 이어지는 섹션 제목 */
export function SectionTitle({ id, children, note }: { id?: string; children: React.ReactNode; note?: string }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <h2 id={id} className="font-display shrink-0 text-[19px] font-bold tracking-tight sm:text-xl">
        {children}
        {note && <span className="ml-1.5 text-sm font-medium text-[var(--muted)]">({note})</span>}
      </h2>
      <span aria-hidden className="h-px flex-1 bg-[#b9c2b1]" />
    </div>
  );
}

export function LeafLogo({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className}>
      <path d="M5 21c0-9 7-15 20-15 0 11-6 19-15 19-2.3 0-3.9-.6-5-1.5z" fill="#5d8a55" />
      <path d="M9 24c5-6 9-9.5 14-13" stroke="#e9f0e4" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <path d="M3 25c2-1.5 3.5-2 5-2" stroke="#3f6b3b" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function BrushUnderline() {
  return (
    <svg viewBox="0 0 220 16" preserveAspectRatio="none" aria-hidden
      className="pointer-events-none absolute -bottom-2.5 left-[38%] h-3.5 w-[66%] sm:-bottom-3">
      <path d="M3 11c42-6 96-9 150-7 22 1 44 2.5 64 5" stroke="#9fbf8f" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.85" />
    </svg>
  );
}

/** 오른쪽 위 잎 장식(살짝 흐림). 헤더 아래로 조금 걸쳐 내려온다. */
function LeafCorner() {
  return (
    <div aria-hidden className="pointer-events-none absolute top-0 right-0 z-0 h-32 w-44 sm:h-60 sm:w-[26rem]">
      <div className="absolute -top-16 right-10 size-56 rounded-full bg-[#dfe9d6] opacity-70 blur-3xl" />
      <svg viewBox="0 0 260 180" className="absolute inset-0 size-full" preserveAspectRatio="xMaxYMin meet">
        <defs>
          <linearGradient id="leafA" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#86b569" />
            <stop offset="1" stopColor="#3c7034" />
          </linearGradient>
          <linearGradient id="leafB" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#b3d39a" />
            <stop offset="1" stopColor="#5e9451" />
          </linearGradient>
          <filter id="soft"><feGaussianBlur stdDeviation="2.4" /></filter>
        </defs>
        <path d="M188 -6c-4 46 4 96 34 150" stroke="#6f8f5f" strokeWidth="1.4" fill="none" opacity="0.55" />
        <path d="M70 40c-18-4-28-20-22-40 16 4 26 20 22 40z" fill="url(#leafB)" opacity="0.4" filter="url(#soft)" />
        <path d="M160 86c-26-6-40-32-30-62 24 8 40 32 30 62z" fill="url(#leafA)" />
        <path d="M160 86c-8-20-14-38-22-56" stroke="#2f5a2e" strokeWidth="1" fill="none" opacity="0.45" />
        <path d="M214 140c-30 4-52-16-52-44 28-2 50 16 52 44z" fill="url(#leafA)" opacity="0.95" />
        <path d="M214 140c-14-12-28-26-44-38" stroke="#2f5a2e" strokeWidth="1" fill="none" opacity="0.4" />
        <path d="M222 66c-10-28 2-56 30-66 8 28-4 54-30 66z" fill="url(#leafB)" />
        <path d="M250 124c-6-28 12-50 40-56 2 28-14 50-40 56z" fill="url(#leafA)" />
        <path d="M118 150c-16 2-28-8-28-24 16 0 28 10 28 24z" fill="url(#leafB)" opacity="0.35" filter="url(#soft)" />
      </svg>
    </div>
  );
}

export function CalendarOffIcon() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden className="size-11 shrink-0 text-[var(--brand-deep)]">
      <rect x="6" y="9" width="28" height="25" rx="5" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path d="M6 16h28M13 5v7M27 5v7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M16.5 21.5l7 7M23.5 21.5l-7 7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
