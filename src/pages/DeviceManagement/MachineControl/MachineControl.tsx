import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  Badge,
  Breadcrumb,
  Button,
  Card,
  Col,
  Descriptions,
  Flex,
  Result,
  Row,
  Skeleton,
  Space,
  Tabs,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import {
  ArrowLeftOutlined,
  CloudDownloadOutlined,
  CopyOutlined,
  HistoryOutlined,
  HomeOutlined,
  ReloadOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import { deviceService } from "../../../services/api.services";
import { usePermissions } from "../../../hooks/usePermission";
import { getErrorMessage } from "../../../utils/errorMessage";
import toastService from "../../../utils/toastService";
import { STATE_TAG } from "../Dialog/MachineDetailDrawer";
import PeopleTab from "./PeopleTab";
import CopyPeopleTab from "./CopyPeopleTab";
import ResendPunchesTab from "./ResendPunchesTab";
import CommandHistory from "./CommandHistory";
import { fmtTime, MachineCommand, MachinePeople, somethingPending } from "./controlLogic";

const { Title, Text } = Typography;

/** How often the page checks for the machine's answers while something is waiting for it. */
const POLL_MS = 5000;

const MachineControl: React.FC = () => {
  const { deviceId: idParam } = useParams();
  const deviceId = Number(idParam);
  const navigate = useNavigate();
  const location = useLocation();
  const listPath = location.pathname.replace(/\/[^/]+\/?$/, "");
  const { hasPermission } = usePermissions();
  const canUpdate = hasPermission("ATTENDANCE_DEVICE:UPDATE");

  const [detail, setDetail] = useState<any>(null);
  const [people, setPeople] = useState<MachinePeople | null>(null);
  const [commands, setCommands] = useState<MachineCommand[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState<string | null>(null);
  const [tab, setTab] = useState("people");
  const [copyPreset, setCopyPreset] = useState<string[]>([]);
  const busy = useRef(false);

  const load = useCallback(async (quiet = false) => {
    if (!Number.isFinite(deviceId) || busy.current) return;
    busy.current = true;
    if (!quiet) setLoading(true);
    try {
      const [d, p, c] = await Promise.all([
        deviceService.getMachineDetail(deviceId),
        deviceService.getMachinePeople(deviceId),
        deviceService.getMachineCommands(deviceId),
      ]);
      setDetail(d?.data ?? null);
      setPeople(p?.data ?? null);
      setCommands(c?.data ?? []);
      setFailed(null);
    } catch (err: any) {
      if (!quiet) setFailed(getErrorMessage(err, "Could not load the machine"));
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, [deviceId]);

  useEffect(() => {
    load();
  }, [load]);

  // While the machine has something to answer, keep the page current without a manual refresh.
  const waiting = somethingPending(commands, people);
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => load(true), POLL_MS);
    return () => clearInterval(t);
  }, [waiting, load]);

  /** Runs an action, says what happened, and shows the machine's progress. */
  const act = useCallback(async (fn: () => Promise<any>, ok: string) => {
    try {
      await fn();
      toastService.success(ok);
      await load(true);
      return true;
    } catch (err: any) {
      toastService.error(getErrorMessage(err, "That did not work"));
      return false;
    }
  }, [load]);

  const d = detail?.device;
  const state = d?.connectionState ? STATE_TAG[d.connectionState] : undefined;
  const usable = d && (d.status === "APPROVED" || d.status === "SUSPENDED");
  const openCommands = commands.filter((c) => c.status === "QUEUED" || c.status === "SENT").length;

  if (failed && !d) {
    return (
      <Result
        status="warning"
        title="This machine could not be loaded"
        subTitle={failed}
        extra={<Button onClick={() => navigate(listPath)}>Back to machines</Button>}
      />
    );
  }

  return (
    <div style={{ padding: 24 }}>
      <Flex justify="space-between" align="center" wrap="wrap" gap="middle" style={{ marginBottom: 16 }}>
        <Flex align="center" gap="large">
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate(listPath)}>
            Back
          </Button>
          <div>
            <Title level={3} style={{ margin: 0 }}>
              {d ? d.deviceName || d.esslSerial : "Machine"}{" "}
              {d?.deviceNo != null && <Text type="secondary" style={{ fontSize: 16 }}>No {d.deviceNo}</Text>}
            </Title>
            <Breadcrumb
              items={[
                { title: <HomeOutlined />, onClick: () => navigate("/") },
                { title: "Machines", onClick: () => navigate(listPath) },
                { title: "Machine control" },
              ]}
            />
          </div>
        </Flex>
        <Space>
          {waiting && (
            <Text type="secondary">
              <Badge status="processing" /> Waiting for the machine{openCommands ? ` (${openCommands} to go)` : ""}…
            </Text>
          )}
          <Button icon={<ReloadOutlined />} onClick={() => load()} loading={loading && !!d}>
            Refresh
          </Button>
        </Space>
      </Flex>

      {!d ? (
        <Card><Skeleton active /></Card>
      ) : (
        <>
          <Card size="small" style={{ marginBottom: 16 }}>
            <Row gutter={[16, 8]} align="middle">
              <Col xs={24} lg={16}>
                <Descriptions size="small" column={{ xs: 1, sm: 2, md: 3 }}>
                  <Descriptions.Item label="Status">
                    <Space size={4}>
                      <Tag>{d.status}</Tag>
                      {state && <Tag color={state.color}>{state.text}</Tag>}
                    </Space>
                  </Descriptions.Item>
                  <Descriptions.Item label="Serial"><Text code>{d.esslSerial}</Text></Descriptions.Item>
                  <Descriptions.Item label="Branch">{d.branchName || "-"}</Descriptions.Item>
                  <Descriptions.Item label="Last contact">{fmtTime(d.lastSeenAt)}</Descriptions.Item>
                  <Descriptions.Item label="Firmware">{d.firmware || "-"}</Descriptions.Item>
                  <Descriptions.Item label="Users / records">
                    {d.userCount ?? "-"} / {d.logCount ?? "-"}
                  </Descriptions.Item>
                  <Descriptions.Item label="Fingerprints / faces">
                    <Tooltip
                      title={
                        d.fingerprintAlgorithm || d.faceAlgorithm
                          ? `Finger system ${d.fingerprintAlgorithm || "-"}, face system ${d.faceAlgorithm || "-"}. A face copies only between machines with the same face system.`
                          : "Reported by the machine when it restarts"
                      }
                    >
                      <span>{d.fingerprintCount ?? "-"} / {d.faceCount ?? "-"}</span>
                    </Tooltip>
                  </Descriptions.Item>
                </Descriptions>
              </Col>
              <Col xs={24} lg={8}>
                <Text type="secondary">
                  Everything here is sent on the machine's next call, a few seconds while it is online.
                  This page updates itself until the machine has answered.
                </Text>
              </Col>
            </Row>
          </Card>

          {!usable && (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
              message="Only an approved machine can be controlled from here."
            />
          )}
          {usable && d.connectionState !== "ONLINE" && (
            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 16 }}
              message="This machine is not online right now."
              description="You can still queue changes. They wait until the machine connects again."
            />
          )}
          {usable && !canUpdate && (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
              message="You can view this machine, but your role cannot change it."
            />
          )}

          <Card>
            <Tabs
              activeKey={tab}
              onChange={setTab}
              items={[
                {
                  key: "people",
                  label: <span><TeamOutlined /> People on machine</span>,
                  children: (
                    <PeopleTab
                      device={d}
                      people={people}
                      canChange={!!usable && canUpdate}
                      act={act}
                      onCopy={(pins: string[]) => {
                        setCopyPreset(pins);
                        setTab("copy");
                      }}
                    />
                  ),
                },
                {
                  key: "copy",
                  label: <span><CopyOutlined /> Copy people</span>,
                  children: (
                    <CopyPeopleTab
                      device={d}
                      people={people}
                      canChange={canUpdate}
                      preselect={copyPreset}
                    />
                  ),
                },
                {
                  key: "resend",
                  label: <span><CloudDownloadOutlined /> Resend punches</span>,
                  children: (
                    <ResendPunchesTab
                      device={d}
                      commands={commands}
                      canChange={!!usable && canUpdate}
                      act={act}
                    />
                  ),
                },
                {
                  key: "history",
                  label: (
                    <span>
                      <HistoryOutlined /> Command history{" "}
                      {openCommands > 0 && <Badge count={openCommands} size="small" color="blue" />}
                    </span>
                  ),
                  children: <CommandHistory commands={commands} />,
                },
              ]}
            />
          </Card>
        </>
      )}
    </div>
  );
};

export default MachineControl;
