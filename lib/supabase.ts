import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

let browserClient: SupabaseClient | null = null;

/** 브라우저용 클라이언트(교사 로그인 세션 유지) */
export function getBrowserClient() {
  if (!isSupabaseConfigured) throw new Error("Supabase 환경변수가 설정되지 않았습니다.");
  browserClient ??= createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return browserClient;
}

/** 서버(API Route)용 클라이언트. 공개 키만 쓰며 세션을 저장하지 않는다. */
export function getServerClient() {
  if (!isSupabaseConfigured) throw new Error("Supabase 환경변수가 설정되지 않았습니다.");
  return createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false, autoRefreshToken: false } });
}
