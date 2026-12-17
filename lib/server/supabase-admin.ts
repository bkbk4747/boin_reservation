import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseKey, supabaseUrl } from "@/lib/supabase";

/**
 * 서버 전용: Supabase secret key(관리자 키) 클라이언트.
 * 계정 생성·비밀번호 초기화·삭제처럼 Auth 관리자 API가 필요한 작업에만 쓴다.
 * 이 키는 Vercel 환경변수 SUPABASE_SECRET_KEY(Sensitive)에만 두고, 절대 NEXT_PUBLIC_으로 노출하지 않는다.
 */
export function getAdminClient(): SupabaseClient | null {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !secret) return null;
  return createClient(supabaseUrl, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** 요청자의 로그인 토큰으로 동작하는 클라이언트(권한 확인용). */
export function getUserClient(accessToken: string): SupabaseClient {
  return createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}
