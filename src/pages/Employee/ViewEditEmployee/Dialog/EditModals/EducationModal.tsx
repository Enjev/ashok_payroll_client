import React, { useState, useMemo } from "react";
import {
  Modal,
  Form,
  Row,
  Col,
  Input,
  Select,
  DatePicker,
  Button,
  Spin,
} from "antd";
import { DeleteOutlined, PlusOutlined, ExclamationCircleOutlined } from "@ant-design/icons";
import type { FormInstance } from "antd";
import toastService from "../../../../../utils/toastService";
import { superAdmin } from "../../../../../services/api.services";

interface EducationModalProps {
  open: boolean;
  onCancel: () => void;
  onOk: () => void;
  saveLoading: boolean;
  dropdownLoading: boolean;
  form: FormInstance;
  qualificationOptions: any[];
  eduInstitutions: any[];
  eduUniversities: any[];
  eduDeptOptions: any[];
  deleteConfirmIndex: number | null;
  setDeleteConfirmIndex: (idx: number | null) => void;
  onFetchInstitutionsByUniversity?: (universityId: number) => Promise<any[]>;
  onUniversityAdded?: (newUniversity: { id: number; name: string }) => void;
  onInstitutionAdded?: (newInstitution: { id: number; name: string; parentId: number }) => void;
}

