import React, { useEffect, useState } from "react";
import { Modal, Steps, Form, Select, Input, Button, Space, Skeleton, Alert, Row, Col } from "antd";
import { SaveOutlined, PlusOutlined, DeleteOutlined } from "@ant-design/icons";
import { superAdmin } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";
import { toProperCase } from "../../../../../utils/stringUtils";
import { SalaryCategory } from "../SalaryCategory";

const { Step } = Steps;

interface EditCategoryModalProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    salaryCategoryData: SalaryCategory | null;
}

const EditSalaryCategoryModal: React.FC<EditCategoryModalProps> = ({
    open,
    onCancel,
    onSave,
    salaryCategoryData
}) => {
    const [current, setCurrent] = useState(0);
    const [formCategory] = Form.useForm();
    const [formStructure] = Form.useForm();
    const [loading, setLoading] = useState(false);
    const [dataLoading, setDataLoading] = useState(false);
    const [dropdownData, setDropdownData] = useState<{ variableName: any[], salaryTypes: any[] }>({
        variableName: [],
        salaryTypes: []
    });

    const steps = [
        { title: "Salary Category", form: formCategory },
        { title: "Salary Structure", form: formStructure }
    ];

    // Fetch Master Data
    useEffect(() => {
        const fetchData = async () => {
            try {
                const [variableResponse, salaryTypeResponse] = await Promise.all([
                    superAdmin.getAllVariables(),
                    superAdmin.getCommonLookups('SALARY_TYPE')
                ]);

                setDropdownData({
                    variableName: variableResponse?.data || [],
                    salaryTypes: salaryTypeResponse?.data || []
                });
            } catch (err) {
                toastService.error("Failed to load dropdown options");
            }
        };

        if (open) fetchData();
    }, [open]);

    // Populate Data
    useEffect(() => {
        if (open && salaryCategoryData) {
            setDataLoading(true);
            // Fetch full details (though we might already have them in salaryCategoryData, fetching by ID is safer for deep structures)
            superAdmin.getCategoryById(salaryCategoryData.id)
                .then((res: any) => {
                    const data = res.data || res;

                    formCategory.setFieldsValue({
                        categoryName: data.categoryName,
                        salaryType: data.salaryTypeId,
                        workingHours: data.workingHours,
                        status: data.status,
                        otEligible: data.otEligible !== false
                    });

                    // Map structure for form
                    const structures = data.salaryStructures?.map((s: any) => ({
                        variableId: s.variableId,
                        value: s.value,
                        // Legacy rows have no type: leave it empty so HR must choose before saving
                        valueType: s.valueType || undefined
                    })) || [];

                    formStructure.setFieldsValue({
                        salaryStructures: structures
                    });
                })
                .catch(err => {
                    toastService.error("Failed to fetch details");
                })
                .finally(() => setDataLoading(false));

            setCurrent(0);
        }
    }, [open, salaryCategoryData, formCategory, formStructure]);

    const next = async () => {
        const curForm = steps[current].form;
        if (!curForm) { setCurrent(current + 1); return; }
        try {
            await curForm.validateFields();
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

            const [categoryValues, salaryValues] = await Promise.all([
                formCategory.validateFields(),
                formStructure.validateFields(),
            ]);

            // Validate total percentage (fixed amounts do not count)
            const totalPercentage = salaryValues.salaryStructures
                ?.filter((item: any) => item.valueType === 'PERCENTAGE')
                .reduce((sum: number, item: any) => sum + (parseFloat(item.value) || 0), 0) || 0;

            if (totalPercentage > 100) {
                toastService.error(`Total percentage (${totalPercentage.toFixed(2)}%) exceeds 100%. Please adjust the values.`);
                setLoading(false);
                return;
            }

            const payload = {
                id: salaryCategoryData?.id,
                categoryName: categoryValues.categoryName,
                salaryTypeId: categoryValues.salaryType,
                workingHours: categoryValues.workingHours,
                status: categoryValues.status,
                otEligible: categoryValues.otEligible !== false,
                salaryStructures: salaryValues.salaryStructures?.map((item: any) => ({
                    variableId: item.variableId,
                    value: item.value,
                    valueType: item.valueType
                })) || []
            };

            const response = await superAdmin.updateSalaryCategory(salaryCategoryData!.id, payload);

            if (response.status === 'success' || response.status) {
                toastService.success(response.message || "Category updated successfully!");
                onSave();
                onCancel();
            } else {
                toastService.error(response.message || response.errmessage || "Failed to update category");
            }

        } catch (error: any) {
            const apiMessage = error.errmessage || error.message;
            toastService.error(apiMessage || "Please fill all required fields correctly!");
        } finally {
            setLoading(false);
        }
    };

    const handleCancel = () => {
        formCategory.resetFields();
        formStructure.resetFields();
        setCurrent(0);
        onCancel();
    };

    return (
        <Modal open={open}
            onCancel={handleCancel}
            footer={null}
            centered
            width="60%"
            styles={{ body: { paddingTop: 40 } }}
            title="Edit Salary Category"
        >
            {dataLoading ? <Skeleton active /> : (
                <>
                    <Steps current={current} style={{ marginBottom: 24 }}>
                        {steps.map(s => <Step key={s.title} title={s.title} />)}
                    </Steps>

                    <Form form={formCategory} layout="vertical">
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
                                        name='salaryType'
                                        label="Salary Type"
                                        rules={[{ required: true, message: 'Please select salary type' }]}
                                    >
                                        <Select placeholder="Select Salary Type" showSearch optionFilterProp="children">
                                            {dropdownData.salaryTypes.map((type) => (
                                                <Select.Option key={type.lookupId} value={type.lookupId}>
                                                    {type.lookupValue}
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
                                    <Form.Item
                                        name="status"
                                        label="Status"
                                        rules={[{ required: true }]}
                                    >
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
                    </Form>

                    <div style={{ display: current === 1 ? 'block' : 'none' }}>
                        <Alert
                            message="Note: Total of the percentage components must not exceed 100%"
                            type="warning"
                            showIcon
                            banner
                            style={{ marginBottom: 12, fontSize: '13px' }}
                        />
                        <Form form={formStructure} layout="vertical">
                            <Form.List name="salaryStructures">
                                {(fields, { add, remove }) => (
                                    <>
                                        {fields.map(({ key, name, ...restField }) => (
                                            <Space key={key} style={{ display: 'flex', marginBottom: 8, justifyContent: 'center' }} align="baseline">
                                                <Form.Item
                                                    {...restField}
                                                    name={[name, 'variableId']}
                                                    rules={[{ required: true, message: 'Missing variable' }]}
                                                    style={{ width: 300 }}
                                                >
                                                    <Select placeholder="Select Variable" showSearch optionFilterProp="children">
                                                        {dropdownData.variableName.map((e) => (
                                                            <Select.Option key={e.id} value={e.id}>
                                                                {e.variableName}
                                                            </Select.Option>
                                                        ))}
                                                    </Select>
                                                </Form.Item>
                                                <Form.Item
                                                    {...restField}
                                                    name={[name, 'valueType']}
                                                    rules={[{ required: true, message: 'Select type' }]}
                                                    style={{ width: 160 }}
                                                >
                                                    <Select placeholder="Value type">
                                                        <Select.Option value="PERCENTAGE">Percentage (%)</Select.Option>
                                                        <Select.Option value="FIXED">Fixed (₹)</Select.Option>
                                                    </Select>
                                                </Form.Item>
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
                                                                style={{ width: 200 }}
                                                            >
                                                                <Input
                                                                    placeholder={isPercent ? 'Percentage (%)' : 'Amount (₹)'}
                                                                    type="number" min="0" max={isPercent ? "100" : undefined} step="0.01"
                                                                    suffix={isPercent ? '%' : '₹'}
                                                                />
                                                            </Form.Item>
                                                        );
                                                    }}
                                                </Form.Item>
                                                {fields.length > 1 && (
                                                    <Button
                                                        type="text"
                                                        danger
                                                        icon={<DeleteOutlined />}
                                                        onClick={() => remove(name)}
                                                    />
                                                )}
                                            </Space>
                                        ))}
                                        <Form.Item>
                                            <Button
                                                type="dashed"
                                                onClick={() => add({ valueType: 'PERCENTAGE' })}
                                                icon={<PlusOutlined />}
                                                size="small"
                                                style={{ width: '200px', margin: '0 auto', display: 'block' }}
                                            >
                                                Add Structure Item
                                            </Button>
                                        </Form.Item>
                                    </>
                                )}
                            </Form.List>
                        </Form>
                    </div>
                    <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "16px" }}>
                        {current > 0 && <Button onClick={prev}>Previous</Button>}
                        {current < steps.length - 1 && <Button type="primary" onClick={next}>Next</Button>}
                        {current === steps.length - 1 && <Button type="primary" loading={loading} icon={<SaveOutlined />} onClick={handleSave}>Update Category</Button>}
                    </div>
                </>
            )}
        </Modal>
    );
};

export default EditSalaryCategoryModal;
