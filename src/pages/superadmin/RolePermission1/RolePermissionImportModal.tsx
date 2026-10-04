import React, { useState } from "react";
import { Modal, Upload, Radio, Button, Alert, Table, Tag, Space, Typography, Popconfirm, Flex } from "antd";
import type { ColumnsType } from "antd/es/table";
import { InboxOutlined, CheckCircleOutlined } from "@ant-design/icons";
import { superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";

const { Text } = Typography;
const { Dragger } = Upload;

type Mode = "MERGE" | "REPLACE";

interface RolePlan {
  code: string;
  status: "CREATE" | "UPDATE" | "UNCHANGED" | "SKIPPED";
  added: string[];
  removed: string[];
  autoAddedViews: string[];
  unknownGrants: string[];
  metadataChanges: string[];
  warnings: string[];
}

interface Preview {
  token: string | null;
  mode: Mode;
  blocked: boolean;
  errors: string[];
  warnings: string[];
  sourceEnv: string | null;
  sourceSchemaVersion: string | null;
  targetSchemaVersion: string | null;
  summary: {
    rolesToCreate: number;
    rolesToUpdate: number;
    rolesUnchanged: number;
    rolesSkipped: number;
    grantsAdded: number;
    grantsRemoved: number;
  };
  roles: RolePlan[];
}

interface ApplyResult {
  rolesCreated: number;
  rolesUpdated: number;
  grantsAdded: number;
  grantsRemoved: number;
  skippedRoles: string[];
}

interface Props {
  open: boolean;
  onClose: () => void;
  /** Called after a successful import so the matrix can reload. */
  onImported: () => void;
}

const STATUS_COLOR: Record<RolePlan["status"], string> = {
  CREATE: "green",
  UPDATE: "blue",
  UNCHANGED: "default",
  SKIPPED: "orange",
};

// Roles that would change first, so they are not buried under the unchanged ones.
const STATUS_ORDER: Record<RolePlan["status"], number> = { CREATE: 0, UPDATE: 1, SKIPPED: 2, UNCHANGED: 3 };

const RolePermissionImportModal: React.FC<Props> = ({ open, onClose, onImported }) => {
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<Mode>("MERGE");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [result, setResult] = useState<ApplyResult | null>(null);
  const [loading, setLoading] = useState(false);

  const reset = () => {
    setFile(null);
    setMode("MERGE");
    setPreview(null);
    setResult(null);
    setLoading(false);
  };

  const close = () => {
    reset();
    onClose();
  };

  const runPreview = async (selected: File | null = file, selectedMode: Mode = mode) => {
    if (!selected) return;
    setLoading(true);
    setPreview(null);
    try {
      const response = await superAdmin.previewRoleSync(selected, selectedMode);
      setPreview(response?.data ?? null);
    } catch (error: any) {
      toastService.error(typeof error === "string" ? error : error?.message || "Failed to preview the import");
    } finally {
      setLoading(false);
    }
  };

  const apply = async () => {
    if (!preview?.token) return;
    setLoading(true);
    try {
      const response = await superAdmin.applyRoleSync(preview.token);
      setResult(response?.data ?? null);
      setPreview(null);
      toastService.success("Roles and permissions imported");
      onImported();
    } catch (error: any) {
      toastService.error(typeof error === "string" ? error : error?.message || "Failed to apply the import");
    } finally {
      setLoading(false);
    }
  };

  const changes = preview ? preview.summary.grantsAdded + preview.summary.grantsRemoved : 0;
  const nothingToDo =
    !!preview &&
    changes === 0 &&
    preview.summary.rolesToCreate === 0 &&
    preview.roles.every((r) => r.metadataChanges.length === 0);

  const columns: ColumnsType<RolePlan> = [
    { title: "Role", dataIndex: "code", key: "code", render: (code: string) => <Text strong>{code}</Text> },
    {
      title: "Result",
      dataIndex: "status",
      key: "status",
      width: 120,
      render: (status: RolePlan["status"]) => <Tag color={STATUS_COLOR[status]}>{status}</Tag>,
    },
    {
      title: "Grants",
      key: "grants",
      width: 200,
      render: (_: unknown, r: RolePlan) => (
        <Space size={4}>
          {r.added.length > 0 && <Tag color="green">+{r.added.length}</Tag>}
          {r.removed.length > 0 && <Tag color="red">-{r.removed.length}</Tag>}
          {r.unknownGrants.length > 0 && <Tag color="orange">{r.unknownGrants.length} not here</Tag>}
          {r.added.length + r.removed.length + r.unknownGrants.length === 0 && <Text type="secondary">no change</Text>}
        </Space>
      ),
    },
  ];

  const tagList = (items: string[], color?: string) => (
    <Flex wrap="wrap" gap={4} style={{ marginTop: 4 }}>
      {items.map((item) => (
        <Tag key={item} color={color} style={{ marginInlineEnd: 0 }}>
          {item}
        </Tag>
      ))}
    </Flex>
  );

  const detail = (r: RolePlan) => (
    <div style={{ padding: "4px 8px" }}>
      {r.added.length > 0 && (
        <div>
          <Text type="secondary">Added</Text>
          {tagList(r.added, "green")}
        </div>
      )}
      {r.removed.length > 0 && (
        <div style={{ marginTop: 8 }}>
          <Text type="secondary">Removed</Text>
          {tagList(r.removed, "red")}
        </div>
      )}
      {r.autoAddedViews.length > 0 && (
        <div style={{ marginTop: 8 }}>
          <Text type="secondary">Views added because an action needs one</Text>
          {tagList(r.autoAddedViews, "cyan")}
        </div>
      )}
      {r.unknownGrants.length > 0 && (
        <div style={{ marginTop: 8 }}>
          <Text type="secondary">Not in this environment, skipped</Text>
          {tagList(r.unknownGrants, "orange")}
        </div>
      )}
      {r.metadataChanges.length > 0 && (
        <div style={{ marginTop: 8 }}>
          <Text type="secondary">Role details updated: </Text>
          <Text>{r.metadataChanges.join(", ")}</Text>
        </div>
      )}
      {r.warnings.map((w) => (
        <Alert key={w} type="warning" showIcon message={w} style={{ marginTop: 8 }} />
      ))}
    </div>
  );

  const canApply = !!preview?.token && !preview.blocked && !nothingToDo;
  const needsConfirm = mode === "REPLACE" && !!preview && preview.summary.grantsRemoved > 0;
  const applyButton = (onClick?: () => void) => (
    <Button type="primary" loading={loading} disabled={!canApply} onClick={onClick}>
      Apply import
    </Button>
  );

  return (
    <Modal
      open={open}
      onCancel={close}
      title="Import roles and permissions"
      width={860}
      destroyOnHidden
      footer={
        result ? (
          <Button type="primary" onClick={close}>
            Done
          </Button>
        ) : (
          <Space>
            <Button onClick={close}>Cancel</Button>
            {preview && !preview.blocked ? (
              needsConfirm ? (
                <Popconfirm
                  title="Replace makes each role match the file"
                  description={`${preview.summary.grantsRemoved} grant(s) will be removed. Continue?`}
                  okText="Apply"
                  onConfirm={apply}
                  disabled={!canApply}
                >
                  {applyButton()}
                </Popconfirm>
              ) : (
                applyButton(apply)
              )
            ) : (
              <Button type="primary" disabled={!file} loading={loading} onClick={() => runPreview()}>
                Preview
              </Button>
            )}
          </Space>
        )
      }
    >
      {result ? (
        <Alert
          type="success"
          showIcon
          icon={<CheckCircleOutlined />}
          message="Import complete"
          description={
            <div>
              <div>
                {result.rolesCreated} role(s) created, {result.rolesUpdated} updated.
              </div>
              <div>
                {result.grantsAdded} grant(s) added, {result.grantsRemoved} removed.
              </div>
              {result.skippedRoles.length > 0 && <div>Skipped: {result.skippedRoles.join(", ")}</div>}
            </div>
          }
        />
      ) : (
        <Space direction="vertical" size="middle" style={{ width: "100%" }}>
          <Dragger
            accept=".json,application/json"
            maxCount={1}
            multiple={false}
            showUploadList={!!file}
            fileList={file ? [{ uid: "1", name: file.name, status: "done" }] : []}
            beforeUpload={(f) => {
              setFile(f);
              setPreview(null);
              runPreview(f, mode);
              return false;
            }}
            onRemove={() => {
              setFile(null);
              setPreview(null);
            }}
          >
            <p className="ant-upload-drag-icon">
              <InboxOutlined />
            </p>
            <p className="ant-upload-text">Drop an exported roles file here, or click to choose</p>
            <p className="ant-upload-hint">
              A .json file exported from Role Permissions in another environment. Nothing changes until you apply.
            </p>
          </Dragger>

          <div>
            <Text strong>How should existing roles be treated?</Text>
            <Radio.Group
              style={{ display: "block", marginTop: 8 }}
              value={mode}
              onChange={(e) => {
                setMode(e.target.value);
                setPreview(null);
                if (file) runPreview(file, e.target.value);
              }}
            >
              <Space direction="vertical">
                <Radio value="MERGE">
                  <Text strong>Merge</Text> <Text type="secondary">only add grants; nothing is removed</Text>
                </Radio>
                <Radio value="REPLACE">
                  <Text strong>Replace</Text>{" "}
                  <Text type="secondary">make each role in the file match it exactly, removing extra grants</Text>
                </Radio>
              </Space>
            </Radio.Group>
            <div style={{ marginTop: 4 }}>
              <Text type="secondary">
                Roles that are not in the file are never changed, and users are never touched. Roles missing here are
                created.
              </Text>
            </div>
          </div>

          {preview && (
            <div>
              {preview.errors.map((e) => (
                <Alert key={e} type="error" showIcon message={e} style={{ marginBottom: 8 }} />
              ))}
              {preview.warnings.map((w) => (
                <Alert key={w} type="warning" showIcon message={w} style={{ marginBottom: 8 }} />
              ))}
              <Space wrap style={{ marginBottom: 8 }}>
                <Text type="secondary">
                  From {preview.sourceEnv ?? "unknown"} (schema {preview.sourceSchemaVersion ?? "?"}) to this
                  environment (schema {preview.targetSchemaVersion ?? "?"}):
                </Text>
                <Tag color="green">{preview.summary.rolesToCreate} to create</Tag>
                <Tag color="blue">{preview.summary.rolesToUpdate} to update</Tag>
                <Tag>{preview.summary.rolesUnchanged} unchanged</Tag>
                {preview.summary.rolesSkipped > 0 && <Tag color="orange">{preview.summary.rolesSkipped} skipped</Tag>}
                <Tag color="green">+{preview.summary.grantsAdded} grants</Tag>
                {preview.summary.grantsRemoved > 0 && <Tag color="red">-{preview.summary.grantsRemoved} grants</Tag>}
              </Space>
              {nothingToDo && !preview.blocked && (
                <Alert type="info" showIcon message="This environment already matches the file." />
              )}
              <Table<RolePlan>
                size="small"
                rowKey="code"
                columns={columns}
                dataSource={[...preview.roles].sort((x, y) => STATUS_ORDER[x.status] - STATUS_ORDER[y.status])}
                pagination={{ pageSize: 8, hideOnSinglePage: true }}
                expandable={{
                  expandedRowRender: detail,
                  rowExpandable: (r) =>
                    r.added.length + r.removed.length + r.unknownGrants.length + r.warnings.length > 0 ||
                    r.metadataChanges.length > 0,
                }}
              />
            </div>
          )}
        </Space>
      )}
    </Modal>
  );
};

export default RolePermissionImportModal;
