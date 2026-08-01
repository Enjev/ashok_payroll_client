import React, { useState, useMemo, useEffect } from "react";
import {
  Modal,
  Form,
  Row,
  Col,
  Input,
  InputNumber,
  Select,
  Checkbox,
  Spin,
  Button,
} from "antd";
import { PlusOutlined } from "@ant-design/icons";
import type { FormInstance } from "antd";
import toastService from "../../../../../utils/toastService";
import { superAdmin } from "../../../../../services/api.services";

interface FitnessModalProps {
  open: boolean;
  onCancel: () => void;
  onOk: () => void;
  saveLoading: boolean;
  dropdownLoading: boolean;
  form: FormInstance;
  bloodOptions: any[];
  handicapOptions: any[];
  onHandicapAdded?: (newHandicap: { id: number; name: string }) => void;
}

export function FitnessModal({
  open,
  onCancel,
  onOk,
  saveLoading,
  dropdownLoading,
  form,
  bloodOptions,
  handicapOptions,
  onHandicapAdded,
}: FitnessModalProps) {
  const [handicapSearch, setHandicapSearch] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [isAddHandicapModalOpen, setIsAddHandicapModalOpen] = useState(false);
  const [handicapNameForModal, setHandicapNameForModal] = useState("");
  const [addHandicapLoading, setAddHandicapLoading] = useState(false);

  const [initialHasHandicap, setInitialHasHandicap] = useState(false);
  useEffect(() => {
    if (open) {
      setInitialHasHandicap(!!form.getFieldValue("physicalChallenge"));
    }
  }, [open, form]);

  const filteredHandicapOptions = useMemo(() => {
    if (!handicapSearch.trim()) return handicapOptions;
    return handicapOptions.filter((h: any) => h.name.toLowerCase().includes(handicapSearch.toLowerCase()));
  }, [handicapOptions, handicapSearch]);

  const handleHandicapSearch = (searchTerm: string) => {
    setSearchLoading(true);
    setHandicapSearch(searchTerm);
    setTimeout(() => setSearchLoading(false), 300);
  };

  const handleAddHandicap = async () => {
    if (!handicapNameForModal.trim()) {
      toastService.error("Please enter a handicap category name");
      return;
    }
    setAddHandicapLoading(true);
    try {
      const response = await superAdmin.createCommonLookup({
        categoryCode: "HANDICAP",
        lookupValue: handicapNameForModal.trim(),
        isActive: true
      });
      if (response && response.status === "success") {
        toastService.success("Handicap category added successfully");
        const newHandicap = {
          id: response.data.lookupId ?? response.data.id,
          name: response.data.lookupValue ?? response.data.name ?? handicapNameForModal.trim()
        };
        if (onHandicapAdded) onHandicapAdded(newHandicap);
        setTimeout(() => form.setFieldsValue({ handicapCategory: newHandicap.id }), 100);
        setIsAddHandicapModalOpen(false);
        setHandicapSearch("");
        setHandicapNameForModal("");
      } else {
        toastService.error(response?.message || "Failed to add handicap category");
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to add handicap category");
    } finally {
      setAddHandicapLoading(false);
    }
  };
  return (
    <Modal
      title="Edit Fitness & Health"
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
        <Form form={form} layout="vertical" initialValues={{ physicalChallenge: false }}>
          <Row gutter={[24, 0]}>
            <Col span={12}>
              <Form.Item name="bloodGroupId" label="Blood Group">
                <Select
                  placeholder="Select group"
                  options={bloodOptions.map((o) => ({ value: o.id, label: o.name }))}
                />
              </Form.Item>
              <Form.Item name="height" label="Height (cm)">
                <InputNumber style={{ width: "100%" }} min={0} placeholder="Height in cm" />
              </Form.Item>
              <Form.Item name="weight" label="Weight (kg)">
                <InputNumber style={{ width: "100%" }} min={0} placeholder="Weight in kg" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="idMark1" label="Identification Mark 1">
                <Input placeholder="Enter mark 1" disabled />
              </Form.Item>
              <Form.Item name="idMark2" label="Identification Mark 2">
                <Input placeholder="Enter mark 2" disabled />
              </Form.Item>
              <div style={{ marginTop: 8, marginBottom: 16 }}>
                <Form.Item name="physicalChallenge" valuePropName="checked" noStyle>
                  <Checkbox disabled={initialHasHandicap}>Physically Challenged / Differently Abled</Checkbox>
                </Form.Item>
              </div>
              <Form.Item
                noStyle
                shouldUpdate={(prev, curr) => prev.physicalChallenge !== curr.physicalChallenge}
              >
                {({ getFieldValue }) =>
                  getFieldValue("physicalChallenge") && (
                    <Form.Item
                      name="handicapCategory"
                      label="Handicap Category"
                      rules={[{ required: true }]}
                    >
                      <Select
                        placeholder="Search category"
                        loading={dropdownLoading || searchLoading}
                        showSearch
                        disabled={initialHasHandicap}
                        filterOption={false}
                        onSearch={handleHandicapSearch}
                        notFoundContent={
                          searchLoading ? (
                            <Spin size="small" />
                          ) : handicapSearch.trim() ? (
                            <div style={{ padding: 8, textAlign: "center" }}>
                              <div style={{ marginBottom: 8, fontSize: 12, color: "#666" }}>
                                No handicap category found
                              </div>
                              <Button
                                type="primary"
                                size="small"
                                icon={<PlusOutlined />}
                                onClick={() => {
                                  setHandicapNameForModal(handicapSearch);
                                  setIsAddHandicapModalOpen(true);
                                }}
                              >
                                Add "{handicapSearch}"
                              </Button>
                            </div>
                          ) : null
                        }
                        options={filteredHandicapOptions.map((o) => ({
                          value: o.id,
                          label: o.name,
                        }))}
                      />
                    </Form.Item>
                  )
                }
              </Form.Item>
            </Col>
          </Row>
        </Form>

        {/* Add Handicap Modal */}
        <Modal
          title="Add Handicap Category"
          open={isAddHandicapModalOpen}
          onCancel={() => {
            setIsAddHandicapModalOpen(false);
            setHandicapNameForModal("");
          }}
          onOk={handleAddHandicap}
          confirmLoading={addHandicapLoading}
          centered
          zIndex={1005}
          destroyOnHidden
        >
          <Form layout="vertical">
            <Form.Item label="Handicap Category Name">
              <Input
                value={handicapNameForModal}
                onChange={(e) => setHandicapNameForModal(e.target.value)}
                placeholder="Enter handicap category name"
              />
            </Form.Item>
          </Form>
        </Modal>
      </Spin>
    </Modal>
  );
}
