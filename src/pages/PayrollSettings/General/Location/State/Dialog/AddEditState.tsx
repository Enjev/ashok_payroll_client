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

export interface StateData {
    geoId?: number;
    nodeName: string;
    nodeType?: string;
    parentGeoId?: number;
}

interface AddEditStateProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    stateData: StateData | null;
    countryId: number;
    mode?: "add" | "edit";
}

const AddEditState: React.FC<AddEditStateProps> = ({
    open,
    onCancel,
    onSave,
    stateData,
    countryId,
    mode = "add",
}) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open) {
            if (mode === "edit" && stateData) {
                form.setFieldsValue({
                    name: stateData.nodeName,
                });
            } else {
                form.resetFields();
            }
        }
    }, [open, mode, stateData, form]);

    const handleSubmit = async (values: any) => {
        try {
            setLoading(true);

            const payload = {
                nodeName: values.name?.trim(),
                nodeType: "STATE" as const,
                parentGeoId: countryId,
            };

            let response;
            if (mode === "add") {
                response = await superAdmin.createGeoNode(payload);
            } else {
                if (!stateData?.geoId) {
                    toastService.error("State ID is missing");
                    return;
                }
                response = await superAdmin.updateGeoNode(
                    stateData.geoId,
                    payload
                );
            }

            if (response.status === "success") {
                toastService.success(
                    mode === "add"
                        ? "State added successfully"
                        : "State updated successfully"
                );
                onSave();
                onCancel();
            } else {
                toastService.error(response.message || "State save failed");
            }
        } catch (error: any) {
            if (error.errorFields) {
                return;
            }
            const errorMessage = error?.response?.data?.message || error?.message || "State save failed";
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
            title={mode === "add" ? "Add New State" : "Edit State"}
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
                    label="State Name"
                    validateTrigger={["onChange", "onBlur"]}
                    rules={[
                        { required: true, message: "Please enter state name" },
                        { min: 2, message: "State name must be at least 2 characters" },
                        { max: 200, message: "State name must not exceed 200 characters" },
                    ]}
                
                    normalize={toProperCase}>
                    <Input placeholder="Enter state name" />
                </Form.Item>

                <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
                    <Space>
                        <Button onClick={handleCancel}>Cancel</Button>
                        <Button
                            type="primary"
                            htmlType="submit"
                            loading={loading}
                        >
                            {mode === "add" ? "Add State" : "Update State"}
                        </Button>
                    </Space>
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default AddEditState;
