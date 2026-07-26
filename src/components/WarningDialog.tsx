import React from "react";
import { Modal, Button } from "antd";
import { ExclamationCircleOutlined } from "@ant-design/icons";

interface WarningDialogProps {
  open: boolean;
  title: string;
  content: string;
  onCancel: () => void;
  onProceed: () => void;
  cancelButtonLabel?: string;
  proceedButtonLabel?: string;
}

const WarningDialog: React.FC<WarningDialogProps> = ({
  open,
  title,
  content,
  onCancel,
  onProceed,
  cancelButtonLabel = "Cancel",
  proceedButtonLabel = "Proceed"
}) => {
  return (
    <Modal
      open={open}
      onCancel={onCancel}
      maskClosable={false}
      title={
        <>
          <ExclamationCircleOutlined style={{ color: "#faad14", marginRight: 8 }} />
          {title}
        </>
      }
      footer={[
        <Button key="cancel" onClick={onCancel}>
          {cancelButtonLabel}
        </Button>,
        <Button key="proceed" type="primary" danger onClick={onProceed}>
          {proceedButtonLabel}
        </Button>
      ]}
      width={400}
    >
      <p>{content}</p>
    </Modal>
  );
};

export default WarningDialog;
