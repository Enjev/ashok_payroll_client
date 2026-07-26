import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  ReactNode,
} from "react";
import { api } from "../services/api.services";

/* ═══════════════════════════════════════════════════════════════════════════
   TYPES & CONSTANTS
═══════════════════════════════════════════════════════════════════════════ */

export type NotificationType = "info" | "success" | "warning" | "danger";

export interface AppNotification {
  id: string;
  title: string;
  description: string;
  time: string;
  type: NotificationType;
  read: boolean;
}

interface NotificationContextType {
  notifications: AppNotification[];
  unreadCount: number;
  loading: boolean;
  fetchNotifications: (empNo: string, hasApprovePermission: boolean) => Promise<void>;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  dismiss: (id: string) => void;
}

const STORAGE_KEY = "payroll_dismissed_notifications";

/* ═══════════════════════════════════════════════════════════════════════════
   UTILITIES
═══════════════════════════════════════════════════════════════════════════ */

/**
 * Converts a date string to a human-readable "time ago" format.
 */
const formatTimeAgo = (dateStr: string): string => {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  if (isNaN(date.getTime())) return "Recently";
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHrs = Math.floor(diffMins / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  const diffDays = Math.floor(diffHrs / 24);
  return `${diffDays}d ago`;
};

/* ═══════════════════════════════════════════════════════════════════════════
   CONTEXT PROVIDER
═══════════════════════════════════════════════════════════════════════════ */

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(false);

  // Initialize dismissed IDs from localStorage
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? new Set(JSON.parse(saved)) : new Set();
    } catch {
      return new Set();
    }
  });

  /* ── Fetching Modules ─────────────────────────────────────────────────── */

  const fetchPendingApprovals = async (empNo: string): Promise<AppNotification[]> => {
    try {
      const res = await api.get(`permission/pending-approvals/${empNo}`);
      const list = res?.data?.data ?? [];
      return list.map((item: any) => ({
        id: `perm-pending-${item.permId ?? item.id}`,
        title: "Approval Required",
        description: `New Permission/OD request from ${item.empName ?? item.employeeName ?? "Employee"}`,
        time: item.reqDate ? formatTimeAgo(item.reqDate) : "Recently",
        type: "warning",
        read: false,
      }));
    } catch (error) {
      console.error("Error fetching approvals:", error);
      return [];
    }
  };

  const fetchStatusUpdates = async (empNo: string): Promise<AppNotification[]> => {
    try {
      const res = await api.get(`permission/employee/${empNo}`);
      const list: any[] = res?.data?.data ?? [];
      return list
        .filter((p) => p.status === "APPROVED" || p.status === "REJECTED")
        .slice(0, 8) // Show more resolved items
        .map((item) => ({
          id: `perm-status-${item.permId ?? item.id}`,
          title: `Request ${item.status === "APPROVED" ? "Approved" : "Rejected"}`,
          description: `Your Permission request for ${new Date(item.reqDate).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
          })} was ${item.status?.toLowerCase()}.`,
          time: item.updatedDateTime ? formatTimeAgo(item.updatedDateTime) : formatTimeAgo(item.reqDate),
          type: item.status === "APPROVED" ? "success" : "danger",
          read: false,
        }));
    } catch (error) {
      console.error("Error fetching status updates:", error);
      return [];
    }
  };

  /* ── Core Actions ─────────────────────────────────────────────────────── */

  const fetchNotifications = useCallback(
    async (empNo: string, hasApprovePermission: boolean) => {
      if (!empNo) return;
      setLoading(true);

      try {
        const results = await Promise.all([
          hasApprovePermission ? fetchPendingApprovals(empNo) : Promise.resolve([]),
          fetchStatusUpdates(empNo),
          // Add future modules here (e.g. fetchPayrollAlerts)
        ]);

        const combined = results.flat();
        const filtered = combined.filter((n) => !dismissedIds.has(n.id));

        // Sort by time (most recent first) - optional but standard
        setNotifications(filtered);
      } catch (err) {
        console.error("Master fetch failed:", err);
      } finally {
        setLoading(false);
      }
    },
    [dismissedIds]
  );

  const markAsRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const dismiss = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    setDismissedIds((prev) => {
      const updated = new Set(prev);
      updated.add(id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(updated)));
      return updated;
    });
  }, []);

  // Optimized derived state
  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const contextValue = useMemo(
    () => ({
      notifications,
      unreadCount,
      loading,
      fetchNotifications,
      markAsRead,
      markAllAsRead,
      dismiss,
    }),
    [notifications, unreadCount, loading, fetchNotifications, markAsRead, markAllAsRead, dismiss]
  );

  return (
    <NotificationContext.Provider value={contextValue}>
      {children}
    </NotificationContext.Provider>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   CUSTOM HOOK
═══════════════════════════════════════════════════════════════════════════ */

export const useNotifications = (): NotificationContextType => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error("useNotifications must be used within a NotificationProvider");
  }
  return context;
};
