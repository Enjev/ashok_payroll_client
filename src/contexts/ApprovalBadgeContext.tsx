import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { useAuth } from "../route/AppContext";
import { usePermissions } from "../hooks/usePermission";
import { overtimeService, permissionService, leaveService } from "../services/api.services";

interface ApprovalBadgeContextType {
  overtimeCount: number;
  permissionCount: number;
  leaveCount: number;
  refreshBadges: () => void;
}

const ApprovalBadgeContext = createContext<ApprovalBadgeContextType | undefined>(undefined);

export const ApprovalBadgeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [overtimeCount, setOvertimeCount] = useState<number>(0);
  const [permissionCount, setPermissionCount] = useState<number>(0);
  const [leaveCount, setLeaveCount] = useState<number>(0);

  const { user } = useAuth();
  const { hasPermission } = usePermissions();

  const fetchBadges = useCallback(() => {
    const empNo = user?.empNo;
    if (!empNo) return;

    if (hasPermission('OVERTIME:APPROVE')) {
      overtimeService.getPendingApprovals(empNo).then((res: any) => {
        const data = res?.data || res || [];
        setOvertimeCount(Array.isArray(data) ? data.length : 0);
      }).catch((err) => {
        console.error("Error fetching overtime approvals for badges:", err);
      });
    }
    
    if (hasPermission('ON_DUTY:APPROVE')) {
      permissionService.getPendingApprovals(empNo).then((res: any) => {
        const data = res?.data || res || [];
        setPermissionCount(Array.isArray(data) ? data.length : 0);
      }).catch((err) => {
        console.error("Error fetching permission approvals for badges:", err);
      });
    }
    
    if (hasPermission('LEAVE:APPROVE')) {
      leaveService.getPendingApprovals(empNo).then((res: any) => {
        const data = res?.data || res || [];
        setLeaveCount(Array.isArray(data) ? data.length : 0);
      }).catch((err) => {
        console.error("Error fetching leave approvals for badges:", err);
      });
    }
  }, [user?.empNo, hasPermission]);

  useEffect(() => {
    fetchBadges();
  }, [fetchBadges]);

  return (
    <ApprovalBadgeContext.Provider value={{ overtimeCount, permissionCount, leaveCount, refreshBadges: fetchBadges }}>
      {children}
    </ApprovalBadgeContext.Provider>
  );
};

export const useApprovalBadges = (): ApprovalBadgeContextType => {
  const context = useContext(ApprovalBadgeContext);
  if (!context) {
    throw new Error("useApprovalBadges must be used within an ApprovalBadgeProvider");
  }
  return context;
};
