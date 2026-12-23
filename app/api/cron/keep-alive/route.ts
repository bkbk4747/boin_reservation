import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getServerClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

/**
 * Supabase 무료 플랜의 미사용 일시정지를 줄이기 위해 Vercel Schedules가 하루 4번 부른다(vercel.json).
 * 학생 화면과 같은 공개 정보만 공개 키로 읽는다. 상담 신청 내용은 읽지 않는다.
 * 운영을 끝낼 때는 vercel.json의 schedules를 지운다.
 */
export async function GET(request: Request) {
  if (!isAuthorized(request.headers.get("authorization"))) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  try {
    const client = getServerClient();
    const results = await Promise.all([client.rpc("get_public_settings"), client.rpc("get_available_slots")]);
    const failed = results.find((result) => result.error);
    if (failed) throw new Error(failed.error?.code || "query_failed");
    return NextResponse.json({ ok: true });
  } catch (error) {
    // 500으로 끝내야 Vercel 로그에 실패로 남는다.
    console.error("keep-alive: database check failed", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

/** CRON_SECRET이 없으면 항상 거절한다. */
function isAuthorized(header: string | null) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !header) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(header);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
