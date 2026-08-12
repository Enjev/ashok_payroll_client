import React, { useState, useMemo } from "react";
import {
  Modal,
  Form,
  Input,
  Row,
  Col,
  Select,
  DatePicker,
  Divider,
  Spin,
  Typography,
  Button,
} from "antd";
import { PlusOutlined } from "@ant-design/icons";
import type { FormInstance } from "antd";
import dayjs from "dayjs";
import toastService from "../../../../../utils/toastService";
import { superAdmin } from "../../../../../services/api.services";

const { Title } = Typography;

interface BasicInfoModalProps {
  open: boolean;
  onCancel: () => void;
  onOk: () => void;
  saveLoading: boolean;
  dropdownLoading: boolean;
  form: FormInstance;
  genderOptions: any[];
  maritalOptions: any[];
  nationOptions: any[];
  langOptions: any[];
  religionOptions: any[];
  recommendationOptions: any[];
  availableRoles: any[];
  handleDobKeyDown: (e: React.KeyboardEvent<HTMLElement>) => void;
  handleDobChange: (date: dayjs.Dayjs | null) => void;
  onLanguageAdded?: (newLanguage: { id: number; name: string }) => void;
}

export function BasicInfoModal({
  open,
  onCancel,
  onOk,
  saveLoading,
  dropdownLoading,
  form,
  genderOptions,
  maritalOptions,
  nationOptions,
  langOptions,
  religionOptions,
  recommendationOptions,
  availableRoles,
  handleDobKeyDown,
  handleDobChange,
  onLanguageAdded,
}: BasicInfoModalProps) {
  const [langSearch, setLangSearch] = useState("");
  const [isAddLangModalOpen, setIsAddLangModalOpen] = useState(false);
  const [addLangLoading, setAddLangLoading] = useState(false);
  const [langNameForModal, setLangNameForModal] = useState("");

  // Filtered languages by search term
  const filteredLanguages = useMemo(() => {
    if (!langSearch.trim()) return langOptions;
    return langOptions.filter((lang: any) => lang.name.toLowerCase().includes(langSearch.toLowerCase()));
  }, [langOptions, langSearch]);

  const handleAddLanguage = async () => {
    if (!langNameForModal.trim()) {
      toastService.error("Please enter a language name");
      return;
    }

    setAddLangLoading(true);
    try {
      const response = await superAdmin.createCommonLookup({
        categoryCode: "LANG",
        lookupValue: langNameForModal.trim()
      });


      if (response && response.status === "success") {
        toastService.success("Language added successfully");
        const newLanguage = {
          id: response.data.lookupId ?? response.data.id,
          name: response.data.lookupValue ?? response.data.name ?? langNameForModal.trim()
        };


        // Notify parent to add to langOptions FIRST
        if (onLanguageAdded) {
          onLanguageAdded(newLanguage);
        }

        // Then auto-populate the field after a small delay to ensure state is updated
        setTimeout(() => {
          form.setFieldsValue({ motherTongueId: newLanguage.id });
        }, 100);

        // Close modal and reset search so dropdown shows all languages including new one
        setIsAddLangModalOpen(false);
        setLangSearch("");
        setLangNameForModal("");
      } else {
        toastService.error(response?.message || "Failed to add language");
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to add language");
    } finally {
      setAddLangLoading(false);
    }
  };
  return (
    <Modal
      title="Edit Basic Information"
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
        <Form form={form} layout="vertical">
          <Row gutter={[24, 8]}>
            <Col span={24}>
              <Form.Item name="firstName" label="First Name" rules={[{ required: true }]} style={{ marginBottom: 0 }}>
                <Input placeholder="Enter first name" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="middleName" label="Middle Name" style={{ marginBottom: 0 }}>
                <Input placeholder="Enter middle name" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="lastName" label="Last Name" rules={[{ required: true }]} style={{ marginBottom: 0 }}>
                <Input placeholder="Enter last name" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item
                name="dob"
                label="Date of Birth"
                rules={[
                  { required: true, message: "Please Enter Date of Birth" },
                  {
                    validator: (_: any, value: any) => {
                      if (!value) return Promise.resolve();
                      if (value.isAfter(dayjs())) {
                        return Promise.reject(new Error("Please Enter valid age"));
                      }
                      const age = dayjs().diff(value, "year");
                      if (age < 15) {
                        return Promise.reject(new Error("Employee must be above 15 years of age"));
                      }
                      return Promise.resolve();
                    },
                  },
                ]}
                style={{ marginBottom: 0 }}
              >
                <DatePicker
                  style={{ width: "100%" }}
                  format="DD/MM/YYYY"
                  placeholder="DD/MM/YYYY"
                  placement="topLeft"
                  disabledDate={(current) =>
                    current && current > dayjs().subtract(15, "year").endOf("day")
                  }
                  onKeyDown={handleDobKeyDown}
                  onChange={handleDobChange}
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="genderId" label="Gender" rules={[{ required: true, message: "Please select a gender" }]} style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Select gender"
                  options={genderOptions.map((o) => ({ value: o.id, label: o.name }))}
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="maritalStatusId" label="Marital Status" style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Select status"
                  options={maritalOptions.map((o) => ({ value: o.id, label: o.name }))}
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="nationalityId" label="Nationality" style={{ marginBottom: 0 }}>
                <Select
                  showSearch
                  placeholder="Search nationality"
                  filterOption={(i, o) =>
                    (o?.label as string)?.toLowerCase().includes(i.toLowerCase())
                  }
                  options={nationOptions.map((o) => ({ value: o.id, label: o.name }))}
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="motherTongueId" label="Mother Tongue" style={{ marginBottom: 0 }}>
                <Select
                  showSearch
                  placeholder="Search language"
                  allowClear
                  filterOption={false}
                  onSearch={setLangSearch}
                  notFoundContent={
                    langSearch.trim() && filteredLanguages.length === 0 ? (
                      <div style={{ padding: 8, textAlign: 'center' }}>
                        <div style={{ marginBottom: 8 }}>No language found</div>
                        <Button
                          type="primary"
                          size="small"
                          icon={<PlusOutlined />}
                          onClick={() => {
                            setLangNameForModal(langSearch);
                            setIsAddLangModalOpen(true);
                          }}
                        >
                          Add "{langSearch}"
                        </Button>
                      </div>
                    ) : null
                  }
                  options={filteredLanguages.map((o) => ({ value: o.id, label: o.name }))}
                />
              </Form.Item>
            </Col>

          {/* Religion */}
          <Col xs={24} md={12}>
            <Form.Item name="religionId" label="Religion">
              <Select placeholder="Select religion" loading={dropdownLoading} allowClear showSearch optionFilterProp="children">
                {religionOptions.map((r: any) => (
                  <Select.Option key={r.id ?? r.lookupId ?? r.value} value={r.id ?? r.lookupId ?? r.value}>
                    {r.name ?? r.lookupValue ?? r.value ?? r.code}
                  </Select.Option>
                ))}
              </Select>
            </Form.Item>
          </Col>

          {/* Recommendation */}
          <Col xs={24} md={12}>
            <Form.Item name="recommendationId" label="Recommendation">
              <Select placeholder="Select recommendation" loading={dropdownLoading} allowClear showSearch optionFilterProp="children">
                {recommendationOptions?.map((r: any) => (
                  <Select.Option key={r.id} value={r.id}>
                    {r.name}
                  </Select.Option>
                ))}
              </Select>
            </Form.Item>
          </Col>

            <Col span={24} style={{ marginTop: 16 }}>
              <Divider orientation="left" style={{ margin: "0 0 16px" }}>
                Account &amp; Access
              </Divider>
              <Form.Item name="roleIds" label="Assign Role" style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Select a role"
                  allowClear
                  options={availableRoles.map((r) => ({
                    value: r.roleId,
                    label: r.roleCode,
                  }))}
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>

        {/* Add Language Modal */}
        <Modal
          title="Add New Language"
          open={isAddLangModalOpen}
          onOk={handleAddLanguage}
          onCancel={() => {
            setIsAddLangModalOpen(false);
            setLangNameForModal("");
          }}
          confirmLoading={addLangLoading}
          okText="Add Language"
          cancelText="Cancel"
          centered
          destroyOnHidden
          zIndex={1005}
        >
          <Form layout="vertical">
            <Form.Item label="Language Name" required>
              <Input
                placeholder="Enter language name"
                value={langNameForModal}
                onChange={(e) => setLangNameForModal(e.target.value)}
                onPressEnter={handleAddLanguage}
                autoFocus
              />
            </Form.Item>
          </Form>
        </Modal>
      </Spin>
    </Modal>
  );
}
