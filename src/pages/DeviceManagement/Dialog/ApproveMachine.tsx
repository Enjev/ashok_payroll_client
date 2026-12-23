import React, { useEffect, useState } from "react";
import { Modal, Form, Input, Select, Button, Space, Checkbox, Alert, Descriptions, Typography } from "antd";
import { deviceService, superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import { getErrorMessage } from "../../../utils/errorMessage";

const { Text } = Typography;

/** The machine fields the dialog needs; a subset of what the server returns. */
export interface MachineInfo {
  deviceId: number;
  esslSerial?: string;
  model?: string;
  firmware?: string;
  firstSeenAt?: string;
  firstSeenIp?: string;
  lastSeenIp?: string;
  deviceName?: string;
  branchId?: number;
  deviceType?: string;
  deviceTimezone?: string;
}

interface Props {
  open: boolean;
  /** A machine waiting for approval. Leave null to pre-register a machine by serial number. */
  machine: MachineInfo | null;
  onDone: () => void;
  onCancel: () => void;
}

const TIMEZONES = ["Asia/Kolkata", "Asia/Dubai", "Asia/Colombo", "Asia/Dhaka", "UTC"];

const ApproveMachine: React.FC<Props> = ({ open, machine, onDone, onCancel }) => {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [branches, setBranches] = useState<any[]>([]);
  const approving = machine != null;

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({
      deviceName: machine?.deviceName,
      branchId: machine?.branchId,
      deviceType: machine?.deviceType || "IN_AND_OUT",
      deviceTimezone: machine?.deviceTimezone || "Asia/Kolkata",
      serialVerified: false,
    });
    superAdmin
      .getActiveBranches()
      .then((r: any) => {
        const list = r?.data;
        setBranches(Array.isArray(list) ? list : list?.content || []);
      })
      .catch(() => setBranches([]));
  }, [open, machine, form]);

  const submit = async () => {
    try {
      const v = await form.validateFields();
      setSaving(true);
      if (approving && machine) {
        await deviceService.approveMachine(machine.deviceId, {
          deviceName: v.deviceName,
          branchId: v.branchId,
          deviceType: v.deviceType,
          deviceTimezone: v.deviceTimezone,
          locationId: v.locationId || undefined,
          deviceNo: v.deviceNo ? Number(v.deviceNo) : undefined,
          serialVerified: Boolean(v.serialVerified),
        });
        toastService.success("Machine approved. Its waiting punches will arrive on its next contact.");
      } else {
        await deviceService.preRegisterMachine({
          esslSerial: v.esslSerial.trim(),
          deviceName: v.deviceName,
          branchId: v.branchId,
          deviceType: v.deviceType,
          deviceTimezone: v.deviceTimezone,
          locationId: v.locationId || undefined,
          deviceNo: v.deviceNo ? Number(v.deviceNo) : undefined,
        });
        toastService.success("Machine added. It starts working as soon as it first contacts the server.");
      }
      onDone();
    } catch (e: any) {
      if (e?.errorFields) return; // form validation already shown
      toastService.error(getErrorMessage(e, "Could not save the machine"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={approving ? "Approve machine" : "Add machine by serial number"}
      open={open}
      onCancel={onCancel}
      width={560}
      destroyOnHidden
      footer={
        <Space>
          <Button onClick={onCancel}>Cancel</Button>
          <Button type="primary" loading={saving} onClick={submit}>
            {approving ? "Approve" : "Add machine"}
          </Button>
        </Space>
      }
    >
      {approving && machine && (
        <>
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 12 }}
            message="Check this against the label on the machine before approving."
            description="Anyone who knows a serial number could claim to be that machine, so confirm it is one of yours."
          />
          <Descriptions size="small" column={1} bordered style={{ marginBottom: 16 }}>
            <Descriptions.Item label="Serial number">
              <Text code strong>{machine.esslSerial}</Text>
            </Descriptions.Item>
            <Descriptions.Item label="Model">{machine.model || "-"}</Descriptions.Item>
            <Descriptions.Item label="Firmware">{machine.firmware || "-"}</Descriptions.Item>
            <Descriptions.Item label="First contact">
              {machine.firstSeenAt ? new Date(machine.firstSeenAt).toLocaleString() : "-"}
              {machine.firstSeenIp ? ` from ${machine.firstSeenIp}` : ""}
            </Descriptions.Item>
          </Descriptions>
        </>
      )}

      <Form form={form} layout="vertical">
        {!approving && (
          <Form.Item
            name="esslSerial"
            label="Serial number"
            rules={[
              { required: true, message: "Enter the serial number printed on the machine" },
              { pattern: /^[A-Za-z0-9_-]{3,64}$/, message: "Letters, digits, - and _ only (3 to 64 characters)" },
            ]}
          >
            <Input placeholder="e.g. CJDE231060123" />
          </Form.Item>
        )}
        <Form.Item name="deviceName" label="Machine name" rules={[{ required: true, message: "Enter a name" }]}>
          <Input placeholder="e.g. Main gate, Spinning 1" />
        </Form.Item>
        <Space style={{ display: "flex" }} size="middle" align="start">
          <Form.Item
            name="branchId"
            label="Branch"
            style={{ flex: 1, minWidth: 220 }}
            rules={[{ required: true, message: "Select a branch" }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Select branch"
              options={branches.map((b: any) => ({ value: b.branchId ?? b.id, label: b.branchName ?? b.name }))}
            />
          </Form.Item>
          <Form.Item
            name="deviceType"
            label="Direction"
            style={{ flex: 1, minWidth: 180 }}
            rules={[{ required: true }]}
          >
            <Select
              options={[
                { value: "IN_AND_OUT", label: "In and out (two-way)" },
                { value: "IN", label: "In only" },
                { value: "OUT", label: "Out only" },
              ]}
            />
          </Form.Item>
        </Space>
        <Space style={{ display: "flex" }} size="middle" align="start">
          <Form.Item name="deviceTimezone" label="Machine time zone" style={{ flex: 1, minWidth: 220 }}>
            <Select options={TIMEZONES.map((z) => ({ value: z, label: z }))} />
          </Form.Item>
          <Form.Item name="deviceNo" label="Machine number (optional)" style={{ flex: 1, minWidth: 180 }}>
            <Input type="number" placeholder="Old eTimeTrack number" />
          </Form.Item>
        </Space>
        <Form.Item name="locationId" label="Location (optional)">
          <Input />
        </Form.Item>
        {approving && (
          <Form.Item
            name="serialVerified"
            valuePropName="checked"
            rules={[
              {
                validator: (_, v) =>
                  v ? Promise.resolve() : Promise.reject(new Error("Confirm the serial number matches the machine")),
              },
            ]}
          >
            <Checkbox>I checked that this serial number matches a machine we own</Checkbox>
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
};

export default ApproveMachine;
