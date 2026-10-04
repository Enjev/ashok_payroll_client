import React, { useState, useEffect } from "react";
import { toProperCase } from "../../../../../../utils/stringUtils";
import {
    Modal,
    Form,
    Input,
    Button,
    Space,
} from "antd";
import { superAdmin } from "../../../../../../services/api.services";
import toastService from "../../../../../../utils/toastService";

export interface DistrictData {
    geoId?: number;
    nodeName: string;
    nodeType?: string;
    parentGeoId?: number;
}

interface AddEditDistrictProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    districtData: DistrictData | null;
    stateId: number;
    mode?: "add" | "edit";
}

const AddEditDistrict: React.FC<AddEditDistrictProps> = ({
    open,
    onCancel,
    onSave,
    districtData,
    stateId,
    mode = "add",
}) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open) {
            if (mode === "edit" && districtData) {
                form.setFieldsValue({
                    name: districtData.nodeName,
                });
            } else {
                form.resetFields();
            }
        }
    }, [open, mode, districtData, form]);

    const handleSubmit = async (values: any) => {
        try {
            setLoading(true);

            const payload = {
                nodeName: values.name?.trim(),
                nodeType: "DISTRICT" as const,
                parentGeoId: stateId,
            };

            let response;
            if (mode === "add") {
                response = await superAdmin.createGeoNode(payload);
            } else {
                if (!districtData?.geoId) {
                    toastService.error("District ID is missing");
                    return;
                }
                response = await superAdmin.updateGeoNode(
                    districtData.geoId,
                    payload
                );
            }

            if (response.status === "success") {
                toastService.success(
                    mode === "add"
                        ? "District added successfully"
                        : "District updated successfully"
                );
                onSave();
                onCancel();
            } else {
                toastService.error(response.message || "District save failed");
            }
        } catch (error: any) {
            if (error.errorFields) {
                return;
            }
            const errorMessage = error?.response?.data?.message || error?.message || "District save failed";
            toastService.error(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const handleCancel = () => {
        form.resetFields();
        onCancel();
    };

    return (
        <Modal
            title={mode === "add" ? "Add New District" : "Edit District"}
            open={open}
            onCancel={handleCancel}
            footer={null}
            width={500}
            destroyOnHidden
        >
            <Form
                form={form}
                layout="vertical"
                onFinish={handleSubmit}
            >
                <Form.Item
                    name="name"
                    label="District Name"
                    validateTrigger={["onChange", "onBlur"]}
                    rules={[
                        { required: true, message: "Please enter district name" },
                        { min: 2, message: "District name must be at least 2 characters" },
                        { max: 200, message: "District name must not exceed 200 characters" },
                    ]}
                
                    normalize={toProperCase}>
                    <Input placeholder="Enter district name" />
                </Form.Item>

                <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
                    <Space>
                        <Button onClick={handleCancel}>Cancel</Button>
                        <Button
                            type="primary"
                            htmlType="submit"
                            loading={loading}
                        >
                            {mode === "add" ? "Add District" : "Update District"}
                        </Button>
                    </Space>
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default AddEditDistrict;
