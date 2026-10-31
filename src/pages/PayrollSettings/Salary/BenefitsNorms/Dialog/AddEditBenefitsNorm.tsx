import React, { useState, useEffect } from "react";
import { toProperCase } from "../../../../../utils/stringUtils";
import {
    Modal,
    Form,
    Input,
    InputNumber,
    DatePicker,
    Button,
    Space,
    Alert,
    Divider,
    Select,
    Typography,
} from "antd";
import { superAdmin } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";
import { BenefitsNorm } from "../BenefitsNorms";
import "./AddEditBenefitsNorm.css";
import dayjs from "dayjs";
import { getErrorMessage } from '../../../../../utils/errorMessage';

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
                    belowMinEmployee: data.belowMinEmployee,
                    belowMinEmployer: data.belowMinEmployer,
                    aboveCeilingEmployee: data.aboveCeilingEmployee,
                    aboveCeilingEmployer: data.aboveCeilingEmployer,
                    aboveCeilingBase: data.aboveCeilingBase,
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
                belowMinEmployee: values.belowMinEmployee,
                belowMinEmployer: values.belowMinEmployer,
                aboveCeilingEmployee: values.aboveCeilingEmployee,
                aboveCeilingEmployer: values.aboveCeilingEmployer,
                aboveCeilingBase: values.aboveCeilingBase,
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
            // errors[] entries can be objects ({field, message}); getErrorMessage renders them as text
            toastService.error(getErrorMessage(error, "Save failed"));
        } finally {
            setLoading(false);
        }
    };

    const percentField = (name: string, label: string) => (
        <Form.Item
            name={name}
            label={label}
            rules={[
                { required: true, message: `Please enter ${label.toLowerCase()}` },
                { type: 'number', min: 0, max: 100, message: "Must be between 0 and 100" }
            ]}
        >
            <InputNumber style={{ width: "100%" }} min={0} max={100} precision={2} />
        </Form.Item>
    );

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
                initialValues={{
                    belowMinEmployee: 0,
                    belowMinEmployer: 0,
                    aboveCeilingEmployee: 0,
                    aboveCeilingEmployer: 0,
                    aboveCeilingBase: "CEILING",
                }}
                onFinish={handleSubmit}
            >
                <Form.Item
                    name="benefitName"
                    label="Benefit Name"
                    rules={[
                        { required: true, message: "Please enter benefit name" },
                        { min: 1, message: "Benefit name is required" },
                        { max: 100, message: "Benefit name must not exceed 100 characters" },
                    ]}
                
                    normalize={toProperCase}>
                    <Input placeholder="Enter benefit name" />
                </Form.Item>

                <Form.Item
                    name="minimumLimit"
                    label="Minimum Limit"
                    rules={[
                        { required: true, message: "Please enter minimum limit" },
                        { type: 'number', min: 0, message: "Minimum limit must be >= 0" }
                    ]}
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
                    rules={[
                        { required: true, message: "Please enter ceiling limit" },
                        { type: 'number', min: 0, message: "Ceiling limit must be >= 0" }
                    ]}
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
                    rules={[
                        { required: true, message: "Please enter employee contribution" },
                        { type: 'number', min: 0, max: 100, message: "Must be between 0 and 100" }
                    ]}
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
                    rules={[
                        { required: true, message: "Please enter employer contribution" },
                        { type: 'number', min: 0, max: 100, message: "Must be between 0 and 100" }
                    ]}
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
                    rules={[
                        { required: true, message: "Please enter employer EPS" },
                        { type: 'number', min: 0, max: 100, message: "Must be between 0 and 100" }
                    ]}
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
                    rules={[
                        { required: true, message: "Please enter EPF admin" },
                        { type: 'number', min: 0, max: 100, message: "Must be between 0 and 100" }
                    ]}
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
                    rules={[
                        { required: true, message: "Please enter EDLI" },
                        { type: 'number', min: 0, max: 100, message: "Must be between 0 and 100" }
                    ]}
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
                    rules={[
                        { required: true, message: "Please enter EDLI admin" },
                        { type: 'number', min: 0, max: 100, message: "Must be between 0 and 100" }
                    ]}
                >
                    <InputNumber
                        style={{ width: "100%" }}
                        min={0}
                        max={100}
                        precision={2}
                        placeholder="Enter EDLI admin"
                    />
                </Form.Item>

                <Divider orientation="left">Below Minimum Limit</Divider>
                <Typography.Paragraph type="secondary">
                    Rates used when the wage is below the Minimum Limit. To make the employer bear
                    both shares, set Employee to 0 and Employer to the sum of both (for ESI,
                    0.75 + 3.25 = 4).
                </Typography.Paragraph>
                {percentField("belowMinEmployee", "Below Minimum: Employee (%)")}
                {percentField("belowMinEmployer", "Below Minimum: Employer total (%)")}

                <Divider orientation="left">Above Ceiling Limit</Divider>
                <Typography.Paragraph type="secondary">
                    Rates used when the wage is above the Ceiling Limit. Set both to 0 when nobody
                    pays above the ceiling (ESI). Employer total is the whole employer share
                    (for PF: EPF + EPS = 12).
                </Typography.Paragraph>
                {percentField("aboveCeilingEmployee", "Above Ceiling: Employee (%)")}
                {percentField("aboveCeilingEmployer", "Above Ceiling: Employer total (%)")}
                <Form.Item
                    name="aboveCeilingBase"
                    label="Above Ceiling: Calculate On"
                    rules={[{ required: true, message: "Please select the wage base" }]}
                >
                    <Select
                        options={[
                            { value: "CEILING", label: "Ceiling amount (wage capped at the ceiling)" },
                            { value: "ACTUAL", label: "Actual wage (no cap)" },
                        ]}
                    />
                </Form.Item>

                <Alert
                    type="info"
                    showIcon
                    style={{ marginBottom: 16 }}
                    message="Each rate change is a new version with its own start date. Add a new version instead of editing the old one: payroll uses the previous version for the days before this date and this version from this date onward, even when the date falls in the middle of a month."
                />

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
