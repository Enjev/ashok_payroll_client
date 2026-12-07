import { IMAGE_PDF_ACCEPT } from "../../../../../utils/uploadPolicy";
import React, { useState, useEffect } from "react";
import {
  Modal,
  Form,
  Row,
  Col,
  Input,
  Select,
  Button,
  Switch,
  Spin,
  Upload,
} from "antd";
import {
  DeleteOutlined,
  PlusOutlined,
  ExclamationCircleOutlined,
} from "@ant-design/icons";
import type { FormInstance } from "antd";
import toastService from "../../../../../utils/toastService";
import RefreshableImg from "../../../../../components/RefreshableImg";
import { superAdmin } from "../../../../../services/api.services";
import { getErrorMessage } from '../../../../../utils/errorMessage';
import ViewFileButton from "../../../../../components/DocumentViewer/ViewFileButton";

interface BankModalProps {
  open: boolean;
  onCancel: () => void;
  onOk: () => void;
  saveLoading: boolean;
  dropdownLoading: boolean;
  form: FormInstance;
  uniqueBankNames: string[];
  branchesByBank: Record<string, any[]>;
  finRegistries: any[];
  selectedBankByField: Record<number, string>;
  refreshingSection: string | null;
  pendingBankSave: { empNo: string | number; bankAccounts: any[] } | null;
  primaryConfirm: { visible: boolean; index: number | null; checked: boolean };
  deleteConfirmIndex: number | null;
  setDeleteConfirmIndex: (idx: number | null) => void;
  setPendingBankSave: (val: { empNo: string | number; bankAccounts: any[] } | null) => void;
  setPrimaryConfirm: (val: { visible: boolean; index: number | null; checked: boolean }) => void;
  setSaveLoading: (val: boolean) => void;
  setEditingSection: (val: string | null) => void;
  setRefreshingSection: (val: string | null) => void;
  refetchEmployee: () => Promise<void>;
  handleBankNameSelect: (bankName: string, fieldIndex: number) => void;
  handleBranchSelect: (bankRegistryId: number, fieldIndex: number) => void;
  onPassbookPhotosChange?: (photos: { [key: number]: { file?: File; preview?: string } }) => void;
}

