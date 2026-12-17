"use client";

import { useCallback, useEffect, useState } from "react";
import { formatDateTime } from "@/lib/date";
import { LOGIN_ID_DOMAIN } from "@/lib/login-id";
import { getBrowserClient } from "@/lib/supabase";

type Account = {
  id: string;
  loginId: string;
  role: "teacher" | "manager";
  passwordChanged: boolean;
  lastSignInAt: string | null;
  createdAt: string;
  isSelf: boolean;
};

const ROLE_LABEL: Record<Account["role"], string> = { teacher: "상담 선생님", manager: "관리 담당자" };

async function callApi(method: "GET" | "POST" | "PATCH" | "DELETE", body?: unknown) {
  const { data } = await getBrowserClient().auth.getSession();
  const token = data.session?.access_token;
  const response = await fetch("/api/admin/accounts", {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json().catch(() => ({}));
  return { ok: response.ok, result };
}

export function AccountsPanel() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [missingSecret, setMissingSecret] = useState(false);
  const [notice, setNotice] = useState("");

  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Account["role"]>("teacher");

  const load = useCallback(async () => {
    const { ok, result } = await callApi("GET");
    setLoading(false);
    if (!ok) {
      setMissingSecret(result.code === "missing_secret");
      setError(result.error ?? "계정 목록을 불러오지 못했어요.");
      return;
    }
    setError("");
    setMissingSecret(false);
    setAccounts(result.accounts);
  }, []);

  useEffect(() => {
    const task = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(task);
  }, [load]);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setNotice("");
    const { ok, result } = await callApi("POST", { loginId, password, role });
    if (!ok) return setError(result.error ?? "계정을 만들지 못했어요.");
    setError("");
    setNotice(`'${loginId.trim().toLowerCase()}' 계정을 만들었어요. 아이디와 임시 비밀번호를 직접 전달해 주세요. 첫 로그인 때 비밀번호를 바꾸게 돼요.`);
    setLoginId("");
    setPassword("");
    void load();
  }

  async function resetPassword(account: Account) {
    const temp = window.prompt(`'${account.loginId}'의 새 임시 비밀번호 (10자 이상)\n다음 로그인 때 본인 비밀번호로 바꾸게 돼요.`);
    if (!temp) return;
    const { ok, result } = await callApi("PATCH", { id: account.id, action: "reset_password", password: temp });
    if (!ok) return setError(result.error ?? "비밀번호를 바꾸지 못했어요.");
    setError("");
    setNotice(`'${account.loginId}' 비밀번호를 초기화했어요. 임시 비밀번호를 직접 전달해 주세요.`);
    void load();
  }

  async function rename(account: Account) {
    const next = window.prompt(`'${account.loginId}'의 새 아이디 (영문 소문자·숫자 3자 이상)`, account.loginId);
    if (!next || next.trim().toLowerCase() === account.loginId) return;
    const { ok, result } = await callApi("PATCH", { id: account.id, action: "rename", loginId: next });
    if (!ok) return setError(result.error ?? "아이디를 바꾸지 못했어요.");
    setError("");
    setNotice(`아이디를 '${next.trim().toLowerCase()}'(으)로 바꿨어요.`);
    void load();
  }

  async function remove(account: Account) {
    if (!window.confirm(`'${account.loginId}' 계정을 삭제할까요?\n상담 신청 데이터는 지워지지 않아요.`)) return;
    const { ok, result } = await callApi("DELETE", { id: account.id });
    if (!ok) return setError(result.error ?? "계정을 지우지 못했어요.");
    setError("");
    setNotice(`'${account.loginId}' 계정을 삭제했어요.`);
    void load();
  }

  return (
    <div className="space-y-4">
      {missingSecret && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
          계정 관리를 쓰려면 Vercel 환경변수에 <strong>SUPABASE_SECRET_KEY</strong>(Supabase secret key, Sensitive)를 넣고 다시 배포해야 해요.
        </p>
      )}
      {error && !missingSecret && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-rose-700">{error}</p>}
      {notice && <p role="status" className="rounded-xl bg-blue-50 px-4 py-3 text-sm leading-6 text-blue-800">{notice}</p>}

      <section className="overflow-hidden rounded-2xl bg-white shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
        <h2 className="px-5 pt-5 text-lg font-bold">계정 목록</h2>
        {loading ? <p className="p-5 text-slate-500">불러오는 중…</p> : accounts.length === 0 ? (
          <p className="p-5 text-slate-500">계정이 없어요.</p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100">
            {accounts.map((account) => (
              <li key={account.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-bold">
                    {account.loginId}
                    {account.isSelf && <span className="ml-2 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">나</span>}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {ROLE_LABEL[account.role]} ·{" "}
                    {account.passwordChanged ? "비밀번호 설정 완료" : <span className="font-semibold text-amber-700">첫 로그인 비밀번호 변경 대기</span>}
                    {" · "}마지막 로그인 {account.lastSignInAt ? formatDateTime(account.lastSignInAt) : "없음"}
                  </p>
                </div>
                {!account.isSelf && (
                  <div className="flex flex-wrap gap-1 text-sm">
                    <button type="button" onClick={() => void resetPassword(account)} className="min-h-10 rounded-lg border border-slate-200 px-3 font-semibold">비밀번호 초기화</button>
                    <button type="button" onClick={() => void rename(account)} className="min-h-10 rounded-lg border border-slate-200 px-3 font-semibold">아이디 변경</button>
                    <button type="button" onClick={() => void remove(account)} className="min-h-10 rounded-lg px-3 font-semibold text-rose-600 hover:bg-rose-50">삭제</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <form onSubmit={create} className="card space-y-3">
        <h2 className="text-lg font-bold">새 계정 만들기</h2>
        <div className="grid grid-cols-2 gap-2">
          {(["teacher", "manager"] as const).map((value) => (
            <button key={value} type="button" aria-pressed={role === value} onClick={() => setRole(value)}
              className={`chip text-sm ${role === value ? "chip-on" : ""}`}>{ROLE_LABEL[value]}</button>
          ))}
        </div>
        <p className="text-xs leading-5 text-slate-500">
          {role === "teacher" ? "상담 신청을 보고 처리하는 계정이에요." : "계정만 관리하는 계정이에요. 상담 신청 내용은 볼 수 없어요."}
        </p>
        <input className="field" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="아이디 (예: boinreservation)"
          value={loginId} onChange={(event) => setLoginId(event.target.value)} required />
        <input className="field" type="text" autoComplete="off" placeholder="임시 비밀번호 (10자 이상)"
          value={password} onChange={(event) => setPassword(event.target.value)} required />
        <button type="submit" className="btn-primary min-h-12 text-base">계정 만들기</button>
        <p className="text-xs text-slate-400">내부적으로 아이디@{LOGIN_ID_DOMAIN} 형태로 저장돼요.</p>
      </form>
    </div>
  );
}
