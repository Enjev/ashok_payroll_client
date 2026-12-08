import React, { useCallback, useEffect, useState } from "react";
import { Button, Card, Space, Table, Typography } from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { UserAccount, signInService } from "../../../services/support.service";
import toastService from "../../../utils/toastService";

const { Title, Text } = Typography;

/** Logins blocked after too many wrong one-time codes. */
const LockedSignIns: React.FC = () => {
  const [locked, setLocked] = useState<UserAccount[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const users = await signInService.users();
      setLocked(users.filter((u) => u.otpLockoutUntil && dayjs(u.otpLockoutUntil).isAfter(dayjs())));
    } catch {
      // the API client has already shown the reason
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const unlock = async (account: UserAccount) => {
    try {
      await signInService.unlock(account.userId);
      toastService.success(`${account.username} can sign in again`);
      await load();
    } catch {
      // the API client has already shown the reason
    }
  };

  return (
    <Card>
      <Space style={{ width: "100%", justifyContent: "space-between", marginBottom: 16 }} wrap>
        <div>
          <Title level={3} style={{ margin: 0 }}>Locked Sign-ins</Title>
          <Text type="secondary">Accounts blocked after too many wrong one-time codes.</Text>
        </div>
        <Button icon={<ReloadOutlined />} onClick={load}>Refresh</Button>
      </Space>
      <Table
        rowKey="userId"
        loading={loading}
        dataSource={locked}
        pagination={false}
        scroll={{ x: true }}
        locale={{ emptyText: "Nobody is locked out" }}
        columns={[
          { title: "Username", dataIndex: "username" },
          { title: "Employee", render: (_: unknown, u: UserAccount) => u.empNo || u.fullName || "-" },
          { title: "Locked until", dataIndex: "otpLockoutUntil", render: (at: string) => dayjs(at).format("DD MMM YYYY, hh:mm A") },
          { title: "", render: (_: unknown, u: UserAccount) => <Button size="small" onClick={() => unlock(u)}>Unlock</Button> },
        ]}
      />
    </Card>
  );
};

export default LockedSignIns;
