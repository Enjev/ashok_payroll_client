import React from "react";
import { Button, Flex, Segmented, Select } from "antd";
import { FileExcelOutlined, FilePdfOutlined } from "@ant-design/icons";
import "./ReportToolbar.css";

export type ViewType = "grouped" | "table";

export interface OrderByControl {
  /** Caption beside the select; "Order by" when left out. */
  label?: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}

interface Props {
  /** Left out where the report cannot be re-ordered. */
  orderBy?: OrderByControl;
  viewType: ViewType;
  onViewTypeChange: (value: ViewType) => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  /** Left out where there is no Excel export. */
  onExcel?: () => void;
  onPdf: () => void;
  excelLoading?: boolean;
  pdfLoading?: boolean;
  exportDisabled?: boolean;
}

/** The controls of a performance table, kept directly above the rows they change. */
const ReportToolbar: React.FC<Props> = ({
  orderBy, viewType, onViewTypeChange, onExpandAll, onCollapseAll, onExcel, onPdf, excelLoading, pdfLoading, exportDisabled,
}) => (
  <Flex justify="space-between" align="center" wrap="wrap" gap="middle" className="report-toolbar">
    <Flex align="center" wrap="wrap" gap="middle">
      {orderBy && (
        <Flex align="center" gap={8}>
          <span className="report-toolbar-label">{orderBy.label ?? "Order by"}</span>
          <Select
            aria-label={orderBy.label ?? "Order by"}
            value={orderBy.value}
            onChange={orderBy.onChange}
            options={orderBy.options}
            style={{ width: 250 }}
          />
        </Flex>
      )}
      <Segmented
        value={viewType}
        onChange={(v) => onViewTypeChange(v as ViewType)}
        options={[
          { label: "Grouped", value: "grouped" },
          { label: "Table", value: "table" },
        ]}
      />
      {viewType === "grouped" && (
        <Flex gap={4}>
          <Button type="link" size="small" onClick={onExpandAll}>Expand all</Button>
          <Button type="link" size="small" onClick={onCollapseAll}>Collapse all</Button>
        </Flex>
      )}
    </Flex>
    <Flex gap="small">
      {onExcel && (
        <Button
          icon={<FileExcelOutlined style={{ color: "#217346" }} />}
          onClick={onExcel}
          loading={excelLoading}
          disabled={exportDisabled}
        >
          Excel
        </Button>
      )}
      <Button
        icon={<FilePdfOutlined style={{ color: "#cf1322" }} />}
        onClick={onPdf}
        loading={pdfLoading}
        disabled={exportDisabled}
      >
        View / Print PDF
      </Button>
    </Flex>
  </Flex>
);

export default ReportToolbar;
