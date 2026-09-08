import React, { useEffect, useState } from "react";
import { Form, Input, Modal, Button, Select, InputNumber, Divider } from "antd";
import { CheckOutlined, CloseOutlined } from "@ant-design/icons";
import { superAdmin } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";

export interface WorkGradeData {
  id?: number;
  grade: string;
  divisionId?: number;
  departmentId?: number;
  workCapacityId?: number | number[];
  jobDetailId?: number | number[];
  divisionName?: string;
  departmentName?: string;
  workCapacityName?: string;
  jobDetailName?: string;
  efficiency?: number;
  salary?: number;
  status?: number;
}

interface CreateWorkGradeProps {
  open: boolean;
  onCancel: () => void;
  onSuccess: (data: WorkGradeData) => void;
  editData: WorkGradeData | null;
}

const CreateWorkGrade: React.FC<CreateWorkGradeProps> = ({
  open,
  onCancel,
  onSuccess,
  editData,
}) => {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [workCapacityOpen, setWorkCapacityOpen] = useState(false);
  const [jobDetailOpen, setJobDetailOpen] = useState(false);

  const selectedWorkCapacities = Form.useWatch('workCapacityId', form);
  const selectedJobDetails = Form.useWatch('jobDetailId', form);
  const hasWorkCapacities = selectedWorkCapacities && selectedWorkCapacities.length > 0;
  const hasJobDetails = selectedJobDetails && selectedJobDetails.length > 0;

  const [divisions, setDivisions] = useState<{ id: number; name: string }[]>([]);
  const [departments, setDepartments] = useState<{ id: number; name: string }[]>([]);
  const [workCapacities, setWorkCapacities] = useState<{ id: number; name: string }[]>([]);
  const [jobDetails, setJobDetails] = useState<{ id: number; name: string }[]>([]);
  const [loadingLookups, setLoadingLookups] = useState(false);

  const extractArray = (res: any): any[] => {
    if (!res) return [];
    if (Array.isArray(res)) return res;
    if (Array.isArray(res.data)) return res.data;
    if (Array.isArray(res.data?.content)) return res.data.content;
    return [];
  };

  useEffect(() => {
    if (open) {
      fetchLookups();
      if (editData) {
        form.setFieldsValue({
          grade: editData.grade,
          divisionId: editData.divisionId,
          departmentId: editData.departmentId,
          workCapacityId: editData.workCapacityId,
          jobDetailId: editData.jobDetailId,
          efficiency: editData.efficiency,
          salary: editData.salary,
          status: editData.status,
        });
      } else {
        form.resetFields();
      }
    }
  }, [open, editData, form]);

  const fetchLookups = async () => {
    setLoadingLookups(true);
    try {
      const [divRes, deptRes, wcRes, jdRes] = await Promise.allSettled([
        superAdmin.getCommonLookups("DIV"),
        superAdmin.getCommonLookups("DEPT"),
        superAdmin.getAllActiveWorkCapacities(),
        superAdmin.getAllActiveJobDetails()
      ]);

      if (divRes.status === "fulfilled") {
        setDivisions(extractArray(divRes.value).map(d => ({ id: d.lookupId, name: d.lookupValue })));
      }
      if (deptRes.status === "fulfilled") {
        setDepartments(extractArray(deptRes.value).map(d => ({ id: d.lookupId, name: d.lookupValue })));
      }
      if (wcRes.status === "fulfilled") {
        setWorkCapacities(extractArray(wcRes.value).map(wc => ({ id: wc.capacityId, name: wc.capacityName })));
      }
      if (jdRes.status === "fulfilled") {
        const extracted = extractArray(jdRes.value);
        const mapped = extracted.map(jd => ({ id: jd.jobDetailId, name: jd.jobDetailName }));
        setJobDetails(mapped);
      }
    } catch (error) {
      console.error("fetchLookups error", error);
      toastService.error("Failed to load dropdown options");
    } finally {
      setLoadingLookups(false);
    }
  };

  const handleFinish = async (values: any) => {
    setSubmitting(true);
    try {
      const payload = {
        grade: values.grade,
        divisionId: values.divisionId,
        departmentId: values.departmentId,
        workCapacityId: values.workCapacityId,
        jobDetailId: values.jobDetailId,
        efficiency: values.efficiency,
        salary: values.salary,
        isActive: editData && values.status !== undefined ? values.status : 1,
      };

      if (editData && editData.id) {
        const response = await superAdmin.updateWorkGrade(editData.id, payload);
        toastService.success("Work Grade updated successfully");
        onSuccess({ ...response, status: response.isActive });
      } else {
        const response = await superAdmin.createWorkGrade(payload);
        toastService.success("Work Grade added successfully");
        onSuccess({ ...response, status: response.isActive });
      }
    } catch (error: any) {
      const rawMsg = typeof error === "string"
        ? error
        : (error?.response?.data?.message || error?.message || "");
      const lower = (rawMsg || "").toLowerCase();
      if (
        lower.includes("already exists") ||
        lower.includes("duplicate") ||
        lower.includes("unique") ||
        lower.includes("constraint")
      ) {
        toastService.error("Value already exists");
      } else {
        toastService.error(rawMsg || "Failed to save Work Grade");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={editData ? "Edit Work Grade" : "Add Work Grade"}
      open={open}
      onCancel={onCancel}
      footer={null}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        initialValues={{ status: 1 }}
      >
        <Form.Item
          label="Division"
          name="divisionId"
          rules={[{ required: true, message: "Please select a Division" }]}
        >
          <Select placeholder="Select Division" loading={loadingLookups} disabled={!!editData}>
            {divisions.map((d) => (
              <Select.Option key={d.id} value={d.id}>{d.name}</Select.Option>
            ))}
          </Select>
        </Form.Item>

        <Form.Item
          label="Department"
          name="departmentId"
          rules={[{ required: true, message: "Please select a Department" }]}
        >
          <Select placeholder="Select Department" loading={loadingLookups} disabled={!!editData}>
            {departments.map((d) => (
              <Select.Option key={d.id} value={d.id}>{d.name}</Select.Option>
            ))}
          </Select>
        </Form.Item>

        <Form.Item
          label="Grade"
          name="grade"
          rules={[{ required: true, message: "Please enter Work Grade name" }]}
        >
          <Input placeholder="Enter Work Grade name" disabled={!!editData} />
        </Form.Item>

        <Form.Item
          label="Work Capacity"
          name="workCapacityId"
          rules={[{ required: true, message: "Please select a Work Capacity" }]}
        >
          <Select 
            mode="multiple" 
            placeholder="Select Work Capacity" 
            loading={loadingLookups} 
            disabled={!!editData}
            open={workCapacityOpen}
            onDropdownVisibleChange={(visible) => setWorkCapacityOpen(visible)}
            dropdownRender={(menu) => (
              <>
                {menu}
                {hasWorkCapacities && (
                  <>
                    <Divider style={{ margin: '8px 0' }} />
                    <div style={{ padding: '0 8px 4px', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                      <Button type="default" size="small" icon={<CloseOutlined style={{ color: 'red' }} />} onClick={() => form.setFieldsValue({ workCapacityId: [] })} />
                      <Button type="primary" size="small" icon={<CheckOutlined />} onClick={() => setWorkCapacityOpen(false)} />
                    </div>
                  </>
                )}
              </>
            )}
          >
            {workCapacities.map((wc) => (
              <Select.Option key={wc.id} value={wc.id}>{wc.name}</Select.Option>
            ))}
          </Select>
        </Form.Item>

        <Form.Item
          label="Job Description"
          name="jobDetailId"
          rules={[{ required: true, message: "Please select a Job Description" }]}
        >
          <Select 
            mode="multiple" 
            placeholder="Select Job Description" 
            loading={loadingLookups} 
            disabled={!!editData}
            open={jobDetailOpen}
            onDropdownVisibleChange={(visible) => setJobDetailOpen(visible)}
            dropdownRender={(menu) => (
              <>
                {menu}
                {hasJobDetails && (
                  <>
                    <Divider style={{ margin: '8px 0' }} />
                    <div style={{ padding: '0 8px 4px', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                      <Button type="default" size="small" icon={<CloseOutlined style={{ color: 'red' }} />} onClick={() => form.setFieldsValue({ jobDetailId: [] })} />
                      <Button type="primary" size="small" icon={<CheckOutlined />} onClick={() => setJobDetailOpen(false)} />
                    </div>
                  </>
                )}
              </>
            )}
          >
            {jobDetails.map((jd) => (
              <Select.Option key={jd.id} value={jd.id}>{jd.name}</Select.Option>
            ))}
          </Select>
        </Form.Item>

        <Form.Item
          label="Efficiency %"
          name="efficiency"
        >
          <InputNumber style={{ width: '100%' }} placeholder="Enter Efficiency %" min={0} max={100} />
        </Form.Item>

        <Form.Item
          label="Salary"
          name="salary"
        >
          <InputNumber style={{ width: '100%' }} placeholder="Enter Salary" min={0} />
        </Form.Item>

        {editData && (
          <Form.Item
            label="Status"
            name="status"
            rules={[{ required: true, message: "Please select status" }]}
          >
            <Select>
              <Select.Option value={1}>Active</Select.Option>
              <Select.Option value={0}>Inactive</Select.Option>
            </Select>
          </Form.Item>
        )}

        <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
          <Button onClick={onCancel} style={{ marginRight: 8 }}>
            Cancel
          </Button>
          <Button type="primary" htmlType="submit" loading={submitting}>
            {editData ? "Update" : "Save"}
          </Button>
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default CreateWorkGrade;
