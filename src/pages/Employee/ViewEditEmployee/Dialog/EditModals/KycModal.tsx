import { IMAGE_PDF_ACCEPT, MAX_IMAGE_DOC_MB, isAllowedImageOrPdf, isWithinMb } from "../../../../../utils/uploadPolicy";
import React, { useState, useMemo, useEffect } from "react";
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
  Upload,
} from "antd";
import { DeleteOutlined, PlusOutlined, ExclamationCircleOutlined, MinusCircleOutlined } from "@ant-design/icons";
import type { FormInstance } from "antd";
import toastService from "../../../../../utils/toastService";
import { superAdmin } from "../../../../../services/api.services";
import RefreshableImg from "../../../../../components/RefreshableImg";
import ViewFileButton from "../../../../../components/DocumentViewer/ViewFileButton";

interface KycModalProps {
  open: boolean;
  onCancel: () => void;
  onOk: () => void;
  saveLoading: boolean;
  dropdownLoading: boolean;
  form: FormInstance;
  kycOptions: any[];
  deleteConfirmIndex: number | null;
  setDeleteConfirmIndex: (idx: number | null) => void;
  onKycTypeAdded?: (newKyc: { id: number; name: string }) => void;
  onIdProofPhotosChange?: (photos: {
    [key: number]: {
      front: { file: File; preview: string } | null;
      back: { file: File; preview: string } | null;
    };
  }) => void;
}

