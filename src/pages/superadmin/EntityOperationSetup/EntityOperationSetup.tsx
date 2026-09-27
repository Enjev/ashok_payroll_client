import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Breadcrumb, Button, Flex, Grid, Steps, Typography } from "antd";
import {
  AppstoreOutlined,
  ArrowLeftOutlined,
  ArrowRightOutlined,
  ControlOutlined,
  HomeOutlined,
  NodeIndexOutlined,
} from "@ant-design/icons";
import { usePermissions } from "../../../hooks/usePermission";
import { usePageTitle } from "../../../hooks/usePageTitle";
import EntitiesPanel from "./panels/EntitiesPanel";
import OperationsPanel from "./panels/OperationsPanel";
import EntityOperationPanel from "./panels/EntityOperationPanel";
import "./EntityOperationSetup.css";

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

const STEP_COUNT = 3;

const EntityOperationSetup: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasPermission } = usePermissions();
  usePageTitle("Entity & Operation Setup");

  // Current step is driven by the ?step= URL param so redirects and refreshes keep their position
  const [searchParams, setSearchParams] = useSearchParams();
  const stepParam = Number(searchParams.get("step"));
  const current = stepParam >= 1 && stepParam <= STEP_COUNT ? stepParam - 1 : 0;

  // Record counts per step, used to mark completed steps
  const [counts, setCounts] = useState<{
    entities?: number;
    operations?: number;
    mappings?: number;
  }>({});

  const goToStep = (step: number) => {
    setSearchParams({ step: String(step + 1) }, { replace: true });
  };

  const stepStatus = (index: number, count?: number) =>
    count && count > 0 && index !== current ? ("finish" as const) : undefined;

  if (!hasPermission("WEBSITE_SETTINGS:VIEW_ALL")) {
    return (
      <div style={{ textAlign: "center", marginTop: "50px" }}>
        <Title level={3}>Access Denied</Title>
        <Text>You do not have permission to view this page.</Text>
      </div>
    );
  }

  return (
    <div style={{ padding: isMobile ? "16px" : "24px" }}>
      {/* Header Section */}
      <Flex justify="space-between" align="center" wrap="wrap" gap="middle" style={{ marginBottom: 24 }}>
        <Flex align="center" gap="large">
          <span
            onClick={() => navigate("/superadmin/website-settings")}
            style={{
              cursor: "pointer",
              color: "black",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              fontSize: "16px",
              fontWeight: 500,
            }}
          >
            <ArrowLeftOutlined /> Back
          </span>
          <div>
            <Title level={2} style={{ margin: 0 }}>
              Entity & Operation Setup
            </Title>
            <Breadcrumb
              style={{ marginTop: "4px" }}
              items={[
                {
                  title: <HomeOutlined />,
                  onClick: () => navigate("/"),
                },
                {
                  title: "Website Settings",
                  onClick: () => navigate("/superadmin/website-settings"),
                },
                {
                  title: "Entity & Operation Setup",
                },
              ]}
            />
          </div>
        </Flex>
      </Flex>

      {/* Step guide */}
      <div className="entity-operation-setup-steps">
        <Steps
          current={current}
          onChange={goToStep}
          size={isMobile ? "small" : "default"}
          labelPlacement={isMobile ? "vertical" : "horizontal"}
          items={[
            {
              title: "Entities",
              description: "Define entities",
              icon: <AppstoreOutlined style={{ color: "#fa8c16" }} />,
              status: stepStatus(0, counts.entities),
            },
            {
              title: "Operations",
              description: "Configure operations",
              icon: <ControlOutlined style={{ color: "#52c41a" }} />,
              status: stepStatus(1, counts.operations),
            },
            {
              title: "Entity & Operation",
              description: "Map entities to operations",
              icon: <NodeIndexOutlined style={{ color: "#722ed1" }} />,
              status: stepStatus(2, counts.mappings),
            },
          ]}
        />
      </div>

      {/* Active step content */}
      {current === 0 && (
        <EntitiesPanel
          onDataLoaded={(total) => setCounts((prev) => ({ ...prev, entities: total }))}
        />
      )}
      {current === 1 && (
        <OperationsPanel
          onDataLoaded={(total) => setCounts((prev) => ({ ...prev, operations: total }))}
        />
      )}
      {current === 2 && (
        <EntityOperationPanel
          onDataLoaded={(total) => setCounts((prev) => ({ ...prev, mappings: total }))}
        />
      )}

      {/* Step navigation */}
      <Flex justify="space-between" align="center" className="entity-operation-setup-nav">
        <Button disabled={current === 0} onClick={() => goToStep(current - 1)}>
          <ArrowLeftOutlined /> Back
        </Button>
        {current < STEP_COUNT - 1 && (
          <Button type="primary" onClick={() => goToStep(current + 1)}>
            Next <ArrowRightOutlined />
          </Button>
        )}
      </Flex>
    </div>
  );
};

export default EntityOperationSetup;
