import dayjs, { Dayjs } from "dayjs";

/** One person on a machine, as the server matched them against payroll. */
export interface MachinePerson {
  pin: string;
  nameOnMachine?: string | null;
  privilege?: number | null;
  admin: boolean;
  hasCard: boolean;
  hasPassword: boolean;
  fingerprints: number;
  /** Faces read from this machine and kept for copying. */
  faces?: number;
  employeeName?: string | null;
  employeeStatus?: string | null;
  department?: string | null;
  designation?: string | null;
  branchName?: string | null;
  pending?: string | null;
  lastSeenAt?: string | null;
}

/** An active employee who is not on the machine. */
export interface MissingEmployee {
  empNo: string;
  empName: string;
  department?: string | null;
  designation?: string | null;
  branchId?: number | null;
  branchName?: string | null;
  pending?: string | null;
}

export interface MachinePeople {
  lastReadAt?: string | null;
  readPending: boolean;
  lastReadProblem?: string | null;
  users: MachinePerson[];
  missing: MissingEmployee[];
}

export interface MachineCommand {
  commandId: number;
  commandType: string;
  label?: string;
  payload?: string;
  status: string;
  createdBy?: string;
  createdAt?: string;
  sentAt?: string;
  completedAt?: string;
  resultCode?: string;
  resultText?: string;
}

export type PeopleFilter = "ALL" | "NOT_IN_PAYROLL" | "INACTIVE" | "ADMINS" | "NO_FINGERPRINTS";

export const PENDING_TEXT: Record<string, string> = {
  ADDING: "Adding…",
  REMOVING: "Removing…",
  READING_FINGERPRINTS: "Reading fingerprints…",
  WRITING_FINGERPRINTS: "Writing fingerprints…",
  READING_FACES: "Reading face…",
  WRITING_FACES: "Writing face…",
};

export const STATE_TAG: Record<string, { color: string; text: string }> = {
  ONLINE: { color: "success", text: "Online" },
  OFFLINE: { color: "error", text: "Offline" },
  NEVER_CONNECTED: { color: "default", text: "Never connected" },
};

export const COMMAND_STATUS: Record<string, { color: string; text: string }> = {
  QUEUED: { color: "blue", text: "Waiting for the machine" },
  SENT: { color: "processing", text: "Sent, waiting for answer" },
  DONE: { color: "success", text: "Done" },
  FAILED: { color: "error", text: "Failed" },
  CANCELLED: { color: "default", text: "Cancelled" },
};

/** What the machine's answer to a command means, in words. */
export const commandResult = (c: Pick<MachineCommand, "status" | "resultCode" | "resultText">): string => {
  if (c.status === "QUEUED" || c.status === "SENT") return "";
  const code = c.resultCode;
  if (c.status === "DONE") return "The machine confirmed it";
  switch (code) {
    case "-1":
      return "The machine does not support this";
    case "-2":
      return "The machine could not save it";
    case "-3":
      return "The machine's memory is full, or the record is invalid";
    case "-1002":
      return "The machine did not understand the command";
    case "-1004":
      return "This machine model does not have that feature";
    case undefined:
    case null:
    case "":
      return c.resultText || "The machine did not answer";
    default:
      return `The machine answered with code ${code}`;
  }
};

/** Whether a person is matched to an employee who is still working. */
export const isActiveEmployee = (p: MachinePerson) =>
  !!p.employeeName && (!p.employeeStatus || p.employeeStatus.toUpperCase() === "ACTIVE");

export const peopleCounts = (rows: MachinePerson[]) => ({
  total: rows.length,
  inPayroll: rows.filter(isActiveEmployee).length,
  notInPayroll: rows.filter((p) => !p.employeeName).length,
  inactive: rows.filter((p) => !!p.employeeName && !isActiveEmployee(p)).length,
  admins: rows.filter((p) => p.admin).length,
  withFingerprints: rows.filter((p) => p.fingerprints > 0).length,
  withFaces: rows.filter((p) => (p.faces ?? 0) > 0).length,
});

const matches = (search: string, ...values: (string | null | undefined)[]) => {
  const s = search.trim().toLowerCase();
  if (!s) return true;
  return values.some((v) => (v || "").toLowerCase().includes(s));
};

export const filterPeople = (rows: MachinePerson[], filter: PeopleFilter, search: string): MachinePerson[] =>
  rows.filter((p) => {
    if (filter === "NOT_IN_PAYROLL" && p.employeeName) return false;
    if (filter === "INACTIVE" && !(p.employeeName && !isActiveEmployee(p))) return false;
    if (filter === "ADMINS" && !p.admin) return false;
    if (filter === "NO_FINGERPRINTS" && p.fingerprints > 0) return false;
    return matches(search, p.pin, p.nameOnMachine, p.employeeName, p.department);
  });

