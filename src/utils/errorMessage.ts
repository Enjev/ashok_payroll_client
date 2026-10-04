/**
 * Turn whatever a service or axios call threw into a readable message.
 * Handles: string (services throw bare strings), Error, axios errors
 * (response.data.message, response.data.errors[] / {field: message} objects), plain objects.
 */
const fromErrors = (errors: any): string | undefined => {
  if (!errors) return undefined;
  const parts: string[] = [];
  const add = (e: any, key?: string) => {
    if (e === null || e === undefined) return;
    if (typeof e === 'string') {
      parts.push(key && !/^\d+$/.test(key) ? `${key}: ${e}` : e);
    } else if (typeof e === 'object') {
      const msg = e.message ?? e.defaultMessage ?? e.error ?? e.reason;
      const field = e.field ?? e.fieldName ?? e.property ?? e.name;
      if (typeof msg === 'string') parts.push(field ? `${field}: ${msg}` : msg);
    }
  };
  if (Array.isArray(errors)) errors.forEach((e) => add(e));
  else if (typeof errors === 'object') Object.entries(errors).forEach(([k, v]) => add(v, k));
  else add(errors);
  return parts.length ? Array.from(new Set(parts)).join('; ') : undefined;
};

export function getErrorMessage(err: any, fallback = 'Something went wrong. Please try again.'): string {
  if (err === null || err === undefined) return fallback;
  if (typeof err === 'string') return err.trim() || fallback;

  const data = err?.response?.data;
  if (data !== undefined && data !== null) {
    if (typeof data === 'string' && data.trim()) return data;
    if (typeof data === 'object') {
      const detail = fromErrors(data.errors);
      if (typeof data.message === 'string' && data.message.trim()) {
        return detail && !data.message.includes(detail) ? `${data.message} (${detail})` : data.message;
      }
      if (detail) return detail;
      if (typeof data.error === 'string' && data.error.trim()) return data.error;
    }
  }

  if (err instanceof Error && err.message) {
    // axios generic messages are not helpful for users
    return /^Request failed with status code/.test(err.message) ? fallback : err.message;
  }
  if (typeof err === 'object') {
    if (typeof err.message === 'string' && err.message.trim()) return err.message;
    const detail = fromErrors(err.errors);
    if (detail) return detail;
  }
  return fallback;
}
