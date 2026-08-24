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
import "./AddEditUniversities.css";

export interface UniversityData {
    eduNodeId?: number;
    universityName: string;
    nodeType?: string;
    parentNodeId?: number;
}

interface AddEditUniversitiesProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    universityData: UniversityData | null;
    mode?: "add" | "edit";
}

const AddEditUniversities: React.FC<AddEditUniversitiesProps> = ({
    open,
    onCancel,
    onSave,
    universityData,
    mode = "add",
}) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open) {
            if (mode === "edit" && universityData) {
                form.setFieldsValue({
                    universityName: universityData.universityName,
                });
            } else {
                form.resetFields();
            }
        }
    }, [open, mode, universityData, form]);

    const handleSubmit = async () => {
        try {
            const values = await form.validateFields();
            setLoading(true);

            const eduPayload = {
                eduNodeId: mode === "edit" ? universityData?.eduNodeId : undefined,
                nodeName: values.universityName,
                nodeType: "UNIVERSITY",
                parentNodeId: universityData?.parentNodeId || null,
            };

            let response;
            if (mode === "add") {
                response = await superAdmin.createEduNode(eduPayload);
            } else {
                if (!universityData?.eduNodeId) {
                    toastService.error("University ID is missing");
                    return;
                }
                response = await superAdmin.updateEduNode(
                    universityData.eduNodeId,
                    eduPayload
                );
            }

            if (response.status === "success") {
                toastService.success(
                    mode === "add"
                        ? "University added successfully"
                        : "University updated successfully"
                );
                onSave();
                onCancel();
            } else {
                toastService.error(response.message || "University save failed");
            }
        } catch (error: any) {
            if (error.errorFields) {
                // Form validation error
                return;
            }
            // Display the actual error message from the API (e.g., duplicate university message)
            const errorMessage = error?.response?.data?.message || error?.message || "University save failed";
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
            title={mode === "add" ? "Add New University" : "Edit University"}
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
                    name="universityName"
                    label="University Name"
                    validateTrigger={["onChange", "onBlur"]}
                    rules={[
                        { required: true, message: "Please enter university name" },
                        { min: 2, message: "University name must be at least 2 characters" },
                        { max: 200, message: "University name must not exceed 200 characters" },
                    ]}
                
                    normalize={toProperCase}>
                    <Input placeholder="Enter university name" />
                </Form.Item>

                <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
                    <Space>
                        <Button onClick={handleCancel}>Cancel</Button>
                        <Button
                            type="primary"
                            htmlType="submit"
                            loading={loading}
                        >
                            {mode === "add" ? "Add University" : "Update University"}
                        </Button>
                    </Space>
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default AddEditUniversities;