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

export interface CountryData {
    geoId?: number;
    nodeName: string;
    nodeType?: string;
    parentGeoId?: number;
}

interface AddEditCountryProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    countryData: CountryData | null;
    mode?: "add" | "edit";
}

const AddEditCountry: React.FC<AddEditCountryProps> = ({
    open,
    onCancel,
    onSave,
    countryData,
    mode = "add",
}) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open) {
            if (mode === "edit" && countryData) {
                form.setFieldsValue({
                    name: countryData.nodeName,
                });
            } else {
                form.resetFields();
            }
        }
    }, [open, mode, countryData, form]);

    const handleSubmit = async (values: any) => {
        try {
            setLoading(true);

            const payload = {
                nodeName: values.name?.trim(),
                nodeType: "COUNTRY" as const,
            };

            let response;
            if (mode === "add") {
                response = await superAdmin.createGeoNode(payload);
            } else {
                if (!countryData?.geoId) {
                    toastService.error("Country ID is missing");
                    return;
                }
                response = await superAdmin.updateGeoNode(
                    countryData.geoId,
                    payload
                );
            }

            if (response.status === "success") {
                toastService.success(
                    mode === "add"
                        ? "Country added successfully"
                        : "Country updated successfully"
                );
                onSave();
                onCancel();
            } else {
                toastService.error(response.message || "Country save failed");
            }
        } catch (error: any) {
            if (error.errorFields) {
                return;
            }
            const errorMessage = error?.response?.data?.message || error?.message || "Country save failed";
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
            title={mode === "add" ? "Add New Country" : "Edit Country"}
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
                    label="Country Name"
                    validateTrigger={["onChange", "onBlur"]}
                    rules={[
                        { required: true, message: "Please enter country name" },
                        { min: 2, message: "Country name must be at least 2 characters" },
                        { max: 200, message: "Country name must not exceed 200 characters" },
                    ]}
                
                    normalize={toProperCase}>
                    <Input placeholder="Enter country name" />
                </Form.Item>

                <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
                    <Space>
                        <Button onClick={handleCancel}>Cancel</Button>
                        <Button
                            type="primary"
                            htmlType="submit"
                            loading={loading}
                        >
                            {mode === "add" ? "Add Country" : "Update Country"}
                        </Button>
                    </Space>
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default AddEditCountry;
