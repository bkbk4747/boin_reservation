// 이 기기에서 낸 신청번호를 기억해 두었다가 '신청 확인' 화면에 보여준다.
// 번호만 저장하며, 번호로 알 수 있는 정보는 상태와 희망 일시뿐이다.
const KEY = "boin-counseling-codes";
const MAX = 5;

export function rememberCode(code: string) {
  try {
    const codes = [code, ...readCodes().filter((item) => item !== code)].slice(0, MAX);
    window.localStorage.setItem(KEY, JSON.stringify(codes));
  } catch {
    // 저장소를 쓸 수 없는 브라우저(일부 시크릿 모드)는 그냥 넘어간다.
  }
}

export function readCodes(): string[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export function forgetCode(code: string) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(readCodes().filter((item) => item !== code)));
  } catch {
    // 무시
  }
}
