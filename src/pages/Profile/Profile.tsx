import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Card, Typography, Row, Col, Tabs, Form, Input, Button, Space, Tag, Divider, Dropdown, Flex
} from "antd";
import {
  UserOutlined, MailOutlined, PhoneOutlined, EditOutlined, LockOutlined, EllipsisOutlined
} from "@ant-design/icons";
import { useAuth } from "../../route/AppContext";
import { authService, userService } from "../../services/api.services";
import toastService from "../../utils/toastService";
import "./Profile.css";

import SalaryDetailsTab from "../Employee/ViewEditEmployee/Dialog/Tabs/SalaryDetailsTab";
// import InvestmentsTab from "../Employee/ViewEditEmployee/Dialog/Tabs/InvestmentsTab";
import PayslipsTab from "../Employee/ViewEditEmployee/Dialog/Tabs/PayslipsTab";
import LoansTab from "../Employee/ViewEditEmployee/Dialog/Tabs/LoansTab";

import ReleaseItDeclarationDrawer from "./ReleaseItDeclarationDrawer";
import ReleasePoiDrawer from "./ReleasePoiDrawer";
import RefreshableAvatar from "../../components/RefreshableAvatar";

const { Title, Text } = Typography;

const InfoRow = ({ label, value }: { label: string; value: any }) => (
  <Row style={{ marginBottom: 12 }}>
    <Col span={10}>
      <Text strong style={{ color: "#595959" }}>{label}</Text>
    </Col>
    <Col span={14}>
      <Text style={{ color: "#262626" }}>{value || "-"}</Text>
    </Col>
  </Row>
);

const SectionCard = ({ title, children, style }: any) => (
  <Card
    title={<Text strong style={{ fontSize: 16 }}>{title}</Text>}
    style={{ borderBottom: "2px solid #f0f0f0", ...style }}
    styles={{ body: { padding: "16px 24px" } }}
  >
    {children}
  </Card>
);

const EditableTitle = ({ label }: { label: string }) => {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
      <span>{label}</span>
    </div>
  );
};

