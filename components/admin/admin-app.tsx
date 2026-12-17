"use client";

import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { RequestsPanel } from "@/components/admin/requests-panel";
import { SchedulePanel } from "@/components/admin/schedule-panel";
import { SettingsPanel } from "@/components/admin/settings-panel";
import { getBrowserClient, isSupabaseConfigured } from "@/lib/supabase";

type Gate = "checking" | "signed-out" | "not-admin" | "admin";
type Tab = "requests" | "schedule" | "settings";

const googleEnabled = process.env.NEXT_PUBLIC_ENABLE_GOOGLE_LOGIN === "true";

export function AdminApp() {
  const [gate, setGate] = useState<Gate>("checking");
  const [session, setSession] = useState<Session | null>(null);
  const [tab, setTab] = useState<Tab>("requests");

  const evaluate = useCallback(async (next: Session | null) => {
    setSession(next);
    if (!next) {
      setGate("signed-out");
      return;
    }
    const { data, error } = await getBrowserClient().rpc("is_admin");
    setGate(!error && data === true ? "admin" : "not-admin");
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const client = getBrowserClient();
    void client.auth.getSession().then(({ data }) => evaluate(data.session));
    const { data: listener } = client.auth.onAuthStateChange((event, next) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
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
  if (gate === "not-admin") {
    return (
      <Centered>
        <p className="text-sm font-bold text-[var(--brand)]">보인고 상담실</p>
        <h1 className="mt-1 text-xl font-extrabold">승인을 기다리고 있어요</h1>
        <p className="mt-3 text-[15px] leading-6 text-slate-600">
          가입은 완료됐어요. 관리 담당자가 승인하면<br />상담 신청 목록을 볼 수 있어요.
        </p>
        <p className="mt-2 text-sm text-slate-500">{session?.user.email}</p>
        <div className="mt-5 grid gap-2">
          <button type="button" onClick={() => void evaluate(session)} className="btn-primary min-h-12 text-base">승인됐는지 다시 확인</button>
          <button type="button" onClick={signOut} className="min-h-11 rounded-xl border border-slate-200 px-4 font-semibold">로그아웃</button>
        </div>
      </Centered>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 safe-top safe-bottom">
      <header className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <div>
          <p className="text-sm font-bold text-[var(--brand)]">보인고 상담실</p>
          <h1 className="text-2xl font-extrabold">선생님 화면</h1>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="hidden text-slate-500 sm:inline">{session?.user.email}</span>
          <button type="button" onClick={signOut} className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 font-semibold">로그아웃</button>
        </div>
      </header>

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
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordCheck, setPasswordCheck] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  function switchMode(next: "login" | "signup") {
    setMode(next);
    setError("");
    setInfo("");
  }

  async function login(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const { error: loginError } = await getBrowserClient().auth.signInWithPassword({ email: email.trim(), password });
    if (loginError) {
      setError(loginError.code === "email_not_confirmed"
        ? "이메일 확인이 아직 안 됐어요. 받은 메일의 확인 링크를 눌러 주세요."
        : "이메일 또는 비밀번호가 맞지 않아요.");
    }
    setBusy(false);
  }

  async function signup(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setInfo("");
    if (!name.trim()) return setError("이름을 적어 주세요.");
    if (password.length < 8) return setError("비밀번호는 8자 이상으로 정해 주세요.");
    if (password !== passwordCheck) return setError("비밀번호가 서로 달라요.");
    setBusy(true);
    const { data, error: signupError } = await getBrowserClient().auth.signUp({
      email: email.trim(),
      password,
      options: { data: { name: name.trim() }, emailRedirectTo: `${window.location.origin}/admin` },
    });
    setBusy(false);
    if (signupError) {
      setError(signupError.code === "user_already_exists"
        ? "이미 가입된 이메일이에요. 로그인해 주세요."
        : signupError.code === "weak_password"
          ? "비밀번호가 너무 쉬워요. 다른 비밀번호로 정해 주세요."
          : "가입하지 못했어요. 잠시 후 다시 시도해 주세요.");
      return;
    }
    // 이메일 확인이 꺼져 있으면 바로 로그인되어 '승인 대기' 화면으로 넘어간다.
    if (!data.session) {
      setInfo("가입 신청이 접수됐어요. 받은 메일의 확인 링크를 누른 뒤 로그인해 주세요. 그다음 관리 담당자가 승인하면 이용할 수 있어요.");
      setMode("login");
    }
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
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 py-8">
      <p className="text-sm font-bold text-[var(--brand)]">보인고 상담실</p>
      <h1 className="mt-1 text-2xl font-extrabold">{mode === "login" ? "선생님 로그인" : "선생님 가입"}</h1>
      {mode === "signup" && (
        <p className="mt-2 text-sm leading-6 text-slate-600">가입 후 관리 담당자가 승인하면 상담 신청을 볼 수 있어요.</p>
      )}

      <form onSubmit={mode === "login" ? login : signup} className="card mt-5 space-y-3">
        {mode === "signup" && (
          <input className="field" autoComplete="name" placeholder="이름" maxLength={20} value={name} onChange={(event) => setName(event.target.value)} required />
        )}
        <input className="field" type="email" autoComplete="username" placeholder="이메일" value={email} onChange={(event) => setEmail(event.target.value)} required />
        <input className="field" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"}
          placeholder={mode === "login" ? "비밀번호" : "비밀번호 (8자 이상)"} value={password} onChange={(event) => setPassword(event.target.value)} required />
        {mode === "signup" && (
          <input className="field" type="password" autoComplete="new-password" placeholder="비밀번호 확인" value={passwordCheck} onChange={(event) => setPasswordCheck(event.target.value)} required />
        )}
        {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
        {info && <p role="status" className="rounded-xl bg-blue-50 px-3 py-2 text-sm leading-6 text-blue-800">{info}</p>}
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? "처리 중…" : mode === "login" ? "로그인" : "가입 신청"}
        </button>
        {mode === "login" && googleEnabled && (
          <button type="button" onClick={google} className="min-h-12 w-full rounded-2xl border border-slate-200 bg-white font-semibold">
            구글 계정으로 로그인
          </button>
        )}
      </form>

      <button type="button" onClick={() => switchMode(mode === "login" ? "signup" : "login")}
        className="mt-4 min-h-11 text-sm font-semibold text-[var(--brand)] underline underline-offset-4">
        {mode === "login" ? "처음이신가요? 선생님 가입" : "이미 가입했어요. 로그인"}
      </button>
    </main>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <main className="flex min-h-dvh items-center justify-center px-4 text-center"><div className="card max-w-sm">{children}</div></main>;
}
