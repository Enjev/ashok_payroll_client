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
import "./AddEditSkills.css";

const { Option } = Select;

export interface SkillData {
    skillId?: number;
    skillName: string;
    status: 0 | 1; // 0 = Inactive, 1 = Active
}

interface AddEditSkillsProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    skillData: SkillData | null;
    mode?: "add" | "edit";
}

const AddEditSkills: React.FC<AddEditSkillsProps> = ({
    open,
    onCancel,
    onSave,
    skillData,
    mode = "add",
}) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open) {
            if (mode === "edit" && skillData) {
                form.setFieldsValue({
                    skillName: skillData.skillName,
                    status: skillData.status === 1 ? "Active" : "Inactive",
                });
            } else {
                form.resetFields();
            }
        }
    }, [open, mode, skillData, form]);

    const handleSubmit = async () => {
        try {
            const values = await form.validateFields();
            setLoading(true);

            const lookupPayload = {
                categoryCode: 'SKILL',
                lookupValue: values.skillName,
                isActive: values.status === "Active",
            };

            let response;
            if (mode === "add") {
                response = await superAdmin.createCommonLookup(lookupPayload);
            } else {
                // For edit mode, we need the lookupId
                if (!skillData?.skillId) {
                    toastService.error("Skill ID is missing");
                    return;
                }
                response = await superAdmin.updateCommonLookup(
                    skillData.skillId,
                    lookupPayload
                );
            }

            if (response.status) {
                toastService.success(
                    mode === "add"
                        ? "Skill added successfully"
                        : "Skill updated successfully"
                );
                onSave();
                onCancel();
            } else {
                toastService.error(response.errmessage || "Skill save failed");
            }
        } catch (error: any) {
            if (error.errorFields) {
                // Form validation error
                return;
            }
            // Display the actual error message from the API (e.g., duplicate skill message)
            const errorMessage = error?.response?.data?.message || error?.message || "Skill save failed";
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
            title={mode === "add" ? "Add New Skill" : "Edit Skill"}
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
                initialValues={{
                    status: "Active",
                }}
            >
                <Form.Item
                    name="skillName"
                    label="Skill Name"
                    validateTrigger={["onChange", "onBlur"]}
                    rules={[
                        { required: true, message: "Please enter skill name" },
                        { min: 2, message: "Skill name must be at least 2 characters" },
                        { max: 200, message: "Skill name must not exceed 200 characters" },
                    ]}
                
                    normalize={toProperCase}>
                    <Input placeholder="Enter skill name" />
                </Form.Item>

                <Form.Item
                    name="status"
                    label="Status"
                    rules={[{ required: true, message: "Please select status" }]}
                >
                    <Select
                        placeholder="Select status"
                        showSearch
                        optionFilterProp="children"
                    >
                        <Option value="Active">Active</Option>
                        <Option value="Inactive">Inactive</Option>
                    </Select>
                </Form.Item>

                <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
                    <Space>
                        <Button onClick={handleCancel}>Cancel</Button>
                        <Button
                            type="primary"
                            htmlType="submit"
                            loading={loading}
                        >
                            {mode === "add" ? "Add Skill" : "Update Skill"}
                        </Button>
                    </Space>
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default AddEditSkills;
