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
import "./AddEditInstitution.css";

export interface InstitutionData {
    eduNodeId?: number;
    institutionName: string;
    nodeType?: string;
    parentNodeId?: number;
}

interface AddEditInstitutionProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    institutionData: InstitutionData | null;
    mode?: "add" | "edit";
    parentUniversityId?: number; // University ID when adding institution under a university
}

const AddEditInstitution: React.FC<AddEditInstitutionProps> = ({
    open,
    onCancel,
    onSave,
    institutionData,
    mode = "add",
    parentUniversityId,
}) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open) {
            if (mode === "edit" && institutionData) {
                form.setFieldsValue({
                    institutionName: institutionData.institutionName,
                });
            } else {
                form.resetFields();
            }
        }
    }, [open, mode, institutionData, form]);

    const handleSubmit = async () => {
        try {
            const values = await form.validateFields();
            setLoading(true);

            const eduPayload = {
                eduNodeId: mode === "edit" ? institutionData?.eduNodeId : undefined,
                nodeName: values.institutionName,
                nodeType: "INSTITUTION",
                // Use parentUniversityId for new institutions, or existing parentNodeId for edits
                parentNodeId: mode === "add"
                    ? (parentUniversityId || null)
                    : (institutionData?.parentNodeId || null),
            };

            let response;
            if (mode === "add") {
                response = await superAdmin.createEduNode(eduPayload);
            } else {
                if (!institutionData?.eduNodeId) {
                    toastService.error("Institution ID is missing");
                    return;
                }
                response = await superAdmin.updateEduNode(
                    institutionData.eduNodeId,
                    eduPayload
                );
            }

            if (response.status === "success") {
                toastService.success(
                    mode === "add"
                        ? "Institution added successfully"
                        : "Institution updated successfully"
                );
                onSave();
                onCancel();
            } else {
                toastService.error(response.message || "Institution save failed");
            }
        } catch (error: any) {
            if (error.errorFields) {
                // Form validation error
                return;
            }
            // Display the actual error message from the API (e.g., duplicate institution message)
            const errorMessage = error?.response?.data?.message || error?.message || "Institution save failed";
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
            title={mode === "add" ? "Add New Institution" : "Edit Institution"}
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
                    name="institutionName"
                    label="Institution Name"
                    validateTrigger={["onChange", "onBlur"]}
                    rules={[
                        { required: true, message: "Please enter institution name" },
                        { min: 2, message: "Institution name must be at least 2 characters" },
                        { max: 200, message: "Institution name must not exceed 200 characters" },
                    ]}
                
                    normalize={toProperCase}>
                    <Input placeholder="Enter institution name" />
                </Form.Item>

                <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
                    <Space>
                        <Button onClick={handleCancel}>Cancel</Button>
                        <Button
                            type="primary"
                            htmlType="submit"
                            loading={loading}
                        >
                            {mode === "add" ? "Add Institution" : "Update Institution"}
                        </Button>
                    </Space>
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default AddEditInstitution;