export function BankModal({
  open,
  onCancel,
  onOk,
  saveLoading,
  dropdownLoading,
  form,
  uniqueBankNames,
  branchesByBank,
  finRegistries,
  selectedBankByField,
  refreshingSection,
  pendingBankSave,
  primaryConfirm,
  deleteConfirmIndex,
  setDeleteConfirmIndex,
  setPendingBankSave,
  setPrimaryConfirm,
  setSaveLoading,
  setEditingSection,
  setRefreshingSection,
  refetchEmployee,
  handleBankNameSelect,
  handleBranchSelect,
  onPassbookPhotosChange,
}: BankModalProps) {
  // Inline Add Bank/Branch states
  const [bankSearch, setBankSearch] = useState("");
  const [branchSearch, setBranchSearch] = useState("");
  const [bankSearchForModal, setBankSearchForModal] = useState("");
  const [branchSearchForModal, setBranchSearchForModal] = useState("");
  const [branchIFSC, setBranchIFSC] = useState("");
  const [isAddBankModalOpen, setIsAddBankModalOpen] = useState(false);
  const [isAddBranchModalOpen, setIsAddBranchModalOpen] = useState(false);
  const [activeFieldIndexForBank, setActiveFieldIndexForBank] = useState<number | null>(null);
  const [addBankLoading, setAddBankLoading] = useState(false);
  const [addBranchLoading, setAddBranchLoading] = useState(false);
  
  const [passbookPhotos, setPassbookPhotos] = useState<{ [key: number]: { file?: File, preview?: string } }>({});

  useEffect(() => {
    if (open && !dropdownLoading) {
      setTimeout(() => {
        const bankAccounts = form.getFieldValue("bankAccount") || [];
        const initialPhotos: any = {};
        bankAccounts.forEach((b: any, index: number) => {
          if (b.passbookImage) {
            initialPhotos[index] = { preview: b.passbookImage };
          }
        });
        setPassbookPhotos(initialPhotos);
        if (onPassbookPhotosChange) onPassbookPhotosChange(initialPhotos);
      }, 50);
    } else if (!open) {
      setPassbookPhotos({});
      if (onPassbookPhotosChange) onPassbookPhotosChange({});
    }
  }, [open, dropdownLoading, form]);

  const handlePassbookPhotoUpload = (file: any, fieldIndex: number) => {
    const isJpgOrPngOrPdf =
      file.type === 'image/jpeg' || file.type === 'image/png' || file.type === 'application/pdf';
    if (!isJpgOrPngOrPdf) {
      toastService.error('You can only upload JPG/PNG file or PDF!');
      return false;
    }

    setPassbookPhotos(prev => {
      const next = { ...prev, [fieldIndex]: { file, preview: '' } };
      if (onPassbookPhotosChange) onPassbookPhotosChange(next);
      return next;
    });

    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => {
        setPassbookPhotos(prev => {
          const next = { ...prev, [fieldIndex]: { file, preview: reader.result as string } };
          if (onPassbookPhotosChange) onPassbookPhotosChange(next);
          return next;
        });
      };
      reader.readAsDataURL(file);
    }
    return false; // Prevent auto upload
  };

  // Handle adding a new bank
  const handleAddBank = async () => {
    if (!bankSearchForModal.trim()) {
      toastService.error("Please enter a bank name");
      return;
    }

    setAddBankLoading(true);
    try {


      const response = await (superAdmin as any).createFinRegistry({
        bankName: bankSearchForModal.trim(),
        ifscCode: ""
      });

      if (response && response.status === "success") {
        toastService.success("Bank added successfully");

        const newBankData = {
          id: response.data.bankId,
          name: bankSearchForModal.trim(),
          bankName: bankSearchForModal.trim()
        };

        // Update local data

        // Close modal and reset
        setIsAddBankModalOpen(false);
        setBankSearchForModal("");
      } else {
        toastService.error(response?.message || "Failed to add bank");
      }
    } catch (error: any) {
      console.error("Error adding bank:", error);
      toastService.error(getErrorMessage(error, "Failed to add bank"));
    } finally {
      setAddBankLoading(false);
    }
  };

  // Handle adding a new branch
  const handleAddBranch = async () => {
    if (!branchSearchForModal.trim()) {
      toastService.error("Please enter a branch name");
      return;
    }

    if (!branchIFSC.trim()) {
      toastService.error("Please enter IFSC code");
      return;
    }

    const ifscPattern = /^[A-Z]{4}0[A-Z0-9]{6}$/;
    if (branchIFSC.trim().length !== 11 || !ifscPattern.test(branchIFSC.trim().toUpperCase())) {
      toastService.error("IFSC code must be 11 characters: 4 letters + 0 + 6 alphanumeric");
      return;
    }

    if (activeFieldIndexForBank === null) {
      toastService.error("Please select a bank first");
      return;
    }

    setAddBranchLoading(true);
    try {
      const selectedBankName = selectedBankByField[activeFieldIndexForBank];
      const selectedBank = finRegistries.find(
        (b: any) => b.bankName === selectedBankName
      );

      if (!selectedBank) {
        toastService.error("Could not find selected bank");
        return;
      }



      const response = await (superAdmin as any).createFinRegistry({
        bankId: selectedBank.id,
        branchName: branchSearchForModal.trim(),
        ifscCode: branchIFSC.trim().toUpperCase()
      });

      if (response && response.status === "success") {
        toastService.success("Branch added successfully");

        const newBranchData = {
          id: response.data.branchId,
          bankId: selectedBank.id,
          branchName: branchSearchForModal.trim(),
          ifscCode: branchIFSC.trim().toUpperCase()
        };



        // Close modal and reset
        setIsAddBranchModalOpen(false);
        setBranchSearchForModal("");
        setBranchIFSC("");
      } else {
        toastService.error(response?.message || "Failed to add branch");
      }
    } catch (error: any) {
      console.error("Error adding branch:", error);
      let errorMessage = "Failed to add branch";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.response?.data?.errors) {
        errorMessage = Object.values(error.response.data.errors).join(", ");
      } else if (error.message) {
        errorMessage = error.message;
      }
      toastService.error(errorMessage);
    } finally {
      setAddBranchLoading(false);
    }
  };

  return (
    <Modal
      title="Edit Bank Accounts"
      open={open}
      onCancel={onCancel}
      onOk={onOk}
      confirmLoading={saveLoading}
      width={800}
      centered
      destroyOnHidden
      okText="Save Changes"
      zIndex={1001}
      styles={{ body: {
        padding: "24px",
        maxHeight: "calc(100vh - 200px)",
        overflowY: "auto",
      } }}
    >
      <Spin spinning={dropdownLoading} tip="Loading options...">
        <div id="modal-container-bank">
          <Form form={form} layout="vertical">
            <Form.List name="bankAccount">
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
                            name={[name, "bankName"]}
                            label="Bank Name"
                            rules={[{ required: true, message: "Please select a bank" }]}
                          >
                            <Select
                              placeholder="Select bank"
                              onChange={(value) => handleBankNameSelect(value as string, name)}
                              loading={refreshingSection === "bank"}
                              showSearch
                              optionFilterProp="children"
                              onSearch={setBankSearch}
                              notFoundContent={
                                bankSearch.trim() ? (
                                  <div style={{ padding: 8, textAlign: 'center' }}>
                                    <div style={{ marginBottom: 8 }}>No bank found</div>
                                    <Button
                                      type="primary"
                                      size="small"
                                      icon={<PlusOutlined />}
                                      onClick={() => {
                                        setActiveFieldIndexForBank(name);
                                        setBankSearchForModal(bankSearch);
                                        setIsAddBankModalOpen(true);
                                      }}
                                    >
                                      Add "{bankSearch}"
                                    </Button>
                                  </div>
                                ) : null
                              }
                            >
                              {uniqueBankNames.map((bankNm) => (
                                <Select.Option key={bankNm} value={bankNm}>
                                  {bankNm}
                                </Select.Option>
                              ))}
                            </Select>
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item
                            {...restField}
                            name={[name, "bankRegistryId"]}
                            label="IFSC Code / Branch"
                            rules={[{ required: true, message: "Please select IFSC / Branch" }]}
                          >
                            <Select
                              placeholder="Select IFSC / Branch"
                              onChange={(value) => handleBranchSelect(value as number, name)}
                              loading={refreshingSection === "bank"}
                              showSearch
                              optionFilterProp="children"
                              disabled={!selectedBankByField[name]}
                              onSearch={setBranchSearch}
                              notFoundContent={
                                selectedBankByField[name] && branchSearch.trim() ? (
                                  <div style={{ padding: 8, textAlign: 'center' }}>
                                    <div style={{ marginBottom: 8 }}>No branch found</div>
                                    <Button
                                      type="primary"
                                      size="small"
                                      icon={<PlusOutlined />}
                                      onClick={() => {
                                        setActiveFieldIndexForBank(name);
                                        setBranchSearchForModal(branchSearch);
                                        setIsAddBranchModalOpen(true);
                                      }}
                                    >
                                      Add "{branchSearch}"
                                    </Button>
                                  </div>
                                ) : null
                              }
                            >
                              {(branchesByBank[selectedBankByField[name]] || []).map((bankInfo) => (
                                <Select.Option key={bankInfo.id} value={bankInfo.id}>
                                  ({bankInfo.ifscCode}) {bankInfo.branchName}
                                </Select.Option>
                              ))}
                            </Select>
                          </Form.Item>
                        </Col>
                        <Form.Item {...restField} name={[name, "branchName"]} hidden>
                          <Input />
                        </Form.Item>
                        <Form.Item {...restField} name={[name, "ifscCode"]} hidden>
                          <Input />
                        </Form.Item>
                        <Col span={12}>
                          <Form.Item
                            {...restField}
                            name={[name, "nameInBank"]}
                            label="Name as per Bank"
                            rules={[{ required: true }]}
                          >
                            <Input placeholder="Name as per bank account" />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item
                            {...restField}
                            name={[name, "acNo"]}
                            label="Account Number"
                            rules={[
                              { required: true, message: "Account number is required" },
                              { pattern: /^[0-9]{9,18}$/, message: "Account number must be 9-18 digits" },
                            ]}
                          >
                            <Input placeholder="Enter account number" maxLength={18} />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item
                            {...restField}
                            name={[name, "status"]}
                            label="Account Status"
                            rules={[{ required: true }]}
                          >
                            <Select
                              placeholder="Select"
                              options={[
                                { value: "Operative", label: "Operative" },
                                { value: "In-operative", label: "In-operative" },
                              ]}
                            />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item {...restField} name={[name, "passbookPhoto"]} label="Passbook / Cheque Image">
                            <Upload
                              name="passbookPhoto"
                              showUploadList={false}
                              beforeUpload={(file) => handlePassbookPhotoUpload(file, name)}
                              accept={IMAGE_PDF_ACCEPT}
                              disabled={saveLoading}
                            >
                              <div
                                style={{ 
                                  width: '100%', 
                                  minHeight: '38px', 
                                  border: '1px dashed #d9d9d9', 
                                  borderRadius: '6px', 
                                  padding: '4px 11px', 
                                  display: 'flex', 
                                  alignItems: 'center', 
                                  cursor: 'pointer',
                                  background: '#fafafa',
                                  transition: 'border-color 0.3s'
                                }}
                                onMouseOver={(e) => e.currentTarget.style.borderColor = '#1890ff'}
                                onMouseOut={(e) => e.currentTarget.style.borderColor = '#d9d9d9'}
                              >
                                {!passbookPhotos[name] ? (
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#1890ff', width: '100%', justifyContent: 'center' }}>
                                    <PlusOutlined />
                                    <span>Upload Image</span>
                                  </div>
                                ) : (
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                                    <div style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '13px' }}>
                                      {passbookPhotos[name]?.file?.name || 'Uploaded Passbook'}
                                    </div>
                                    {passbookPhotos[name]?.preview && (
                                      <RefreshableImg
                                        src={passbookPhotos[name]?.preview}
                                        alt="Passbook"
                                        style={{ width: '24px', height: '24px', objectFit: 'contain', marginLeft: '8px', borderRadius: '4px' }}
                                      />
                                    )}
                                    <ViewFileButton
                                      file={passbookPhotos[name]?.file}
                                      src={passbookPhotos[name]?.preview}
                                      name={passbookPhotos[name]?.file?.name || 'Passbook'}
                                    />
                                  </div>
                                )}
                              </div>
                            </Upload>
                            {passbookPhotos[name] && (
                              <Button
                                type="primary"
                                danger
                                shape="circle"
                                icon={<DeleteOutlined />}
                                size="small"
                                className="compact-photo-remove-btn"
                                style={{ position: 'absolute', top: '-10px', right: '-10px' }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPassbookPhotos(prev => {
                                    const next = { ...prev };
                                    delete next[name];
                                    if (onPassbookPhotosChange) onPassbookPhotosChange(next);
                                    return next;
                                  });
                                }}
                              />
                            )}
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item
                            {...restField}
                            name={[name, "isPrimary"]}
                            valuePropName="checked"
                            label="Primary Account"
                          >
                            <Switch
                              onChange={(checked) => {
                                const previousValue = !checked;
                                form.setFieldValue(["bankAccount", name, "isPrimary"], previousValue);
                                const accounts = form.getFieldValue("bankAccount") || [];
                                const currentStatus = accounts[name]?.status;
                                if (checked && currentStatus === "In-operative") {
                                  toastService.warning("Only operative accounts can be set as primary account");
                                  return;
                                }
                                setPrimaryConfirm({ visible: true, index: name, checked });
                              }}
                            />
                          </Form.Item>
                        </Col>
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
                    Add New Bank Account
                  </Button>

                  {/* Confirm: proceed without primary account */}
                  <Modal
                    open={!!pendingBankSave}
                    title={
                      <div className="bank-confirm-title">
                        <ExclamationCircleOutlined className="bank-confirm-icon" />
                        <span>No Primary Account Set</span>
                      </div>
                    }
                    className="bank-inline-confirm"
                    getContainer={() => document.getElementById("modal-container") || document.body}
                    onCancel={() => setPendingBankSave(null)}
                    onOk={async () => {
                      if (!pendingBankSave) return;
                      const { empNo, bankAccounts } = pendingBankSave;
                      try {
                        setSaveLoading(true);
                        const bankDetails = bankAccounts.map((b: any) => ({
                          branchId: b.bankRegistryId,
                          bankName: b.bankName,
                          branchName: b.branchName,
                          ifscCode: b.ifscCode,
                          nameInBank: b.nameInBank,
                          acNo: b.acNo,
                          status: b.status,
                          accountType: b.accountType || "SALARY",
                          isPrimary: b.isPrimary || false,
                        }));
                        setRefreshingSection("bank");
                        await superAdmin.updateEmployeeBank(String(empNo), bankDetails);
                        toastService.success("Changes saved successfully");
                        setEditingSection(null);
                        await refetchEmployee();
                        setRefreshingSection(null);
                      } catch (err: any) {
                        if (err?.errorFields) {
                          toastService.error("Please fill all required fields");
                        } else {
                          toastService.error(err?.message || err?.data?.message || "Failed to save changes");
                        }
                      } finally {
                        setSaveLoading(false);
                        setPendingBankSave(null);
                      }
                    }}
                    okText="Proceed Anyway"
                    cancelText="Go Back"
                    centered
                    destroyOnHidden
                    mask={false}
                    maskClosable={false}
                    width={480}
                  >
                    <p>
                      Are you sure you want to proceed without setting a primary bank account? A primary
                      account is recommended for salary and other payments.
                    </p>
                  </Modal>

                  {/* Confirm: toggle primary account */}
                  <Modal
                    open={primaryConfirm.visible}
                    title={
                      <div className="bank-confirm-title">
                        <ExclamationCircleOutlined className="bank-confirm-icon" />
                        <span>
                          {primaryConfirm.checked ? "Set Primary Account" : "Remove Primary Account"}
                        </span>
                      </div>
                    }
                    className="bank-inline-confirm"
                    getContainer={() => document.getElementById("modal-container") || document.body}
                    onCancel={() => setPrimaryConfirm({ visible: false, index: null, checked: false })}
                    onOk={() => {
                      if (primaryConfirm.index == null) return;
                      const accounts = form.getFieldValue("bankAccount") || [];
                      if (primaryConfirm.checked) {
                        accounts.forEach((_: any, idx: number) => {
                          form.setFieldValue(["bankAccount", idx, "isPrimary"], false);
                        });
                      }
                      form.setFieldValue(
                        ["bankAccount", primaryConfirm.index, "isPrimary"],
                        primaryConfirm.checked
                      );
                      setPrimaryConfirm({ visible: false, index: null, checked: false });
                    }}
                    okText="Confirm"
                    cancelText="Cancel"
                    centered
                    destroyOnHidden
                    mask={false}
                    maskClosable={false}
                    width={420}
                  >
                    <p>
                      {primaryConfirm.checked
                        ? "Confirm set this account as primary account for all feature process"
                        : "Are you sure?"}
                    </p>
                  </Modal>

                  {/* Confirm: delete bank account row */}
                  <Modal
                    open={deleteConfirmIndex !== null}
                    title={
                      <div className="bank-confirm-title">
                        <ExclamationCircleOutlined className="bank-confirm-icon" />
                        <span>Delete Bank Account</span>
                      </div>
                    }
                    className="bank-inline-confirm"
                    getContainer={() => document.getElementById("modal-container") || document.body}
                    onCancel={() => setDeleteConfirmIndex(null)}
                    onOk={() => {
                      if (deleteConfirmIndex === null) return;
                      const idx = deleteConfirmIndex;
                      setDeleteConfirmIndex(null);
                      remove(idx as any);
                    }}
                    okText="Delete"
                    cancelText="Cancel"
                    centered
                    destroyOnHidden
                    mask={false}
                    maskClosable={false}
                    width={420}
                  >
                    <p>Are you sure you want to delete this bank account?</p>
                  </Modal>
                </>
              )}
            </Form.List>

            {/* Add Bank Modal */}
            <Modal
              title="Add New Bank"
              open={isAddBankModalOpen}
              onOk={handleAddBank}
              onCancel={() => {
                setIsAddBankModalOpen(false);
                setBankSearchForModal("");
                setActiveFieldIndexForBank(null);
              }}
              confirmLoading={addBankLoading}
              okText="Add Bank"
              cancelText="Cancel"
              zIndex={1005}
              centered
              destroyOnHidden
              afterOpenChange={(open) => {
                if (open) {
                  setTimeout(() => {
                    const input = document.querySelector('.add-bank-modal-input input');
                    if (input instanceof HTMLInputElement) {
                      input.focus();
                      input.select();
                    }
                  }, 0);
                }
              }}
            >
              <Form layout="vertical">
                <Form.Item label="Bank Name" required>
                  <Input
                    className="add-bank-modal-input"
                    placeholder="Enter bank name"
                    value={bankSearchForModal}
                    onChange={(e) => setBankSearchForModal(e.target.value)}
                    onPressEnter={handleAddBank}
                    autoFocus
                  />
                </Form.Item>
              </Form>
            </Modal>

            {/* Add Branch Modal */}
            <Modal
              title="Add New Branch"
              open={isAddBranchModalOpen}
              onOk={handleAddBranch}
              onCancel={() => {
                setIsAddBranchModalOpen(false);
                setBranchSearchForModal("");
                setBranchIFSC("");
                setActiveFieldIndexForBank(null);
              }}
              confirmLoading={addBranchLoading}
              okText="Add Branch"
              cancelText="Cancel"
              zIndex={1005}
              centered
              destroyOnHidden
              afterOpenChange={(open) => {
                if (open) {
                  setTimeout(() => {
                    const input = document.querySelector('.add-branch-name-input input');
                    if (input instanceof HTMLInputElement) {
                      input.focus();
                      input.select();
                    }
                  }, 0);
                }
              }}
            >
              <Form layout="vertical">
                <Form.Item label="Branch Name" required>
                  <Input
                    className="add-branch-name-input"
                    placeholder="Enter branch name"
                    value={branchSearchForModal}
                    onChange={(e) => setBranchSearchForModal(e.target.value)}
                    autoFocus
                  />
                </Form.Item>
                <Form.Item label="IFSC Code" required>
                  <Input
                    placeholder="e.g., AXAB0000001"
                    value={branchIFSC}
                    onChange={(e) => setBranchIFSC(e.target.value.toUpperCase())}
                    maxLength={11}
                    onPressEnter={handleAddBranch}
                  />
                  <small style={{ color: '#999' }}>Format: 4 letters + 0 + 6 alphanumeric (11 chars total)</small>
                </Form.Item>
              </Form>
            </Modal>
          </Form>
        </div>
      </Spin>
    </Modal>
  );
}
