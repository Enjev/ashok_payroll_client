import React, { useEffect, useState } from "react";
import {
    Modal,
    Form,
    Select,
    Button,
    Space,
    InputNumber,
    Row,
    Col,
} from "antd";
import toastService from "../../../../../utils/toastService";
import { superAdmin } from "../../../../../services/api.services";

const { Option } = Select;

export interface TravelDeductionData {
    id?: number;
    salaryCategoryId: number;
    salaryCategoryName?: string;
    variableType: number;
    variableId: number;
    variableName?: string;
    accommodationProvided: number;
    deductionAmountPerDay: number;
    kmRangeFrom?: number | null;
    kmRangeTo?: number | null;
    distanceType?: string | null;
    status: 0 | 1;
}

interface AddEditTravelDeductionProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    initialData: TravelDeductionData | null;
    mode?: "add" | "edit";
}

const AddEditTravelDeduction: React.FC<AddEditTravelDeductionProps> = ({
    open,
    onCancel,
    onSave,
    initialData,
    mode = "add",
}) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);
    const [categories, setCategories] = useState<{ id: number; categoryName: string }[]>([]);
    const [variables, setVariables] = useState<{ id: number; variableName: string; type: number }[]>([]);
    const [accommodations, setAccommodations] = useState<any[]>([]);

    useEffect(() => {
        if (open) {
            fetchData();
        }
    }, [open]);

    const fetchData = async () => {
        try {
            const [catRes, accomRes, varRes] = await Promise.all([
                superAdmin.getAllCategories(),
                superAdmin.getCommonLookups("ACCOMMODATION"),
                superAdmin.getAllVariables()
            ]);

            if (catRes?.data) setCategories(catRes.data);
            if (accomRes?.data) setAccommodations(accomRes.data);
            if (varRes?.data) {
                // Filter to only Deduction variables (type = 2)
                const deductionVars = varRes.data.filter((v: any) => v.type === 2);
                setVariables(deductionVars);
            }
        } catch (error) {
            toastService.error("Failed to fetch dependencies");
        }
    };

    useEffect(() => {
        if (open) {
            if (mode === "edit" && initialData) {
                form.setFieldsValue({
                    salaryCategoryId: initialData.salaryCategoryId,
                    variableType: 2, // Deduction
                    variableId: initialData.variableId,
                    accommodationProvided: initialData.accommodationProvided,
                    deductionAmountPerDay: initialData.deductionAmountPerDay,
                    kmRangeFrom: initialData.kmRangeFrom,
                    kmRangeTo: initialData.kmRangeTo,
                    distanceType: initialData.distanceType || "Short Distance",
                    status: initialData.status === 1 ? "Active" : "Inactive",
                });
            } else {
                form.resetFields();
                form.setFieldsValue({
                    variableType: 2,
                    accommodationProvided: 0,
                    distanceType: "Short Distance",
                    status: "Active",
                });
            }
        }
    }, [open, mode, initialData, form]);

    const handleCancel = () => {
        form.resetFields();
        onCancel();
    };

    const handleSubmit = async () => {
        try {
            const values = await form.validateFields();
            setLoading(true);

            if (values.kmRangeFrom != null && values.kmRangeTo != null && Number(values.kmRangeFrom) >= Number(values.kmRangeTo)) {
                toastService.error("'From' KM must be less than 'To' KM");
                return;
            }

            const payload = {
                salaryCategoryId: values.salaryCategoryId,
                variableType: 2, // Fixed Deduction
                variableId: values.variableId,
                accommodationProvided: values.accommodationProvided,
                deductionAmountPerDay: values.deductionAmountPerDay,
                kmRangeFrom: values.kmRangeFrom ?? null,
                kmRangeTo: values.kmRangeTo ?? null,
                distanceType: values.distanceType,
                status: values.status === "Active" ? 1 : 0,
            };

            let response;
            if (mode === "add") {
                response = await superAdmin.createTravelDeduction(payload);
            } else {
                if (!initialData?.id) {
                    toastService.error("ID is missing");
                    return;
                }
                response = await superAdmin.updateTravelDeduction(initialData.id, payload);
            }

            if (response.status) {
                toastService.success(
                    mode === "add"
                        ? "Travel deduction rule added successfully"
                        : "Travel deduction rule updated successfully"
                );
                onSave();
            } else {
                toastService.error(response.errmessage || "Failed to save travel deduction");
            }

        } catch (error: any) {
            if (error.errorFields) {
                return;
            }
            const errorMessage = error?.response?.data?.message || error?.message || "An error occurred";
            toastService.error(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal
            title={mode === "add" ? "Add Travel Deduction Rule" : "Edit Travel Deduction Rule"}
            open={open}
            onCancel={handleCancel}
            footer={null}
            maskClosable={false}
            width={620}
        >
            <Form
                form={form}
                layout="vertical"
                onFinish={handleSubmit}
            >
                <Row gutter={16}>
                    <Col span={12}>
                        <Form.Item
                            name="salaryCategoryId"
                            label="Salary Category"
                            rules={[{ required: true, message: "Please select salary category" }]}
                        >
                            <Select placeholder="Select category" showSearch optionFilterProp="children">
                                {categories.map(cat => (
                                    <Option key={cat.id} value={cat.id}>
                                        {cat.categoryName}
                                    </Option>
                                ))}
                            </Select>
                        </Form.Item>
                    </Col>
                    <Col span={12}>
                        <Form.Item
                            name="variableType"
                            label="Variable Type"
                            rules={[{ required: true, message: "Required" }]}
                        >
                            <Select disabled>
                                <Option value={2}>Deduction</Option>
                            </Select>
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col span={12}>
                        <Form.Item
                            name="variableId"
                            label="Variable Name"
                            rules={[{ required: true, message: "Please select a variable" }]}
                        >
                            <Select
                                placeholder="Select deduction variable"
                                showSearch
                                optionFilterProp="children"
                            >
                                {variables.map(v => (
                                    <Option key={v.id} value={v.id}>{v.variableName}</Option>
                                ))}
                            </Select>
                        </Form.Item>
                    </Col>
                    <Col span={12}>
                        <Form.Item
                            name="accommodationProvided"
                            label="Accommodation"
                            rules={[{ required: true, message: "Please select accommodation" }]}
                        >
                            <Select placeholder="Select accommodation" showSearch optionFilterProp="children">
                                {accommodations.map(acc => (
                                    <Option key={acc.lookupId || acc.id} value={acc.lookupId || acc.id}>
                                        {acc.lookupValue || acc.name}
                                    </Option>
                                ))}
                            </Select>
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col span={12}>
                        <Form.Item
                            label="KM Range"
                            required
                        >
                            <Space.Compact style={{ width: '100%' }}>
                                <Form.Item
                                    name="kmRangeFrom"
                                    noStyle
                                    dependencies={["kmRangeTo"]}
                                    rules={[
                                        { required: true, message: "From KM is required" },
                                        ({ getFieldValue }) => ({
                                            validator(_, value) {
                                                const toVal = getFieldValue("kmRangeTo");
                                                if (value !== undefined && value !== null && value !== "" && toVal !== undefined && toVal !== null && toVal !== "") {
                                                    if (Number(value) >= Number(toVal)) {
                                                        return Promise.reject(new Error("'From' KM must be less than 'To' KM"));
                                                    }
                                                }
                                                return Promise.resolve();
                                            },
                                        }),
                                    ]}
                                >
                                    <InputNumber 
                                        placeholder="From (KM)" 
                                        style={{ width: '50%' }} 
                                        min={0} 
                                    />
                                </Form.Item>
                                <Form.Item
                                    name="kmRangeTo"
                                    noStyle
                                    dependencies={["kmRangeFrom"]}
                                    rules={[
                                        { required: true, message: "To KM is required" },
                                        ({ getFieldValue }) => ({
                                            validator(_, value) {
                                                const fromVal = getFieldValue("kmRangeFrom");
                                                if (value !== undefined && value !== null && value !== "" && fromVal !== undefined && fromVal !== null && fromVal !== "") {
                                                    if (Number(fromVal) >= Number(value)) {
                                                        return Promise.reject(new Error("'To' KM must be greater than 'From' KM"));
                                                    }
                                                }
                                                return Promise.resolve();
                                            },
                                        }),
                                    ]}
                                >
                                    <InputNumber 
                                        placeholder="To (KM)" 
                                        style={{ width: '50%' }} 
                                        min={0} 
                                    />
                                </Form.Item>
                            </Space.Compact>
                        </Form.Item>
                    </Col>
                    <Col span={12}>
                        <Form.Item
                            name="distanceType"
                            label="Distance"
                            rules={[{ required: true, message: "Please select distance type" }]}
                        >
                            <Select placeholder="Select Distance">
                                <Option value="Long Distance">Long Distance</Option>
                                <Option value="Short Distance">Short Distance</Option>
                            </Select>
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col span={12}>
                        <Form.Item
                            name="deductionAmountPerDay"
                            label="Deduction Amount Per Day (₹)"
                            rules={[{ required: true, message: "Required" }]}
                        >
                            <InputNumber 
                                placeholder="Amount" 
                                style={{ width: '100%' }} 
                                min={0} 
                            />
                        </Form.Item>
                    </Col>
                    <Col span={12}>
                        <Form.Item
                            name="status"
                            label="Status"
                            rules={[{ required: true, message: "Please select status" }]}
                        >
                            <Select placeholder="Select status">
                                <Option value="Active">Active</Option>
                                <Option value="Inactive">Inactive</Option>
                            </Select>
                        </Form.Item>
                    </Col>
                </Row>

                <Form.Item style={{ marginBottom: 0, textAlign: "right", marginTop: 12 }}>
                    <Space>
                        <Button onClick={handleCancel}>Cancel</Button>
                        <Button
                            type="primary"
                            htmlType="submit"
                            loading={loading}
                        >
                            {mode === "add" ? "Add Rule" : "Update Rule"}
                        </Button>
                    </Space>
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default AddEditTravelDeduction;
