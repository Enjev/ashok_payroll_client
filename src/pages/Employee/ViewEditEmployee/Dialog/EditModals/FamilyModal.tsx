import { IMAGE_ACCEPT } from "../../../../../utils/uploadPolicy";
import React, { useState, useMemo } from "react";
import {
  Modal,
  Form,
  Row,
  Col,
  Input,
  InputNumber,
  Select,
  DatePicker,
  Checkbox,
  Switch,
  Button,
  Spin,
  Upload,
  Typography
} from "antd";
import { DeleteOutlined, PlusOutlined, ExclamationCircleOutlined, UserOutlined } from "@ant-design/icons";
import type { FormInstance } from "antd";
import dayjs from "dayjs";
import toastService from "../../../../../utils/toastService";
import { superAdmin } from "../../../../../services/api.services";
import RefreshableImg from "../../../../../components/RefreshableImg";
import ViewFileButton from "../../../../../components/DocumentViewer/ViewFileButton";

const { Text } = Typography;

interface FamilyModalProps {
  open: boolean;
  onCancel: () => void;
  onOk: () => void;
  saveLoading: boolean;
  dropdownLoading: boolean;
  form: FormInstance;
  relationOptions: any[];
  handleGenericDobKeyDown: (
    e: React.KeyboardEvent<HTMLElement>,
    form: any,
    fieldName: string | (string | number)[],
    minAge?: number
  ) => void;
  handleGenericDobChange: (
    date: dayjs.Dayjs | null,
    form: any,
    fieldName: string | (string | number)[],
    minAge?: number
  ) => void;
  deleteConfirmIndex: number | null;
  setDeleteConfirmIndex: (idx: number | null) => void;
  onRelationshipAdded?: (newRelation: { id: number; name: string }) => void;
  familyPhoto?: any;
  setFamilyPhoto?: (val: any) => void;
  photoUploading?: boolean;
}

