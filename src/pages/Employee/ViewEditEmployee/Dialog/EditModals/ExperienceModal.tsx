import React, { useState, useMemo } from "react";
import {
  Modal,
  Form,
  Row,
  Col,
  Input,
  InputNumber,
  Select,
  Button,
  Spin,
} from "antd";
import { DeleteOutlined, PlusOutlined, ExclamationCircleOutlined } from "@ant-design/icons";
import type { FormInstance } from "antd";
import toastService from "../../../../../utils/toastService";
import { superAdmin } from "../../../../../services/api.services";

interface ExperienceModalProps {
  open: boolean;
  onCancel: () => void;
  onOk: () => void;
  saveLoading: boolean;
  dropdownLoading: boolean;
  form: FormInstance;
  desgOptions: any[];
  experienceCompanies: any[];
  skillOptions: any[];
  deleteConfirmIndex: number | null;
  setDeleteConfirmIndex: (idx: number | null) => void;
  onCompanyAdded?: (newCompany: { id: number; name: string }) => void;
}

export function ExperienceModal({
  open,
  onCancel,
  onOk,
  saveLoading,
  dropdownLoading,
  form,
  desgOptions,
  experienceCompanies,
  skillOptions,
  deleteConfirmIndex,
  setDeleteConfirmIndex,
  onCompanyAdded,
}: ExperienceModalProps) {
  const [companySearch, setCompanySearch] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [isAddCompanyModalOpen, setIsAddCompanyModalOpen] = useState(false);
  const [companyNameForModal, setCompanyNameForModal] = useState("");
  const [addCompanyLoading, setAddCompanyLoading] = useState(false);

  const filteredCompanies = useMemo(() => {
    if (!companySearch.trim()) return experienceCompanies;
    return experienceCompanies.filter((c: any) => c.name.toLowerCase().includes(companySearch.toLowerCase()));
  }, [experienceCompanies, companySearch]);

  const handleCompanySearch = (searchTerm: string) => {
    setSearchLoading(true);
    setCompanySearch(searchTerm);
    setTimeout(() => setSearchLoading(false), 300);
  };

  const handleAddCompany = async () => {
    if (!companyNameForModal.trim()) {
      toastService.error("Please enter a company name");
      return;
    }
    setAddCompanyLoading(true);
    try {
      const response = await superAdmin.createCommonLookup({
        categoryCode: "COMPANY",
        lookupValue: companyNameForModal.trim(),
        isActive: true
      });
      if (response && response.status === "success") {
        toastService.success("Company added successfully");
        const newCompany = {
          id: response.data.lookupId ?? response.data.id,
          name: response.data.lookupValue ?? response.data.name ?? companyNameForModal.trim()
        };
        if (onCompanyAdded) onCompanyAdded(newCompany);
        setIsAddCompanyModalOpen(false);
        setCompanySearch("");
        setCompanyNameForModal("");
      } else {
        toastService.error(response?.message || "Failed to add company");
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to add company");
    } finally {
      setAddCompanyLoading(false);
    }
  };
  return (
    <Modal
      title="Edit Experience"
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
        <div id="modal-container-exp">
          <Form form={form} layout="vertical">
            <Form.List name="experience">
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
                          name={[name, "designation"]}
                          label="Designation"
                          rules={[{ required: true }]}
                        >
                          <Select
                            showSearch
                            placeholder="Search designation"
                            filterOption={(i, o) =>
                              (o?.label as string)?.toLowerCase().includes(i.toLowerCase())
                            }
                            options={desgOptions.map((o) => ({ value: o.id, label: o.name }))}
                          />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item
                          {...restField}
                          name={[name, "company"]}
                          label="Previous Employer/Company"
                          rules={[]}
                        >
                          <Select
                            showSearch
                            placeholder="Search previous employer/company (optional)"
                            loading={dropdownLoading || searchLoading}
                            filterOption={false}
                            onSearch={handleCompanySearch}
                            allowClear
                            notFoundContent={
                              searchLoading ? (
                                <Spin size="small" />
                              ) : companySearch.trim() ? (
                                <div style={{ padding: 8, textAlign: "center" }}>
                                  <div style={{ marginBottom: 8, fontSize: 12, color: "#666" }}>
                                    No company found
                                  </div>
                                  <Button
                                    type="primary"
                                    size="small"
                                    icon={<PlusOutlined />}
                                    onClick={() => {
                                      setCompanyNameForModal(companySearch);
                                      setIsAddCompanyModalOpen(true);
                                    }}
                                  >
                                    Add "{companySearch}"
                                  </Button>
                                </div>
                              ) : null
                            }
                            options={filteredCompanies.map((o) => ({
                              value: o.id,
                              label: o.name,
                            }))}
                          />
                        </Form.Item>
                      </Col>
                      <Col span={24}>
                        <Form.Item {...restField} name={[name, "responsibility"]} label="Responsibilities">
                          <Input.TextArea rows={3} placeholder="Describe job responsibilities" />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item
                          {...restField}
                          name={[name, "period"]}
                          label="Period (Years)"
                          rules={[
                            { required: true, message: "Please enter period" },
                            {
                              pattern: /^[0-9]+(\.[0-9]{1,2})?$/,
                              message: "Enter valid period (e.g. 2.5 years)"
                            }
                          ]}
                        >
                          <Input placeholder="0.0" type="number" step="0.1" min="0" />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item {...restField} name={[name, "salary"]} label="Salary">
                          <InputNumber style={{ width: "100%" }} placeholder="e.g., 50000" min={0} />
                        </Form.Item>
                      </Col>
                      <Col span={24}>
                        <Form.Item {...restField} name={[name, "specialitySkill"]} label="Special Skills">
                          <Select
                            mode="tags"
                            placeholder="Select common skills (optional)"
                            style={{ width: "100%" }}
                            options={skillOptions.map((s) => ({ value: s.name, label: s.name }))}
                          />
                        </Form.Item>
                      </Col>
                      <Form.Item {...restField} name={[name, "experienceId"]} hidden>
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
                  Add Work Experience
                </Button>

                {/* Confirm Delete Modal */}
                <Modal
                  open={deleteConfirmIndex !== null}
                  title={
                    <div className="bank-confirm-title">
                      <ExclamationCircleOutlined className="bank-confirm-icon" />
                      <span>Delete Work Experience</span>
                    </div>
                  }
                  className="bank-inline-confirm"
                  getContainer={() => document.getElementById("modal-container-exp") || document.body}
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
                  <p>Are you sure you want to delete this experience detail?</p>
                </Modal>
              </>
            )}
          </Form.List>
        </Form>
        </div>

        {/* Add Company Modal */}
        <Modal
          title="Add Company"
          open={isAddCompanyModalOpen}
          onCancel={() => {
            setIsAddCompanyModalOpen(false);
            setCompanyNameForModal("");
          }}
          onOk={handleAddCompany}
          confirmLoading={addCompanyLoading}
          centered
          zIndex={1005}
          destroyOnHidden
        >
          <Form layout="vertical">
            <Form.Item label="Company Name">
              <Input
                value={companyNameForModal}
                onChange={(e) => setCompanyNameForModal(e.target.value)}
                placeholder="Enter company name"
              />
            </Form.Item>
          </Form>
        </Modal>
      </Spin>
    </Modal>
  );
}
