import { after, NextResponse } from "next/server";
import { TOPICS, MESSAGE_MAX, NAME_MAX } from "@/lib/constants";
import { getServerClient, isSupabaseConfigured } from "@/lib/supabase";
import { sendNewRequestNotice } from "@/lib/server/notify";
import type { CreateRequestBody } from "@/lib/types";

export const dynamic = "force-dynamic";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}(:\d{2})?$/;
const TOPIC_VALUES = new Set<string>(TOPICS.map((topic) => topic.value));

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured) return bad("서버 설정이 끝나지 않았습니다.", 503);

  let body: Partial<CreateRequestBody>;
  try {
    body = await request.json();
  } catch {
    return bad("잘못된 요청입니다.");
  }

  const studentName = typeof body.studentName === "string" ? body.studentName.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const topic = typeof body.topic === "string" && TOPIC_VALUES.has(body.topic) ? body.topic : null;

  if (body.consent !== true) return bad("개인정보 수집·이용에 동의해 주세요.");
  if (!studentName || studentName.length > NAME_MAX) return bad("이름을 확인해 주세요.");
  if (!Number.isInteger(body.grade) || !Number.isInteger(body.classNo)) return bad("학년과 반을 선택해 주세요.");
  if (typeof body.slotDate !== "string" || !DATE_RE.test(body.slotDate)
    || typeof body.slotTime !== "string" || !TIME_RE.test(body.slotTime)) return bad("날짜와 시간을 선택해 주세요.");
  if (message.length > MESSAGE_MAX) return bad(`하고 싶은 말은 ${MESSAGE_MAX}자까지 쓸 수 있어요.`);

  const { data, error } = await getServerClient().rpc("create_request", {
    p_student_name: studentName,
    p_grade: body.grade,
    p_class_no: body.classNo,
    p_slot_date: body.slotDate,
    p_slot_time: body.slotTime,
    p_topic: topic,
    p_message: message || null,
  });

  if (error) {
    if (error.code === "23505" || error.message === "slot_not_available") {
      return bad("방금 그 시간이 마감됐어요. 다른 시간을 골라 주세요.", 409);
    }
    if (error.code === "22023") return bad("입력한 내용을 다시 확인해 주세요.");
    console.error("create_request failed", error.code);
    return bad("신청을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.", 500);
  }

  after(sendNewRequestNotice);
  return NextResponse.json({ code: data as string }, { status: 201 });
}
