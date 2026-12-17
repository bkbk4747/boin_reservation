"use client";

import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { AccountsPanel } from "@/components/admin/accounts-panel";
import { PasswordForm } from "@/components/admin/password-form";
import { RequestsPanel } from "@/components/admin/requests-panel";
import { SchedulePanel } from "@/components/admin/schedule-panel";
import { SettingsPanel } from "@/components/admin/settings-panel";
import { displayLoginId, toLoginEmail } from "@/lib/login-id";
import { getBrowserClient, isSupabaseConfigured } from "@/lib/supabase";

// 선생님 계정은 관리 담당자가 Supabase 대시보드에서 만든다(공개 가입 없음).
// 첫 로그인에는 비밀번호를 바꿔야 하며, 바꾸기 전에는 DB가 신청 조회를 막는다.
type Gate = "checking" | "signed-out" | "not-teacher" | "needs-password" | "teacher" | "manager" | "error";
type Tab = "requests" | "schedule" | "settings";
type ManagerTab = "accounts" | "password";

const googleEnabled = process.env.NEXT_PUBLIC_ENABLE_GOOGLE_LOGIN === "true";

export function AdminApp() {
  const [gate, setGate] = useState<Gate>("checking");
  const [session, setSession] = useState<Session | null>(null);
  const [tab, setTab] = useState<Tab>("requests");
  const [managerTab, setManagerTab] = useState<ManagerTab>("accounts");

  const evaluate = useCallback(async (next: Session | null) => {
    setSession(next);
    if (!next) {
      setGate("signed-out");
      return;
    }
    const { data, error } = await getBrowserClient().rpc("get_admin_status");
    if (error) setGate("error");
    else if (data === "teacher") setGate("teacher");
    else if (data === "manager") setGate("manager");
    else if (data === "needs_password_change") setGate("needs-password");
    else setGate("not-teacher");
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const client = getBrowserClient();
    void client.auth.getSession().then(({ data }) => evaluate(data.session));
    const { data: listener } = client.auth.onAuthStateChange((event, next) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
        // 콜백 안에서 Supabase를 다시 부르면 교착될 수 있어 한 틱 미룬다.
        window.setTimeout(() => void evaluate(next), 0);
      }
    });
    return () => listener.subscription.unsubscribe();
  }, [evaluate]);

  async function signOut() {
    await getBrowserClient().auth.signOut();
    setGate("signed-out");
  }

  if (!isSupabaseConfigured) {
    return <Centered><p>Supabase 환경변수가 설정되지 않았습니다. README의 설정 순서를 확인해 주세요.</p></Centered>;
  }
  if (gate === "checking") return <Centered><p role="status">확인 중…</p></Centered>;
  if (gate === "signed-out") return <Login />;
  if (gate === "error") {
    return (
      <Centered>
        <p className="font-bold">권한을 확인하지 못했어요.</p>
        <p className="mt-1 text-sm text-slate-500">잠시 후 다시 시도해 주세요.</p>
        <button type="button" onClick={() => void evaluate(session)} className="btn-primary mt-4 min-h-12 text-base">다시 시도</button>
      </Centered>
    );
  }
  if (gate === "not-teacher") {
    return (
      <Centered>
        <p className="font-bold">선생님 계정이 아니에요.</p>
        <p className="mt-1 text-sm text-slate-500">{displayLoginId(session?.user.email)}</p>
        <button type="button" onClick={signOut} className="mt-4 min-h-11 rounded-xl border border-slate-200 px-4 font-semibold">로그아웃</button>
      </Centered>
    );
  }
  if (gate === "needs-password") {
    return (
      <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 py-8">
        <p className="text-sm font-bold text-[var(--brand)]">보인고 상담실</p>
        <h1 className="mt-1 text-2xl font-extrabold">비밀번호를 바꿔 주세요</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          처음 받은 임시 비밀번호는 다른 사람이 알고 있을 수 있어요.<br />선생님만 아는 비밀번호로 바꾸면 바로 이용할 수 있어요.
        </p>
        <div className="card mt-5">
          <PasswordForm submitLabel="바꾸고 시작하기" onDone={() => void evaluate(session)} />
        </div>
        <button type="button" onClick={signOut} className="mt-4 min-h-11 text-sm font-semibold text-slate-500 underline underline-offset-4">로그아웃</button>
      </main>
    );
  }

  const header = (
    <header className="flex flex-wrap items-center justify-between gap-3 pb-4">
      <div>
        <p className="text-sm font-bold text-[var(--brand)]">보인고 상담실</p>
        <h1 className="text-2xl font-extrabold">{gate === "manager" ? "관리 담당자 화면" : "선생님 화면"}</h1>
      </div>
      <div className="flex items-center gap-3 text-sm">
        <span className="hidden text-slate-500 sm:inline">{displayLoginId(session?.user.email)}</span>
        <button type="button" onClick={signOut} className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 font-semibold">로그아웃</button>
      </div>
    </header>
  );

  if (gate === "manager") {
    return (
      <div className="mx-auto max-w-3xl px-4 safe-top safe-bottom">
        {header}
        <p className="mb-4 rounded-xl bg-slate-100 px-4 py-3 text-sm leading-6 text-slate-600">
          관리 담당자 계정은 계정만 관리해요. 학생 개인정보 보호를 위해 상담 신청 내용은 이 계정으로 볼 수 없어요.
        </p>
        <nav className="mb-4 grid grid-cols-2 gap-2" aria-label="메뉴">
          {([["accounts", "계정 관리"], ["password", "내 비밀번호"]] as const).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={managerTab === value} onClick={() => setManagerTab(value)}
              className={`chip ${managerTab === value ? "chip-on" : ""}`}>{label}</button>
          ))}
        </nav>
        {managerTab === "accounts" ? <AccountsPanel /> : <section className="card"><PasswordForm /></section>}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 safe-top safe-bottom">
      {header}

      <nav className="mb-4 grid grid-cols-3 gap-2" aria-label="메뉴">
        {([
          ["requests", "신청 목록"],
          ["schedule", "상담 시간"],
          ["settings", "설정"],
        ] as const).map(([value, label]) => (
          <button key={value} type="button" aria-pressed={tab === value} onClick={() => setTab(value)}
            className={`chip ${tab === value ? "chip-on" : ""}`}>{label}</button>
        ))}
      </nav>

      {tab === "requests" && <RequestsPanel />}
      {tab === "schedule" && <SchedulePanel />}
      {tab === "settings" && <SettingsPanel />}
    </div>
  );
}

