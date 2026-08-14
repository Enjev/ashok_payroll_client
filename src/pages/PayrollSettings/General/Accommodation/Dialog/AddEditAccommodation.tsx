import React, { useState, useEffect } from "react";
import { toProperCase } from "../../../../../utils/stringUtils";
import {
    Modal,
    Form,
    Input,
    Select,
    Button,
    Space,
} from "antd";
import { superAdmin } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";

const { Option } = Select;

export interface AccommodationData {
    accommodationId?: number;
    accommodationName: string;
    status: 0 | 1; // 0 = Inactive, 1 = Active
}

interface AddEditAccommodationProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    accommodationData: AccommodationData | null;
    mode?: "add" | "edit";
}

const AddEditAccommodation: React.FC<AddEditAccommodationProps> = ({
    open,
    onCancel,
    onSave,
    accommodationData,
    mode = "add",
}) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open) {
            if (mode === "edit" && accommodationData) {
                form.setFieldsValue({
                    accommodationName: accommodationData.accommodationName,
                    status: accommodationData.status === 1 ? "Active" : "Inactive",
                });
            } else {
                form.resetFields();
            }
        }
    }, [open, mode, accommodationData, form]);

    const handleSubmit = async () => {
        try {
            const values = await form.validateFields();
            setLoading(true);

            const lookupPayload = {
                categoryCode: "ACCOMMODATION",
                lookupValue: values.accommodationName,
                isActive: values.status === "Active",
            };

            let response;
            if (mode === "add") {
                response = await superAdmin.createCommonLookup(lookupPayload);
            } else {
                if (!accommodationData?.accommodationId) {
                    toastService.error("Accommodation ID is missing");
                    return;
                }
                response = await superAdmin.updateCommonLookup(
                    accommodationData.accommodationId,
                    lookupPayload
                );
            }

            if (response.status) {
                toastService.success(
                    mode === "add"
                        ? "Accommodation type added successfully"
                        : "Accommodation type updated successfully"
                );
                onSave();
                onCancel();
            } else {
                toastService.error(response.errmessage || "Save failed");
            }
        } catch (error: any) {
            if (error.errorFields) return;
            const errorMessage =
                error?.response?.data?.message ||
                error?.message ||
                "Save failed";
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
            title={mode === "add" ? "Add Accommodation Type" : "Edit Accommodation Type"}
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
                initialValues={{ status: "Active" }}
            >
                <Form.Item
                    name="accommodationName"
                    label="Accommodation Type"
                    validateTrigger={["onChange", "onBlur"]}
                    rules={[
                        { required: true, message: "Please enter accommodation type" },
                        { min: 2, message: "Must be at least 2 characters" },
                        { max: 200, message: "Must not exceed 200 characters" },
                    ]}
                
                    normalize={toProperCase}>
                    <Input placeholder="e.g. Hostel, PG, Rental House" />
                </Form.Item>

                <Form.Item
                    name="status"
                    label="Status"
                    rules={[{ required: true, message: "Please select status" }]}
                >
                    <Select placeholder="Select status" showSearch optionFilterProp="children">
                        <Option value="Active">Active</Option>
                        <Option value="Inactive">Inactive</Option>
                    </Select>
                </Form.Item>

                <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
                    <Space>
                        <Button onClick={handleCancel}>Cancel</Button>
                        <Button type="primary" htmlType="submit" loading={loading}>
                            {mode === "add" ? "Add Accommodation" : "Update Accommodation"}
                        </Button>
                    </Space>
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default AddEditAccommodation;
