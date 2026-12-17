"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmergencyNotice } from "@/components/emergency-notice";
import { PLACE, STATUSES, statusInfo } from "@/lib/constants";
import { formatCode, formatDate, formatTime } from "@/lib/date";
import { forgetCode, readCodes } from "@/lib/recent-codes";
import { getBrowserClient, isSupabaseConfigured } from "@/lib/supabase";

type Result = { status: string; slot_date: string; slot_time: string };

export function StatusLookup() {
  const [code, setCode] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function lookup(raw: string) {
    const normalized = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
    setResult(null);
    setMessage("");
    if (normalized.length !== 8) {
      setMessage("신청번호 8자리를 확인해 주세요.");
      return;
    }
    if (!isSupabaseConfigured) {
      setMessage("미리보기 모드라서 조회할 수 없어요.");
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await getBrowserClient().rpc("get_request_status", { p_code: normalized });
      if (error) throw error;
      const row = (data as Result[] | null)?.[0];
      if (!row) {
        setMessage("해당 번호의 신청이 없어요. 번호를 다시 확인해 주세요. (상담이 끝난 뒤 시간이 지나 삭제됐을 수도 있어요.)");
        forgetCode(normalized);
        setRecent(readCodes());
      } else {
        setResult(row);
      }
    } catch {
      setMessage("조회하지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const task = window.setTimeout(() => {
      setRecent(readCodes());
      const fromUrl = new URLSearchParams(window.location.search).get("code");
      if (fromUrl) {
        setCode(formatCode(fromUrl));
        void lookup(fromUrl);
      }
    }, 0);
    return () => window.clearTimeout(task);
  }, []);

  const info = result ? statusInfo(result.status) : null;
  const step = result ? STATUSES.findIndex((item) => item.value === result.status) : -1;

  return (
    <main className="mx-auto max-w-lg space-y-4 px-4 safe-top safe-bottom">
      <header className="px-1">
        <Link href="/" className="text-sm font-semibold text-[var(--brand)]">← 상담 신청으로</Link>
        <h1 className="mt-2 text-[26px] font-extrabold tracking-tight">신청 확인</h1>
        <p className="mt-1 text-[15px] text-slate-600">신청번호로 선생님이 확인했는지 볼 수 있어요.</p>
      </header>

      <form className="card" onSubmit={(event) => { event.preventDefault(); void lookup(code); }}>
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-slate-700">신청번호</span>
          <input className="field font-mono text-xl uppercase tracking-widest" value={code} maxLength={9}
            autoCapitalize="characters" autoComplete="off" placeholder="ABCD-1234"
            onChange={(event) => setCode(event.target.value)} />
        </label>
        <button type="submit" className="btn-primary mt-3" disabled={loading}>{loading ? "확인 중…" : "확인하기"}</button>
        {recent.length > 0 && (
          <div className="mt-4">
            <p className="text-xs text-slate-500">이 기기에서 신청한 번호</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {recent.map((item) => (
                <button key={item} type="button" className="chip min-h-10 font-mono text-sm"
                  onClick={() => { setCode(formatCode(item)); void lookup(item); }}>{formatCode(item)}</button>
              ))}
            </div>
          </div>
        )}
      </form>

      {message && <p role="alert" className="rounded-xl bg-slate-100 px-4 py-3 text-[15px] leading-6 text-slate-700">{message}</p>}

      {result && info && (
        <section className="card" aria-live="polite">
          <p className="text-sm text-slate-500">{formatDate(result.slot_date)} {formatTime(result.slot_time)} · {PLACE}</p>
          <p className="mt-2 text-2xl font-extrabold text-[var(--brand)]">{info.studentLabel}</p>
          <p className="mt-1 text-[15px] text-slate-600">{info.studentDetail}</p>
          <ol className="mt-5 grid grid-cols-3 gap-2 text-center text-xs font-semibold">
            {STATUSES.map((item, index) => (
              <li key={item.value} className={`rounded-lg py-2 ${index <= step ? "bg-[var(--brand)] text-white" : "bg-slate-100 text-slate-400"}`}>
                {item.studentLabel.replace("선생님이 ", "")}
              </li>
            ))}
          </ol>
        </section>
      )}

      <EmergencyNotice compact />
    </main>
  );
}
