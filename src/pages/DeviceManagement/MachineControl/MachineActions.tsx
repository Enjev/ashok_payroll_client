import React, { useState } from "react";
import { Button, Input, Modal } from "antd";
import { deviceService } from "../../../services/api.services";

interface Props {
  device: any;
  act: (fn: () => Promise<any>, ok: string) => Promise<boolean>;
}

/** Suspend, resume, archive and restore. Shown only to people who may approve machines. */
const MachineActions: React.FC<Props> = ({ device: d, act }) => {
  const [reasonModal, setReasonModal] = useState<null | "suspend" | "archive">(null);
  const [reason, setReason] = useState("");

  const ask = (action: "suspend" | "archive") => {
    setReason("");
    setReasonModal(action);
  };

  const confirmReason = async () => {
    if (!reasonModal) return;
    const action = reasonModal;
    setReasonModal(null);
    await act(() => deviceService.machineAction(d.deviceId, action, reason.trim() || undefined),
      action === "suspend" ? "Machine suspended" : "Machine archived");
  };

  return (
    <>
      {d.status === "APPROVED" && <Button onClick={() => ask("suspend")}>Suspend</Button>}
      {d.status === "SUSPENDED" && (
        <Button type="primary" onClick={() => act(() => deviceService.machineAction(d.deviceId, "resume"), "Machine resumed")}>Resume</Button>
      )}
      {d.status !== "ARCHIVED" && d.status !== "DISCOVERED" && <Button danger onClick={() => ask("archive")}>Archive</Button>}
      {d.status === "ARCHIVED" && (
        <Button onClick={() => act(() => deviceService.machineAction(d.deviceId, "restore"), "Machine restored")}>Restore</Button>
      )}

      <Modal
        title={reasonModal === "suspend" ? "Suspend machine" : "Archive machine"}
        open={reasonModal != null}
        onCancel={() => setReasonModal(null)}
        onOk={confirmReason}
        okText={reasonModal === "suspend" ? "Suspend" : "Archive"}
        okButtonProps={{ danger: reasonModal === "archive" }}
      >
        <p>
          {reasonModal === "suspend"
            ? "New punches will be held and processed when you resume. Existing records stay."
            : "The machine stops being accepted. Its records and history stay, and you can restore it later."}
        </p>
        <Input.TextArea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional)" />
      </Modal>
    </>
  );
};

export default MachineActions;
