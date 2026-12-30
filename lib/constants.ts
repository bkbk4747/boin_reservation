export const TOPICS = [
  { value: "relationship", label: "친구·가족 관계" },
  { value: "study_career", label: "학업·진로" },
  { value: "hard_feelings", label: "마음이 힘듦" },
  { value: "just_talk", label: "그냥 이야기하고 싶음" },
  { value: "other", label: "기타" },
  { value: "prefer_not", label: "말하고 싶지 않음" },
] as const;

export type TopicValue = (typeof TOPICS)[number]["value"];

export function topicLabel(value: string | null | undefined) {
  return TOPICS.find((topic) => topic.value === value)?.label ?? "선택 안 함";
}

export const STATUSES = [
  { value: "new", label: "확정 대기", studentStep: "접수됨", studentLabel: "접수됨", studentDetail: "선생님의 확정을 기다리고 있어요." },
  { value: "checked", label: "상담 확정", studentStep: "상담 확정", studentLabel: "상담이 확정됐어요", studentDetail: "희망한 시간에 Wee Class로 와 주세요." },
  { value: "done", label: "상담 완료", studentStep: "상담 완료", studentLabel: "상담 완료", studentDetail: "이야기 나눠 줘서 고마워요. 언제든 다시 신청할 수 있어요." },
] as const;

export type StatusValue = (typeof STATUSES)[number]["value"];

export function statusInfo(value: string) {
  return STATUSES.find((status) => status.value === value) ?? STATUSES[0];
}

export const WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"] as const; // ISO 1~7

/** 상담 시간표: 월~금 × 10시~17시 시작(1교시 = 1시간). 선생님은 칸을 켜고 끄기만 한다. */
export const SCHEDULE_WEEKDAYS = [1, 2, 3, 4, 5] as const;
export const SCHEDULE_HOURS = [10, 11, 12, 13, 14, 15, 16, 17] as const;
export const hourToSlotTime = (hour: number) => `${String(hour).padStart(2, "0")}:00:00`;

export const MESSAGE_MAX = 1000;
export const NAME_MAX = 20;

export const PLACE = "2층 중앙 계단 Wee Class";