export function EducationModal({
  open,
  onCancel,
  onOk,
  saveLoading,
  dropdownLoading,
  form,
  qualificationOptions,
  eduInstitutions,
  eduUniversities,
  eduDeptOptions,
  deleteConfirmIndex,
  setDeleteConfirmIndex,
  onFetchInstitutionsByUniversity,
  onUniversityAdded,
  onInstitutionAdded,
}: EducationModalProps) {
  const [universitySearch, setUniversitySearch] = useState("");
  const [institutionSearch, setInstitutionSearch] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [filteredInstitutionsByUniversity, setFilteredInstitutionsByUniversity] = useState<any[]>([]);

  // University creation states
  const [isAddUniversityModalOpen, setIsAddUniversityModalOpen] = useState(false);
  const [universityNameForModal, setUniversityNameForModal] = useState("");
  const [addUniversityLoading, setAddUniversityLoading] = useState(false);

  // Institution creation states
  const [isAddInstitutionModalOpen, setIsAddInstitutionModalOpen] = useState(false);
  const [institutionNameForModal, setInstitutionNameForModal] = useState("");
  const [addInstitutionLoading, setAddInstitutionLoading] = useState(false);
  const [selectedUniversityForInstitution, setSelectedUniversityForInstitution] = useState<number | null>(null);

  const handleUniversitySearch = (searchTerm: string) => {
    setSearchLoading(true);
    setUniversitySearch(searchTerm);
    setTimeout(() => setSearchLoading(false), 300);
  };

  const handleInstitutionSearch = (searchTerm: string) => {
    setSearchLoading(true);
    setInstitutionSearch(searchTerm);
    setTimeout(() => setSearchLoading(false), 300);
  };

  const handleUniversityChange = async (universityId: number | null) => {
    // Reset institution when university changes
    const currentValues = form.getFieldsValue();
    const education = [...(currentValues.education || [])];
    
    // Fetch institutions for this university if callback provided
    if (universityId && onFetchInstitutionsByUniversity) {
      try {
        setSearchLoading(true);
        const fetchedInstitutions = await onFetchInstitutionsByUniversity(universityId);
        setFilteredInstitutionsByUniversity(fetchedInstitutions || []);
      } catch (error) {
        console.error('Error fetching institutions:', error);
        setFilteredInstitutionsByUniversity([]);
      } finally {
        setSearchLoading(false);
      }
    } else {
      // Fallback: filter from existing data
      setFilteredInstitutionsByUniversity(
        universityId ? eduInstitutions.filter((inst) => inst.parentId === universityId) : []
      );
    }
    
    // Reset institution field value for all education entries
    education.forEach((edu: any) => {
      edu.institution = undefined;
    });
    form.setFieldValue('education', education);
  };

  // Filtered universities by search term
  const filteredUniversities = useMemo(() => {
    if (!universitySearch.trim()) return eduUniversities;
    return eduUniversities.filter((univ: any) => univ.name.toLowerCase().includes(universitySearch.toLowerCase()));
  }, [eduUniversities, universitySearch]);

  // Filtered institutions by university and search term
  const getFilteredInstitutions = (universityId: number | null) => {
    // Use fetched/filtered institutions if available
    let filtered = filteredInstitutionsByUniversity.length > 0 ? filteredInstitutionsByUniversity : 
                   (universityId ? eduInstitutions.filter((inst) => inst.parentId === universityId) : []);
    
    if (institutionSearch.trim()) {
      filtered = filtered.filter((inst: any) => inst.name.toLowerCase().includes(institutionSearch.toLowerCase()));
    }
    return filtered;
  };

  const handleAddUniversity = async () => {
    if (!universityNameForModal.trim()) {
      toastService.error("Please enter a university name");
      return;
    }
    setAddUniversityLoading(true);
    try {
      const response = await superAdmin.createCommonLookup({
        categoryCode: "UNIVERSITY",
        lookupValue: universityNameForModal.trim(),
        isActive: true
      });
      if (response && response.status === "success") {
        toastService.success("University added successfully");
        const newUniversity = {
          id: response.data.lookupId ?? response.data.id,
          name: response.data.lookupValue ?? response.data.name ?? universityNameForModal.trim()
        };
        if (onUniversityAdded) onUniversityAdded(newUniversity);
        setIsAddUniversityModalOpen(false);
        setUniversitySearch("");
        setUniversityNameForModal("");
      } else {
        toastService.error(response?.message || "Failed to add university");
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to add university");
    } finally {
      setAddUniversityLoading(false);
    }
  };

  const handleAddInstitution = async () => {
    if (!institutionNameForModal.trim()) {
      toastService.error("Please enter an institution name");
      return;
    }
    if (!selectedUniversityForInstitution) {
      toastService.error("Please select a university first");
      return;
    }
    setAddInstitutionLoading(true);
    try {
      const response = await superAdmin.createCommonLookup({
        categoryCode: "INSTITUTION",
        lookupValue: institutionNameForModal.trim(),
        isActive: true
      });
      if (response && response.status === "success") {
        toastService.success("Institution added successfully");
        const newInstitution = {
          id: response.data.lookupId ?? response.data.id,
          name: response.data.lookupValue ?? response.data.name ?? institutionNameForModal.trim(),
          parentId: selectedUniversityForInstitution
        };
        if (onInstitutionAdded) onInstitutionAdded(newInstitution);
        // Also add to filtered institutions for immediate use
        setFilteredInstitutionsByUniversity(prev => [...prev, newInstitution]);
        setIsAddInstitutionModalOpen(false);
        setInstitutionSearch("");
        setInstitutionNameForModal("");
      } else {
        toastService.error(response?.message || "Failed to add institution");
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to add institution");
    } finally {
      setAddInstitutionLoading(false);
    }
  };
  return (
    <Modal
      title="Edit Education"
      open={open}
      onCancel={onCancel}
      onOk={onOk}
      confirmLoading={saveLoading}
      width={800}
      centered
      destroyOnHidden
      okText="Save Changes"
      styles={{ body: {
        padding: "24px",
        maxHeight: "calc(100vh - 200px)",
        overflowY: "auto",
      } }}
    >
      <Spin spinning={dropdownLoading} tip="Loading options...">
        <div id="modal-container-edu">
          <Form form={form} layout="vertical">
            <Form.List name="education">
              {(fields, { add, remove }) => (
                <>
                  {fields.map(({ key, name, ...restField }) => (
                    <div key={key} className="premium-list-item">
                      <Button
                        type="text"
                        danger
                        className="item-delete-btn"
                        icon={<DeleteOutlined />}
                        onClick={() => setDeleteConfirmIndex(name)}
                      />
                      <Row gutter={[24, 8]}>
                      <Col span={12}>
                        <Form.Item
                          {...restField}
                          name={[name, "qualification"]}
                          label="Qualification"
                          rules={[{ required: true }]}
                        >
                          <Select
                            showSearch
                            placeholder="Search qualification"
                            filterOption={(i, o) =>
                              (o?.label as string)?.toLowerCase().includes(i.toLowerCase())
                            }
                            options={qualificationOptions.map((o) => ({ value: o.id, label: o.name }))}
                          />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item
                          {...restField}
                          name={[name, "universityBoard"]}
                          label="University / Board"
                          rules={[{ required: true }]}
                        >
                          <Select
                            showSearch
                            placeholder="Search university"
                            loading={dropdownLoading || searchLoading}
                            filterOption={false}
                            onSearch={handleUniversitySearch}
                            notFoundContent={
                              searchLoading ? (
                                <Spin size="small" />
                              ) : universitySearch.trim() ? (
                                <div style={{ padding: 8, textAlign: "center" }}>
                                  <div style={{ marginBottom: 8, fontSize: 12, color: "#666" }}>
                                    No university found
                                  </div>
                                  <Button
                                    type="primary"
                                    size="small"
                                    icon={<PlusOutlined />}
                                    onClick={() => {
                                      setUniversityNameForModal(universitySearch);
                                      setIsAddUniversityModalOpen(true);
                                    }}
                                  >
                                    Add "{universitySearch}"
                                  </Button>
                                </div>
                              ) : null
                            }
                            options={filteredUniversities.map((o) => ({ value: o.id, label: o.name }))}
                            onChange={(universityId) => {
                              handleUniversityChange(universityId);
                            }}
                          />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item
                          noStyle
                          shouldUpdate={(prevValues, currentValues) => {
                            const prevEdu = prevValues.education?.[name];
                            const currEdu = currentValues.education?.[name];
                            return prevEdu?.universityBoard !== currEdu?.universityBoard;
                          }}
                        >
                          {({ getFieldValue }) => {
                            const universityId = getFieldValue(['education', name, 'universityBoard']);
                            const filteredInstitutionsList = getFilteredInstitutions(universityId);

                            return (
                              <Form.Item
                                {...restField}
                                name={[name, "institution"]}
                                label="Institution"
                                rules={[{ required: true }]}
                              >
                                <Select
                                  showSearch
                                  placeholder={universityId ? "Search institution" : "Select University first"}
                                  allowClear
                                  disabled={!universityId}
                                  loading={dropdownLoading || searchLoading}
                                  filterOption={false}
                                  onSearch={handleInstitutionSearch}
                                  notFoundContent={
                                    searchLoading ? (
                                      <Spin size="small" />
                                    ) : institutionSearch.trim() && universityId ? (
                                      <div style={{ padding: 8, textAlign: "center" }}>
                                        <div style={{ marginBottom: 8, fontSize: 12, color: "#666" }}>
                                          No institution found
                                        </div>
                                        <Button
                                          type="primary"
                                          size="small"
                                          icon={<PlusOutlined />}
                                          onClick={() => {
                                            setInstitutionNameForModal(institutionSearch);
                                            setSelectedUniversityForInstitution(universityId);
                                            setIsAddInstitutionModalOpen(true);
                                          }}
                                        >
                                          Add "{institutionSearch}"
                                        </Button>
                                      </div>
                                    ) : null
                                  }
                                  options={filteredInstitutionsList.map((o) => ({ value: o.id, label: o.name }))}
                                />
                              </Form.Item>
                            );
                          }}
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item {...restField} name={[name, "department"]} label="Department">
                          <Select
                            showSearch
                            placeholder="Search department"
                            filterOption={(i, o) =>
                              (o?.label as string)?.toLowerCase().includes(i.toLowerCase())
                            }
                            options={eduDeptOptions.map((o) => ({ value: o.id, label: o.name }))}
                          />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item {...restField} name={[name, "score"]} label="Rank/Score (CGPA/%)">
                          <Input placeholder="e.g. 8.5 or 85%" />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item {...restField} name={[name, "yearOfPass"]} label="Year of Passing">
                          <DatePicker picker="year" style={{ width: "100%" }} placeholder="Select year" />
                        </Form.Item>
                      </Col>
                      <Form.Item {...restField} name={[name, "educationId"]} hidden>
                        <Input />
                      </Form.Item>
                    </Row>
                  </div>
                ))}
                <Button
                  type="dashed"
                  onClick={() => add()}
                  block
                  icon={<PlusOutlined />}
                  style={{ height: 45 }}
                >
                  Add Education Detail
                </Button>

                {/* Confirm Delete Modal */}
                <Modal
                  open={deleteConfirmIndex !== null}
                  title={
                    <div className="bank-confirm-title">
                      <ExclamationCircleOutlined className="bank-confirm-icon" />
                      <span>Delete Education Detail</span>
                    </div>
                  }
                  className="bank-inline-confirm"
                  getContainer={() => document.getElementById("modal-container-edu") || document.body}
                  onCancel={() => setDeleteConfirmIndex(null)}
                  onOk={() => {
                    if (deleteConfirmIndex === null) return;
                    remove(deleteConfirmIndex);
                    setDeleteConfirmIndex(null);
                  }}
                  okText="Delete"
                  cancelText="Cancel"
                  centered
                  destroyOnHidden
                  mask={false}
                  maskClosable={false}
                  width={420}
                >
                  <p>Are you sure you want to delete this education detail?</p>
                </Modal>

                {/* Add University Modal */}
                <Modal
                  title="Add University / Board"
                  open={isAddUniversityModalOpen}
                  onCancel={() => {
                    setIsAddUniversityModalOpen(false);
                    setUniversityNameForModal("");
                  }}
                  onOk={handleAddUniversity}
                  confirmLoading={addUniversityLoading}
                  centered
                  zIndex={1005}
                  destroyOnHidden
                >
                  <Form layout="vertical">
                    <Form.Item label="University / Board Name">
                      <Input
                        value={universityNameForModal}
                        onChange={(e) => setUniversityNameForModal(e.target.value)}
                        placeholder="Enter university or board name"
                      />
                    </Form.Item>
                  </Form>
                </Modal>

                {/* Add Institution Modal */}
                <Modal
                  title="Add Institution"
                  open={isAddInstitutionModalOpen}
                  onCancel={() => {
                    setIsAddInstitutionModalOpen(false);
                    setInstitutionNameForModal("");
                  }}
                  onOk={handleAddInstitution}
                  confirmLoading={addInstitutionLoading}
                  centered
                  zIndex={1005}
                  destroyOnHidden
                >
                  <Form layout="vertical">
                    <Form.Item label="Institution Name">
                      <Input
                        value={institutionNameForModal}
                        onChange={(e) => setInstitutionNameForModal(e.target.value)}
                        placeholder="Enter institution name"
                      />
                    </Form.Item>
                  </Form>
                </Modal>
              </>
            )}
          </Form.List>
        </Form>
        </div>
      </Spin>
    </Modal>
  );
}
