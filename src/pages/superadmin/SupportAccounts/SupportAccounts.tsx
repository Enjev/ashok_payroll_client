import React, { useCallback, useEffect, useState } from "react";
import { Button, Card, Form, Input, Modal, Popconfirm, Select, Space, Table, Tag, Typography } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { useAuth } from "../../../route/AppContext";
import { SupportAccount, SupportLevel, supportAccountService } from "../../../services/support.service";
import { passwordRules } from "../../../utils/passwordPolicy";
import toastService from "../../../utils/toastService";

const { Title, Text } = Typography;

const LEVELS: Array<{ value: SupportLevel; label: string }> = [
  { value: "FULL", label: "Full access" },
  { value: "RESTRICTED", label: "Restricted access" },
];

type Dialog = { kind: "add" } | { kind: "edit" | "password"; account: SupportAccount } | null;

const SupportAccounts: React.FC = () => {
  const { user } = useAuth();
  const [accounts, setAccounts] = useState<SupportAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [form] = Form.useForm();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setAccounts(await supportAccountService.list());
    } catch {
      // the API client has already shown the reason
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const open = (next: Dialog) => {
    form.resetFields();
    if (next?.kind === "edit") form.setFieldsValue(next.account);
    setDialog(next);
  };

  const run = async (action: () => Promise<unknown>, done: string) => {
    setSaving(true);
    try {
      await action();
      toastService.success(done);
      setDialog(null);
      await load();
    } catch {
      // the API client has already shown the reason; the dialog stays open
    } finally {
      setSaving(false);
    }
  };

  const save = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values || !dialog) return;
    if (dialog.kind === "add") {
      await run(() => supportAccountService.create(values), "Support account created");
    } else if (dialog.kind === "edit") {
      await run(() => supportAccountService.update(dialog.account.userId, values), "Support account updated");
    } else {
      await run(() => supportAccountService.resetPassword(dialog.account.userId, values.newPassword), "Password reset");
    }
  };

  const columns = [
    {
      title: "Name",
      key: "name",
      render: (_: unknown, a: SupportAccount) => (
        <Space direction="vertical" size={0}>
          <Text strong>{a.fullName}</Text>
          <Text type="secondary">{a.email}</Text>
        </Space>
      ),
    },
    { title: "Username", dataIndex: "username" },
    {
      title: "Access",
      dataIndex: "supportLevel",
      render: (level: SupportLevel) => <Tag color={level === "FULL" ? "red" : "blue"}>{level === "FULL" ? "Full" : "Restricted"}</Tag>,
    },
    {
      title: "Status",
      dataIndex: "isActive",
      render: (active: boolean) => <Tag color={active ? "green" : "default"}>{active ? "Active" : "Switched off"}</Tag>,
    },
    {
      title: "Last sign-in",
      dataIndex: "lastLoginAt",
      render: (at?: string | null) => (at ? dayjs(at).format("DD MMM YYYY, hh:mm A") : "Never"),
    },
    {
      title: "Actions",
      key: "actions",
      render: (_: unknown, a: SupportAccount) => {
        const own = a.username === user?.username;
        return (
          <Space wrap>
            <Button size="small" onClick={() => open({ kind: "edit", account: a })}>Edit</Button>
            <Button size="small" onClick={() => open({ kind: "password", account: a })}>Reset password</Button>
            {!own && (
              <Popconfirm
                title={a.isActive ? `Switch off ${a.fullName}?` : `Switch ${a.fullName} back on?`}
                description={a.isActive ? "They are signed out at once and cannot sign in." : undefined}
                onConfirm={() => run(() => supportAccountService.update(a.userId, { isActive: !a.isActive }),
                  a.isActive ? "Account switched off" : "Account switched on")}
              >
                <Button size="small" danger={a.isActive}>{a.isActive ? "Switch off" : "Switch on"}</Button>
              </Popconfirm>
            )}
          </Space>
        );
      },
    },
  ];

  const title = dialog?.kind === "add" ? "Add support account"
    : dialog?.kind === "edit" ? "Edit support account" : "Reset password";

  return (
    <Card>
      <Space style={{ width: "100%", justifyContent: "space-between", marginBottom: 16 }} wrap>
        <div>
          <Title level={3} style={{ margin: 0 }}>Support Accounts</Title>
          <Text type="secondary">One account per person. Switch an account off when someone leaves.</Text>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => open({ kind: "add" })}>Add account</Button>
      </Space>

      <Table rowKey="userId" loading={loading} dataSource={accounts} columns={columns} pagination={false} scroll={{ x: true }} />

      <Modal title={title} open={dialog !== null} onOk={save} confirmLoading={saving} onCancel={() => setDialog(null)} destroyOnClose>
        <Form form={form} layout="vertical" autoComplete="off">
          {dialog?.kind === "add" && (
            <Form.Item name="username" label="Username" rules={[{ required: true, min: 3, max: 50 }]}>
              <Input autoComplete="off" />
            </Form.Item>
          )}
          {(dialog?.kind === "add" || dialog?.kind === "edit") && (
            <>
              <Form.Item name="fullName" label="Full name" rules={[{ required: true, max: 150 }]}>
                <Input />
              </Form.Item>
              <Form.Item name="email" label="Email" extra="Sign-in codes are sent here." rules={[{ required: true, type: "email" }]}>
                <Input />
              </Form.Item>
              <Form.Item name="supportLevel" label="Access" rules={[{ required: true }]}>
                <Select options={LEVELS} disabled={dialog.kind === "edit" && dialog.account.username === user?.username} />
              </Form.Item>
            </>
          )}
          {dialog?.kind === "add" && (
            <Form.Item name="password" label="Temporary password" rules={[{ required: true }, ...passwordRules]}>
              <Input.Password autoComplete="new-password" />
            </Form.Item>
          )}
          {dialog?.kind === "password" && (
            <Form.Item name="newPassword" label={`New temporary password for ${dialog.account.fullName}`} rules={[{ required: true }, ...passwordRules]}>
              <Input.Password autoComplete="new-password" />
            </Form.Item>
          )}
        </Form>
      </Modal>
    </Card>
  );
};

export default SupportAccounts;
