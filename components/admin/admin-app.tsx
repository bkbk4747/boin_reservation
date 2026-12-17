"use client";

import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { AccountsPanel } from "@/components/admin/accounts-panel";
import { PasswordForm } from "@/components/admin/password-form";
import { RequestsPanel } from "@/components/admin/requests-panel";
import { SchedulePanel } from "@/components/admin/schedule-panel";
import { SettingsPanel } from "@/components/admin/settings-panel";
import { Hero, SiteHeader } from "@/components/ui";
import { displayLoginId, toLoginEmail } from "@/lib/login-id";
import { getBrowserClient, isSupabaseConfigured } from "@/lib/supabase";

// 계정은 관리 담당자가 계정 관리 탭에서 만든다(공개 가입 없음). 첫 로그인 비밀번호 변경은 강제하지 않는다.
// 권한(상담 선생님 / 관리 담당자)은 DB의 get_admin_status()로 판단한다.
type Gate = "checking" | "signed-out" | "not-teacher" | "teacher" | "manager" | "error";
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
        <p className="mt-1 text-sm text-[var(--muted)]">잠시 후 다시 시도해 주세요.</p>
        <button type="button" onClick={() => void evaluate(session)} className="btn-primary mt-4 min-h-12 text-base">다시 시도</button>
      </Centered>
    );
  }
  if (gate === "not-teacher") {
    return (
      <Centered>
        <p className="font-bold">선생님 계정이 아니에요.</p>
        <p className="mt-1 text-sm text-[var(--muted)]">{displayLoginId(session?.user.email)}</p>
        <button type="button" onClick={signOut} className="btn-ghost mt-4">로그아웃</button>
      </Centered>
    );
  }
  const who = displayLoginId(session?.user.email);
  const headerRight = (
    <div className="flex items-center gap-2 text-sm">
      <span className="hidden max-w-[14rem] truncate text-[var(--muted)] sm:inline">{who}</span>
      <button type="button" onClick={signOut} className="btn-ghost min-h-10 px-3 text-sm">로그아웃</button>
    </div>
  );

  if (gate === "manager") {
    return (
      <>
        <SiteHeader href="/admin" right={headerRight} />
        <div className="mx-auto max-w-2xl px-5 safe-bottom">
          <Hero title="관리 담당자 화면" subtitle="선생님 계정을 만들고 관리해요." />
          <p className="panel mt-6 px-5 py-4 text-[15px] leading-6">
            관리 담당자 계정은 계정만 관리해요. 학생 개인정보 보호를 위해 상담 신청 내용은 이 계정으로 볼 수 없어요.
          </p>
          <Tabs value={managerTab} onChange={setManagerTab} items={[["accounts", "계정 관리"], ["password", "내 비밀번호"]]} />
          {managerTab === "accounts" ? <AccountsPanel /> : <section className="card"><PasswordForm /></section>}
        </div>
      </>
    );
  }

  return (
    <>
      <SiteHeader href="/admin" right={headerRight} wide />
      <div className="mx-auto max-w-5xl px-5 safe-bottom">
        <Hero title="선생님 화면" subtitle="새 신청을 확인하고 상담을 관리해요." />
        <Tabs value={tab} onChange={setTab} items={[["requests", "신청 목록"], ["schedule", "상담 시간"], ["settings", "설정"]]} />
        {tab === "requests" && <RequestsPanel />}
        {tab === "schedule" && <SchedulePanel />}
        {tab === "settings" && <SettingsPanel />}
      </div>
    </>
  );
}

/** 밑줄형 탭(가로가 좁으면 칸을 나눠 꽉 채움) */
function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (next: T) => void; items: readonly (readonly [T, string])[] }) {
  return (
    <nav aria-label="메뉴" className="mt-6 mb-6 flex border-b border-[var(--line)]">
      {items.map(([key, label]) => {
        const on = value === key;
        return (
          <button key={key} type="button" aria-current={on ? "page" : undefined} onClick={() => onChange(key)}
            className={`font-display -mb-px min-h-12 flex-1 border-b-[3px] px-2 text-[16px] transition sm:flex-none sm:px-6 ${on ? "border-[var(--brand)] font-bold text-[var(--brand-deep)]" : "border-transparent text-[var(--muted)] hover:text-[var(--ink)]"}`}>
            {label}
          </button>
        );
      })}
    </nav>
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
    <>
      <SiteHeader href="/admin" />
      <main className="mx-auto max-w-md px-5 safe-bottom">
        <Hero title="선생님 로그인" subtitle="상담 선생님 전용 화면이에요." />
        <form onSubmit={submit} className="card mt-8 space-y-3 sm:p-7">
          <label className="block">
            <span className="font-display mb-2 block text-[15px] font-bold">아이디</span>
            <input className="field" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="아이디"
              value={loginId} onChange={(event) => setLoginId(event.target.value)} required />
          </label>
          <label className="block">
            <span className="font-display mb-2 block text-[15px] font-bold">비밀번호</span>
            <input className="field" type="password" autoComplete="current-password" placeholder="비밀번호" value={password} onChange={(event) => setPassword(event.target.value)} required />
          </label>
          {error && <p role="alert" className="text-sm text-[#a3242a]">{error}</p>}
          <button type="submit" className="btn-primary !mt-5" disabled={busy}>{busy ? "로그인 중…" : "로그인"}</button>
          {googleEnabled && (
            <button type="button" onClick={google} className="btn-ghost min-h-12 w-full">구글 계정으로 로그인</button>
          )}
        </form>
        <p className="mt-5 text-center text-sm leading-6 text-[var(--muted)]">계정은 관리 담당자가 만들어 드려요.<br />비밀번호를 잊었다면 관리 담당자에게 알려 주세요.</p>
      </main>
    </>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader href="/admin" />
      <main className="flex min-h-[60dvh] items-center justify-center px-5 text-center"><div className="card w-full max-w-sm sm:p-7">{children}</div></main>
    </>
  );
}
