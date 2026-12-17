"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmergencyNotice } from "@/components/emergency-notice";
import { Hero, SectionTitle, SiteHeader } from "@/components/ui";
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
    <>
      <SiteHeader />
      <main className="mx-auto max-w-2xl space-y-8 px-5 safe-bottom">
        <Hero title="신청 내역 확인" subtitle="신청번호로 선생님이 확인했는지 볼 수 있어요."
          action={<Link href="/" className="link text-[16px]">← 상담 신청으로</Link>} />

        <section aria-labelledby="lookup">
          <SectionTitle id="lookup">신청번호</SectionTitle>
          <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void lookup(code); }}>
            <input className="field text-center font-mono text-xl tracking-[0.25em] uppercase" value={code} maxLength={9}
              aria-label="신청번호" autoCapitalize="characters" autoComplete="off" placeholder="ABCD-1234"
              onChange={(event) => setCode(event.target.value)} />
            <button type="submit" className="btn-primary" disabled={loading}>{loading ? "확인 중…" : "확인하기"}</button>
          </form>
          {recent.length > 0 && (
            <div className="mt-5">
              <p className="text-sm text-[var(--muted)]">이 기기에서 신청한 번호</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {recent.map((item) => (
                  <button key={item} type="button" className="chip min-h-10 font-mono text-sm tracking-wider"
                    onClick={() => { setCode(formatCode(item)); void lookup(item); }}>{formatCode(item)}</button>
                ))}
              </div>
            </div>
          )}
        </section>

        {message && <p role="alert" className="panel px-5 py-4 text-[15px] leading-6">{message}</p>}

        {result && info && (
          <section className="card sm:p-7" aria-live="polite">
            <p className="text-sm text-[var(--muted)]">{formatDate(result.slot_date)} {formatTime(result.slot_time)} · {PLACE}</p>
            <p className="font-display mt-2 text-2xl font-extrabold text-[var(--brand-deep)]">{info.studentLabel}</p>
            <p className="mt-1 text-[15px] text-[var(--muted)]">{info.studentDetail}</p>
            <ol className="mt-6 grid grid-cols-3 gap-2 text-center text-[13px] sm:text-sm">
              {STATUSES.map((item, index) => (
                <li key={item.value} className={`rounded-lg py-2.5 ${index <= step ? "bg-[var(--brand)] font-bold text-white" : "bg-[var(--panel)] text-[var(--muted)]"}`}>
                  {item.studentLabel.replace("선생님이 ", "")}
                </li>
              ))}
            </ol>
          </section>
        )}

        <EmergencyNotice />
      </main>
    </>
  );
}
