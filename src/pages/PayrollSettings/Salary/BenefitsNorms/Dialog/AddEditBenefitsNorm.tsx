import React, { useState, useEffect } from "react";
import {
    Modal,
    Form,
    Input,
    InputNumber,
    DatePicker,
    Button,
    Space,
} from "antd";
import { superAdmin } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";
import { BenefitsNorm } from "../BenefitsNorms";
import "./AddEditBenefitsNorm.css";
import dayjs from "dayjs";

interface AddEditBenefitsNormProps {
    open: boolean;
    data: BenefitsNorm | null;
    onSave: () => void;
    onCancel: () => void;
}

const AddEditBenefitsNorm: React.FC<AddEditBenefitsNormProps> = ({
    open,
    data,
    onSave,
    onCancel,
}) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);
    const isEdit = !!data?.id;

    useEffect(() => {
        if (open) {
            if (isEdit && data) {
                form.setFieldsValue({
                    benefitName: data.benefitName,
                    minimumLimit: data.minimumLimit,
                    ceilingLimit: data.ceilingLimit,
                    employeeContribution: data.employeeContribution,
                    employerContribution: data.employerContribution,
                    employerEPS: data.employerEPS,
                    epfAdmin: data.epfAdmin,
                    edli: data.edli,
                    edliAdmin: data.edliAdmin,
                    effectiveFrom: data.effectiveFrom ? dayjs(data.effectiveFrom) : null,
                });
            } else {
                form.resetFields();
            }
        }
    }, [open, data, isEdit, form]);

    const handleSubmit = async () => {
        try {
            const values = await form.validateFields();
            setLoading(true);

            const payload: BenefitsNorm = {
                benefitName: values.benefitName,
                minimumLimit: values.minimumLimit,
                ceilingLimit: values.ceilingLimit,
                employeeContribution: values.employeeContribution,
                employerContribution: values.employerContribution,
                employerEPS: values.employerEPS,
                epfAdmin: values.epfAdmin,
                edli: values.edli,
                edliAdmin: values.edliAdmin,
                effectiveFrom: values.effectiveFrom
                    ? values.effectiveFrom.format("YYYY-MM-DD")
                    : null,
            };

            if (isEdit && data?.id) {
                payload.id = data.id;
            }

            const response = await superAdmin.createOrUpdateBenefitsNorms(payload);

            if (response.status === "success") {
                toastService.success(
                    isEdit
                        ? "Benefits Norm updated successfully"
                        : "Benefits Norm created successfully"
                );
                onSave();
                onCancel();
            } else {
                toastService.error(response.errmessage || "Save failed");
            }
        } catch (error: any) {
            if (error.errorFields) {
                return;
            }
            const errorMessage = error?.response?.data?.message || error?.message || "Save failed";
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
            title={isEdit ? "Edit Benefits Norm" : "Add Benefits Norm"}
            open={open}
            onCancel={handleCancel}
            footer={null}
            width={700}
            destroyOnHidden
        >
            <Form
                form={form}
                layout="vertical"
                onFinish={handleSubmit}
            >
                <Form.Item
                    name="benefitName"
                    label="Benefit Name"
                    rules={[
                        { required: true, message: "Please enter benefit name" },
                        { max: 200, message: "Benefit name must not exceed 200 characters" },
                    ]}
                >
                    <Input placeholder="Enter benefit name" />
                </Form.Item>

                <Form.Item
                    name="minimumLimit"
                    label="Minimum Limit"
                    rules={[{ required: true, message: "Please enter minimum limit" }]}
                >
                    <InputNumber
                        style={{ width: "100%" }}
                        min={0}
                        precision={2}
                        placeholder="Enter minimum limit"
                    />
                </Form.Item>

                <Form.Item
                    name="ceilingLimit"
                    label="Ceiling Limit"
                    rules={[{ required: true, message: "Please enter ceiling limit" }]}
                >
                    <InputNumber
                        style={{ width: "100%" }}
                        min={0}
                        precision={2}
                        placeholder="Enter ceiling limit"
                    />
                </Form.Item>

                <Form.Item
                    name="employeeContribution"
                    label="Employee Contribution (%)"
                    rules={[{ required: true, message: "Please enter employee contribution" }]}
                >
                    <InputNumber
                        style={{ width: "100%" }}
                        min={0}
                        max={100}
                        precision={2}
                        placeholder="Enter employee contribution"
                    />
                </Form.Item>

                <Form.Item
                    name="employerContribution"
                    label="Employer Contribution (%)"
                    rules={[{ required: true, message: "Please enter employer contribution" }]}
                >
                    <InputNumber
                        style={{ width: "100%" }}
                        min={0}
                        max={100}
                        precision={2}
                        placeholder="Enter employer contribution"
                    />
                </Form.Item>

                <Form.Item
                    name="employerEPS"
                    label="Employer EPS (%)"
                    rules={[{ required: true, message: "Please enter employer EPS" }]}
                >
                    <InputNumber
                        style={{ width: "100%" }}
                        min={0}
                        max={100}
                        precision={2}
                        placeholder="Enter employer EPS"
                    />
                </Form.Item>

                <Form.Item
                    name="epfAdmin"
                    label="EPF Admin (%)"
                    rules={[{ required: true, message: "Please enter EPF admin" }]}
                >
                    <InputNumber
                        style={{ width: "100%" }}
                        min={0}
                        max={100}
                        precision={2}
                        placeholder="Enter EPF admin"
                    />
                </Form.Item>

                <Form.Item
                    name="edli"
                    label="EDLI (%)"
                    rules={[{ required: true, message: "Please enter EDLI" }]}
                >
                    <InputNumber
                        style={{ width: "100%" }}
                        min={0}
                        max={100}
                        precision={2}
                        placeholder="Enter EDLI"
                    />
                </Form.Item>

                <Form.Item
                    name="edliAdmin"
                    label="EDLI Admin (%)"
                    rules={[{ required: true, message: "Please enter EDLI admin" }]}
                >
                    <InputNumber
                        style={{ width: "100%" }}
                        min={0}
                        max={100}
                        precision={2}
                        placeholder="Enter EDLI admin"
                    />
                </Form.Item>

                <Form.Item
                    name="effectiveFrom"
                    label="Effective From"
                    rules={[{ required: true, message: "Please select effective from date" }]}
                >
                    <DatePicker
                        style={{ width: "100%" }}
                        format="YYYY-MM-DD"
                        placeholder="Select effective from date"
                    />
                </Form.Item>

                <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
                    <Space>
                        <Button onClick={handleCancel}>Cancel</Button>
                        <Button
                            type="primary"
                            htmlType="submit"
                            loading={loading}
                        >
                            {isEdit ? "Update" : "Add"}
                        </Button>
                    </Space>
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default AddEditBenefitsNorm;
