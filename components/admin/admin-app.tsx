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
        <p className="font-bold">이 계정은 선생님 계정으로 등록되어 있지 않아요.</p>
        <p className="mt-1 text-sm text-slate-500">{session?.user.email}</p>
        <button type="button" onClick={signOut} className="mt-4 min-h-11 rounded-xl border border-slate-200 px-4 font-semibold">다른 계정으로 로그인</button>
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
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const { error: loginError } = await getBrowserClient().auth.signInWithPassword({ email: email.trim(), password });
    if (loginError) setError("이메일 또는 비밀번호가 맞지 않아요.");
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
        <input className="field" type="email" autoComplete="username" placeholder="이메일" value={email} onChange={(event) => setEmail(event.target.value)} required />
        <input className="field" type="password" autoComplete="current-password" placeholder="비밀번호" value={password} onChange={(event) => setPassword(event.target.value)} required />
        {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
        <button type="submit" className="btn-primary" disabled={busy}>{busy ? "로그인 중…" : "로그인"}</button>
        {googleEnabled && (
          <button type="button" onClick={google} className="min-h-12 w-full rounded-2xl border border-slate-200 bg-white font-semibold">
            구글 계정으로 로그인
          </button>
        )}
      </form>
    </main>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <main className="flex min-h-dvh items-center justify-center px-4 text-center"><div className="card max-w-sm">{children}</div></main>;
}
