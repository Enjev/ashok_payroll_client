import axios from "axios";
import toastService from "../utils/toastService";
import { clearLookupCache } from "./lookupCache";

// Base URL - Uses environment variable for deployment flexibility
// Local development: http://localhost:8080/api/v1/
// Staging: https://stagingaskprapi.enjev.com/api/v1 (the UI is served from stagingaskpr.enjev.com;
// the API is a separate host)
const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || "http://localhost:8080/api/v1/";

// ===== Employee Search Debouncing Utility =====
let employeeSearchTimeout: NodeJS.Timeout | null = null;
let employeeSearchAbortController: AbortController | null = null;

/**
 * Debounced employee search with 3-char minimum validation
 * Cancels previous requests if new query comes in
 *
 * IMPORTANT: Module-level variables persist across components:
 * - Timeout reference maintained between renders
 * - Multiple rapid calls properly cancel pending searches
 * - 3-character minimum enforced BEFORE any API call
 *
 * @param query - Search query (min 3 characters)
 * @param deptId - Department ID filter
 * @param desigId - Designation ID filter
 * @param branchId - Branch ID filter
 * @param limit - Result limit (max 50)
 * @param onSearch - Callback to execute search
 * @param debounceMs - Debounce delay in milliseconds (default 500ms)
 * @returns Promise that rejects with validation error if < 3 chars
 */
const debounceEmployeeSearch = (
  query: string,
  deptId: number | null | undefined,
  desigId: number | null | undefined,
  branchId: number | null | undefined,
  limit: number,
  onSearch: () => Promise<any>,
  debounceMs: number = 500
): Promise<any> => {
  return new Promise((resolve, reject) => {
    const trimmedQuery = (query || "").trim();

    // Validation: Minimum 3 characters - REJECT immediately if not met
    if (trimmedQuery.length < 3) {
      // Clear any pending timeout on validation failure
      if (employeeSearchTimeout) {
        clearTimeout(employeeSearchTimeout);
        employeeSearchTimeout = null;
      }
      reject({
        validation: true,
        message: 'Please enter at least 3 characters to search',
      });
      return;
    }

    // Cancel previous request if pending
    if (employeeSearchAbortController) {
      employeeSearchAbortController.abort();
      employeeSearchAbortController = null;
    }

    // Clear existing timeout - prevents multiple searches from stacking
    if (employeeSearchTimeout) {
      clearTimeout(employeeSearchTimeout);
    }

    // Set new timeout for debounced search
    employeeSearchTimeout = setTimeout(async () => {
      try {
        // Create new abort controller for this request
        employeeSearchAbortController = new AbortController();
        const result = await onSearch();
        employeeSearchTimeout = null; // Clear after success
        resolve(result);
      } catch (error: any) {
        employeeSearchTimeout = null; // Clear after error
        // Only reject if not aborted
        if (error.name !== 'AbortError') {
          reject(error);
        }
      }
    }, debounceMs);
  });
};

// Create an Axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 90000, // Increased to 60 seconds to prevent premature timeouts on slow endpoints
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

// Attach Authorization Header if Token Exists
// Industry standard: Add Bearer prefix to token
api.interceptors.request.use(
  (config: any) => {
    // SECURITY NOTE: the JWT is currently kept in localStorage, which any script running on the page can read.
    // Risk: an XSS flaw could steal the token (the CSP in security-headers.conf reduces this risk but does not remove it).
    // Planned fix: move the token to an httpOnly + Secure + SameSite cookie set by the API, with the API reading
    // the cookie in JwtAuthenticationFilter and a CSRF token required on state-changing calls.
    // Tracked as a follow-up; do not add new token reads/writes elsewhere in the meantime.
    const token = localStorage.getItem("token");
    if (token) {
      // Add Bearer prefix following JWT industry standard
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Handle FormData: Don't set Content-Type, let browser set it with boundary
    if (config.data instanceof FormData) {
      // Remove Content-Type header to let browser set it automatically with boundary
      if (config.headers && typeof config.headers.delete === 'function') {
        config.headers.delete("Content-Type");
      } else if (config.headers) {
        delete config.headers["Content-Type"];
      }
    }

    return config;
  },
  (error: any) => Promise.reject(error)
);

// Response interceptor to handle 401 Unauthorized and inject Correlation ID
api.interceptors.response.use(
  (response: any) => {
    // A successful write to master data may have changed a cached dropdown list.
    const method = (response.config?.method || "get").toLowerCase();
    if (method !== "get" && /(^|\/)master\//.test(response.config?.url || "")) {
      clearLookupCache();
    }
    return response;
  },
  (error: any) => {
    // Extract and surface Correlation ID for debugging
    const correlationId = error.response?.headers?.['x-correlation-id'] || error.response?.headers?.['X-Correlation-ID'];
    if (correlationId) {
      console.error(`[API Error] Request failed. Correlation ID: ${correlationId}`);
      if (error.response?.data?.message) {
        error.response.data.message = `${error.response.data.message} (Ref: ${correlationId})`;
      } else if (error.response?.data) {
        error.response.data.message = `Request failed (Ref: ${correlationId})`;
      }
    }

    // Automatically surface backend validation / error messages (e.g. 400 Bad Request, 409 Conflict)
    // Allows callers to opt out via request config: { skipGlobalErrorToast: true }
    const backendMessage = error.response?.data?.message;
    if (
      !error.config?.skipGlobalErrorToast &&
      (error.response?.status === 400 || error.response?.status === 409) &&
      backendMessage &&
      typeof backendMessage === "string"
    ) {
      toastService.error(backendMessage);
    }

    if (error.response && error.response.status === 401) {
      // Skip global 401 force-logout handler for login requests to prevent page reload,
      // but automatically display the backend's error message (e.g. "Invalid username or password")
      const url = error.config?.url || "";
      if (url.match(/(^|\/)auth\/(login|verify-2fa|resend-2fa|forgot-password|reset-password|validate-reset-token)/)) {
        if (
          !error.config?.skipGlobalErrorToast &&
          backendMessage &&
          typeof backendMessage === "string"
        ) {
          toastService.error(backendMessage);
        }
        return Promise.reject(error);
      }

      // ── Single Active Session: force-logout on SESSION_INVALIDATED ─────────
      // The backend JwtAuthenticationFilter emits this code when the user's
      // sessionVersion in the DB no longer matches the token's embedded version
      // (i.e. someone logged in on another device after this session was created).
      const errorCode = error.response?.data?.error;
      if (errorCode === "SESSION_INVALIDATED") {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        localStorage.removeItem("permissions");
        // Redirect with reason so Login.tsx can show a targeted message
        window.location.href = "/login?reason=session_expired";
        return Promise.reject(error);
      }
      // ─────────────────────────────────────────────────────────────────────────

      // Handle 401 without React hooks (generic token expiry / missing token)
      localStorage.removeItem("token"); // Clear token
      localStorage.removeItem("user"); // Clear user data
      localStorage.removeItem("permissions"); // Clear stale permissions so guards never evaluate a dead session

      toastService.warning("Token Expired Logging you out.");
      window.location.href = "/login"; // Redirect using plain JS
    }
    return Promise.reject(error);

  }
);

export { api, API_BASE_URL, debounceEmployeeSearch };

