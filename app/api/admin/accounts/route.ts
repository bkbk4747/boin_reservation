import { NextResponse } from "next/server";
import { displayLoginId, toLoginEmail } from "@/lib/login-id";
import { isSupabaseConfigured } from "@/lib/supabase";
import { getAdminClient, getUserClient } from "@/lib/server/supabase-admin";

// 관리 담당자 전용 계정 관리 API.
// 1) 요청자의 로그인 토큰으로 DB의 get_admin_status()를 불러 'manager'인지 확인한다(토큰 위조는 Supabase가 거절).
// 2) 확인된 경우에만 secret key로 Auth 관리자 작업을 한다.
// 3) 작업 대상은 admin_users에 등록된 계정으로만 한정한다.

export const dynamic = "force-dynamic";

const ROLES = new Set(["teacher", "manager"]);
const MIN_PASSWORD = 10;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

type Guard =
  | { ok: true; selfId: string; admin: NonNullable<ReturnType<typeof getAdminClient>> }
  | { ok: false; response: NextResponse };

function fail(message: string, status: number, code?: string) {
  return NextResponse.json({ error: message, code }, { status });
}

async function requireManager(request: Request): Promise<Guard> {
  if (!isSupabaseConfigured) return { ok: false, response: fail("서버 설정이 끝나지 않았습니다.", 503) };
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return { ok: false, response: fail("로그인이 필요해요.", 401) };

  const userClient = getUserClient(token);
  const [{ data: userData, error: userError }, { data: status, error: statusError }] = await Promise.all([
    userClient.auth.getUser(token),
    userClient.rpc("get_admin_status"),
  ]);
  if (userError || !userData.user || statusError) return { ok: false, response: fail("로그인이 필요해요.", 401) };
  if (status !== "manager") return { ok: false, response: fail("관리 담당자만 할 수 있어요.", 403) };

  const admin = getAdminClient();
  if (!admin) {
    return { ok: false, response: fail("서버에 관리자 키(SUPABASE_SECRET_KEY)가 설정되지 않았어요.", 503, "missing_secret") };
  }
  return { ok: true, selfId: userData.user.id, admin };
}

async function findMember(admin: NonNullable<ReturnType<typeof getAdminClient>>, id: unknown) {
  if (typeof id !== "string" || !UUID_RE.test(id)) return null;
  const { data } = await admin.from("admin_users").select("user_id, role").eq("user_id", id).maybeSingle();
  return data as { user_id: string; role: string } | null;
}

export async function GET(request: Request) {
  const guard = await requireManager(request);
  if (!guard.ok) return guard.response;
  const { admin, selfId } = guard;

  const { data: members, error } = await admin
    .from("admin_users").select("user_id, role, password_changed_at, created_at").order("created_at");
  if (error) return fail("계정 목록을 불러오지 못했어요.", 500);

  const accounts = await Promise.all((members ?? []).map(async (member) => {
    const { data } = await admin.auth.admin.getUserById(member.user_id);
    return {
      id: member.user_id,
      loginId: displayLoginId(data.user?.email),
      role: member.role,
      passwordChanged: Boolean(member.password_changed_at),
      lastSignInAt: data.user?.last_sign_in_at ?? null,
      createdAt: member.created_at,
      isSelf: member.user_id === selfId,
    };
  }));
  return NextResponse.json({ accounts });
}

export async function POST(request: Request) {
  const guard = await requireManager(request);
  if (!guard.ok) return guard.response;
  const { admin } = guard;

  const body = await request.json().catch(() => ({}));
  const email = typeof body.loginId === "string" ? toLoginEmail(body.loginId) : null;
  if (!email) return fail("아이디는 영문 소문자·숫자 3자 이상으로 정해 주세요.", 400);
  if (typeof body.password !== "string" || body.password.length < MIN_PASSWORD) {
    return fail(`임시 비밀번호는 ${MIN_PASSWORD}자 이상이어야 해요.`, 400);
  }
  if (!ROLES.has(body.role)) return fail("역할을 선택해 주세요.", 400);

  const { data, error } = await admin.auth.admin.createUser({ email, password: body.password, email_confirm: true });
  if (error || !data.user) {
    if (error?.code === "email_exists" || error?.status === 422) return fail("이미 있는 아이디예요.", 409);
    if (error?.code === "weak_password") return fail("임시 비밀번호가 너무 쉬워요.", 400);
    return fail("계정을 만들지 못했어요.", 500);
  }

  const { error: memberError } = await admin.from("admin_users").insert({ user_id: data.user.id, role: body.role });
  if (memberError) {
    await admin.auth.admin.deleteUser(data.user.id);
    return fail("계정을 등록하지 못했어요.", 500);
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function PATCH(request: Request) {
  const guard = await requireManager(request);
  if (!guard.ok) return guard.response;
  const { admin, selfId } = guard;

  const body = await request.json().catch(() => ({}));
  const member = await findMember(admin, body.id);
  if (!member) return fail("계정을 찾을 수 없어요.", 404);
  if (member.user_id === selfId) return fail("내 계정은 '내 비밀번호'에서 바꿔 주세요.", 400);

  if (body.action === "reset_password") {
    if (typeof body.password !== "string" || body.password.length < MIN_PASSWORD) {
      return fail(`임시 비밀번호는 ${MIN_PASSWORD}자 이상이어야 해요.`, 400);
    }
    const { error } = await admin.auth.admin.updateUserById(member.user_id, { password: body.password });
    if (error) return fail(error.code === "weak_password" ? "임시 비밀번호가 너무 쉬워요." : "비밀번호를 바꾸지 못했어요.", 400);
    // 다음 로그인 때 다시 자기 비밀번호로 바꾸게 하고, 그 전까지는 DB가 권한을 닫는다.
    await admin.from("admin_users").update({ password_changed_at: null }).eq("user_id", member.user_id);
    return NextResponse.json({ ok: true });
  }

  if (body.action === "rename") {
    const email = typeof body.loginId === "string" ? toLoginEmail(body.loginId) : null;
    if (!email) return fail("아이디는 영문 소문자·숫자 3자 이상으로 정해 주세요.", 400);
    const { error } = await admin.auth.admin.updateUserById(member.user_id, { email, email_confirm: true });
    if (error) return fail(error.code === "email_exists" ? "이미 있는 아이디예요." : "아이디를 바꾸지 못했어요.", 400);
    return NextResponse.json({ ok: true });
  }

  return fail("알 수 없는 작업이에요.", 400);
}

export async function DELETE(request: Request) {
  const guard = await requireManager(request);
  if (!guard.ok) return guard.response;
  const { admin, selfId } = guard;

  const body = await request.json().catch(() => ({}));
  const member = await findMember(admin, body.id);
  if (!member) return fail("계정을 찾을 수 없어요.", 404);
  if (member.user_id === selfId) return fail("내 계정은 지울 수 없어요.", 400);
  if (member.role === "manager") {
    const { count } = await admin.from("admin_users").select("user_id", { count: "exact", head: true }).eq("role", "manager");
    if ((count ?? 0) <= 1) return fail("마지막 관리 담당자는 지울 수 없어요.", 400);
  }
  const { error } = await admin.auth.admin.deleteUser(member.user_id);
  if (error) return fail("계정을 지우지 못했어요.", 500);
  return NextResponse.json({ ok: true });
}
