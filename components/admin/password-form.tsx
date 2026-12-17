"use client";

import { useState } from "react";
import { getBrowserClient } from "@/lib/supabase";

const MIN_LENGTH = 10;

/** 비밀번호 변경. 성공하면 DB에 '변경 완료'를 표시해 선생님 권한을 연다. */
export function PasswordForm({ onDone, submitLabel = "비밀번호 변경" }: { onDone?: () => void; submitLabel?: string }) {
  const [password, setPassword] = useState("");
  const [check, setCheck] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (password.length < MIN_LENGTH) return setError(`비밀번호는 ${MIN_LENGTH}자 이상으로 정해 주세요.`);
    if (password !== check) return setError("두 비밀번호가 서로 달라요.");

    setBusy(true);
    const client = getBrowserClient();
    const { error: updateError } = await client.auth.updateUser({ password });
    if (updateError) {
      setBusy(false);
      setError(updateError.code === "same_password"
        ? "지금 쓰는 비밀번호와 달라야 해요."
        : updateError.code === "weak_password"
          ? "비밀번호가 너무 쉬워요. 다른 비밀번호로 정해 주세요."
          : "비밀번호를 바꾸지 못했어요. 다시 로그인한 뒤 시도해 주세요.");
      return;
    }
    const { error: markError } = await client.rpc("mark_password_changed");
    setBusy(false);
    if (markError) {
      setError("비밀번호는 바뀌었지만 확인 표시를 저장하지 못했어요. 새 비밀번호로 다시 로그인해 주세요.");
      return;
    }
    setPassword("");
    setCheck("");
    setNotice("비밀번호를 바꿨어요.");
    onDone?.();
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <input className="field" type="password" autoComplete="new-password" placeholder={`새 비밀번호 (${MIN_LENGTH}자 이상)`}
        value={password} onChange={(event) => setPassword(event.target.value)} required />
      <input className="field" type="password" autoComplete="new-password" placeholder="새 비밀번호 확인"
        value={check} onChange={(event) => setCheck(event.target.value)} required />
      {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
      {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
      <button type="submit" className="btn-primary min-h-12 text-base" disabled={busy}>{busy ? "바꾸는 중…" : submitLabel}</button>
    </form>
  );
}
