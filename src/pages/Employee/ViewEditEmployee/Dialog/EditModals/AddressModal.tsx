import React from "react";
import {
  Modal,
  Form,
  Row,
  Col,
  Input,
  Select,
  Checkbox,
  Divider,
  Spin,
  Button,
} from "antd";
import { PlusOutlined } from "@ant-design/icons";
import type { FormInstance } from "antd";
import { superAdmin } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";

// ─── AddressEditForm Sub-component ──────────────────────────────────────────

const AddressEditForm = ({ form, geoCountries }: any) => {
  // ── Current address geo state ──
  const [currentStates, setCurrentStates] = React.useState<any[]>([]);
  const [currentDistricts, setCurrentDistricts] = React.useState<any[]>([]);
  const [currentStatesLoading, setCurrentStatesLoading] = React.useState(false);
  const [currentDistrictsLoading, setCurrentDistrictsLoading] = React.useState(false);

  // ── Permanent address geo state ──
  const [permStates, setPermStates] = React.useState<any[]>([]);
  const [permDistricts, setPermDistricts] = React.useState<any[]>([]);
  const [permStatesLoading, setPermStatesLoading] = React.useState(false);
  const [permDistrictsLoading, setPermDistrictsLoading] = React.useState(false);

  // ── Geo Tree (Country/State/District) Inline Creation States ──
  const [geoCountrySearch, setGeoCountrySearch] = React.useState("");
  const [geoStateSearch, setGeoStateSearch] = React.useState("");
  const [geoDistrictSearch, setGeoDistrictSearch] = React.useState("");
  const [geoPermanentCountrySearch, setGeoPermanentCountrySearch] = React.useState("");
  const [geoPermanentStateSearch, setGeoPermanentStateSearch] = React.useState("");
  const [geoPermanentDistrictSearch, setGeoPermanentDistrictSearch] = React.useState("");
  
  const [isAddCountryModalOpen, setIsAddCountryModalOpen] = React.useState(false);
  const [isAddStateModalOpen, setIsAddStateModalOpen] = React.useState(false);
  const [isAddDistrictModalOpen, setIsAddDistrictModalOpen] = React.useState(false);
  
  const [countrySearchForModal, setCountrySearchForModal] = React.useState("");
  const [stateSearchForModal, setStateSearchForModal] = React.useState("");
  const [districtSearchForModal, setDistrictSearchForModal] = React.useState("");
  
  const [selectedCountryIdForState, setSelectedCountryIdForState] = React.useState<number | null>(null);
  const [selectedStateIdForDistrict, setSelectedStateIdForDistrict] = React.useState<number | null>(null);
  const [addressTypeForCountry, setAddressTypeForCountry] = React.useState<'current' | 'permanent'>('current');
  
  const [addCountryLoading, setAddCountryLoading] = React.useState(false);
  const [addStateLoading, setAddStateLoading] = React.useState(false);
  const [addDistrictLoading, setAddDistrictLoading] = React.useState(false);

  const nation = Form.useWatch("nation", form);
  const contactState = Form.useWatch("contactState", form);
  const permanentNation = Form.useWatch("permanentNation", form);
  const permanentState = Form.useWatch("permanentState", form);
  const permanentSameAsCurrent = Form.useWatch("permanentSameAsCurrent", form);

  const mapGeoNodes = (res: any): any[] => {
    const raw = res?.data ?? res?.result ?? res ?? [];
    const arr = Array.isArray(raw) ? raw : Array.isArray(raw?.content) ? raw.content : [];
    return arr.map((n: any) => ({
      id: Number(n.geoId ?? n.id),
      name: n.nodeName ?? n.name,
      parentId: n.parentGeoId ?? n.parentId ?? null,
    }));
  };

  // Fetch states when current country changes or is pre-filled
  React.useEffect(() => {
    if (!nation) { setCurrentStates([]); setCurrentDistricts([]); return; }
    setCurrentStatesLoading(true);
    superAdmin.getGeoTree("STATE", Number(nation))
      .then((res) => setCurrentStates(mapGeoNodes(res)))
      .catch(() => setCurrentStates([]))
      .finally(() => setCurrentStatesLoading(false));
  }, [nation]);

  // Fetch districts when current state changes or is pre-filled
  React.useEffect(() => {
    if (!contactState) { setCurrentDistricts([]); return; }
    setCurrentDistrictsLoading(true);
    superAdmin.getGeoTree("DISTRICT", Number(contactState))
      .then((res) => setCurrentDistricts(mapGeoNodes(res)))
      .catch(() => setCurrentDistricts([]))
      .finally(() => setCurrentDistrictsLoading(false));
  }, [contactState]);

  // Fetch states when permanent country changes or is pre-filled
  React.useEffect(() => {
    if (!permanentNation) { setPermStates([]); setPermDistricts([]); return; }
    setPermStatesLoading(true);
    superAdmin.getGeoTree("STATE", Number(permanentNation))
      .then((res) => setPermStates(mapGeoNodes(res)))
      .catch(() => setPermStates([]))
      .finally(() => setPermStatesLoading(false));
  }, [permanentNation]);

  // Fetch districts when permanent state changes or is pre-filled
  React.useEffect(() => {
    if (!permanentState) { setPermDistricts([]); return; }
    setPermDistrictsLoading(true);
    superAdmin.getGeoTree("DISTRICT", Number(permanentState))
      .then((res) => setPermDistricts(mapGeoNodes(res)))
      .catch(() => setPermDistricts([]))
      .finally(() => setPermDistrictsLoading(false));
  }, [permanentState]);

  // Handle adding a new country
  const handleAddCountry = async () => {
    if (!countrySearchForModal.trim()) {
      toastService.error("Please enter a country name");
      return;
    }

    setAddCountryLoading(true);
    try {
      const response = await (superAdmin as any).createGeoNode({
        parentGeoId: null,
        nodeName: countrySearchForModal.trim(),
        nodeType: "COUNTRY"
      });

      if (response && response.status === "success") {
        toastService.success("Country added successfully");
        const newCountry = {
          id: response.data.geoId,
          name: countrySearchForModal.trim(),
          parentId: null
        };

        // Auto-populate the field
        const fieldName = addressTypeForCountry === 'current' ? 'nation' : 'permanentNation';
        form.setFieldValue(fieldName, newCountry.id);

        setIsAddCountryModalOpen(false);
        setCountrySearchForModal("");
        setAddressTypeForCountry('current');
      } else {
        toastService.error(response?.message || "Failed to add country");
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to add country");
    } finally {
      setAddCountryLoading(false);
    }
  };

  // Handle adding a new state
  const handleAddState = async () => {
    if (!stateSearchForModal.trim()) {
      toastService.error("Please enter a state name");
      return;
    }

    if (selectedCountryIdForState === null) {
      toastService.error("Please select a country first");
      return;
    }

    setAddStateLoading(true);
    try {
      const response = await (superAdmin as any).createGeoNode({
        parentGeoId: selectedCountryIdForState,
        nodeName: stateSearchForModal.trim(),
        nodeType: "STATE"
      });

      if (response && response.status === "success") {
        toastService.success("State added successfully");
        const newState = {
          id: response.data.geoId,
          name: stateSearchForModal.trim(),
          parentId: selectedCountryIdForState
        };

        setCurrentStates(prev => [...prev, newState]);

        // Auto-populate the field
        form.setFieldValue('contactState', newState.id);

        setIsAddStateModalOpen(false);
        setStateSearchForModal("");
        setSelectedCountryIdForState(null);
      } else {
        toastService.error(response?.message || "Failed to add state");
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to add state");
    } finally {
      setAddStateLoading(false);
    }
  };

  // Handle adding a new district
  const handleAddDistrict = async () => {
    if (!districtSearchForModal.trim()) {
      toastService.error("Please enter a district name");
      return;
    }

    if (selectedStateIdForDistrict === null) {
      toastService.error("Please select a state first");
      return;
    }

    setAddDistrictLoading(true);
    try {
      const response = await (superAdmin as any).createGeoNode({
        parentGeoId: selectedStateIdForDistrict,
        nodeName: districtSearchForModal.trim(),
        nodeType: "DISTRICT"
      });

      if (response && response.status === "success") {
        toastService.success("District added successfully");
        const newDistrict = {
          id: response.data.geoId,
          name: districtSearchForModal.trim(),
          parentId: selectedStateIdForDistrict
        };

        setCurrentDistricts(prev => [...prev, newDistrict]);

        // Auto-populate the field
        form.setFieldValue('district', newDistrict.id);

        setIsAddDistrictModalOpen(false);
        setDistrictSearchForModal("");
        setSelectedStateIdForDistrict(null);
      } else {
        toastService.error(response?.message || "Failed to add district");
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to add district");
    } finally {
      setAddDistrictLoading(false);
    }
  };

  return (
    <Form form={form} layout="vertical">
      <Form.Item name="address" label="Street Name / House No" rules={[{ required: true }]}>
        <Input.TextArea rows={2} placeholder="Enter current address" />
      </Form.Item>
      <Row gutter={[24, 0]}>
        <Col span={6}>
          <Form.Item name="townPostal" label="Town/Postal">
            <Input placeholder="Pincode" />
          </Form.Item>
        </Col>
        <Col span={6}>
          <Form.Item name="nation" label="Country" rules={[{ required: true, message: "Country is required" }]}>
            <Select
              showSearch
              placeholder="Select country"
              filterOption={(i, o) => (o?.label as string)?.toLowerCase().includes(i.toLowerCase())}
              onChange={() => form.resetFields(["contactState", "district"])}
              onSearch={setGeoCountrySearch}
              options={geoCountries.map((o: any) => ({ value: o.id, label: o.name }))}
              getPopupContainer={() => document.getElementById("address-modal-container") || document.body}
              notFoundContent={
                geoCountrySearch.trim() ? (
                  <div style={{ padding: 8, textAlign: 'center' }}>
                    <div style={{ marginBottom: 8 }}>No country found</div>
                    <Button
                      type="primary"
                      size="small"
                      icon={<PlusOutlined />}
                      onClick={() => {
                        setAddressTypeForCountry('current');
                        setCountrySearchForModal(geoCountrySearch);
                        setIsAddCountryModalOpen(true);
                      }}
                    >
                      Add "{geoCountrySearch}"
                    </Button>
                  </div>
                ) : null
              }
            />
          </Form.Item>
        </Col>
        <Col span={6}>
          <Form.Item name="contactState" label="State" rules={[{ required: true, message: "State is required" }]}>
            <Select
              showSearch
              placeholder={nation ? "Select state" : "Select Country first"}
              disabled={!nation}
              loading={currentStatesLoading}
              filterOption={(i, o) => (o?.label as string)?.toLowerCase().includes(i.toLowerCase())}
              onChange={() => form.resetFields(["district"])}
              onSearch={setGeoStateSearch}
              options={currentStates.map((o: any) => ({ value: o.id, label: o.name }))}
              getPopupContainer={() => document.getElementById("address-modal-container") || document.body}
              placement="topLeft"
              notFoundContent={
                nation && geoStateSearch.trim() ? (
                  <div style={{ padding: 8, textAlign: 'center' }}>
                    <div style={{ marginBottom: 8 }}>No state found</div>
                    <Button
                      type="primary"
                      size="small"
                      icon={<PlusOutlined />}
                      onClick={() => {
                        setSelectedCountryIdForState(Number(nation));
                        setStateSearchForModal(geoStateSearch);
                        setIsAddStateModalOpen(true);
                      }}
                    >
                      Add "{geoStateSearch}"
                    </Button>
                  </div>
                ) : null
              }
            />
          </Form.Item>
        </Col>
        <Col span={6}>
          <Form.Item name="district" label="District" rules={[{ required: true, message: "District is required" }]}>
            <Select
              showSearch
              placeholder={contactState ? "Select district" : "Select State first"}
              disabled={!contactState}
              loading={currentDistrictsLoading}
              filterOption={(i, o) => (o?.label as string)?.toLowerCase().includes(i.toLowerCase())}
              onSearch={setGeoDistrictSearch}
              options={currentDistricts.map((o: any) => ({ value: o.id, label: o.name }))}
              getPopupContainer={() => document.getElementById("address-modal-container") || document.body}
              placement="topLeft"
              notFoundContent={
                contactState && geoDistrictSearch.trim() ? (
                  <div style={{ padding: 8, textAlign: 'center' }}>
                    <div style={{ marginBottom: 8 }}>No district found</div>
                    <Button
                      type="primary"
                      size="small"
                      icon={<PlusOutlined />}
                      onClick={() => {
                        setSelectedStateIdForDistrict(Number(contactState));
                        setDistrictSearchForModal(geoDistrictSearch);
                        setIsAddDistrictModalOpen(true);
                      }}
                    >
                      Add "{geoDistrictSearch}"
                    </Button>
                  </div>
                ) : null
              }
            />
          </Form.Item>
        </Col>
      </Row>

      <Form.Item name="permanentSameAsCurrent" valuePropName="checked" style={{ margin: "16px 0" }}>
        <Checkbox>Permanent Address is same as Current</Checkbox>
      </Form.Item>

      {!permanentSameAsCurrent && (
        <div style={{ marginTop: 24 }}>
          <Divider />
          <Form.Item name="permanentAddress" label="Street Name / House No" rules={[{ required: true }]}>
            <Input.TextArea rows={2} placeholder="Enter permanent address" />
          </Form.Item>
          <Row gutter={[24, 0]}>
            <Col span={6}>
              <Form.Item name="permanentTownPostal" label="Town/Postal">
                <Input placeholder="Pincode" />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="permanentNation" label="Country" rules={[{ required: true, message: "Country is required" }]}>
                <Select
                  showSearch
                  placeholder="Select country"
                  filterOption={(i, o) => (o?.label as string)?.toLowerCase().includes(i.toLowerCase())}
                  onChange={() => form.resetFields(["permanentState", "permanentDistrict"])}
                  onSearch={setGeoPermanentCountrySearch}
                  options={geoCountries.map((o: any) => ({ value: o.id, label: o.name }))}
                  getPopupContainer={() => document.getElementById("address-modal-container") || document.body}
                  notFoundContent={
                    geoPermanentCountrySearch.trim() ? (
                      <div style={{ padding: 8, textAlign: 'center' }}>
                        <div style={{ marginBottom: 8 }}>No country found</div>
                        <Button
                          type="primary"
                          size="small"
                          icon={<PlusOutlined />}
                          onClick={() => {
                            setAddressTypeForCountry('permanent');
                            setCountrySearchForModal(geoPermanentCountrySearch);
                            setIsAddCountryModalOpen(true);
                          }}
                        >
                          Add "{geoPermanentCountrySearch}"
                        </Button>
                      </div>
                    ) : null
                  }
                />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="permanentState" label="State" rules={[{ required: true, message: "State is required" }]}>
                <Select
                  showSearch
                  placeholder={permanentNation ? "Select state" : "Select Country first"}
                  disabled={!permanentNation}
                  loading={permStatesLoading}
                  filterOption={(i, o) => (o?.label as string)?.toLowerCase().includes(i.toLowerCase())}
                  onChange={() => form.resetFields(["permanentDistrict"])}
                  onSearch={setGeoPermanentStateSearch}
                  options={permStates.map((o: any) => ({ value: o.id, label: o.name }))}
                  getPopupContainer={() => document.getElementById("address-modal-container") || document.body}
                  placement="topLeft"
                  notFoundContent={
                    permanentNation && geoPermanentStateSearch.trim() ? (
                      <div style={{ padding: 8, textAlign: 'center' }}>
                        <div style={{ marginBottom: 8 }}>No state found</div>
                        <Button
                          type="primary"
                          size="small"
                          icon={<PlusOutlined />}
                          onClick={() => {
                            setSelectedCountryIdForState(Number(permanentNation));
                            setStateSearchForModal(geoPermanentStateSearch);
                            setIsAddStateModalOpen(true);
                          }}
                        >
                          Add "{geoPermanentStateSearch}"
                        </Button>
                      </div>
                    ) : null
                  }
                />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="permanentDistrict" label="District" rules={[{ required: true, message: "District is required" }]}>
                <Select
                  showSearch
                  placeholder={permanentState ? "Select district" : "Select State first"}
                  disabled={!permanentState}
                  loading={permDistrictsLoading}
                  filterOption={(i, o) => (o?.label as string)?.toLowerCase().includes(i.toLowerCase())}
                  onSearch={setGeoPermanentDistrictSearch}
                  options={permDistricts.map((o: any) => ({ value: o.id, label: o.name }))}
                  getPopupContainer={() => document.getElementById("address-modal-container") || document.body}
                  placement="topLeft"
                  notFoundContent={
                    permanentState && geoPermanentDistrictSearch.trim() ? (
                      <div style={{ padding: 8, textAlign: 'center' }}>
                        <div style={{ marginBottom: 8 }}>No district found</div>
                        <Button
                          type="primary"
                          size="small"
                          icon={<PlusOutlined />}
                          onClick={() => {
                            setSelectedStateIdForDistrict(Number(permanentState));
                            setDistrictSearchForModal(geoPermanentDistrictSearch);
                            setIsAddDistrictModalOpen(true);
                          }}
                        >
                          Add "{geoPermanentDistrictSearch}"
                        </Button>
                      </div>
                    ) : null
                  }
                />
              </Form.Item>
            </Col>
          </Row>
        </div>
      )}

      {/* Add Country Modal */}
      <Modal
        title="Add New Country"
        open={isAddCountryModalOpen}
        onOk={handleAddCountry}
        onCancel={() => {
          setIsAddCountryModalOpen(false);
          setCountrySearchForModal("");
          setAddressTypeForCountry('current');
        }}
        confirmLoading={addCountryLoading}
        okText="Add Country"
        cancelText="Cancel"
        zIndex={1005}
        getContainer={() => document.getElementById("modal-container-address") || document.body}
        afterOpenChange={(open) => {
          if (open) {
            setTimeout(() => {
              const input = document.querySelector('.add-country-modal-input input');
              if (input instanceof HTMLInputElement) {
                input.focus();
                input.select();
              }
            }, 0);
          }
        }}
      >
        <Form layout="vertical">
          <Form.Item label="Country Name" required>
            <Input
              className="add-country-modal-input"
              placeholder="Enter country name"
              value={countrySearchForModal}
              onChange={(e) => setCountrySearchForModal(e.target.value)}
              onPressEnter={handleAddCountry}
              autoFocus
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Add State Modal */}
      <Modal
        title="Add New State"
        open={isAddStateModalOpen}
        onOk={handleAddState}
        onCancel={() => {
          setIsAddStateModalOpen(false);
          setStateSearchForModal("");
          setSelectedCountryIdForState(null);
        }}
        confirmLoading={addStateLoading}
        okText="Add State"
        cancelText="Cancel"
        zIndex={1005}
        getContainer={() => document.getElementById("modal-container-address") || document.body}
        afterOpenChange={(open) => {
          if (open) {
            setTimeout(() => {
              const input = document.querySelector('.add-state-modal-input input');
              if (input instanceof HTMLInputElement) {
                input.focus();
                input.select();
              }
            }, 0);
          }
        }}
      >
        <Form layout="vertical">
          <Form.Item label="State Name" required>
            <Input
              className="add-state-modal-input"
              placeholder="Enter state name"
              value={stateSearchForModal}
              onChange={(e) => setStateSearchForModal(e.target.value)}
              onPressEnter={handleAddState}
              autoFocus
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Add District Modal */}
      <Modal
        title="Add New District"
        open={isAddDistrictModalOpen}
        onOk={handleAddDistrict}
        onCancel={() => {
          setIsAddDistrictModalOpen(false);
          setDistrictSearchForModal("");
          setSelectedStateIdForDistrict(null);
        }}
        confirmLoading={addDistrictLoading}
        okText="Add District"
        cancelText="Cancel"
        zIndex={1005}
        getContainer={() => document.getElementById("modal-container-address") || document.body}
        afterOpenChange={(open) => {
          if (open) {
            setTimeout(() => {
              const input = document.querySelector('.add-district-modal-input input');
              if (input instanceof HTMLInputElement) {
                input.focus();
                input.select();
              }
            }, 0);
          }
        }}
      >
        <Form layout="vertical">
          <Form.Item label="District Name" required>
            <Input
              className="add-district-modal-input"
              placeholder="Enter district name"
              value={districtSearchForModal}
              onChange={(e) => setDistrictSearchForModal(e.target.value)}
              onPressEnter={handleAddDistrict}
              autoFocus
            />
          </Form.Item>
        </Form>
      </Modal>
    </Form>
  );
};

// ─── AddressModal ────────────────────────────────────────────────────────────

interface AddressModalProps {
  open: boolean;
  onCancel: () => void;
  onOk: () => void;
  saveLoading: boolean;
  dropdownLoading: boolean;
  form: FormInstance;
  geoCountries: any[];
}

export function AddressModal({
  open,
  onCancel,
  onOk,
  saveLoading,
  dropdownLoading,
  form,
  geoCountries,
}: AddressModalProps) {
  return (
    <Modal
      title="Edit Address"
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
        <div id="address-modal-container">
          <AddressEditForm form={form} geoCountries={geoCountries} />
        </div>
      </Spin>
    </Modal>
  );
}
