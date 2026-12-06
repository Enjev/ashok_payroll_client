import React from "react";
import { Button, Tooltip } from "antd";
import { EyeOutlined } from "@ant-design/icons";
import { openDocumentViewer } from "../../utils/documentViewerStore";
import { viewStoredDocument } from "../../utils/viewStoredDocument";

interface ViewFileButtonProps {
  /** A file the user just picked. */
  file?: Blob | null;
  /** A stored key / URL, or a data:/blob: preview, used when there is no file in memory. */
  src?: string | null;
  name?: string;
  size?: "small" | "middle" | "large";
  style?: React.CSSProperties;
  className?: string;
}

/**
 * A small eye button that opens an upload (or a stored document) in the in-app viewer.
 * It stops the click reaching the surrounding upload area, so viewing never re-opens the picker.
 */
const ViewFileButton: React.FC<ViewFileButtonProps> = ({ file, src, name, size = "small", style, className }) => {
  if (!file && !src) return null;
  const onClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (file) {
      openDocumentViewer({ blob: file, filename: name || (file as File).name || "document" });
    } else {
      void viewStoredDocument(src, name);
    }
  };
  return (
    <Tooltip title="View">
      <Button type="text" size={size} icon={<EyeOutlined />} onClick={onClick} style={style} className={className} />
    </Tooltip>
  );
};

export default ViewFileButton;
