import React from "react";
import { Tag } from "antd";
import {
  CheckCircleFilled, ClockCircleOutlined, LockOutlined, MinusCircleOutlined, SyncOutlined,
} from "@ant-design/icons";
import type { StepStatus } from "../../../../services/payrollProcess.service";

export const runStatusColor = (s?: string): string => {
  switch (s) {
    case "PUBLISHED": return "green";
    case "APPROVED": return "blue";
    case "COMPUTED": return "cyan";
    case "DRAFT": case "PUBLISHING": return "gold";
    case "FAILED": case "REVERTED": return "red";
    default: return "default";
  }
};

export const batchStatusTag = (s: string) => {
  const map: Record<string, { color: string; text: string }> = {
    OPEN: { color: "blue", text: "In progress" },
    RUN_CREATED: { color: "purple", text: "Run created" },
    CLOSED: { color: "green", text: "Closed" },
    CANCELLED: { color: "default", text: "Cancelled" },
  };
  const m = map[s] || { color: "default", text: s };
  return <Tag color={m.color}>{m.text}</Tag>;
};

export const stepIcon = (s: StepStatus): React.ReactNode => {
  switch (s) {
    case "DONE": return <CheckCircleFilled style={{ color: "#52c41a" }} />;
    case "NOT_APPLICABLE": return <MinusCircleOutlined style={{ color: "#8c8c8c" }} />;
    case "IN_PROGRESS": return <SyncOutlined spin style={{ color: "#1677ff" }} />;
    case "LOCKED": return <LockOutlined style={{ color: "#bfbfbf" }} />;
    default: return <ClockCircleOutlined style={{ color: "#faad14" }} />;
  }
};

export const stepStatusText: Record<StepStatus, string> = {
  LOCKED: "Locked", TODO: "To do", IN_PROGRESS: "In progress", DONE: "Done", NOT_APPLICABLE: "Not applicable",
};