export function FamilyModal({
  open,
  onCancel,
  onOk,
  saveLoading,
  dropdownLoading,
  form,
  relationOptions,
  handleGenericDobKeyDown,
  handleGenericDobChange,
  deleteConfirmIndex,
  setDeleteConfirmIndex,
  onRelationshipAdded,
  familyPhoto,
  setFamilyPhoto,
  photoUploading,
}: FamilyModalProps) {
  const [relationshipSearch, setRelationshipSearch] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [isAddRelationshipModalOpen, setIsAddRelationshipModalOpen] = useState(false);
  const [relationshipNameForModal, setRelationshipNameForModal] = useState("");
  const [addRelationshipLoading, setAddRelationshipLoading] = useState(false);

  const handleFamilyPhotoUpload = (file: File) => {
    if (!file.type.startsWith('image/')) {
      toastService.error('You can only upload image files!');
      return false;
    }
    const isLt5M = file.size / 1024 / 1024 < 5;
    if (!isLt5M) {
      toastService.error('Image must be smaller than 5MB!');
      return false;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      if (setFamilyPhoto) {
        setFamilyPhoto({ kind: 'new', file, preview: e.target?.result as string });
        
        // Auto-add an empty family member form if list is empty
        const currentData = form.getFieldValue("familyData") || [];
        if (currentData.length === 0) {
          form.setFieldsValue({
            familyData: [{}]
          });
        }
      }
    };
    reader.readAsDataURL(file);
    return false;
  };

  const filteredRelationOptions = useMemo(() => {
    if (!relationshipSearch.trim()) return relationOptions;
    return relationOptions.filter((r: any) => r.name.toLowerCase().includes(relationshipSearch.toLowerCase()));
  }, [relationOptions, relationshipSearch]);

  const handleRelationshipSearch = (searchTerm: string) => {
    setSearchLoading(true);
    setRelationshipSearch(searchTerm);
    setTimeout(() => setSearchLoading(false), 300);
  };

  const handleAddRelationship = async () => {
    if (!relationshipNameForModal.trim()) {
      toastService.error("Please enter a relationship type name");
      return;
    }
    setAddRelationshipLoading(true);
    try {
      const response = await superAdmin.createCommonLookup({
        categoryCode: "FAMILY_RELATION",
        lookupValue: relationshipNameForModal.trim(),
        isActive: true
      });
      if (response && response.status === "success") {
        toastService.success("Relationship type added successfully");
        const newRelationship = {
          id: response.data.lookupId ?? response.data.id,
          name: response.data.lookupValue ?? response.data.name ?? relationshipNameForModal.trim()
        };
        if (onRelationshipAdded) onRelationshipAdded(newRelationship);
        setIsAddRelationshipModalOpen(false);
        setRelationshipSearch("");
        setRelationshipNameForModal("");
      } else {
        toastService.error(response?.message || "Failed to add relationship type");
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to add relationship type");
    } finally {
      setAddRelationshipLoading(false);
    }
  };
  return (
    <Modal
      title="Edit Family"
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
        <div id="modal-container-family">
          <Form form={form} layout="vertical">
            <div style={{ marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '16px' }}>
              <Text strong style={{ fontSize: '15px' }}>
                Family Photo (Single photo for entire family)
              </Text>
              <div className="compact-photo-upload" style={{ width: '80px', height: '80px', margin: '0', position: 'relative' }}>
                <Upload
                  name="familyPhoto"
                  showUploadList={false}
                  beforeUpload={handleFamilyPhotoUpload}
                  accept={IMAGE_ACCEPT}
                  disabled={photoUploading}
                >
                  <div 
                    className="compact-upload-placeholder upload-placeholder-clickable" 
                    style={{ width: '80px', height: '80px' }}
                  >
                    {!familyPhoto ? (
                      <div className="compact-upload-content" style={{ gap: '4px' }}>
                        <UserOutlined className="compact-upload-icon" style={{ fontSize: '20px', marginBottom: 0 }} />
                        <div className="compact-upload-text" style={{ fontSize: '10px' }}>Upload</div>
                      </div>
                    ) : (
                      <RefreshableImg
                        src={familyPhoto.preview}
                        alt="Family"
                        className="compact-upload-image"
                        style={{ width: '80px', height: '80px', objectFit: 'cover' }}
                      />
                    )}
                  </div>
                </Upload>
                {familyPhoto && (
                  <ViewFileButton
                    file={(familyPhoto as any).file}
                    src={(familyPhoto as any).preview}
                    name="Family photo"
                    style={{ position: 'absolute', bottom: -6, right: -6, zIndex: 10, background: 'rgba(255,255,255,0.9)', borderRadius: '50%' }}
                  />
                )}
                {familyPhoto && (
                  <Button
                    type="primary"
                    danger
                    shape="circle"
                    icon={<DeleteOutlined />}
                    size="small"
                    className="compact-photo-remove-btn"
                    style={{ position: 'absolute', top: '-10px', right: '-10px', zIndex: 10 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (setFamilyPhoto) setFamilyPhoto(null);
                    }}
                  />
                )}
              </div>
            </div>
            
            <div style={{ marginBottom: '16px' }}>
              <Text strong style={{ fontSize: '16px' }}>Family Members</Text>
            </div>

            <Form.List name="familyData">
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
                      <Row gutter={16}>
                        <Col span={12}>
                          <Form.Item
                            {...restField}
                            name={[name, "relationName"]}
                            label="Family Member Name"
                            rules={[{ required: true }]}
                          >
                            <Input placeholder="Enter family member name" />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item
                            {...restField}
                            name={[name, "relationType"]}
                            label="Relationship Type"
                            rules={[{ required: true }]}
                          >
                            <Select
                              showSearch
                              placeholder="Search relationship"
                              loading={dropdownLoading || searchLoading}
                              filterOption={false}
                              onSearch={handleRelationshipSearch}
                              notFoundContent={
                                searchLoading ? (
                                  <Spin size="small" />
                                ) : relationshipSearch.trim() ? (
                                  <div style={{ padding: 8, textAlign: "center" }}>
                                    <div style={{ marginBottom: 8, fontSize: 12, color: "#666" }}>
                                      No relationship type found
                                    </div>
                                    <Button
                                      type="primary"
                                      size="small"
                                      icon={<PlusOutlined />}
                                      onClick={() => {
                                        setRelationshipNameForModal(relationshipSearch);
                                        setIsAddRelationshipModalOpen(true);
                                      }}
                                    >
                                      Add "{relationshipSearch}"
                                    </Button>
                                  </div>
                                ) : null
                              }
                              options={filteredRelationOptions.map((o) => ({
                                value: o.id,
                                label: o.name,
                              }))}
                            />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item
                            noStyle
                            shouldUpdate={(prev, curr) =>
                              prev.familyData?.[name]?.relationType !==
                              curr.familyData?.[name]?.relationType
                            }
                          >
                            {({ getFieldValue }) => {
                              const minAge = 18;

                              return (
                                <Form.Item
                                  {...restField}
                                  name={[name, "dateOfBirth"]}
                                  label="Date of Birth"
                                  rules={[
                                    {
                                      validator: (_: any, value: any) => {
                                        if (!value) return Promise.resolve();
                                        if (value.isAfter(dayjs())) {
                                          return Promise.reject(
                                            new Error("Please enter a valid age")
                                          );
                                        }
                                        const age = dayjs().diff(value, "year");
                                        if (age < 18) {
                                          return Promise.reject(
                                            new Error("Family member must be above 18 years of age")
                                          );
                                        }
                                        return Promise.resolve();
                                      },
                                    },
                                  ]}
                                >
                                  <DatePicker
                                    format="DD/MM/YYYY"
                                    style={{ width: "100%" }}
                                    placeholder="DD/MM/YYYY"
                                    disabledDate={(current) =>
                                      current && current > dayjs().subtract(18, "year").endOf("day")
                                    }
                                    onKeyDown={(e) =>
                                      handleGenericDobKeyDown(
                                        e,
                                        form,
                                        ["familyData", name, "dateOfBirth"],
                                        minAge
                                      )
                                    }
                                    onChange={(date) =>
                                      handleGenericDobChange(
                                        date,
                                        form,
                                        ["familyData", name, "dateOfBirth"],
                                        minAge
                                      )
                                    }
                                  />
                                </Form.Item>
                              );
                            }}
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item {...restField} name={[name, "mobileNo"]} label="Mobile No">
                            <Input placeholder="Enter mobile number" />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item {...restField} name={[name, "occupation"]} label="Occupation">
                            <Input placeholder="Enter occupation" />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item {...restField} name={[name, "uhIdNo"]} label="UH ID No">
                            <Input placeholder="Enter UH ID number" />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item {...restField} name={[name, "heirshipStatus"]} label="Heir Status" valuePropName="checked">
                            <Switch />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item {...restField} name={[name, "heirshipPercent"]} label="Heirship %">
                            <InputNumber style={{ width: "100%" }} placeholder="e.g., 25" min={0} max={100} />
                          </Form.Item>
                        </Col>
                      </Row>
                      <Form.Item {...restField} name={[name, "familyId"]} hidden>
                        <Input />
                      </Form.Item>
                  </div>
                ))}
                <Button
                  type="dashed"
                  onClick={() => add()}
                  block
                  icon={<PlusOutlined />}
                  style={{ height: 45 }}
                >
                  Add Family Member
                </Button>

                {/* Confirm Delete Modal */}
                <Modal
                  open={deleteConfirmIndex !== null}
                  title={
                    <div className="bank-confirm-title">
                      <ExclamationCircleOutlined className="bank-confirm-icon" />
                      <span>Delete Family Member</span>
                    </div>
                  }
                  className="bank-inline-confirm"
                  getContainer={() => document.getElementById("modal-container-family") || document.body}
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
                  <p>Are you sure you want to delete this family member?</p>
                </Modal>

                {/* Add Relationship Type Modal */}
                <Modal
                  title="Add Relationship Type"
                  open={isAddRelationshipModalOpen}
                  onCancel={() => {
                    setIsAddRelationshipModalOpen(false);
                    setRelationshipNameForModal("");
                  }}
                  onOk={handleAddRelationship}
                  confirmLoading={addRelationshipLoading}
                  centered
                  zIndex={1005}
                  destroyOnHidden
                >
                  <Form layout="vertical">
                    <Form.Item label="Relationship Type Name">
                      <Input
                        value={relationshipNameForModal}
                        onChange={(e) => setRelationshipNameForModal(e.target.value)}
                        placeholder="Enter relationship type name"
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