export const filterMissing = (rows: MissingEmployee[], search: string, branchName?: string | null,
                              department?: string | null): MissingEmployee[] =>
  rows.filter((e) => {
    if (branchName && e.branchName !== branchName) return false;
    if (department && e.department !== department) return false;
    return matches(search, e.empNo, e.empName, e.department, e.designation);
  });

/** Employee numbers typed or pasted: separated by commas, spaces or new lines; duplicates dropped. */
export const parseEmpNos = (text: string): string[] => {
  const out: string[] = [];
  for (const part of text.split(/[\s,;]+/)) {
    const v = part.trim();
    if (v && !out.includes(v)) out.push(v);
  }
  return out;
};

export const MAX_RESEND_DAYS = 31;

/** Why a resend period cannot be sent, or null when it is fine. */
export const resendProblem = (from: Dayjs | null, to: Dayjs | null, now: Dayjs = dayjs()): string | null => {
  if (!from || !to) return "Choose the start and end of the period";
  if (!from.isBefore(to)) return "The start must be before the end";
  if (from.isAfter(now)) return "The period cannot start in the future";
  if (to.diff(from, "day", true) > MAX_RESEND_DAYS) return `Choose at most ${MAX_RESEND_DAYS} days at a time`;
  return null;
};

/** Quick choices for the resend period. */
export const resendPresets = (now: Dayjs = dayjs()): { label: string; value: [Dayjs, Dayjs] }[] => {
  const today = now.startOf("day");
  const lastMonth = now.subtract(1, "month");
  return [
    { label: "Today", value: [today, now] },
    { label: "Yesterday", value: [today.subtract(1, "day"), today.subtract(1, "second")] },
    { label: "Last 3 days", value: [today.subtract(2, "day"), now] },
    { label: "Last 7 days", value: [today.subtract(6, "day"), now] },
    { label: "This month so far", value: [now.startOf("month"), now] },
    { label: `${lastMonth.format("MMMM")} (whole month)`, value: [lastMonth.startOf("month"), lastMonth.endOf("month")] },
  ];
};

/** The server takes a LocalDateTime: no zone, seconds included. */
export const toServerTime = (d: Dayjs) => d.format("YYYY-MM-DDTHH:mm:ss");

export const fmtTime = (v?: string | null) => (v ? dayjs(v).format("DD-MM-YYYY hh:mm:ss A") : "-");

/** Something is still waiting for the machine: the page keeps itself up to date while this is true. */
export const somethingPending = (commands: MachineCommand[], people?: MachinePeople | null) =>
  commands.some((c) => c.status === "QUEUED" || c.status === "SENT") || !!people?.readPending;

/** One person being copied from one machine to another. */
export interface PersonCopy {
  copyId: number;
  pin: string;
  personName?: string | null;
  fromDeviceId: number;
  fromName?: string | null;
  toDeviceId: number;
  toName?: string | null;
  copyAdmin: boolean;
  state: "READING" | "WAITING" | "SENDING" | "DONE" | "FAILED";
  fingerprintsSent?: number | null;
  /** Why fingerprints were not copied, when they were not. */
  fingerprintsNote?: string | null;
  facesSent?: number | null;
  /** Why the face was not copied, when it was not. */
  facesNote?: string | null;
  problem?: string | null;
  createdBy?: string | null;
  createdAt?: string | null;
  releasedAt?: string | null;
}

export const COPY_STATE: Record<PersonCopy["state"], { color: string; text: string; hint: string }> = {
  READING: { color: "processing", text: "Reading from machine", hint: "Waiting for the machine copied from to send the fingers and face" },
  WAITING: { color: "processing", text: "Ready to send", hint: "Goes to the target machine on its next call, within a minute" },
  SENDING: { color: "processing", text: "Sending", hint: "The target machine is being given the person, their fingers and face" },
  DONE: { color: "success", text: "Copied", hint: "The target machine confirmed the person" },
  FAILED: { color: "error", text: "Failed", hint: "" },
};

/** Whether any copy is still on its way, so the page keeps checking. */
export function copiesActive(copies: PersonCopy[]): boolean {
  return copies.some((c) => c.state !== "DONE" && c.state !== "FAILED");
}

/** What the selected people will carry to the target machine, in words. */
export function copyContents(people: MachinePerson[], copyAdmin: boolean): string[] {
  const out: string[] = [];
  const cards = people.filter((p) => p.hasCard).length;
  const passwords = people.filter((p) => p.hasPassword).length;
  const admins = people.filter((p) => p.admin).length;
  out.push(people.length === 1 ? "name" : "names");
  out.push("every enrolled finger");
  out.push(people.length === 1 ? "face" : "faces");
  if (cards) out.push(`${cards === people.length && people.length > 1 ? "all" : cards} card${cards === 1 ? "" : "s"}`);
  if (passwords) out.push(`${passwords === people.length && people.length > 1 ? "all" : passwords} password${passwords === 1 ? "" : "s"}`);
  if (admins && copyAdmin) out.push(`admin rights (${admins})`);
  return out;
}
