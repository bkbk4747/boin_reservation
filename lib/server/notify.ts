/**
 * 새 신청 알림 메일.
 * 상담 신청은 민감 정보라서 메일에는 이름·주제·내용을 넣지 않고 "새 신청이 있다"는 사실과 링크만 보낸다.
 * (메일은 전달·미리보기·공용 PC 등으로 쉽게 새어 나갈 수 있기 때문)
 */
export async function sendNewRequestNotice() {
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.NOTIFY_EMAIL_TO;
  if (!apiKey || !to) return;

  const from = process.env.NOTIFY_EMAIL_FROM || "보인고 상담실 <onboarding@resend.dev>";
  const siteUrl = (process.env.SITE_URL || "").replace(/\/$/, "");
  const adminUrl = siteUrl ? `${siteUrl}/admin` : "/admin";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: to.split(",").map((address) => address.trim()).filter(Boolean),
        subject: "[보인고 상담실] 새 상담 신청이 들어왔습니다",
        text: [
          "새 상담 신청 1건이 접수되었습니다.",
          "",
          `확인하기: ${adminUrl}`,
          "",
          "학생 개인정보 보호를 위해 신청 내용은 메일에 담지 않습니다.",
        ].join("\n"),
      }),
      signal: controller.signal,
    });
    if (!response.ok) console.error("notify: email provider responded", response.status);
  } catch (error) {
    console.error("notify: email send failed", error instanceof Error ? error.name : "unknown");
  } finally {
    clearTimeout(timer);
  }
}
