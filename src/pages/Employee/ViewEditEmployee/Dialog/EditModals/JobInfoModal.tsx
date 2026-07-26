import React, { useState, useMemo, useEffect } from "react";
import {
  Modal,
  Form,
  Row,
  Col,
  Select,
  DatePicker,
  Spin,
  Button,
  Input,
} from "antd";
import { PlusOutlined } from "@ant-design/icons";
import type { FormInstance } from "antd";
import toastService from "../../../../../utils/toastService";
import { superAdmin } from "../../../../../services/api.services";

interface JobInfoModalProps {
  open: boolean;
  onCancel: () => void;
  onOk: () => void;
  saveLoading: boolean;
  dropdownLoading: boolean;
  form: FormInstance;
  catOptions: any[];
  divOptions: any[];
  salaryCatOptions: any[];
  deptOptions: any[];
  desgOptions: any[];
  branchOptions: any[];
  accommodationOptions: any[];
  onDivisionAdded?: (newDiv: { id: number; name: string }) => void;
  onDepartmentAdded?: (newDept: { id: number; name: string }) => void;
  onDesignationAdded?: (newDesg: { id: number; name: string }) => void;
}

export function JobInfoModal({
  open,
  onCancel,
  onOk,
  saveLoading,
  dropdownLoading,
  form,
  catOptions,
  divOptions,
  salaryCatOptions,
  deptOptions,
  desgOptions,
  branchOptions,
  accommodationOptions,
  onDivisionAdded,
  onDepartmentAdded,
  onDesignationAdded,
}: JobInfoModalProps) {
  const [divisionSearch, setDivisionSearch] = useState("");
  const [departmentSearch, setDepartmentSearch] = useState("");
  const [designationSearch, setDesignationSearch] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);

  const [isAddDivisionModalOpen, setIsAddDivisionModalOpen] = useState(false);
  const [isAddDepartmentModalOpen, setIsAddDepartmentModalOpen] = useState(false);
  const [isAddDesignationModalOpen, setIsAddDesignationModalOpen] = useState(false);

  const [divNameForModal, setDivNameForModal] = useState("");
  const [deptNameForModal, setDeptNameForModal] = useState("");
  const [desgNameForModal, setDesgNameForModal] = useState("");

  const [addDivLoading, setAddDivLoading] = useState(false);
  const [addDeptLoading, setAddDeptLoading] = useState(false);
  const [addDesgLoading, setAddDesgLoading] = useState(false);

  // Week-off options fetched from WEEK_OFF lookup
  const [weekOffOptions, setWeekOffOptions] = useState<{ value: number; label: string }[]>([]);
  useEffect(() => {
    if (!open) return;
    superAdmin.getCommonLookups("WEEK_OFF").then((res: any) => {
      const items = Array.isArray(res?.data) ? res.data : res?.data?.content ?? res ?? [];
      setWeekOffOptions(
        items
          .filter((o: any) => o.isActive !== false)
          .map((o: any) => ({ value: o.lookupId || o.id, label: o.lookupValue || o.name }))
      );
    }).catch(() => {
      // silently ignore — dropdown will be empty
    });
  }, [open]);

  // Filtered options
  const filteredDivisions = useMemo(() => {
    if (!divisionSearch.trim()) return divOptions;
    return divOptions.filter((d: any) => d.name.toLowerCase().includes(divisionSearch.toLowerCase()));
  }, [divOptions, divisionSearch]);

  const filteredDepartments = useMemo(() => {
    if (!departmentSearch.trim()) return deptOptions;
    return deptOptions.filter((d: any) => d.name.toLowerCase().includes(departmentSearch.toLowerCase()));
  }, [deptOptions, departmentSearch]);

  const filteredDesignations = useMemo(() => {
    if (!designationSearch.trim()) return desgOptions;
    return desgOptions.filter((d: any) => d.name.toLowerCase().includes(designationSearch.toLowerCase()));
  }, [desgOptions, designationSearch]);

  const handleAddDivision = async () => {
    if (!divNameForModal.trim()) {
      toastService.error("Please enter a division name");
      return;
    }
    setAddDivLoading(true);
    try {
      const response = await superAdmin.createCommonLookup({
        categoryCode: "DIV",
        lookupValue: divNameForModal.trim(),
        isActive: true
      });
      if (response && response.status === "success") {
        toastService.success("Division added successfully");
        const newDivision = {
          id: response.data.lookupId ?? response.data.id,
          name: response.data.lookupValue ?? response.data.name ?? divNameForModal.trim()
        };
        if (onDivisionAdded) onDivisionAdded(newDivision);
        setTimeout(() => form.setFieldsValue({ divisionId: newDivision.id }), 100);
        setIsAddDivisionModalOpen(false);
        setDivisionSearch("");
        setDivNameForModal("");
      } else {
        toastService.error(response?.message || "Failed to add division");
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to add division");
    } finally {
      setAddDivLoading(false);
    }
  };

  const handleAddDepartment = async () => {
    if (!deptNameForModal.trim()) {
      toastService.error("Please enter a department name");
      return;
    }
    setAddDeptLoading(true);
    try {
      const response = await superAdmin.createCommonLookup({
        categoryCode: "DEPT",
        lookupValue: deptNameForModal.trim(),
        isActive: true
      });
      if (response && response.status === "success") {
        toastService.success("Department added successfully");
        const newDepartment = {
          id: response.data.lookupId ?? response.data.id,
          name: response.data.lookupValue ?? response.data.name ?? deptNameForModal.trim()
        };
        if (onDepartmentAdded) onDepartmentAdded(newDepartment);
        setTimeout(() => form.setFieldsValue({ departmentId: newDepartment.id }), 100);
        setIsAddDepartmentModalOpen(false);
        setDepartmentSearch("");
        setDeptNameForModal("");
      } else {
        toastService.error(response?.message || "Failed to add department");
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to add department");
    } finally {
      setAddDeptLoading(false);
    }
  };

  const handleAddDesignation = async () => {
    if (!desgNameForModal.trim()) {
      toastService.error("Please enter a designation name");
      return;
    }
    setAddDesgLoading(true);
    try {
      const response = await superAdmin.createCommonLookup({
        categoryCode: "DESG",
        lookupValue: desgNameForModal.trim(),
        isActive: true
      });
      if (response && response.status === "success") {
        toastService.success("Designation added successfully");
        const newDesignation = {
          id: response.data.lookupId ?? response.data.id,
          name: response.data.lookupValue ?? response.data.name ?? desgNameForModal.trim()
        };
        if (onDesignationAdded) onDesignationAdded(newDesignation);
        setTimeout(() => form.setFieldsValue({ designationId: newDesignation.id }), 100);
        setIsAddDesignationModalOpen(false);
        setDesignationSearch("");
        setDesgNameForModal("");
      } else {
        toastService.error(response?.message || "Failed to add designation");
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to add designation");
    } finally {
      setAddDesgLoading(false);
    }
  };

  const handleDivisionSearch = (searchTerm: string) => {
    setSearchLoading(true);
    setDivisionSearch(searchTerm);
    setTimeout(() => setSearchLoading(false), 300);
  };

  const handleDepartmentSearch = (searchTerm: string) => {
    setSearchLoading(true);
    setDepartmentSearch(searchTerm);
    setTimeout(() => setSearchLoading(false), 300);
  };

  const handleDesignationSearch = (searchTerm: string) => {
    setSearchLoading(true);
    setDesignationSearch(searchTerm);
    setTimeout(() => setSearchLoading(false), 300);
  };

  return (
    <Modal
      title="Edit Job Information"
      open={open}
      onCancel={onCancel}
      onOk={onOk}
      confirmLoading={saveLoading}
      width={800}
      centered
      zIndex={1001}
      destroyOnHidden
      okText="Save Changes"
      styles={{ body: {
        padding: "24px",
        maxHeight: "calc(100vh - 200px)",
        overflowY: "auto",
      } }}
    >
      <Spin spinning={dropdownLoading} tip="Loading options...">
        <Form form={form} layout="vertical">
          <Row gutter={[24, 8]}>
            <Col span={12}>
              <Form.Item name="dateOfJoining" label="Date of Joining" rules={[{ required: true, message: "Please select a date" }]} style={{ marginBottom: 8 }}>
                <DatePicker style={{ width: "100%" }} format="DD/MM/YYYY" placeholder="Select date" />
              </Form.Item>
              <Form.Item name="categoryId" label="Job Type" style={{ marginBottom: 8 }}>
                <Select
                  placeholder="Select type"
                  options={catOptions.map((o) => ({ value: o.id, label: o.name }))}
                />
              </Form.Item>
              <Form.Item
                name="divisionId"
                label="Division"
                rules={[{ required: true, message: "Please select a division" }]}
                style={{ marginBottom: 8 }}
              >
                <Select
                  placeholder="Search division"
                  loading={dropdownLoading || searchLoading}
                  showSearch
                  filterOption={false}
                  onSearch={handleDivisionSearch}
                  notFoundContent={
                    searchLoading ? (
                      <Spin size="small" />
                    ) : divisionSearch.trim() ? (
                      <div style={{ padding: 8, textAlign: "center" }}>
                        <div style={{ marginBottom: 8, fontSize: 12, color: "#666" }}>
                          No division found
                        </div>
                        <Button
                          type="primary"
                          size="small"
                          icon={<PlusOutlined />}
                          onClick={() => {
                            setDivNameForModal(divisionSearch);
                            setIsAddDivisionModalOpen(true);
                          }}
                        >
                          Add "{divisionSearch}"
                        </Button>
                      </div>
                    ) : null
                  }
                  options={filteredDivisions.map((o) => ({
                    value: o.id,
                    label: o.name,
                  }))}
                />
              </Form.Item>
              <Form.Item name="salaryCategoryId" label="Salary Category" style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Select category"
                  options={salaryCatOptions.map((o) => ({ value: o.id, label: o.name }))}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="departmentId"
                label="Department"
                rules={[{ required: true, message: "Please select a department" }]}
                style={{ marginBottom: 8 }}
              >
                <Select
                  placeholder="Search department"
                  loading={dropdownLoading || searchLoading}
                  showSearch
                  filterOption={false}
                  onSearch={handleDepartmentSearch}
                  notFoundContent={
                    searchLoading ? (
                      <Spin size="small" />
                    ) : departmentSearch.trim() ? (
                      <div style={{ padding: 8, textAlign: "center" }}>
                        <div style={{ marginBottom: 8, fontSize: 12, color: "#666" }}>
                          No department found
                        </div>
                        <Button
                          type="primary"
                          size="small"
                          icon={<PlusOutlined />}
                          onClick={() => {
                            setDeptNameForModal(departmentSearch);
                            setIsAddDepartmentModalOpen(true);
                          }}
                        >
                          Add "{departmentSearch}"
                        </Button>
                      </div>
                    ) : null
                  }
                  options={filteredDepartments.map((o) => ({
                    value: o.id,
                    label: o.name,
                  }))}
                />
              </Form.Item>
              <Form.Item
                name="designationId"
                label="Designation"
                rules={[{ required: true, message: "Please select a designation" }]}
                style={{ marginBottom: 8 }}
              >
                <Select
                  placeholder="Search designation"
                  loading={dropdownLoading || searchLoading}
                  showSearch
                  filterOption={false}
                  onSearch={handleDesignationSearch}
                  notFoundContent={
                    searchLoading ? (
                      <Spin size="small" />
                    ) : designationSearch.trim() ? (
                      <div style={{ padding: 8, textAlign: "center" }}>
                        <div style={{ marginBottom: 8, fontSize: 12, color: "#666" }}>
                          No designation found
                        </div>
                        <Button
                          type="primary"
                          size="small"
                          icon={<PlusOutlined />}
                          onClick={() => {
                            setDesgNameForModal(designationSearch);
                            setIsAddDesignationModalOpen(true);
                          }}
                        >
                          Add "{designationSearch}"
                        </Button>
                      </div>
                    ) : null
                  }
                  options={filteredDesignations.map((o) => ({
                    value: o.id,
                    label: o.name,
                  }))}
                />
              </Form.Item>
              <Form.Item name="branchId" label="Branch" style={{ marginBottom: 8 }}>
                <Select
                  showSearch
                  placeholder="Search branch"
                  filterOption={(i, o) =>
                    (o?.label as string)?.toLowerCase().includes(i.toLowerCase())
                  }
                  options={branchOptions.map((o) => ({ value: o.id, label: o.name }))}
                />
              </Form.Item>
              <Form.Item name="accommodationId" label="Accommodation" style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Select option"
                  options={accommodationOptions.map((o) => ({ value: o.id, label: o.name }))}
                />
              </Form.Item>
            </Col>
            <Col span={12} style={{ marginTop: 16 }}>
              <Form.Item
                name="weekOffDayId"
                label="Week off"
                style={{ marginBottom: 0 }}
              >
                <Select
                  placeholder="Select week-off pattern"
                  allowClear
                  options={weekOffOptions}
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Spin>

      {/* Add Division Modal */}
      <Modal
        title="Add Division"
        open={isAddDivisionModalOpen}
        onCancel={() => {
          setIsAddDivisionModalOpen(false);
          setDivNameForModal("");
        }}
        onOk={handleAddDivision}
        confirmLoading={addDivLoading}
        centered
        zIndex={1005}
        destroyOnHidden
      >
        <Form layout="vertical">
          <Form.Item label="Division Name">
            <Input
              value={divNameForModal}
              onChange={(e) => setDivNameForModal(e.target.value)}
              placeholder="Enter division name"
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Add Department Modal */}
      <Modal
        title="Add Department"
        open={isAddDepartmentModalOpen}
        onCancel={() => {
          setIsAddDepartmentModalOpen(false);
          setDeptNameForModal("");
        }}
        onOk={handleAddDepartment}
        confirmLoading={addDeptLoading}
        centered
        zIndex={1005}
        destroyOnHidden
      >
        <Form layout="vertical">
          <Form.Item label="Department Name">
            <Input
              value={deptNameForModal}
              onChange={(e) => setDeptNameForModal(e.target.value)}
              placeholder="Enter department name"
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Add Designation Modal */}
      <Modal
        title="Add Designation"
        open={isAddDesignationModalOpen}
        onCancel={() => {
          setIsAddDesignationModalOpen(false);
          setDesgNameForModal("");
        }}
        onOk={handleAddDesignation}
        confirmLoading={addDesgLoading}
        centered
        zIndex={1005}
        destroyOnHidden
      >
        <Form layout="vertical">
          <Form.Item label="Designation Name">
            <Input
              value={desgNameForModal}
              onChange={(e) => setDesgNameForModal(e.target.value)}
              placeholder="Enter designation name"
            />
          </Form.Item>
        </Form>
      </Modal>
    </Modal>
  );
}
