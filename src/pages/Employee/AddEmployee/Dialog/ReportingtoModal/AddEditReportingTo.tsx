import React, { useState, useEffect } from "react";
import {
  Modal,
  Flex,
  Input,
  Row,
  Col,
  List,
  Empty,
  Pagination,
  Button,
  Spin,
} from "antd";
import { PlusOutlined, DeleteOutlined, LoadingOutlined } from "@ant-design/icons";
import { superAdmin } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";
import "./AddEditReportingTo.css";

interface IReportingManagerModalProps {
  isOpen: boolean;
  selectedManagers: string[];
  onApply: (managers: string[], labelMap?: Record<string, string>) => void;
  onCancel: () => void;
}

/**
 * Reusable modal component for selecting reporting managers
 * Handles manager search, selection, and display
 */
export const AddEditReportingTo: React.FC<IReportingManagerModalProps> = ({
  isOpen,
  selectedManagers,
  onApply,
  onCancel,
}) => {
  // State management
  const [managerSearchTerm, setManagerSearchTerm] = useState("");
  const [managerPage, setManagerPage] = useState(1);
  const [managerTotal, setManagerTotal] = useState(0);
  const [managerDraftSelection, setManagerDraftSelection] = useState<string[]>([]);
  const [apiEmployees, setApiEmployees] = useState<any[]>([]);
  const [managerLabelMap, setManagerLabelMap] = useState<Record<string, string>>({});
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchTimer, setSearchTimer] = useState<number | null>(null);
  const [staffCategoryId, setStaffCategoryId] = useState<number | null>(null);
  const [loadingCategory, setLoadingCategory] = useState<boolean>(false);

  // Initialize draft selection when modal opens
  useEffect(() => {
    if (isOpen) {
      setManagerDraftSelection(selectedManagers);
      setManagerSearchTerm("");
      setApiEmployees([]);
      setManagerPage(1);
      setManagerTotal(0);
    }
  }, [isOpen, selectedManagers]);

  // Fetch Staff Salary Category ID dynamically from master settings
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    const fetchStaffCategory = async () => {
      try {
        setLoadingCategory(true);
        const res = await superAdmin.searchCategories("", 0, 100);
        const categories = res?.data?.content || res?.result || [];
        const staffCat = categories.find((cat: any) => {
          const name = (cat.categoryName || cat.lookupValue || "").trim().toUpperCase();
          return name === "STAFF" || name.includes("STAFF");
        });

        if (isMounted) {
          if (staffCat?.id) {
            setStaffCategoryId(Number(staffCat.id));
          } else {
            console.warn("Staff salary category not found in master data");
            setStaffCategoryId(null);
          }
        }
      } catch (err) {
        console.error("Failed to fetch salary categories for reporting manager", err);
      } finally {
        if (isMounted) {
          setLoadingCategory(false);
        }
      }
    };

    fetchStaffCategory();

    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (searchTimer) {
        window.clearTimeout(searchTimer);
      }
    };
  }, [searchTimer]);

  /**
   * Fetch manager options from API (restricted to Staff salary category)
   */
  const fetchManagerOptions = async (
    keyword: string,
    pageNumber: number,
    catId?: number | null
  ) => {
    const categoryToUse = catId !== undefined ? catId : staffCategoryId;

    // Only query if staff category ID is resolved
    if (!categoryToUse) {
      return;
    }

    try {
      setSearchLoading(true);

      const res = await superAdmin.getAllEmployees({
        gridProperties: { pageNumber, pageSize: 20 },
        search: { searchTerm: keyword },
        categoryId: categoryToUse,
      });

      const content = res?.data?.content || [];
      setApiEmployees(content);
      setManagerPage(pageNumber);
      setManagerTotal(Number(res?.data?.totalElements || 0));

      // Build label map for display names
      setManagerLabelMap((prev) => {
        const next = { ...prev };
        content.forEach((emp: any) => {
          const label =
            emp.empName ||
            `${emp.firstName || ""} ${emp.lastName || ""}`.trim() ||
            emp.empNo;
          if (emp.empNo) next[emp.empNo] = label;
        });
        return next;
      });
    } catch (err) {
      console.error("Failed to search managers", err);
      toastService.error("Failed to search managers");
    } finally {
      setSearchLoading(false);
    }
  };

  /**
   * Auto-search managers when user types (debounced) - minimum 3 characters
   */
  useEffect(() => {
    if (!isOpen) return;

    const keyword = (managerSearchTerm || "").trim();

    // Only search if at least 3 characters
    if (keyword.length < 3) {
      return;
    }

    // Wait if staff category is still loading
    if (!staffCategoryId) {
      return;
    }

    // Debounce: Wait 400ms before fetching
    if (searchTimer) {
      window.clearTimeout(searchTimer);
    }

    const t = window.setTimeout(() => {
      fetchManagerOptions(keyword, 1, staffCategoryId);
    }, 400);

    setSearchTimer(t);

    return () => {
      window.clearTimeout(t);
    };
  }, [managerSearchTerm, isOpen, staffCategoryId]);

  /**
   * Add manager to draft selection
   */
  const addManagerToDraft = (emp: any) => {
    const empNo = emp?.empNo;
    if (!empNo) return;

    setManagerDraftSelection((prev) => {
      if (prev.includes(empNo)) return prev;
      if (prev.length >= 5) {
        toastService.warning("Maximum 5 reporting managers allowed");
        return prev;
      }
      return [...prev, empNo];
    });
  };

  /**
   * Remove manager from draft selection
   */
  const removeManagerFromDraft = (empNo: string) => {
    setManagerDraftSelection((prev) => prev.filter((x) => x !== empNo));
  };

  /**
   * Apply selection and close modal
   */
  const handleApply = () => {
    onApply(managerDraftSelection, managerLabelMap);
  };

  /**
   * Handle modal cancel
   */
  const handleCancel = () => {
    setManagerSearchTerm("");
    setManagerDraftSelection(selectedManagers);
    onCancel();
  };

  return (
    <Modal
      title="Select Reporting Managers"
      open={isOpen}
      onCancel={handleCancel}
      onOk={handleApply}
      okText="Apply"
      cancelText="Cancel"
      width={920}
      className="manager-picker-modal"
    >
      {/* Search Bar */}
      <Flex gap={10} className="manager-picker-top-search" style={{ marginBottom: 16 }}>
        <Input
          placeholder="Search staff by Emp ID or Name (min 3 characters)"
          value={managerSearchTerm}
          onChange={(e) => {
            const val = e.target.value;
            setManagerSearchTerm(val);
            if (val.trim().length >= 3) {
              setSearchLoading(true);
            } else {
              setSearchLoading(false);
              setApiEmployees([]);
            }
          }}
          suffix={
            searchLoading || loadingCategory ? (
              <Spin
                indicator={
                  <LoadingOutlined style={{ fontSize: 16, color: "#2563eb" }} spin />
                }
              />
            ) : null
          }
          allowClear
          style={{ flex: 1 }}
        />
      </Flex>

      {/* Left: Available Employees | Right: Selected */}
      <Row gutter={16}>
        {/* Left Column - Available Employees */}
        <Col span={12} className="manager-picker-col manager-picker-left">
          <div className="manager-picker-col-title">
            Available Staff Employees
          </div>

          <div className="manager-picker-scroll">
            {searchLoading || loadingCategory ? (
              <div className="manager-picker-loading-container">
                <Spin
                  indicator={
                    <LoadingOutlined style={{ fontSize: 28, color: "#2563eb" }} spin />
                  }
                />
                <div className="manager-picker-loading-text">
                  {loadingCategory
                    ? "Loading staff categories"
                    : "Searching employees"}
                  <span className="global-pulse-dot">.</span>
                  <span className="global-pulse-dot">.</span>
                  <span className="global-pulse-dot">.</span>
                </div>
              </div>
            ) : apiEmployees.length === 0 ? (
              <div className="manager-picker-empty">
                <Empty
                  description={
                    !staffCategoryId && !loadingCategory
                      ? "Staff salary category not found in master settings"
                      : managerSearchTerm.trim().length < 3
                      ? "Type at least 3 characters to search"
                      : "No employees found"
                  }
                />
              </div>
            ) : (
              <List
                dataSource={apiEmployees}
                renderItem={(emp: any) => {
                  const empNo = emp.empNo;
                  const label =
                    emp.empName ||
                    `${emp.firstName || ""} ${emp.lastName || ""}`.trim() ||
                    empNo;
                  const already = managerDraftSelection.includes(empNo);
                  const disableAdd = already || managerDraftSelection.length >= 5;

                  return (
                    <List.Item 
                      className="employee-list-item"
                      onClick={() => !disableAdd && addManagerToDraft(emp)}
                      style={{ cursor: disableAdd ? "not-allowed" : "pointer", opacity: disableAdd ? 0.6 : 1 }}
                    >
                      <div className="employee-row">
                        <div className="employee-info">
                          <div className="employee-id">{empNo}</div>
                          <div className="employee-name">{label}</div>
                        </div>
                        <Button
                          type="text"
                          icon={<PlusOutlined />}
                          disabled={disableAdd}
                          onClick={(e) => {
                            e.stopPropagation();
                            addManagerToDraft(emp);
                          }}
                          className="employee-action-btn"
                          aria-label="Add as manager"
                        />
                      </div>
                    </List.Item>
                  );
                }}
              />
            )}
          </div>

          {/* Pagination */}
          {managerTotal > 20 && (
            <div className="manager-picker-pagination">
              <Pagination
                current={managerPage}
                total={managerTotal}
                pageSize={20}
                showSizeChanger={false}
                disabled={searchLoading}
                onChange={(page: number) => {
                  setManagerPage(page);
                  setSearchLoading(true);
                  fetchManagerOptions(managerSearchTerm, page, staffCategoryId);
                }}
                size="small"
              />
            </div>
          )}
        </Col>

        {/* Right Column - Selected Managers */}
        <Col span={12} className="manager-picker-col manager-picker-right">
          <div className="manager-picker-col-title">
            Selected ({managerDraftSelection.length}/5)
          </div>

          <div className="manager-picker-scroll">
            {managerDraftSelection.length === 0 ? (
              <div className="manager-picker-empty">
                <Empty description="No managers selected" />
              </div>
            ) : (
              <List
                dataSource={managerDraftSelection}
                renderItem={(empNo: string) => (
                  <List.Item className="selected-list-item">
                    <div className="selected-row">
                      <div className="selected-info">
                        <div className="selected-id">{empNo}</div>
                        <div className="selected-name">
                          {managerLabelMap[empNo] || empNo}
                        </div>
                      </div>
                      <Button
                        type="text"
                        danger
                        icon={<DeleteOutlined />}
                        onClick={() => removeManagerFromDraft(empNo)}
                        className="selected-action-btn"
                      />
                    </div>
                  </List.Item>
                )}
              />
            )}
          </div>
        </Col>
      </Row>
    </Modal>
  );
};

export default AddEditReportingTo;
