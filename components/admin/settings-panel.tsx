"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { PasswordForm } from "@/components/admin/password-form";
import { getBrowserClient } from "@/lib/supabase";
import type { AppSettings } from "@/lib/types";

const FIELDS: { key: keyof AppSettings; label: string; help: string; min: number; max: number }[] = [
  { key: "max_grade", label: "학년 수", help: "학생 화면 학년 버튼 개수", min: 1, max: 6 },
  { key: "max_class", label: "반 수", help: "학생 화면 반 버튼 개수(학년 공통)", min: 1, max: 30 },
  { key: "booking_window_days", label: "신청 가능 기간(일)", help: "오늘부터 며칠 뒤까지 신청을 받을지", min: 1, max: 90 },
  { key: "retention_days", label: "보관 기간(일)", help: "상담 완료 후 이 기간이 지나면 매일 새벽 자동 삭제", min: 1, max: 730 },
];

export function SettingsPanel() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [notice, setNotice] = useState("");
  const [qr, setQr] = useState("");
  const [siteUrl, setSiteUrl] = useState("");

  useEffect(() => {
    void getBrowserClient().from("app_settings")
      .select("max_grade,max_class,booking_window_days,retention_days").eq("id", 1).single()
      .then(({ data, error }) => {
        if (error) setNotice("설정을 불러오지 못했어요.");
        else setSettings(data as AppSettings);
      });
    const url = window.location.origin;
    setSiteUrl(url);
    void QRCode.toDataURL(url, { width: 1024, margin: 2, errorCorrectionLevel: "M" }).then(setQr);
  }, []);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!settings) return;
    const { error } = await getBrowserClient().from("app_settings")
      .update({ ...settings, updated_at: new Date().toISOString() }).eq("id", 1);
    setNotice(error ? "저장하지 못했어요. 숫자 범위를 확인해 주세요." : "저장했어요.");
  }

  return (
    <div className="space-y-4">
      <form onSubmit={save} className="card space-y-4">
        <h2 className="font-display text-lg font-bold">운영 설정</h2>
        {!settings ? <p className="text-[var(--muted)]">불러오는 중…</p> : (
          <div className="grid gap-4 sm:grid-cols-2">
            {FIELDS.map((field) => (
              <label key={field.key} className="block text-sm">
                <span className="font-semibold">{field.label}</span>
                <input type="number" className="field mt-1" min={field.min} max={field.max} value={settings[field.key]}
                  onChange={(event) => setSettings({ ...settings, [field.key]: Number(event.target.value) })} required />
                <span className="mt-1 block text-xs text-[var(--muted)]">{field.help}</span>
              </label>
            ))}
          </div>
        )}
        {notice && <p role="status" className="text-sm text-[var(--muted)]">{notice}</p>}
        <button type="submit" className="btn-primary min-h-12 text-base" disabled={!settings}>저장</button>
      </form>

      <section className="card">
        <h2 className="font-display text-lg font-bold">포스터용 QR 코드</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">학생 신청 화면 주소: <span className="font-mono">{siteUrl}</span></p>
        {qr && (
          <div className="mt-4 flex flex-wrap items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt="학생 신청 화면 QR 코드" className="size-40 rounded-xl border border-[var(--line)]" />
            <a href={qr} download="boin-counseling-qr.png" className="min-h-12 rounded-xl bg-[var(--brand)] px-5 py-3 font-bold text-white">PNG 내려받기</a>
          </div>
        )}
      </section>

      <section className="card">
        <h2 className="font-display text-lg font-bold">비밀번호 변경</h2>
        <p className="mb-3 mt-1 text-sm text-[var(--muted)]">다른 곳에서 쓰지 않는 비밀번호를 권장해요.</p>
        <PasswordForm />
      </section>

      <section className="card text-sm leading-6 text-[var(--ink)]">
        <h2 className="font-display text-lg font-bold text-[var(--ink)]">꼭 알아 두세요</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            이 사이트의 데이터베이스(Supabase 무료 요금제)는 <strong>약 1주일 동안 아무도 쓰지 않으면 자동으로 일시정지</strong>될 수 있어요.
            방학 뒤처럼 오래 쉬었다면 학생에게 QR을 안내하기 전에 이 화면에 한 번 들어와 목록이 보이는지 확인해 주세요.
            목록이 안 보이면 관리 담당자에게 &lsquo;Supabase 프로젝트 복구(Restore)&rsquo;를 바로 요청해 주세요. 일시정지돼도 저장된 신청은 남아 있지만, 너무 오래 방치하면 복구 기한이 지날 수 있어요.
          </li>
          <li>새 신청 알림 메일에는 학생 정보가 들어 있지 않아요. 내용은 꼭 이 화면에서 확인해 주세요.</li>
          <li>공용 PC에서 쓴 뒤에는 오른쪽 위 <strong>로그아웃</strong>을 눌러 주세요.</li>
        </ul>
      </section>
    </div>
  );
}
