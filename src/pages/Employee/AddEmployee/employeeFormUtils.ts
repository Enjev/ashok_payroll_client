/**
 * Utility functions for AddEmployee form data processing.
 * Extracted from AddEmployee.tsx for reusability and testability.
 */

/** Extract data from various API response formats */
export const extractApiData = (response: any): any[] => {
  if (!response) return [];
  if (Array.isArray(response)) return response;
  if (response.content !== undefined && Array.isArray(response.content)) return response.content;
  if (response.data !== undefined && Array.isArray(response.data)) return response.data;
  if (response.data !== undefined && response.data.content !== undefined && Array.isArray(response.data.content)) return response.data.content;
  if (response.data !== undefined && response.data.data !== undefined) return response.data.data;
  if (response.result !== undefined) return response.result;
  if (response.data !== undefined) return response.data;
  return response;
};

/** Process common lookup data into consistent { id, name } format */
export const processLookup = (res: any) => {
  const raw = extractApiData(res);
  return raw
    .map((item: any) => ({
      id: item.lookupId ?? item.id ?? item.value,
      name: item.lookupValue ?? item.name ?? item.label ?? item.value
    }))
    .filter((item: any) => item.id != null && item.name != null);
};

/** Factory to create search handlers with consistent behavior */
export const createSearchHandler = (setSetter: (val: string) => void) =>
  (searchTerm: string) => {
    setSetter(searchTerm);
  };

/** Factory to create memoized filter functions */
export const createFilterMemo = (
  data: any[],
  searchTerm: string,
  filterFn?: (item: any, term: string) => boolean
) => {
  if (!searchTerm.trim()) return data;
  return data.filter((item: any) =>
    filterFn
      ? filterFn(item, searchTerm)
      : (item.name || "").toLowerCase().includes(searchTerm.toLowerCase())
  );
};

/** Normalize pincode value - extract 6 digits and return as number or null */
export const normalizePincode = (value?: string): number | null => {
  if (!value) return null;
  const digitsOnly = String(value).replace(/\D/g, '');
  return digitsOnly.length === 6 ? parseInt(digitsOnly, 10) : null;
};

/** Bank option type used in bank account step */
export interface BankOption {
  id: number;
  name: string;
  branchName?: string;
  ifscCode?: string;
  bankId?: number;
}
