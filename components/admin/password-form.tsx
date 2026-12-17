"use client";

import { useState } from "react";
import { getBrowserClient } from "@/lib/supabase";

const MIN_LENGTH = 10;

/** 내 비밀번호 변경. */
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
    // 기록용(권한 판단에는 쓰지 않음). 실패해도 비밀번호 변경은 이미 끝났다.
    await client.rpc("mark_password_changed");
    setBusy(false);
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
      {notice && <p role="status" className="text-sm text-[var(--brand-deep)]">{notice}</p>}
      <button type="submit" className="btn-primary min-h-12 text-base" disabled={busy}>{busy ? "바꾸는 중…" : submitLabel}</button>
    </form>
  );
}
