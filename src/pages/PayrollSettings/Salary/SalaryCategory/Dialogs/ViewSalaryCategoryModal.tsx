import React, { useEffect } from "react";
import { Modal, Descriptions, Tag, Table, Divider, Typography, Alert } from "antd";
import { SalaryCategory } from "../SalaryCategory";
import toastService from "../../../../../utils/toastService";

const { Text } = Typography;

interface ViewCategoryModalProps {
    open: boolean;
    onCancel: () => void;
    salaryCategoryData: SalaryCategory | null;
}

const ViewSalaryCategoryModal: React.FC<ViewCategoryModalProps> = ({
    open,
    onCancel,
    salaryCategoryData
}) => {
    // Calculate total percentage from all structures
    const totalPercentage = React.useMemo(() => {
        if (!salaryCategoryData?.salaryStructures) return 0;
        return salaryCategoryData.salaryStructures
            .filter(structure => structure.valueType === 'PERCENTAGE')
            .reduce((sum, structure) => sum + (structure.value || 0), 0);
    }, [salaryCategoryData]);

    // Hook must be called unconditionally - before any early returns
    useEffect(() => {
        if (open && salaryCategoryData && totalPercentage > 100) {
            toastService.error(`Total percentage (${totalPercentage.toFixed(2)}%) exceeds 100%. Please adjust the salary structure.`);
        }
    }, [open, totalPercentage, salaryCategoryData]);

    const columns = [
        {
            title: 'Variable Name',
            dataIndex: 'variableName',
            key: 'variableName',
        },
        {
            title: 'Variable Type',
            dataIndex: 'variableType',
            key: 'variableType',
            render: (type: number) => {
                // 0: Salary, 1: Incentive, 2: Deduction
                const labels = ["Salary", "Incentive", "Deduction"];
                return labels[type] || "Unknown";
            }
        },
        {
            title: 'Value',
            dataIndex: 'value',
            key: 'value',
            render: (val: number, record: any) =>
                record.valueType === 'FIXED' ? `₹${val.toFixed(2)}`
                    : record.valueType === 'PERCENTAGE' ? `${val.toFixed(2)}%`
                    : `${val.toFixed(2)} (type not set)`,
            align: 'right' as const
        }
    ];

    return (
        <Modal
            open={open}
            onCancel={onCancel}
            footer={null}
            centered
            width="60%"
            title="View Salary Category"
        >
            {salaryCategoryData ? (
                <div style={{ padding: '10px 0' }}>
                    {totalPercentage > 100 && (
                        <Alert
                            message="Invalid Salary Structure"
                            description={`Total percentage is ${totalPercentage.toFixed(2)}% which exceeds 100%. The salary structure must be adjusted to not exceed 100%.`}
                            type="error"
                            showIcon
                            style={{ marginBottom: 16 }}
                        />
                    )}

                    <Descriptions bordered column={2} style={{ marginBottom: 24 }}>
                        <Descriptions.Item label="Category Name">{salaryCategoryData.categoryName}</Descriptions.Item>
                        <Descriptions.Item label="Salary Type">{salaryCategoryData.salaryTypeLabel}</Descriptions.Item>
                        <Descriptions.Item label="Working Hours">{salaryCategoryData.workingHours}</Descriptions.Item>
                        <Descriptions.Item label="Status">
                            <Tag color={salaryCategoryData.status ? "green" : "red"}>
                                {salaryCategoryData.status ? "Active" : "Inactive"}
                            </Tag>
                        </Descriptions.Item>
                        <Descriptions.Item label="Overtime" span={2}>
                            <Tag color={salaryCategoryData.otEligible !== false ? "blue" : "default"}>
                                {salaryCategoryData.otEligible !== false ? "Applicable" : "Not applicable"}
                            </Tag>
                            {salaryCategoryData.otEligible === false && (
                                <Text type="secondary"> No overtime on working days; weekly-off and holiday work are unaffected.</Text>
                            )}
                        </Descriptions.Item>
                    </Descriptions>

                    <Divider orientation="left">Salary Structure</Divider>
                    <Table
                        dataSource={salaryCategoryData.salaryStructures || []}
                        columns={columns}
                        pagination={false}
                        size="small"
                        rowKey="variableId"
                        summary={() => (
                            <Table.Summary fixed>
                                <Table.Summary.Row style={{ backgroundColor: '#f0f5ff' }}>
                                    <Table.Summary.Cell index={0} colSpan={2}>
                                        <Text strong>Total Percentage (percentage components only)</Text>
                                    </Table.Summary.Cell>
                                    <Table.Summary.Cell index={1} align="right">
                                        <Text strong style={{ fontSize: '16px', color: totalPercentage > 100 ? '#ff4d4f' : '#1890ff' }}>
                                            {totalPercentage.toFixed(2)}%
                                        </Text>
                                    </Table.Summary.Cell>
                                </Table.Summary.Row>
                            </Table.Summary>
                        )}
                    />
                </div>
            ) : null}
        </Modal>
    );
};

export default ViewSalaryCategoryModal;
