import React, { useEffect, useState } from "react";
import { Modal, Steps, Form, Select, Input, Button, Space, Divider, Row, Col, Alert } from "antd";
import { SaveOutlined, PlusOutlined, DeleteOutlined, ExclamationCircleOutlined } from "@ant-design/icons";
import { superAdmin } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";
import { toProperCase } from "../../../../../utils/stringUtils";
import { SalaryCategory } from "../SalaryCategory";
import { useAuth } from "../../../../../route/AppContext";


const { Step } = Steps;
const { Option } = Select;

export interface CategoryModalProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    salaryCategoryData?: SalaryCategory | null;
}

const AddCategoryModal: React.FC<CategoryModalProps> = ({
    open,
    onCancel,
    onSave,
    salaryCategoryData,
}) => {
    const [current, setCurrent] = useState(0);
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);
    const [validationErrors, setValidationErrors] = useState<string[]>([]);
    const [existingCategories, setExistingCategories] = useState<string[]>([]);
    const [dropdownData, setDropdownData] = useState<{ variables: any[], salaryTypes: any[] }>({
        variables: [],
        salaryTypes: []
    });
    const { user } = useAuth();

    const isEdit = !!salaryCategoryData;

    const steps = [
        { title: 'Category Details', form: form },
        { title: 'Salary Structure', form: form }
    ];

    useEffect(() => {
        if (open) {
            fetchDropdownData();
            fetchExistingCategories();
            setValidationErrors([]);
            if (salaryCategoryData) {
                form.setFieldsValue({
                    categoryName: salaryCategoryData.categoryName,
                    salaryTypeId: salaryCategoryData.salaryTypeId,
                    workingHours: salaryCategoryData.workingHours,
                    status: salaryCategoryData.status,
                    otEligible: salaryCategoryData.otEligible !== false,
                    salaryStructures: salaryCategoryData.salaryStructures || [{ variableId: undefined, value: undefined, valueType: 'PERCENTAGE' }]
                });
            } else {
                form.resetFields();
                form.setFieldsValue({
                    status: 1,
                    otEligible: true,
                    salaryStructures: [{ variableId: undefined, value: undefined, valueType: 'PERCENTAGE' }]
                });
            }
            setCurrent(0);
        }
    }, [open, salaryCategoryData]);

    const fetchDropdownData = async () => {
        try {
            const [varRes, typeRes] = await Promise.all([
                superAdmin.getAllVariables(),
                superAdmin.getCommonLookups("SALARY_TYPE")
            ]);

            setDropdownData({
                variables: varRes?.data || [],
                salaryTypes: typeRes?.data || []
            });
        } catch (err) {
            toastService.error("Failed to load options");
        }
    };

    const fetchExistingCategories = async () => {
        try {
            const response = await superAdmin.getAllCategories();
            if (response?.status === "success" && response?.data) {
                const categories = Array.isArray(response.data) ? response.data : [];
                // Exclude current category name if editing
                const names = categories
                    .filter((cat: any) => !salaryCategoryData || cat.id !== salaryCategoryData.id)
                    .map((cat: any) => cat.categoryName.toLowerCase().trim());
                setExistingCategories(names);
            }
        } catch (err) {
            // Silently ignore — missing categories won't block form load
        }
    };

    const validateCategoryName = (categoryName: string): boolean => {
        const trimmedName = categoryName.trim().toLowerCase();
        if (existingCategories.includes(trimmedName)) {
            return false;
        }
        return true;
    };

    const validateSalaryStructures = (structures: any[]): string[] => {
        const errors: string[] = [];

        // Check if at least one structure exists
        if (!structures || structures.length === 0) {
            errors.push("At least one salary structure is required");
            return errors;
        }

        // Check for duplicate variables
        const variableIds = structures.map(s => s.variableId).filter(id => id !== undefined);
        const uniqueVariableIds = new Set(variableIds);
        if (variableIds.length !== uniqueVariableIds.size) {
            errors.push("Duplicate variables are not allowed in salary structures");
        }

        // Validate each structure has variable, type and value
        const incompleteStructures = structures.filter(s => !s.variableId || !s.value || !s.valueType);
        if (incompleteStructures.length > 0) {
            errors.push("All salary structures must have a variable, a value type and a value");
        }

        // Percentages must be 0-100, fixed amounts must be positive
        const invalidValues = structures.filter(s => s.value && (
            parseFloat(s.value) <= 0 || (s.valueType === 'PERCENTAGE' && parseFloat(s.value) > 100)));
        if (invalidValues.length > 0) {
            errors.push("Percentages must be between 0 and 100 and fixed amounts must be greater than 0");
        }

        // Only percentage rows count towards the 100% limit
        const totalPercentage = structures
            .filter(s => s.valueType === 'PERCENTAGE')
            .reduce((sum, s) => sum + (parseFloat(s.value) || 0), 0);
        if (totalPercentage > 100) {
            errors.push(`Total percentage (${totalPercentage.toFixed(2)}%) exceeds 100%. Please adjust the values.`);
        }

        return errors;
    };

    const next = async () => {
        const curForm = steps[current].form;
        if (!curForm) { setCurrent(current + 1); return; }
        try {
            setValidationErrors([]);
            // Validate only fields in the current step
            if (current === 0) {
                await form.validateFields(['categoryName', 'salaryTypeId', 'workingHours', 'status', 'otEligible']);

                // Additional validation for category name uniqueness
                const categoryName = form.getFieldValue('categoryName');
                if (!validateCategoryName(categoryName)) {
                    setValidationErrors([`Category name "${categoryName}" already exists. Please choose a unique name.`]);
                    toastService.error("Category name already exists");
                    return;
                }
            }
            setCurrent(current + 1);
        } catch (e) {
            toastService.error("Please fill all required fields!");
        }
    };

    const prev = () => {
        setCurrent(current - 1);
    };

    const handleSave = async () => {
        try {
            setLoading(true);
            setValidationErrors([]);
            const values = await form.validateFields();

            // Validate category name uniqueness
            if (!validateCategoryName(values.categoryName)) {
                setValidationErrors([`Category name "${values.categoryName}" already exists. Please choose a unique name.`]);
                toastService.error("Category name already exists");
                setLoading(false);
                return;
            }

            // Validate salary structures
            const structureErrors = validateSalaryStructures(values.salaryStructures);
            if (structureErrors.length > 0) {
                setValidationErrors(structureErrors);
                toastService.error(structureErrors[0]);
                setLoading(false);
                return;
            }

            const payload = {
                id: salaryCategoryData?.id,
                categoryName: values.categoryName.trim(),
                salaryTypeId: values.salaryTypeId,
                workingHours: parseFloat(values.workingHours),
                status: values.status,
                otEligible: values.otEligible !== false,
                salaryStructures: values.salaryStructures.map((s: any) => ({
                    variableId: s.variableId,
                    value: parseFloat(s.value),
                    valueType: s.valueType
                }))
            };

            let response;
            if (isEdit && salaryCategoryData?.id) {
                // UPDATE FLOW: PUT /api/v1/master/salary-category/{id}
                response = await superAdmin.updateSalaryCategory(salaryCategoryData.id, payload);
            } else {
                // CREATE FLOW: POST /api/v1/master/salary-category
                response = await superAdmin.createOrUpdateCategory(payload);
            }

            if (response.status) {
                toastService.success(response.message || "Category added successfully!");

                // Reset both forms
                form.resetFields();

                // Trigger callbacks
                setCurrent(0);
                onSave();
                onCancel();
            } else {
                toastService.error(response.errmessage || "Failed to add category");
            }

        } catch (error: any) {
            // Display the actual error message from the API (e.g., duplicate salary category message)
            const errorMessage = error?.response?.data?.message || error?.message || "Please fill all required fields correctly!";
            toastService.error(errorMessage);
            if (errorMessage.toLowerCase().includes('duplicate') || errorMessage.toLowerCase().includes('already exists')) {
                setValidationErrors(["This category name already exists in the system"]);
            }
        } finally {
            setLoading(false);
        }
    };






    const handleCancel = () => {
        form.resetFields();
        setCurrent(0);
        onCancel();
    };

    return (

        <Modal open={open}
            onCancel={handleCancel}
            footer={null}
            maskClosable={false}
            centered
            width="60%"
            styles={{ body: { paddingTop: 40 } }}
        >
            <Steps current={current} style={{ marginBottom: 24 }}>
                {steps.map(s => <Step key={s.title} title={s.title} />)}
            </Steps>

            <Form form={form} layout="vertical">
                <div style={{ display: current === 0 ? 'block' : 'none' }}>
                    <Row gutter={16}>
                        <Col span={12}>
                            <Form.Item
                                name='categoryName'
                                label="Category Name"
                                rules={[
                                    { required: true, message: 'Please enter category name' },
                                    { min: 3, message: 'Category name must be at least 3 characters' },
                                    { max: 100, message: 'Category name must not exceed 100 characters' },
                                    { whitespace: true, message: 'Category name cannot be empty' }
                                ]}
                                normalize={toProperCase}
                            >
                                <Input
                                    placeholder="e.g. Service Department"
                                    maxLength={100}
                                    showCount
                                />
                            </Form.Item>
                        </Col>
                        <Col span={12}>
                            <Form.Item
                                name='salaryTypeId'
                                label="Salary Type"
                                rules={[{ required: true, message: 'Please select salary type' }]}
                            >
                                <Select placeholder="Select Type" showSearch optionFilterProp="children">
                                    {dropdownData.salaryTypes.map(t => (
                                        <Select.Option key={t.lookupId} value={t.lookupId}>
                                            {t.lookupValue}
                                        </Select.Option>
                                    ))}
                                </Select>
                            </Form.Item>
                        </Col>
                        <Col span={12}>
                            <Form.Item
                                name='workingHours'
                                label="Working Hours"
                                rules={[
                                    { required: true, message: 'Please enter working hours' },
                                    { pattern: /^\d+(\.\d{1,2})?$/, message: 'Must be a valid number (e.g., 8 or 8.5)' },
                                    {
                                        validator: (_, value) => {
                                            if (value && (parseFloat(value) <= 0 || parseFloat(value) > 24)) {
                                                return Promise.reject('Working hours must be between 0 and 24');
                                            }
                                            return Promise.resolve();
                                        }
                                    }
                                ]}
                            >
                                <Input placeholder="e.g. 8.5" />
                            </Form.Item>
                        </Col>
                        <Col span={12}>
                            <Form.Item name="status" label="Status" rules={[{ required: true }]}>
                                <Select showSearch optionFilterProp="children">
                                    <Select.Option value={1}>Active</Select.Option>
                                    <Select.Option value={0}>Inactive</Select.Option>
                                </Select>
                            </Form.Item>
                        </Col>
                        <Col span={12}>
                            <Form.Item
                                name="otEligible"
                                label="Overtime"
                                rules={[{ required: true }]}
                                extra="Not applicable: no overtime on working days. Weekly-off and holiday work are unaffected."
                            >
                                <Select>
                                    <Select.Option value={true}>Applicable</Select.Option>
                                    <Select.Option value={false}>Not applicable</Select.Option>
                                </Select>
                            </Form.Item>
                        </Col>
                    </Row>
                </div>

                <div style={{ display: current === 1 ? 'block' : 'none' }}>
                    <Alert
                        message="Note: Total of the percentage components must not exceed 100%"
                        type="warning"
                        showIcon
                        banner
                        style={{ marginBottom: 12, fontSize: '13px' }}
                    />
                    <Form.List name="salaryStructures">
                        {(fields, { add, remove }) => (
                            <>
                                {fields.map(({ key, name, ...restField }) => (
                                    <Row key={key} gutter={16} style={{ marginBottom: 16, width: '100%' }} align="middle">
                                        <Col flex="auto" style={{ minWidth: 150 }}>
                                            <Form.Item
                                                label="Variable Type"
                                                style={{ marginBottom: 0 }}
                                            >
                                                <Input
                                                    value="Salary"
                                                    disabled
                                                    style={{ backgroundColor: '#f5f5f5' }}
                                                />
                                            </Form.Item>
                                        </Col>
                                        <Col flex="auto" style={{ minWidth: 250 }}>
                                            <Form.Item
                                                {...restField}
                                                name={[name, 'variableId']}
                                                label="Variable Name"
                                                rules={[{ required: true, message: 'Missing variable' }]}
                                                style={{ marginBottom: 0 }}
                                            >
                                                <Select
                                                    placeholder="Select Variable"
                                                    showSearch
                                                    optionFilterProp="children"
                                                    getPopupContainer={(trigger) => trigger.parentElement}
                                                    listHeight={250}
                                                >
                                                    {dropdownData.variables
                                                        .filter((v: any) => v.type === 0)
                                                        .map(v => (
                                                            <Select.Option key={v.id} value={v.id}>
                                                                {v.variableName}
                                                            </Select.Option>
                                                        ))}
                                                </Select>
                                            </Form.Item>
                                        </Col>
                                        <Col flex="auto" style={{ minWidth: 150 }}>
                                            <Form.Item
                                                {...restField}
                                                name={[name, 'valueType']}
                                                label="Value Type"
                                                rules={[{ required: true, message: 'Select type' }]}
                                                style={{ marginBottom: 0 }}
                                            >
                                                <Select placeholder="Select Type" getPopupContainer={(trigger) => trigger.parentElement}>
                                                    <Select.Option value="PERCENTAGE">Percentage (%)</Select.Option>
                                                    <Select.Option value="FIXED">Fixed (₹)</Select.Option>
                                                </Select>
                                            </Form.Item>
                                        </Col>
                                        <Col flex="auto" style={{ minWidth: 180 }}>
                                            <Form.Item
                                                noStyle
                                                shouldUpdate={(prev, cur) =>
                                                    prev.salaryStructures?.[name]?.valueType !== cur.salaryStructures?.[name]?.valueType}
                                            >
                                                {({ getFieldValue }) => {
                                                    const isPercent = getFieldValue(['salaryStructures', name, 'valueType']) !== 'FIXED';
                                                    return (
                                                        <Form.Item
                                                            {...restField}
                                                            name={[name, 'value']}
                                                            label={isPercent ? 'Percentage (%)' : 'Amount (₹)'}
                                                            rules={[
                                                                { required: true, message: 'Missing value' },
                                                                { pattern: /^\d+(\.\d{1,2})?$/, message: 'Must be numeric' },
                                                                {
                                                                    validator: (_, value) => {
                                                                        if (value && parseFloat(value) <= 0) {
                                                                            return Promise.reject('Value must be greater than 0');
                                                                        }
                                                                        if (value && isPercent && parseFloat(value) > 100) {
                                                                            return Promise.reject('Percentage must be between 0 and 100');
                                                                        }
                                                                        return Promise.resolve();
                                                                    }
                                                                }
                                                            ]}
                                                            style={{ marginBottom: 0 }}
                                                        >
                                                            <Input placeholder="0.00" type="number" min="0" max={isPercent ? "100" : undefined} step="0.01" />
                                                        </Form.Item>
                                                    );
                                                }}
                                            </Form.Item>
                                        </Col>
                                        <Col style={{ display: 'flex', alignItems: 'center', paddingTop: 4 }}>
                                            {fields.length > 1 && (
                                                <Button
                                                    type="text"
                                                    danger
                                                    icon={<DeleteOutlined />}
                                                    onClick={() => remove(name)}
                                                />
                                            )}
                                        </Col>
                                    </Row>
                                ))}
                                <Form.Item>
                                    <Button
                                        type="dashed"
                                        onClick={() => add({ valueType: 'PERCENTAGE' })}
                                        icon={<PlusOutlined />}
                                        size="small"
                                        style={{ width: '200px', margin: '0 auto', display: 'block' }}
                                    >
                                        Add Variable
                                    </Button>
                                </Form.Item>
                            </>
                        )}
                    </Form.List>
                </div>
            </Form>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "16px" }}>
                {current > 0 && <Button onClick={prev}>Previous</Button>}
                {current < steps.length - 1 && <Button type="primary" onClick={next}>Next</Button>}
                {current === steps.length - 1 && <Button type="primary" loading={loading} icon={<SaveOutlined />} onClick={handleSave}>Add Category</Button>}
            </div>

        </Modal>

    );
};

export default AddCategoryModal;















