const KST = "Asia/Seoul";

/** "2026-12-18" → "12월 18일 (금)" */
export function formatDate(dateKey: string, withYear = false) {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("ko-KR", {
    ...(withYear ? { year: "numeric" as const } : {}),
    month: "long",
    day: "numeric",
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** "13:30:00" → "오후 1:30" */
export function formatTime(time: string) {
  const [h, m] = time.split(":").map(Number);
  const period = h < 12 ? "오전" : "오후";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${period} ${hour12}:${String(m).padStart(2, "0")}`;
}

/** timestamptz → "12월 17일 15:04" (한국 시간) */
export function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: KST,
  }).format(new Date(iso));
}

export function todayKey() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: KST, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** "MYPJXNQ2" → "MYPJ-XNQ2" */
export function formatCode(code: string) {
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}