const Profile: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [profileData, setProfileData] = useState<any>(null);

  const [isItDrawerOpen, setIsItDrawerOpen] = useState(false);
  const [isPoiDrawerOpen, setIsPoiDrawerOpen] = useState(false);

  useEffect(() => {
    fetchProfileData();
  }, []);

  const fetchProfileData = async () => {
    setLoading(true);
    try {
      const response = await userService.getOwnProfile();
      if (response && response.data) {
        setProfileData(response.data);
      }
    } catch (error) {
      // Profile fetch errors are non-critical; leave the page empty
    } finally {
      setLoading(false);
    }
  };

  // The API now returns the full ViewEmployeeResponse object
  const employee = profileData?.employee || {};
  const fitness = profileData?.employeeFitness || {};
  const job = profileData?.employeeJob || profileData?.jobDetail || {};
  const addresses = profileData?.employeeAddress || [];
  const currentAddress = addresses.find((a: any) => a.addressType === "CURRENT") || addresses[0] || {};
  const permanentAddress = addresses.find((a: any) => a.addressType === "PERMANENT") || {};
  const benefits = profileData?.employeeBenefits || {};
  const education = profileData?.employeeEducation || [];
  const experience = profileData?.employeeExperience || [];
  const family = profileData?.employeeFamilyData || [];
  const kyc = profileData?.employeeIdProof || [];
  const bank = profileData?.employeeBankAcc || [];

  const u = user as any;

  // Compute common values
  const fullName = `${employee.firstName || u?.first_name || ''} ${employee.middleName ? employee.middleName + ' ' : ''}${employee.lastName || u?.last_name || ''}`.trim();
  const emailId = employee.emailId || u?.email || "";
  const mobileNo = employee.mobile ? `${employee.mobile}` : u?.phone || "";

  const overviewContent = (
    <Row gutter={[24, 0]} style={{ marginTop: 24 }}>
      <Col xs={24} lg={12} className="employee-view-left-col">
        {/* Basic Info */}
        <SectionCard title={<EditableTitle label="Basic Information" />}>
          <Row gutter={[16, 0]}>
            <Col span={12}>
              <InfoRow label="First Name" value={employee.firstName} />
              <InfoRow label="Last Name" value={employee.lastName} />
              <InfoRow label="Middle Name" value={employee.middleName} />
              <InfoRow label="Gender" value={employee.gender} />
              <InfoRow label="Date of Birth" value={employee.dateOfBirth} />
              <InfoRow label="Mother Tongue" value={employee.motherTongue} />
            </Col>
            <Col span={12}>
              <InfoRow label="Marital Status" value={employee.maritalStatus} />
              <InfoRow label="Nationality" value={employee.nationality} />
              <InfoRow label="Role" value={employee.roleDisplayNames?.length > 0 ? employee.roleDisplayNames.join(", ") : "-"} />
            </Col>
          </Row>
        </SectionCard>

        {/* Benefits */}
        <SectionCard title={<EditableTitle label="Benefits" />}>
          <Row gutter={[16, 0]}>
            <Col span={12}>
              <InfoRow label="PF Eligible" value={benefits.pf === "Yes" || benefits.pf === true ? "Yes" : "No"} />
              <InfoRow label="PF No" value={benefits.pfNo} />
              <InfoRow label="UAN No" value={benefits.uanNo} />
              <InfoRow label="ESI Eligible" value={benefits.esi === "Yes" || benefits.esi === true ? "Yes" : "No"} />
              <InfoRow label="Residence" value={benefits.residence === "Yes" || benefits.residence === true ? "Yes" : "No"} />
            </Col>
            <Col span={12}>
              <InfoRow label="ESI No" value={benefits.esiNo} />
              <InfoRow label="Voluntary PF %" value={benefits.voluntaryPfPercent} />
              <InfoRow label="Travel" value={benefits.travel === "Yes" || benefits.travel === true ? "Yes" : "No"} />
              <InfoRow label="Food" value={benefits.food === "Yes" || benefits.food === true ? "Yes" : "No"} />
            </Col>
          </Row>
        </SectionCard>

        {/* Reporting Manager */}
        <SectionCard title={<EditableTitle label="Reporting Manager" />}>
          {job.reportingManagers && job.reportingManagers.length > 0 ? (
            <div>
              {job.reportingManagers.map((manager: any, idx: number) => (
                <div key={idx} style={{ marginBottom: idx < job.reportingManagers.length - 1 ? 12 : 0 }}>
                  {idx > 0 && <Divider style={{ margin: "12px 0" }} />}
                  <Text strong style={{ color: "#1890ff", marginBottom: 8, display: "block" }}>{idx + 1}.</Text>
                  <InfoRow label="Employee No" value={manager.empNo} />
                  <InfoRow label="Name" value={manager.empName} />
                </div>
              ))}
            </div>
          ) : (
            <Text type="secondary">
              {job.reportingToName ? `${job.reportingToName}` : "No reporting manager assigned"}
            </Text>
          )}
        </SectionCard>

        {/* Bank Accounts */}
        <SectionCard title={<EditableTitle label="Bank Accounts" />}>
          {bank.length === 0 && <Text type="secondary">No bank accounts added.</Text>}
          {bank.map((b: any, idx: number) => (
            <div key={idx} style={{ marginBottom: idx < bank.length - 1 ? 16 : 0 }}>
              {idx > 0 && <Divider style={{ margin: "12px 0" }} />}
              <Text strong style={{ color: "#1890ff", display: "block", marginBottom: 8 }}>
                {b.bankName} {b.isPrimary && <Tag color="green" style={{ marginLeft: 8 }}>Primary</Tag>}
              </Text>
              <Row gutter={[16, 0]}>
                <Col span={12}>
                  <InfoRow label="Branch" value={b.branchName} />
                  <InfoRow label="IFSC Code" value={b.ifscCode} />
                  <InfoRow label="Account No" value={b.accountNo} />
                </Col>
                <Col span={12}>
                  <InfoRow label="Name in Bank" value={b.nameOnKYC || b.nameInBank} />
                  <InfoRow label="Account Type" value={b.accountType} />
                  <InfoRow label="Status" value={b.status} />
                </Col>
              </Row>
            </div>
          ))}
        </SectionCard>

        {/* Fitness & Health */}
        <SectionCard title={<EditableTitle label="Fitness & Health" />}>
          <Row gutter={[16, 0]}>
            <Col span={12}>
              <InfoRow label="Blood Group" value={fitness.bloodGroup} />
              <InfoRow label="Height (cm)" value={fitness.height} />
              <InfoRow label="Weight (kg)" value={fitness.weight} />
              <InfoRow label="Handicap Category" value={fitness.handicapCategory} />
            </Col>
            <Col span={12}>
              <InfoRow label="ID Mark 1" value={fitness.identificationMark1 || fitness.idMark1} />
              <InfoRow label="ID Mark 2" value={fitness.identificationMark2 || fitness.idMark2} />
              <InfoRow label="Physical Challenge" value={fitness.physicalChallenge === "Yes" || fitness.physicalChallenge === true ? "Yes" : "No"} />
            </Col>
          </Row>
        </SectionCard>

        {/* Experience */}
        <SectionCard title={<EditableTitle label="Experience" />}>
          {experience.length === 0 && <Text type="secondary">No experience details added.</Text>}
          {experience.map((exp: any, idx: number) => (
            <div key={idx} style={{ marginBottom: idx < experience.length - 1 ? 16 : 0 }}>
              {idx > 0 && <Divider style={{ margin: "12px 0" }} />}
              <Text strong style={{ color: "#1890ff", display: "block", marginBottom: 8 }}>
                {exp.designation} at {exp.company}
              </Text>
              <InfoRow label="Period" value={exp.period} />
              <InfoRow label="Responsibility" value={exp.responsibility} />
              <InfoRow label="Skills" value={exp.specialitySkill} />
            </div>
          ))}
        </SectionCard>
      </Col>

      <Col xs={24} lg={12} className="employee-view-right-col">
        {/* Job Info */}
        <SectionCard title={<EditableTitle label="Job Information" />}>
          <Row gutter={[16, 0]}>
            <Col span={12}>
              <InfoRow label="Date of Joining" value={job.dateOfJoining} />
              <InfoRow label="Job Type" value={job.category} />
              <InfoRow label="Salary Category" value={job.salaryCategoryName} />
              <InfoRow label="Division" value={job.division} />
              <InfoRow label="Branch" value={job.branchName} />
            </Col>
            <Col span={12}>
              <InfoRow label="Department" value={job.department} />
              <InfoRow label="Designation" value={job.designation} />
              <InfoRow label="Week Off" value={job.weekOffDayLabel || "-"} />
              <InfoRow label="Accommodation" value={job.accommodationName} />
            </Col>
          </Row>
        </SectionCard>

        {/* Contact Information */}
        <SectionCard title={<EditableTitle label="Contact Information" />}>
          <InfoRow label="Email" value={employee.emailId} />
          <InfoRow label="Residence Email" value={employee.resEmailId} />
          <InfoRow label="Mobile Number" value={employee.mobile ? `${employee.mobileCountryCode || ""} ${employee.mobile}`.trim() : "-"} />
          <InfoRow label="Residence Mobile" value={employee.altMobile ? `${employee.altMobileCountryCode || ""} ${employee.altMobile}`.trim() : "-"} />
        </SectionCard>

        {/* Address */}
        <SectionCard title={<EditableTitle label="Address" />}>
          <Text strong style={{ color: "#595959", display: "block", marginBottom: 8 }}>Current Address</Text>
          <InfoRow label="Street Name / House No" value={currentAddress.address} />
          <InfoRow label="Town/Postal" value={currentAddress.townPostal} />
          <InfoRow label="District" value={currentAddress.district || currentAddress.districtName} />
          <InfoRow label="State" value={currentAddress.state || currentAddress.stateName} />
          <InfoRow label="Country" value={currentAddress.nation || currentAddress.countryName} />

          <Divider style={{ margin: "16px 0" }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: 8 }}>
            <Text strong style={{ color: "#595959" }}>Permanent Address</Text>
            {(!permanentAddress.address || (
              permanentAddress.address === currentAddress.address &&
              permanentAddress.townPostal === currentAddress.townPostal &&
              permanentAddress.districtGeoId === currentAddress.districtGeoId
            )) && (
                <Tag color="blue" bordered={false} style={{ fontSize: 10 }}>Same as Current</Tag>
              )}
          </div>

          {permanentAddress.address && !(
            permanentAddress.address === currentAddress.address &&
            permanentAddress.townPostal === currentAddress.townPostal &&
            permanentAddress.districtGeoId === currentAddress.districtGeoId
          ) && (
              <>
                <InfoRow label="Street Name / House No" value={permanentAddress.address} />
                <InfoRow label="Town/Postal" value={permanentAddress.townPostal} />
                <InfoRow label="District" value={permanentAddress.district || permanentAddress.districtName} />
                <InfoRow label="State" value={permanentAddress.state || permanentAddress.stateName} />
                <InfoRow label="Country" value={permanentAddress.nation || permanentAddress.countryName} />
              </>
            )}
        </SectionCard>

        {/* ID Proof */}
        <SectionCard title={<EditableTitle label="ID Proof" />}>
          {kyc.length === 0 && <Text type="secondary">No ID proofs added.</Text>}
          {kyc.map((k: any, idx: number) => (
            <div key={idx} style={{ marginBottom: idx < kyc.length - 1 ? 16 : 0 }}>
              {idx > 0 && <Divider style={{ margin: "12px 0" }} />}
              <Text strong style={{ color: "#1890ff", display: "block", marginBottom: 8 }}>{k.kycType}</Text>
              <InfoRow label="Name on KYC" value={k.nameOnKYC} />
              <InfoRow label="KYC Number" value={k.kycNo} />
              <InfoRow label="Expiry Date" value={k.expiryDate ? new Date(k.expiryDate).toLocaleDateString("en-GB") : "-"} />
            </div>
          ))}
        </SectionCard>

        {/* Education */}
        <SectionCard title={<EditableTitle label="Education" />}>
          {education.length === 0 && <Text type="secondary">No education details added.</Text>}
          {education.map((edu: any, idx: number) => (
            <div key={idx} style={{ marginBottom: idx < education.length - 1 ? 16 : 0 }}>
              {idx > 0 && <Divider style={{ margin: "12px 0" }} />}
              <Text strong style={{ color: "#1890ff", display: "block", marginBottom: 8 }}>{edu.qualification}</Text>
              <InfoRow label="Institution" value={edu.institution} />
              <InfoRow label="University/Board" value={edu.universityBoard} />
              <InfoRow label="Department" value={edu.department} />
              <InfoRow label="Rank/Score" value={edu.score || edu.rank} />
              <InfoRow label="Year of Pass" value={edu.yearPass || edu.yearOfPass} />
            </div>
          ))}
        </SectionCard>

        {/* Family */}
        <SectionCard title={<EditableTitle label="Family" />}>
          {family.length === 0 && <Text type="secondary">No family details added.</Text>}
          {family.map((fam: any, idx: number) => (
            <div key={idx} style={{ marginBottom: idx < family.length - 1 ? 16 : 0 }}>
              {idx > 0 && <Divider style={{ margin: "12px 0" }} />}
              <Text strong style={{ color: "#1890ff", display: "block", marginBottom: 8 }}>
                {fam.relationName} ({fam.relationType})
              </Text>
              <Row gutter={[16, 0]}>
                <Col span={12}>
                  <InfoRow label="Date of Birth" value={fam.dateOfBirth} />
                  <InfoRow label="Mobile" value={fam.mobile} />
                </Col>
                <Col span={12}>
                  <InfoRow label="Occupation" value={fam.occupation} />
                  <InfoRow label="Heirship Status" value={fam.heirshipStatus === "Yes" || fam.heirshipStatus === true ? "Yes" : "No"} />
                  <InfoRow label="Heirship %" value={fam.heirshipPercent} />
                </Col>
              </Row>
            </div>
          ))}
        </SectionCard>
      </Col>
    </Row>
  );

  const empId = employee.employeeNo || u?.empNo || "";

  const items = [
    { key: "1", label: "Overview", children: overviewContent },
    { key: "2", label: "Salary Details", children: <div style={{ marginTop: 16 }}><SalaryDetailsTab empNo={empId} isProfileView={true} /></div> },
    // { key: "3", label: "Investments", children: <div style={{ marginTop: 16 }}><InvestmentsTab empNo={empId} /></div> },
    { key: "4", label: "Payslips & Forms", children: <div style={{ marginTop: 16 }}><PayslipsTab empNo={empId} /></div> },
    { key: "5", label: "Loans", children: <div style={{ marginTop: 16 }}><LoansTab empNo={empId} /></div> },
  ];

  return (
    <div className="profile-container">
      {/* Top Header with 3-Dot Menu */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '16px', paddingRight: '0px' }}>
        <Dropdown
          menu={{
            items: [
              {
                key: "1",
                label: "Release IT Declaration",
                onClick: () => setIsItDrawerOpen(true),
              },
              {
                key: "2",
                label: "Release Proof Of Investments",
                onClick: () => setIsPoiDrawerOpen(true),
              },
              {
                type: "divider",
              },
              {
                key: "3",
                label: "Apply for Resignation",
                onClick: () => navigate("/employee/exitprocess/apply-resignation"),
                danger: true,
              },
            ],
          }}
        >
          <Button icon={<EllipsisOutlined />} style={{ color: "#000000", opacity: 1 }} />
        </Dropdown>
      </div>

      {/* Hero Section */}
      <Card className="profile-hero-card" styles={{ body: { padding: '20px 24px' } }}>
        <Row justify="space-between" align="middle" wrap={true} gutter={[16, 16]}>
          {/* Left Area */}
          <Col>
            <Space size={20} align="start">
              <RefreshableAvatar
                size={80}
                icon={<UserOutlined />}
                src={employee.employeePhotoId || undefined}
                className="profile-avatar"
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
                <Title level={4} className="hero-name">
                  {fullName || "NAME NOT PROVIDED"}
                </Title>

                <Space size={16} align="center">
                  <Text className="hero-subtext">{employee.employeeNo || u?.empNo || "N/A"}</Text>
                </Space>

                <Space size={12}>
                  {emailId && (
                    <div className="contact-badge-email">
                      <MailOutlined /> {emailId}
                    </div>
                  )}
                  {mobileNo && (
                    <div className="contact-badge-phone">
                      <PhoneOutlined /> {mobileNo}
                    </div>
                  )}
                </Space>
              </div>
            </Space>
          </Col>

          {/* Right Area (Stats/Actions) */}
          <Col>
            <Flex gap="large" align="center" style={{ textAlign: 'center' }}>
              <div className="right-stat-block">
                <span className="right-stat-label">User Roles</span>
                <span className="role-badge">{u?.roles?.[0] || employee.roleNames?.[0] || "EMPLOYEE"}</span>
              </div>
              <div className="right-stat-block">
                <span className="right-stat-label">Password</span>
                <Button
                  size="small"
                  icon={<LockOutlined />}
                  onClick={() => navigate("/change-password")}
                >
                  Change
                </Button>
              </div>
            </Flex>
          </Col>
        </Row>
      </Card>

      {/* Tabs Area */}
      <Tabs
        defaultActiveKey="1"
        items={items}
        className="custom-profile-tabs"
      />

      <ReleaseItDeclarationDrawer 
        open={isItDrawerOpen}
        onClose={() => setIsItDrawerOpen(false)} 
        empNo={empId} 
        fy={
          (() => {
            const date = new Date();
            const year = date.getFullYear();
            return date.getMonth() < 3 ? `${year - 1}-${year}` : `${year}-${year + 1}`;
          })()
        } 
      />

      <ReleasePoiDrawer 
        visible={isPoiDrawerOpen} 
        onClose={() => setIsPoiDrawerOpen(false)} 
        empNo={empId} 
        fy={
          (() => {
            const date = new Date();
            const year = date.getFullYear();
            return date.getMonth() < 3 ? `${year - 1}-${year}` : `${year}-${year + 1}`;
          })()
        } 
      />
    </div>
  );
};

export default Profile;
