/** One row per field of a change entry, from the stored before and after values. */
export interface FieldChange {
  field: string;
  before: string;
  after: string;
}

const parse = (json?: string | null): Record<string, unknown> => {
  if (!json) return {};
  try {
    return JSON.parse(json) ?? {};
  } catch {
    return {};
  }
};

const show = (value: unknown): string => {
  if (value === undefined || value === null) return "";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
};

export const fieldChanges = (oldValues?: string | null, newValues?: string | null): FieldChange[] => {
  const before = parse(oldValues);
  const after = parse(newValues);
  return Array.from(new Set([...Object.keys(before), ...Object.keys(after)]))
    .sort()
    .map((field) => ({ field, before: show(before[field]), after: show(after[field]) }));
};

/** "emp_leave_request" reads as "Emp leave request". */
export const readableName = (name?: string | null): string => {
  if (!name) return "";
  const words = name.replace(/_/g, " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};