function Login() {
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const email = toLoginEmail(loginId);
    if (!email) {
      setError("아이디를 확인해 주세요. (영문 소문자·숫자 3자 이상)");
      return;
    }
    setBusy(true);
    const { error: loginError } = await getBrowserClient().auth.signInWithPassword({ email, password });
    if (loginError) setError("아이디 또는 비밀번호가 맞지 않아요.");
    setBusy(false);
  }

  async function google() {
    setError("");
    const { error: oauthError } = await getBrowserClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/admin` },
    });
    if (oauthError) setError("구글 로그인을 시작하지 못했어요.");
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4">
      <p className="text-sm font-bold text-[var(--brand)]">보인고 상담실</p>
      <h1 className="mt-1 text-2xl font-extrabold">선생님 로그인</h1>
      <form onSubmit={submit} className="card mt-5 space-y-3">
        <input className="field" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="아이디"
          value={loginId} onChange={(event) => setLoginId(event.target.value)} required />
        <input className="field" type="password" autoComplete="current-password" placeholder="비밀번호" value={password} onChange={(event) => setPassword(event.target.value)} required />
        {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
        <button type="submit" className="btn-primary" disabled={busy}>{busy ? "로그인 중…" : "로그인"}</button>
        {googleEnabled && (
          <button type="button" onClick={google} className="min-h-12 w-full rounded-2xl border border-slate-200 bg-white font-semibold">
            구글 계정으로 로그인
          </button>
        )}
      </form>
      <p className="mt-4 text-center text-xs leading-5 text-slate-500">계정은 관리 담당자가 만들어 드려요.<br />비밀번호를 잊었다면 관리 담당자에게 알려 주세요.</p>
    </main>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <main className="flex min-h-dvh items-center justify-center px-4 text-center"><div className="card max-w-sm">{children}</div></main>;
}