export function KycModal({
  open,
  onCancel,
  onOk,
  saveLoading,
  dropdownLoading,
  form,
  kycOptions,
  deleteConfirmIndex,
  setDeleteConfirmIndex,
  onKycTypeAdded,
  onIdProofPhotosChange,
}: KycModalProps) {
  const [idProofPhotos, setIdProofPhotos] = useState<{
    [key: number]: {
      front: { file: File; preview: string; } | null;
      back: { file: File; preview: string; } | null;
    };
  }>({});

  const [kycSearch, setKycSearch] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [isAddKycModalOpen, setIsAddKycModalOpen] = useState(false);
  const [kycNameForModal, setKycNameForModal] = useState("");
  const [addKycLoading, setAddKycLoading] = useState(false);

  const filteredKycOptions = useMemo(() => {
    if (!kycSearch.trim()) return kycOptions;
    return kycOptions.filter((k: any) => k.name.toLowerCase().includes(kycSearch.toLowerCase()));
  }, [kycOptions, kycSearch]);

  useEffect(() => {
    if (open && !dropdownLoading) {
      // Small delay to ensure form is populated
      setTimeout(() => {
        const idProofs = form.getFieldValue("idProof") || [];
        const initialPhotos: any = {};
        idProofs.forEach((k: any, index: number) => {
          // documentPhoto = front image URL from prefill; documentPhotoBack = back image URL
          if (k.documentPhoto || k.documentPhotoBack) {
            initialPhotos[index] = {
              front: k.documentPhoto ? { file: null as any, preview: k.documentPhoto } : null,
              back: k.documentPhotoBack ? { file: null as any, preview: k.documentPhotoBack } : null,
            };
          }
        });
        setIdProofPhotos(initialPhotos);
        // Lift initial state to parent
        if (onIdProofPhotosChange) onIdProofPhotosChange(initialPhotos);
      }, 50);
    } else if (!open) {
      setIdProofPhotos({});
      if (onIdProofPhotosChange) onIdProofPhotosChange({});
    }
  }, [open, dropdownLoading, form]);

  const handleKycSearch = (searchTerm: string) => {
    setSearchLoading(true);
    setKycSearch(searchTerm);
    setTimeout(() => setSearchLoading(false), 300);
  };

  const handleAddKycType = async () => {
    if (!kycNameForModal.trim()) {
      toastService.error("Please enter a KYC type name");
      return;
    }
    setAddKycLoading(true);
    try {
      const response = await superAdmin.createCommonLookup({
        categoryCode: "KYC_TYPE",
        lookupValue: kycNameForModal.trim(),
        isActive: true
      });
      if (response && response.status === "success") {
        toastService.success("KYC type added successfully");
        const newKyc = {
          id: response.data.lookupId ?? response.data.id,
          name: response.data.lookupValue ?? response.data.name ?? kycNameForModal.trim()
        };
        if (onKycTypeAdded) onKycTypeAdded(newKyc);
        setIsAddKycModalOpen(false);
        setKycSearch("");
        setKycNameForModal("");
      } else {
        toastService.error(response?.message || "Failed to add KYC type");
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to add KYC type");
    } finally {
      setAddKycLoading(false);
    }
  };

  const handleIdProofPhotoUpload = (file: File, fieldIndex: number, side: 'front' | 'back') => {
    if (!isAllowedImageOrPdf(file)) {
      toastService.error('You can only upload JPG, JPEG, PNG, WEBP or PDF files!');
      return false;
    }
    if (!isWithinMb(file, MAX_IMAGE_DOC_MB)) {
      toastService.error(`File must be smaller than ${MAX_IMAGE_DOC_MB}MB!`);
      return false;
    }

    // Store file and create preview
    setIdProofPhotos(prev => {
      const next = {
        ...prev,
        [fieldIndex]: {
          ...prev[fieldIndex],
          [side]: { file, preview: '' }
        }
      };
      if (onIdProofPhotosChange) onIdProofPhotosChange(next);
      return next;
    });

    const reader = new FileReader();
    reader.onload = () => {
      setIdProofPhotos(prev => {
        const next = {
          ...prev,
          [fieldIndex]: {
            ...prev[fieldIndex],
            [side]: {
              file,
              preview: reader.result as string,
            }
          }
        };
        if (onIdProofPhotosChange) onIdProofPhotosChange(next);
        return next;
      });
    };
    reader.readAsDataURL(file);

    return false; // Prevent auto-upload
  };

  const handleIdProofPhotoChange = (info: any, fieldIndex: number, side: 'front' | 'back') => {
    if (info.file.status === 'removed') {
      setIdProofPhotos(prev => {
        const next = {
          ...prev,
          [fieldIndex]: {
            ...prev[fieldIndex],
            [side]: null
          }
        };
        if (onIdProofPhotosChange) onIdProofPhotosChange(next);
        return next;
      });
    }
  };

  const handleIdProofPhotoRemove = (fieldIndex: number, side: 'front' | 'back') => {
    setIdProofPhotos(prev => {
      const next = {
        ...prev,
        [fieldIndex]: {
          ...prev[fieldIndex],
          [side]: null
        }
      };
      if (onIdProofPhotosChange) onIdProofPhotosChange(next);
      return next;
    });
  };

  return (
    <Modal
      title="Edit ID Proof"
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
        <div id="modal-container-kyc">
          <Form form={form} layout="vertical">
            <Form.List name="idProof">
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
                      <Col span={24}>
                        <Form.Item
                          {...restField}
                          name={[name, "kycType"]}
                          label="KYC Type"
                          rules={[{ required: true }]}
                        >
                          <Select
                            showSearch
                            placeholder="Search document type"
                            loading={dropdownLoading || searchLoading}
                            filterOption={false}
                            onSearch={handleKycSearch}
                            notFoundContent={
                              searchLoading ? (
                                <Spin size="small" />
                              ) : kycSearch.trim() ? (
                                <div style={{ padding: 8, textAlign: "center" }}>
                                  <div style={{ marginBottom: 8, fontSize: 12, color: "#666" }}>
                                    No KYC type found
                                  </div>
                                  <Button
                                    type="primary"
                                    size="small"
                                    icon={<PlusOutlined />}
                                    onClick={() => {
                                      setKycNameForModal(kycSearch);
                                      setIsAddKycModalOpen(true);
                                    }}
                                  >
                                    Add "{kycSearch}"
                                  </Button>
                                </div>
                              ) : null
                            }
                            options={filteredKycOptions.map((o) => ({
                              value: o.id,
                              label: o.name,
                            }))}
                          />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item
                          {...restField}
                          name={[name, "nameOnKYC"]}
                          label="Name on Document"
                          rules={[{ required: true }]}
                        >
                          <Input placeholder="Enter name as per ID" />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item
                          noStyle
                          shouldUpdate={(prev, curr) => prev?.kycDetails?.[name]?.kycType !== curr?.kycDetails?.[name]?.kycType}
                        >
                          {({ getFieldValue }) => {
                            const typeId = getFieldValue(["kycDetails", name, "kycType"]);
                            // Match on stable lookupCode, not the free-text display label.
                            // Admin renaming "Driving Licence" in Master Data won't break this.
                            const lookupCode = kycOptions.find(o => o.id === typeId)?.lookupCode || kycOptions.find(o => o.id === typeId)?.code || "";
                            const typeName = kycOptions.find(o => o.id === typeId)?.name?.toLowerCase() || "";
                            const isRestricted =
                              lookupCode ? ["KYC_DL", "KYC_PASSPORT"].includes(lookupCode.toUpperCase())
                                         : typeName.includes("driving") || typeName.includes("passport"); // fallback
                            return (
                              <Form.Item
                                {...restField}
                                name={[name, "kycNo"]}
                                label="Document Number"
                                rules={[{ required: true }]}
                              >
                                <Input placeholder="Enter ID number" />
                              </Form.Item>
                            );
                          }}
                        </Form.Item>
                      </Col>
                      <Col span={24}>
                        <Form.Item
                          noStyle
                          shouldUpdate={(prev, curr) => prev?.kycDetails?.[name]?.kycType !== curr?.kycDetails?.[name]?.kycType}
                        >
                          {({ getFieldValue }) => {
                            const typeId = getFieldValue(["kycDetails", name, "kycType"]);
                            // Match on stable lookupCode, not the free-text display label
                            const lookupCode = kycOptions.find(o => o.id === typeId)?.lookupCode || kycOptions.find(o => o.id === typeId)?.code || "";
                            const typeName = kycOptions.find(o => o.id === typeId)?.name?.toLowerCase() || "";
                            const isRestricted =
                              lookupCode ? ["KYC_DL", "KYC_PASSPORT"].includes(lookupCode.toUpperCase())
                                         : typeName.includes("driving") || typeName.includes("passport"); // fallback
                            return (
                              <Form.Item {...restField} name={[name, "expiryDate"]} label="Expiry Date">
                                <DatePicker format="DD/MM/YYYY" style={{ width: "100%" }} placeholder="Select date" />
                              </Form.Item>
                            );
                          }}
                        </Form.Item>
                      </Col>

                      {/* Document Photo Uploads - Side by side */}
                      <Col span={12}>
                        <Form.Item {...restField} name={[name, "documentPhoto"]} label="Front Side (Optional)">
                          <Upload
                            name="documentPhoto"
                            listType="picture-card"
                            maxCount={1}
                            accept={IMAGE_PDF_ACCEPT}
                            beforeUpload={(file) => handleIdProofPhotoUpload(file, name, 'front')}
                            onChange={(info) => handleIdProofPhotoChange(info, name, 'front')}
                            onRemove={() => handleIdProofPhotoRemove(name, 'front')}
                            showUploadList={false}
                          >
                            {!idProofPhotos[name]?.front ? (
                              <div>
                                <PlusOutlined />
                                <div style={{ marginTop: 8 }}>Front</div>
                              </div>
                            ) : (
                              <div className="id-proof-photo-container">
                                <RefreshableImg
                                  src={idProofPhotos[name]?.front?.preview}
                                  alt="Front Side"
                                  className="id-proof-photo-preview"
                                />
                                <Button
                                  type="text"
                                  danger
                                  icon={<MinusCircleOutlined />}
                                  onClick={() => handleIdProofPhotoRemove(name, 'front')}
                                  className="id-proof-photo-remove-button"
                                />
                                <ViewFileButton
                                  file={idProofPhotos[name]?.front?.file}
                                  src={idProofPhotos[name]?.front?.preview}
                                  name={idProofPhotos[name]?.front?.file?.name || 'ID proof'}
                                  style={{ position: 'absolute', bottom: 4, right: 4, background: 'rgba(255,255,255,0.8)', borderRadius: '50%' }}
                                />
                              </div>
                            )}
                          </Upload>
                        </Form.Item>
                      </Col>

                      <Col span={12}>
                        <Form.Item {...restField} name={[name, "documentPhotoBack"]} label="Back Side (Optional)">
                          <Upload
                            name="documentPhotoBack"
                            listType="picture-card"
                            maxCount={1}
                            accept={IMAGE_PDF_ACCEPT}
                            beforeUpload={(file) => handleIdProofPhotoUpload(file, name, 'back')}
                            onChange={(info) => handleIdProofPhotoChange(info, name, 'back')}
                            onRemove={() => handleIdProofPhotoRemove(name, 'back')}
                            showUploadList={false}
                          >
                            {!idProofPhotos[name]?.back ? (
                              <div>
                                <PlusOutlined />
                                <div style={{ marginTop: 8 }}>Back</div>
                              </div>
                            ) : (
                              <div className="id-proof-photo-container">
                                <RefreshableImg
                                  src={idProofPhotos[name]?.back?.preview}
                                  alt="Back Side"
                                  className="id-proof-photo-preview"
                                />
                                <Button
                                  type="text"
                                  danger
                                  icon={<MinusCircleOutlined />}
                                  onClick={() => handleIdProofPhotoRemove(name, 'back')}
                                  className="id-proof-photo-remove-button"
                                />
                                <ViewFileButton
                                  file={idProofPhotos[name]?.back?.file}
                                  src={idProofPhotos[name]?.back?.preview}
                                  name={idProofPhotos[name]?.back?.file?.name || 'ID proof'}
                                  style={{ position: 'absolute', bottom: 4, right: 4, background: 'rgba(255,255,255,0.8)', borderRadius: '50%' }}
                                />
                              </div>
                            )}
                          </Upload>
                        </Form.Item>
                      </Col>

                      <Form.Item {...restField} name={[name, "kycId"]} hidden>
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
                  Add ID Proof Document
                </Button>

                {/* Confirm Delete Modal */}
                <Modal
                  open={deleteConfirmIndex !== null}
                  title={
                    <div className="bank-confirm-title">
                      <ExclamationCircleOutlined className="bank-confirm-icon" />
                      <span>Delete ID Proof</span>
                    </div>
                  }
                  className="bank-inline-confirm"
                  getContainer={() => document.getElementById("modal-container-kyc") || document.body}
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
                  <p>Are you sure you want to delete this ID proof document?</p>
                </Modal>
              </>
            )}
          </Form.List>
        </Form>
        </div>

        {/* Add KYC Type Modal */}
        <Modal
          title="Add KYC Type"
          open={isAddKycModalOpen}
          onCancel={() => {
            setIsAddKycModalOpen(false);
            setKycNameForModal("");
          }}
          onOk={handleAddKycType}
          confirmLoading={addKycLoading}
          centered
          zIndex={1005}
          destroyOnHidden
        >
          <Form layout="vertical">
            <Form.Item label="KYC Type Name">
              <Input
                value={kycNameForModal}
                onChange={(e) => setKycNameForModal(e.target.value)}
                placeholder="Enter KYC type name"
              />
            </Form.Item>
          </Form>
        </Modal>
      </Spin>
    </Modal>
  );
}
