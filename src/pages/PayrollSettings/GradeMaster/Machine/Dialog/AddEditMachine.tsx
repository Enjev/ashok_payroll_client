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
import toastService from "../../../../../utils/toastService";
import { superAdmin } from "../../../../../services/api.services";

const { Option } = Select;

export interface MachineData {
    machineId?: number;
    machineName: string;
    divisionId: number;
    departmentId: number;
    divisionName?: string;
    departmentName?: string;
    isActive: number;
}

interface AddEditMachineProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    machineData: MachineData | null;
    mode?: "add" | "edit";
}

const AddEditMachine: React.FC<AddEditMachineProps> = ({
    open,
    onCancel,
    onSave,
    machineData,
    mode = "add",
}) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);

    const [divisions, setDivisions] = useState<{ id: number; name: string }[]>([]);
    const [departments, setDepartments] = useState<{ id: number; name: string }[]>([]);

    useEffect(() => {
        const fetchLookups = async () => {
            try {
                const [divRes, deptRes] = await Promise.all([
                    superAdmin.getCommonLookups("DIV"),
                    superAdmin.getCommonLookups("DEPT")
                ]);

                if (divRes?.status && divRes.data) {
                    setDivisions(divRes.data.map((item: any) => ({
                        id: item.lookupId || item.id,
                        name: item.lookupValue || item.name
                    })));
                }

                if (deptRes?.status && deptRes.data) {
                    setDepartments(deptRes.data.map((item: any) => ({
                        id: item.lookupId || item.id,
                        name: item.lookupValue || item.name
                    })));
                }
            } catch (error) {
                console.error("Failed to load lookups", error);
            }
        };

        if (open) {
            fetchLookups();
        }
    }, [open]);

    useEffect(() => {
        if (open) {
            if (mode === "edit" && machineData) {
                form.setFieldsValue({
                    machineName: machineData.machineName,
                    divisionId: machineData.divisionId,
                    departmentId: machineData.departmentId,
                    isActive: machineData.isActive === 1 ? "Active" : "Inactive",
                });
            } else {
                form.resetFields();
            }
        }
    }, [open, mode, machineData, form]);

    const handleSubmit = async () => {
        try {
            const values = await form.validateFields();
            setLoading(true);

            const payload = {
                machineName: values.machineName,
                divisionId: values.divisionId,
                departmentId: values.departmentId,
                isActive: values.isActive === "Active" ? 1 : 0,
            };

            if (mode === "edit" && machineData?.machineId) {
                await superAdmin.updateMachine(machineData.machineId, payload);
                toastService.success("Machine updated successfully");
            } else {
                await superAdmin.createMachine(payload);
                toastService.success("Machine added successfully");
            }

            onSave();
            onCancel();
        } catch (error: any) {
            if (error.errorFields) {
                return;
            }
            toastService.error(error?.message || error?.response?.data?.message || "Machine save failed");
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
            title={mode === "add" ? "Add New Machine" : "Edit Machine"}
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
                    isActive: "Active",
                }}
            >
                <Form.Item
                    name="divisionId"
                    label="Division"
                    rules={[{ required: true, message: "Please select division" }]}
                >
                    <Select
                        placeholder="Select division"
                        showSearch
                        optionFilterProp="children"
                    >
                        {divisions.map(div => (
                            <Option key={div.id} value={div.id}>{div.name}</Option>
                        ))}
                    </Select>
                </Form.Item>

                <Form.Item
                    name="departmentId"
                    label="Department"
                    rules={[{ required: true, message: "Please select department" }]}
                >
                    <Select
                        placeholder="Select department"
                        showSearch
                        optionFilterProp="children"
                    >
                        {departments.map(dept => (
                            <Option key={dept.id} value={dept.id}>{dept.name}</Option>
                        ))}
                    </Select>
                </Form.Item>

                <Form.Item
                    name="machineName"
                    label="Machine Name"
                    validateTrigger={["onChange", "onBlur"]}
                    rules={[
                        { required: true, message: "Please enter machine name" },
                        { min: 2, message: "Machine name must be at least 2 characters" },
                        { max: 200, message: "Machine name must not exceed 200 characters" },
                    ]}
                
                    normalize={toProperCase}>
                    <Input placeholder="Enter machine name" />
                </Form.Item>

                <Form.Item
                    name="isActive"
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
                            {mode === "add" ? "Add Machine" : "Update Machine"}
                        </Button>
                    </Space>
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default AddEditMachine;
