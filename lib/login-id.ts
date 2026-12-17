// Supabase Auth는 이메일(또는 전화번호)로만 로그인한다.
// 선생님은 '아이디'만 입력하고, 화면이 내부용 이메일로 바꿔서 로그인한다.
//   예) boinreservation → boinreservation@boin-reservation.vercel.app
// 이 주소로 메일이 가지는 않는다(계정은 대시보드에서 Auto Confirm으로 만든다).
// '@'가 들어 있으면 이메일로 보고 그대로 쓴다.
export const LOGIN_ID_DOMAIN = process.env.NEXT_PUBLIC_LOGIN_ID_DOMAIN || "boin-reservation.vercel.app";

const ID_RE = /^[a-z0-9._-]{3,40}$/;

export function toLoginEmail(input: string): string | null {
  const value = input.trim().toLowerCase();
  if (value.includes("@")) return value;
  return ID_RE.test(value) ? `${value}@${LOGIN_ID_DOMAIN}` : null;
}

/** 내부용 이메일이면 아이디만 보여 준다. */
export function displayLoginId(email: string | undefined) {
  if (!email) return "";
  const suffix = `@${LOGIN_ID_DOMAIN}`;
  return email.endsWith(suffix) ? email.slice(0, -suffix.length) : email;
}
