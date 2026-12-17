import type { StatusValue } from "./constants";

export type Slot = { slot_date: string; slot_time: string; remaining: number };

export type PublicSettings = { max_grade: number; max_class: number; booking_window_days: number };

export type CounselingRequest = {
  id: string;
  request_code: string;
  student_name: string;
  grade: number;
  class_no: number;
  slot_date: string;
  slot_time: string;
  topic: string | null;
  message: string | null;
  status: StatusValue;
  teacher_memo: string | null;
  read_at: string | null;
  done_at: string | null;
  created_at: string;
};

export type AvailabilitySlot = { id: string; weekday: number; slot_time: string; capacity: number };
export type ClosedDate = { closed_date: string; note: string | null };
export type AppSettings = PublicSettings & { retention_days: number };

export type CreateRequestBody = {
  studentName: string;
  grade: number;
  classNo: number;
  slotDate: string;
  slotTime: string;
  topic: string | null;
  message: string | null;
  consent: boolean;
};
