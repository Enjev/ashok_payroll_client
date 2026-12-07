import React, { useState, useEffect, useMemo } from "react";
import {
  Modal,
  Form,
  Select,
  Input,
  Radio,
  Typography,
  Space,
  Tag,
  Divider,
  Row,
  Col,
  Button,
  Card,
  Alert,
} from "antd";
import {
  FilePdfOutlined,
  BankOutlined,
  DownloadOutlined,
  CheckCircleOutlined,
  DollarCircleOutlined,
  TeamOutlined,
  MailOutlined,
  EnvironmentOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { superAdmin } from "../../../../services/api.services";
import { CompanyBankAccountData } from "../../../../types";
import { PaymentDistributionRow } from "../PaymentDistribution";
import toastService from "../../../../utils/toastService";
import { viewJsPdf } from "../../../../utils/viewJsPdf";

const { Text } = Typography;

interface CompanyOption {
  companyId: number;
  companyCode: string;
  companyName: string;
  email?: string;
}

interface DownloadNeftPdfModalProps {
  open: boolean;
  onClose: () => void;
  selectedRows: PaymentDistributionRow[];
  pendingRecords: PaymentDistributionRow[];
  historyRecords: PaymentDistributionRow[];
  activeTab: string;
  earningsType?: string;
  earningPeriod?: string;
  paidDate?: string;
}

const DownloadNeftPdfModal: React.FC<DownloadNeftPdfModalProps> = ({
  open,
  onClose,
  selectedRows,
  pendingRecords,
  historyRecords,
  activeTab,
  earningsType,
  earningPeriod,
  paidDate,
}) => {
  const [form] = Form.useForm();
  const [loadingCompanies, setLoadingCompanies] = useState(false);
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [bankAccounts, setBankAccounts] = useState<CompanyBankAccountData[]>([]);
  const [loadingBanks, setLoadingBanks] = useState(false);
  const [generating, setGenerating] = useState(false);

  // Form watches
  const selectedCompanyId = Form.useWatch("companyId", form);
  const selectedBankAccountId = Form.useWatch("bankAccountId", form);
  const reportScope = Form.useWatch("reportScope", form);
  const exportSection = Form.useWatch("exportSection", form);

  // Initialize modal state on open
  useEffect(() => {
    if (open) {
      fetchCompanies();
      const defaultScope =
        selectedRows.length > 0
          ? "selected"
          : activeTab === "history" && historyRecords.length > 0
          ? "history"
          : "pending";

      form.setFieldsValue({
        reportScope: defaultScope,
        exportSection: "BOTH", // "BOTH", "COMPANY_BANK", "EMPLOYEE_BANK"
        city: "Namakkal",
        email: "accounts@ashoktextilemills.com",
      });
    }
  }, [open, selectedRows.length, activeTab, historyRecords.length, form]);

  const fetchCompanies = async () => {
    setLoadingCompanies(true);
    try {
      const response = await superAdmin.getActiveCompanies();
      let companyList: any[] = [];
      if (Array.isArray(response)) {
        companyList = response;
      } else if (response?.data && Array.isArray(response.data)) {
        companyList = response.data;
      } else if (response?.status && Array.isArray(response.data?.content)) {
        companyList = response.data.content;
      }

      const mapped: CompanyOption[] = companyList.map((item: any) => ({
        companyId: item.companyId,
        companyCode: item.companyCode || "",
        companyName: item.companyName || "",
        email: item.email || "",
      }));

      setCompanies(mapped);

      // Match from existing records or default to first company
      const existingCompanyName =
        selectedRows[0]?.companyName ||
        historyRecords[0]?.companyName ||
        (mapped.length > 0 ? mapped[0].companyName : "ASHOK TEXTILE MILLS (P) LTD");

      const matchedCompany = mapped.find(
        (c) =>
          c.companyName.toLowerCase().trim() ===
          (existingCompanyName || "").toLowerCase().trim()
      );

      const targetCompany = matchedCompany || mapped[0];
      if (targetCompany) {
        form.setFieldsValue({
          companyId: targetCompany.companyId,
          email: targetCompany.email || "accounts@ashoktextilemills.com",
        });
        fetchCompanyBankAccounts(targetCompany.companyId);
      }
    } catch (error: any) {
      console.error("Failed to load active companies", error);
    } finally {
      setLoadingCompanies(false);
    }
  };

  const fetchCompanyBankAccounts = async (companyId: number) => {
    setLoadingBanks(true);
    try {
      const response = await superAdmin.getActiveCompanyBankAccounts(companyId);
      let accountList: CompanyBankAccountData[] = [];
      if (response?.data && Array.isArray(response.data)) {
        accountList = response.data;
      } else if (Array.isArray(response)) {
        accountList = response;
      }

      setBankAccounts(accountList);

      if (accountList.length > 0) {
        const existingBankName =
          selectedRows[0]?.companyBankName || historyRecords[0]?.companyBankName;

        const matchedBank = accountList.find(
          (b) =>
            b.bankName.toLowerCase().trim() ===
            (existingBankName || "").toLowerCase().trim()
        );

        const targetBank = matchedBank || accountList[0];
        form.setFieldsValue({
          bankAccountId: targetBank.bankAccountId,
          city: targetBank.city || "Namakkal",
        });
      }
    } catch (error: any) {
      console.error("Failed to load company bank accounts", error);
      setBankAccounts([]);
    } finally {
      setLoadingBanks(false);
    }
  };

  const handleCompanyChange = (companyId: number) => {
    const comp = companies.find((c) => c.companyId === companyId);
    if (comp && comp.email) {
      form.setFieldsValue({ email: comp.email });
    }
    form.setFieldsValue({ bankAccountId: undefined });
    fetchCompanyBankAccounts(companyId);
  };

  const handleBankAccountChange = (bankAccountId: number) => {
    const bank = bankAccounts.find((b) => b.bankAccountId === bankAccountId);
    if (bank && bank.city) {
      form.setFieldsValue({ city: bank.city });
    }
  };

  // Determine active source records based on selected reportScope
  const activeRecords = useMemo(() => {
    if (reportScope === "selected") {
      return selectedRows;
    } else if (reportScope === "history") {
      return historyRecords;
    } else {
      return pendingRecords;
    }
  }, [reportScope, selectedRows, historyRecords, pendingRecords]);

  // Selected company bank details
  const selectedCompanyBank = useMemo(() => {
    return bankAccounts.find((b) => b.bankAccountId === selectedBankAccountId);
  }, [bankAccounts, selectedBankAccountId]);

  // Selected company details
  const selectedCompany = useMemo(() => {
    return companies.find((c) => c.companyId === selectedCompanyId);
  }, [companies, selectedCompanyId]);

  // Format month and year label (e.g. "September-2026")
  const formattedPeriodTitle = useMemo(() => {
    if (earningPeriod) {
      const parsed = dayjs(earningPeriod, ["YYYY-MM", "MMM-YYYY", "MMMM-YYYY", "YYYY-MM-DD"]);
      if (parsed.isValid()) {
        return parsed.format("MMMM-YYYY");
      }
      return earningPeriod;
    }
    return dayjs().format("MMMM-YYYY");
  }, [earningPeriod]);

  // Split records into Company Bank vs Employee Other Banks (NEFT)
  const {
    companyBankRecords,
    otherBankRecords,
    excludedRecords,
    companyBankTotal,
    otherBankTotal,
    excludedTotal,
  } = useMemo(() => {
    const companyBankNameNormalized = (
      selectedCompanyBank?.bankName ||
      selectedRows[0]?.companyBankName ||
      "INDIAN BANK"
    )
      .trim()
      .toUpperCase();

    const companyBankList: PaymentDistributionRow[] = [];
    const otherBankList: PaymentDistributionRow[] = [];
    const excludedList: PaymentDistributionRow[] = [];
    let cTotal = 0;
    let oTotal = 0;
    let xTotal = 0;

    activeRecords.forEach((r) => {
      // Employees with no bank account cannot be paid by transfer. They are not dropped silently:
      // they are listed on screen and on a separate "Excluded" page of the PDF so HR can fix them.
      if (!r.bankAcNo || r.bankAcNo.trim() === "") {
        excludedList.push(r);
        xTotal += Math.round(Number(r.paidAmount || 0));
        return;
      }

      const empBankNormalized = (r.bankName || "").trim().toUpperCase();
      // Round the amount for each row so the total exactly matches the sum of the rows
      const amount = Math.round(Number(r.paidAmount || 0));

      if (empBankNormalized && empBankNormalized === companyBankNameNormalized) {
        companyBankList.push(r);
        cTotal += amount;
      } else {
        otherBankList.push(r);
        oTotal += amount;
      }
    });

    return {
      companyBankRecords: companyBankList,
      otherBankRecords: otherBankList,
      excludedRecords: excludedList,
      companyBankTotal: cTotal,
      otherBankTotal: oTotal,
      excludedTotal: xTotal,
    };
  }, [activeRecords, selectedCompanyBank, selectedRows]);

  // ---------------------------------------------------------------------------
  // PDF GENERATION ENGINE
  // ---------------------------------------------------------------------------
  const handleGeneratePdf = async () => {
    if (activeRecords.length === 0) {
      toastService.warning("No records available in the selected data scope to export");
      return;
    }

    setGenerating(true);

    try {
      const values = form.getFieldsValue();
      const companyName = selectedCompany?.companyName || "ASHOK TEXTILE MILLS (P) LTD";
      const companyBankName = selectedCompanyBank?.bankName || selectedRows[0]?.companyBankName || "INDIAN BANK";
      const city = values.city || "Namakkal";
      const email = values.email || "accounts@ashoktextilemills.com";
      const sectionSelection = values.exportSection || "BOTH"; // "BOTH", "COMPANY_BANK", "EMPLOYEE_BANK"

      // Initialize landscape A4 document
      const doc = new jsPDF({
        orientation: "landscape",
        unit: "pt",
        format: "a4",
      });

      const leftMargin = 30;
      let hasRenderedFirstSection = false;

      // Helper function to render Exact Header from the reference images:
      // Line 1: COMPANY NAME (Bold, Left-Aligned, ~13pt)
      // Line 2: Subtitle (Bold, Left-Aligned, ~11pt)
      const renderExactHeader = (headingLine1: string, headingLine2: string, startY: number = 36) => {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(13);
        doc.setTextColor(0, 0, 0);
        doc.text(headingLine1.toUpperCase(), leftMargin, startY);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.setTextColor(0, 0, 0);
        doc.text(headingLine2, leftMargin, startY + 16);

        return startY + 26; // table start Y
      };

      // -----------------------------------------------------------------------
      // SECTION 1: COMPANY BANK - IMAGE 1 LAYOUT ("Salary Online Transfer")
      // -----------------------------------------------------------------------
      const shouldRenderCompanyBank =
        (sectionSelection === "BOTH" || sectionSelection === "COMPANY_BANK") &&
        companyBankRecords.length > 0;

      if (shouldRenderCompanyBank) {
        hasRenderedFirstSection = true;

        const heading1 = companyName;
        const heading2 = `Salary Online Transfer for the Month of ${formattedPeriodTitle}`;
        const tableStartY = renderExactHeader(heading1, heading2, 34);

        // Exact Headers matching Image 1:
        // E.No. | S_No | Receiver | City | Account_Number | Payment | Bank | Mail_ID
        const headers = [
          ["E.No.", "S_No", "Receiver", "City", "Account_Number", "Payment", "Bank", "Mail_ID"],
        ];

        const rows = companyBankRecords.map((emp, index) => [
          emp.empNo || "",
          (index + 1).toString(),
          (emp.empName || "").toUpperCase(),
          city,
          emp.bankAcNo || "",
          Math.round(Number(emp.paidAmount || 0)).toString(),
          (emp.bankName || companyBankName).toUpperCase(),
          email,
        ]);

        // Total Footer Row
        const foot = [
          [
            "Total",
            companyBankRecords.length.toString(),
            "",
            "",
            "",
            Math.round(companyBankTotal).toString(),
            "",
            "",
          ],
        ];

        autoTable(doc, {
          head: headers,
          body: rows,
          foot: foot,
          startY: tableStartY,
          margin: { left: leftMargin, right: leftMargin, top: 30, bottom: 25 },
          theme: "grid",
          styles: {
            fontSize: 8.5,
            cellPadding: { top: 3.5, right: 4, bottom: 3.5, left: 4 },
            lineColor: [0, 0, 0],
            lineWidth: 0.5,
            textColor: [0, 0, 0],
            valign: "middle",
          },
          headStyles: {
            fillColor: [255, 255, 255],
            textColor: [0, 0, 0],
            fontStyle: "bold",
            halign: "left",
            lineWidth: 0.5,
            lineColor: [0, 0, 0],
          },
          footStyles: {
            fillColor: [255, 255, 255],
            textColor: [0, 0, 0],
            fontStyle: "bold",
            lineWidth: 0.5,
            lineColor: [0, 0, 0],
          },
          columnStyles: {
            0: { halign: "center", cellWidth: 50 }, // E.No.
            1: { halign: "center", cellWidth: 40 }, // S_No
            2: { halign: "left", cellWidth: 160 }, // Receiver
            3: { halign: "left", cellWidth: 80 }, // City
            4: { halign: "left", cellWidth: 120 }, // Account_Number
            5: { halign: "right", cellWidth: 70 }, // Payment
            6: { halign: "left", cellWidth: 125 }, // Bank
            7: { halign: "left" }, // Mail_ID
          },
          alternateRowStyles: {
            fillColor: [255, 255, 255],
          },
        });
      }

      // -----------------------------------------------------------------------
      // SECTION 2: EMPLOYEE OTHER BANKS (NEFT) - IMAGE 2 LAYOUT ("Salary Online Neft")
      // -----------------------------------------------------------------------
      const shouldRenderEmployeeBank =
        (sectionSelection === "BOTH" || sectionSelection === "EMPLOYEE_BANK") &&
        otherBankRecords.length > 0;

      if (shouldRenderEmployeeBank) {
        // If Section 1 was already printed, start Section 2 on a separate page
        if (hasRenderedFirstSection) {
          doc.addPage();
        }

        const heading1 = companyName;
        const heading2 = `Salary Online Neft for the Month of ${formattedPeriodTitle}`;
        const tableStartY = renderExactHeader(heading1, heading2, 34);

        // Exact Headers matching Image 2:
        // E.No | S_No | Receiver | City | Account_Number | Payment | Description | IFSC_Code | Bank | Mail_ID
        const headers = [
          [
            "E.No",
            "S_No",
            "Receiver",
            "City",
            "Account_Number",
            "Payment",
            "Description",
            "IFSC_Code",
            "Bank",
            "Mail_ID",
          ],
        ];

        const rows = otherBankRecords.map((emp, index) => [
          emp.empNo || "",
          (index + 1).toString(),
          (emp.empName || "").toUpperCase(),
          city,
          emp.bankAcNo || "",
          Math.round(Number(emp.paidAmount || 0)).toString(),
          "Payment",
          emp.ifscCode || "",
          (emp.bankName || "").toUpperCase(),
          email,
        ]);

        // Total Footer Row
        const foot = [
          [
            "Total",
            otherBankRecords.length.toString(),
            "",
            "",
            "",
            Math.round(otherBankTotal).toString(),
            "",
            "",
            "",
            "",
          ],
        ];

        autoTable(doc, {
          head: headers,
          body: rows,
          foot: foot,
          startY: tableStartY,
          margin: { left: leftMargin, right: leftMargin, top: 30, bottom: 25 },
          theme: "grid",
          styles: {
            fontSize: 8,
            cellPadding: { top: 3.5, right: 3.5, bottom: 3.5, left: 3.5 },
            lineColor: [0, 0, 0],
            lineWidth: 0.5,
            textColor: [0, 0, 0],
            valign: "middle",
          },
          headStyles: {
            fillColor: [255, 255, 255],
            textColor: [0, 0, 0],
            fontStyle: "bold",
            halign: "left",
            lineWidth: 0.5,
            lineColor: [0, 0, 0],
          },
          footStyles: {
            fillColor: [255, 255, 255],
            textColor: [0, 0, 0],
            fontStyle: "bold",
            lineWidth: 0.5,
            lineColor: [0, 0, 0],
          },
          columnStyles: {
            0: { halign: "center", cellWidth: 45 }, // E.No
            1: { halign: "center", cellWidth: 35 }, // S_No
            2: { halign: "left", cellWidth: 140 }, // Receiver
            3: { halign: "left", cellWidth: 65 }, // City
            4: { halign: "left", cellWidth: 110 }, // Account_Number
            5: { halign: "right", cellWidth: 60 }, // Payment
            6: { halign: "left", cellWidth: 60 }, // Description
            7: { halign: "left", cellWidth: 80 }, // IFSC_Code
            8: { halign: "left", cellWidth: 110 }, // Bank
            9: { halign: "left" }, // Mail_ID
          },
          alternateRowStyles: {
            fillColor: [255, 255, 255],
          },
        });
      }

      // -----------------------------------------------------------------------
      // SECTION 3: EXCLUDED - employees with no bank details (always printed when there are any)
      // -----------------------------------------------------------------------
      if (excludedRecords.length > 0) {
        if (hasRenderedFirstSection || shouldRenderEmployeeBank) {
          doc.addPage();
        }
        const tableStartY = renderExactHeader(
          companyName,
          `Excluded - no bank details (not included in the transfer files) for ${formattedPeriodTitle}`,
          34
        );
        autoTable(doc, {
          head: [["E.No", "S_No", "Employee", "Amount"]],
          body: excludedRecords.map((emp, index) => [
            emp.empNo || "",
            (index + 1).toString(),
            (emp.empName || "").toUpperCase(),
            Math.round(Number(emp.paidAmount || 0)).toString(),
          ]),
          foot: [["Total", excludedRecords.length.toString(), "", Math.round(excludedTotal).toString()]],
          startY: tableStartY,
          margin: { left: leftMargin, right: leftMargin, top: 30, bottom: 25 },
          theme: "grid",
          styles: { fontSize: 9, cellPadding: 4, lineColor: [0, 0, 0], lineWidth: 0.5, textColor: [0, 0, 0] },
          headStyles: { fillColor: [255, 255, 255], textColor: [0, 0, 0], fontStyle: "bold", halign: "left" },
          footStyles: { fillColor: [255, 255, 255], textColor: [0, 0, 0], fontStyle: "bold" },
          columnStyles: {
            0: { halign: "center", cellWidth: 60 },
            1: { halign: "center", cellWidth: 40 },
            2: { halign: "left" },
            3: { halign: "right", cellWidth: 90 },
          },
        });
      }

      // Add page numbers on each page
      const totalPages = (doc as any).internal.getNumberOfPages();
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();

      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(`Page ${i} of ${totalPages}`, pageWidth - leftMargin, pageHeight - 12, {
          align: "right",
        });
      }

      const cleanMonth = formattedPeriodTitle.replace(/[^a-zA-Z0-9]/g, "_");
      const cleanType = (earningsType || "SALARY").toUpperCase();
      const fileName = `Online_Transfer_Report_${cleanType}_${cleanMonth}.pdf`;

      viewJsPdf(doc, fileName);
      toastService.success(`Report ready: ${fileName}`);
      onClose();
    } catch (error: any) {
      console.error("Failed to generate PDF", error);
      toastService.error("Failed to generate NEFT transfer report PDF");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Modal
      title={
        <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 16 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: "50%",
              backgroundColor: "#fee2e2",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#e11d48",
            }}
          >
            <FilePdfOutlined style={{ fontSize: 18 }} />
          </div>
          <div>
            <div style={{ fontWeight: 600, color: "#0f172a" }}>
              NEFT & Online Transfer Report (PDF)
            </div>
            <div style={{ fontSize: 12, color: "#64748b", fontWeight: 400 }}>
              Export all employees one by one with separate Company Bank & NEFT sections
            </div>
          </div>
        </div>
      }
      open={open}
      onCancel={onClose}
      footer={null}
      destroyOnHidden
      width={620}
      centered
    >
      <div style={{ marginTop: 14 }}>
        {/* Summary Card with Bank Split */}
        <Card
          size="small"
          style={{
            backgroundColor: "#f8fafc",
            borderColor: "#e2e8f0",
            marginBottom: 16,
          }}
        >
          <Row gutter={[16, 10]} align="middle">
            <Col span={12}>
              <Space size={6}>
                <TeamOutlined style={{ color: "#64748b" }} />
                <Text type="secondary" style={{ fontSize: 12 }}>Total Employees:</Text>
              </Space>
              <div>
                <Tag color="blue" style={{ fontWeight: 600, fontSize: 13, marginTop: 2 }}>
                  {activeRecords.length} Employees
                </Tag>
              </div>
            </Col>

            <Col span={12}>
              <Space size={6}>
                <DollarCircleOutlined style={{ color: "#16a34a" }} />
                <Text type="secondary" style={{ fontSize: 12 }}>Total Transfer Amount:</Text>
              </Space>
              <div>
                <Text strong style={{ fontSize: 15, color: "#16a34a" }}>
                  ₹{(companyBankTotal + otherBankTotal).toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                  })}
                </Text>
              </div>
            </Col>

            <Col span={12}>
              <Space size={6}>
                <BankOutlined style={{ color: "#2563eb" }} />
                <Text type="secondary" style={{ fontSize: 12 }}>Company Bank Transfer:</Text>
              </Space>
              <div style={{ fontWeight: 600, fontSize: 13, color: "#1e40af" }}>
                {companyBankRecords.length} Employees (₹
                {companyBankTotal.toLocaleString("en-IN", { maximumFractionDigits: 0 })})
              </div>
            </Col>

            <Col span={12}>
              <Space size={6}>
                <BankOutlined style={{ color: "#0891b2" }} />
                <Text type="secondary" style={{ fontSize: 12 }}>Employee Other Banks (NEFT):</Text>
              </Space>
              <div style={{ fontWeight: 600, fontSize: 13, color: "#0e7490" }}>
                {otherBankRecords.length} Employees (₹
                {otherBankTotal.toLocaleString("en-IN", { maximumFractionDigits: 0 })})
              </div>
            </Col>
          </Row>
        </Card>

        {excludedRecords.length > 0 && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 16, fontSize: 12 }}
            message={`${excludedRecords.length} employee(s) have no bank details and are NOT in the transfer files (₹${excludedTotal.toLocaleString("en-IN")} in total)`}
            description={
              <div>
                <div style={{ maxHeight: 140, overflowY: "auto", marginTop: 4 }}>
                  {excludedRecords.map((r, i) => (
                    <div key={`${r.empNo}_${i}`}>
                      {r.empNo} - {r.empName || "-"} - ₹
                      {Math.round(Number(r.paidAmount || 0)).toLocaleString("en-IN")}
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 6 }}>
                  The PDF is still generated and ends with an "Excluded - no bank details" page listing them. Add their
                  bank accounts and download again to include them.
                </div>
              </div>
            }
          />
        )}

        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16, fontSize: 12 }}
          message="Single Unified PDF"
          description="All employees will be included one by one in the same PDF. The Company Bank (Online Transfer) and Employee Bank (NEFT) sections will be formatted on separate pages/sections matching the attached reference images."
        />

        <Form form={form} layout="vertical" onFinish={handleGeneratePdf}>
          {/* Data Scope Selector */}
          <Form.Item
            name="reportScope"
            label={<span style={{ fontWeight: 600, color: "#334155" }}>Data Scope</span>}
          >
            <Radio.Group style={{ width: "100%" }}>
              <Row gutter={[12, 10]}>
                <Col span={8}>
                  <Radio.Button
                    value="selected"
                    disabled={selectedRows.length === 0}
                    style={{ width: "100%", textAlign: "center" }}
                  >
                    Selected ({selectedRows.length})
                  </Radio.Button>
                </Col>
                <Col span={8}>
                  <Radio.Button
                    value="pending"
                    disabled={pendingRecords.length === 0}
                    style={{ width: "100%", textAlign: "center" }}
                  >
                    Pending ({pendingRecords.length})
                  </Radio.Button>
                </Col>
                <Col span={8}>
                  <Radio.Button
                    value="history"
                    disabled={historyRecords.length === 0}
                    style={{ width: "100%", textAlign: "center" }}
                  >
                    History ({historyRecords.length})
                  </Radio.Button>
                </Col>
              </Row>
            </Radio.Group>
          </Form.Item>

          {/* Section Selector */}
          <Form.Item
            name="exportSection"
            label={
              <span style={{ fontWeight: 600, color: "#334155" }}>
                PDF Content Structure
              </span>
            }
          >
            <Select
              style={{ width: "100%" }}
              options={[
                {
                  label: `Combined Single PDF (Company Bank: ${companyBankRecords.length} + NEFT: ${otherBankRecords.length} Employees)`,
                  value: "BOTH",
                },
                {
                  label: `Company Bank Section Only (${companyBankRecords.length} Employees - Image 1 Layout)`,
                  value: "COMPANY_BANK",
                },
                {
                  label: `Employee Bank (NEFT) Section Only (${otherBankRecords.length} Employees - Image 2 Layout)`,
                  value: "EMPLOYEE_BANK",
                },
              ]}
            />
          </Form.Item>

          <Row gutter={16}>
            {/* Company */}
            <Col span={12}>
              <Form.Item
                name="companyId"
                label={<span style={{ fontWeight: 600, color: "#334155" }}>Paying Company</span>}
                rules={[{ required: true, message: "Please select company" }]}
              >
                <Select
                  placeholder="Select company"
                  loading={loadingCompanies}
                  onChange={handleCompanyChange}
                  options={companies.map((c) => ({
                    label: c.companyName,
                    value: c.companyId,
                  }))}
                />
              </Form.Item>
            </Col>

            {/* Company Bank */}
            <Col span={12}>
              <Form.Item
                name="bankAccountId"
                label={
                  <span style={{ fontWeight: 600, color: "#334155" }}>Company Bank (Transfer Source)</span>
                }
                rules={[{ required: true, message: "Please select company bank" }]}
              >
                <Select
                  placeholder="Select company bank"
                  loading={loadingBanks}
                  onChange={handleBankAccountChange}
                  options={bankAccounts.map((b) => ({
                    label: `${b.bankName} - ${b.accountNumber}`,
                    value: b.bankAccountId,
                  }))}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            {/* City */}
            <Col span={12}>
              <Form.Item
                name="city"
                label={<span style={{ fontWeight: 600, color: "#334155" }}>City</span>}
              >
                <Input prefix={<EnvironmentOutlined style={{ color: "#94a3b8" }} />} />
              </Form.Item>
            </Col>

            {/* Notification Email */}
            <Col span={12}>
              <Form.Item
                name="email"
                label={
                  <span style={{ fontWeight: 600, color: "#334155" }}>Notification Mail ID</span>
                }
              >
                <Input prefix={<MailOutlined style={{ color: "#94a3b8" }} />} />
              </Form.Item>
            </Col>
          </Row>

          <Divider style={{ margin: "14px 0" }} />

          {/* Action Buttons */}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <Button onClick={onClose} disabled={generating}>
              Cancel
            </Button>
            <Button
              type="primary"
              htmlType="submit"
              icon={<DownloadOutlined />}
              loading={generating}
              style={{
                backgroundColor: "#1677ff",
                borderColor: "#1677ff",
                fontWeight: 600,
                minWidth: 180,
                boxShadow: "0 2px 8px rgba(22, 119, 255, 0.25)",
              }}
            >
              Download PDF Report
            </Button>
          </div>
        </Form>
      </div>
    </Modal>
  );
};

export default DownloadNeftPdfModal;
