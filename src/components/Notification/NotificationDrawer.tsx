import React, { memo } from "react";
import {
  Drawer,
  Badge,
  Button,
  Typography,
  Flex,
  Spin,
} from "antd";
import {
  BellOutlined,
  CloseOutlined,
  CheckCircleFilled,
  ExclamationCircleFilled,
  InfoCircleFilled,
  CloseCircleFilled,
} from "@ant-design/icons";
import { useNotifications, AppNotification, NotificationType } from "../../contexts/NotificationContext";
import "./NotificationDrawer.css";
import notifyImg from "../../assets/logo/notify-img.svg";

const { Text, Title } = Typography;

/* ═══════════════════════════════════════════════════════════════════════════
   CONFIGURATIONS
═══════════════════════════════════════════════════════════════════════════ */

const TYPE_CONFIG: Record<
  NotificationType,
  { icon: React.ReactNode; color: string; bg: string }
> = {
  success: { icon: <CheckCircleFilled />, color: "#52c41a", bg: "#f6ffed" },
  warning: { icon: <ExclamationCircleFilled />, color: "#faad14", bg: "#fffbe6" },
  info: { icon: <InfoCircleFilled />, color: "#1890ff", bg: "#e6f4ff" },
  danger: { icon: <CloseCircleFilled />, color: "#ff4d4f", bg: "#fff2f0" },
};

/* ═══════════════════════════════════════════════════════════════════════════
   SUB-COMPONENTS
═══════════════════════════════════════════════════════════════════════════ */

/**
 * Individual Notification Item Component
 */
const NotificationItem = memo(({ 
  item, 
  onRead, 
  onDismiss 
}: { 
  item: AppNotification; 
  onRead: (id: string) => void;
  onDismiss: (id: string) => void;
}) => {
  const config = TYPE_CONFIG[item.type];

  return (
    <div
      className={`notif-item ${item.read ? "notif-item--read" : "notif-item--unread"}`}
      onClick={() => onRead(item.id)}
    >
      <div
        className="notif-item-icon"
        style={{
          backgroundColor: item.read ? "#f5f5f5" : config.bg,
          color: item.read ? "#bfbfbf" : config.color,
        }}
      >
        {config.icon}
      </div>

      <div className="notif-item-text">
        <Flex align="center" justify="space-between" gap={4}>
          <Text strong className="notif-item-title" style={{ opacity: item.read ? 0.5 : 1 }}>
            {item.title}
          </Text>
          <Flex align="center" gap={6}>
            <button
              className="notif-dismiss-btn"
              title="Clear notification"
              onClick={(e) => {
                e.stopPropagation();
                onDismiss(item.id);
              }}
            >
              ✕
            </button>
          </Flex>
        </Flex>
        <Text className="notif-item-desc" style={{ opacity: item.read ? 0.45 : 1 }}>
          {item.description}
        </Text>
        <Text className="notif-item-time">{item.time}</Text>
      </div>
    </div>
  );
});

/**
 * Empty State Component
 */
const EmptyNotifications = () => (
  <Flex justify="center" align="center" vertical gap={12} style={{ height: 500, paddingTop: 160 }}>
    <img src={notifyImg} alt="No notifications" style={{ width: 220 }} />
    <Text strong style={{ color: "#595959", fontSize: 15, marginTop: 8 }}>
      It's too quiet here!
    </Text>
    <Text style={{ color: "#bfbfbf", fontSize: 12.5, textAlign: "center", maxWidth: 240 }}>
      We'll let you know when something turns up.
    </Text>
  </Flex>
);

/* ═══════════════════════════════════════════════════════════════════════════
   MAIN COMPONENT
═══════════════════════════════════════════════════════════════════════════ */

interface NotificationDrawerProps {
  open: boolean;
  onClose: () => void;
}

const NotificationDrawer: React.FC<NotificationDrawerProps> = ({ open, onClose }) => {
  const { notifications, unreadCount, loading, markAsRead, markAllAsRead, dismiss } =
    useNotifications();

  return (
    <Drawer
      placement="right"
      onClose={onClose}
      open={open}
      width={420}
      className="notif-drawer"
      styles={{ body: { padding: 0 }, header: { display: "none" } }}
      closeIcon={null}
    >
      {/* ── Custom Header ── */}
      <div className="notif-header">
        <Flex align="center" gap={12}>
          <Button
            type="text"
            size="small"
            icon={<CloseOutlined style={{ fontSize: 16, color: "#8c8c8c" }} />}
            onClick={onClose}
            className="notif-close-btn-left"
          />
          <Title level={5} style={{ margin: 0, color: "#1a1a1a", fontWeight: 600 }}>
            Notifications
          </Title>
          {unreadCount > 0 && (
            <Badge count={unreadCount} size="small" style={{ backgroundColor: "#1890ff" }} />
          )}
        </Flex>
      </div>

      {/* ── Content Body ── */}
      <div className="notif-body">
        {loading ? (
          <Flex justify="center" align="center" vertical gap={12} style={{ height: 280 }}>
            <Spin size="large" />
            <Text style={{ color: "#8c8c8c", fontSize: 13 }}>Loading notifications...</Text>
          </Flex>
        ) : notifications.length === 0 ? (
          <EmptyNotifications />
        ) : (
          <div className="notif-list">
            {notifications.map((item) => (
              <NotificationItem 
                key={item.id} 
                item={item} 
                onRead={markAsRead} 
                onDismiss={dismiss} 
              />
            ))}
          </div>
        )}
      </div>
    </Drawer>
  );
};

export default memo(NotificationDrawer);
