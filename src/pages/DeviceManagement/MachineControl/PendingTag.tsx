import React from "react";
import { Tag } from "antd";
import { SyncOutlined } from "@ant-design/icons";
import { PENDING_TEXT } from "./controlLogic";

/** What is still waiting for the machine about one person. */
const PendingTag: React.FC<{ pending?: string | null }> = ({ pending }) =>
  pending ? (
    <Tag icon={<SyncOutlined spin />} color="processing">
      {PENDING_TEXT[pending] || pending}
    </Tag>
  ) : null;

export default PendingTag;
