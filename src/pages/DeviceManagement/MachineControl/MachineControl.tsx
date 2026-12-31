import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  Badge,
  Breadcrumb,
  Button,
  Card,
  Flex,
  Result,
  Skeleton,
  Space,
  Tabs,
  Tag,
  Typography,
} from "antd";
import {
  ArrowLeftOutlined,
  ClockCircleOutlined,
  CodeOutlined,
  CloudDownloadOutlined,
  CopyOutlined,
  DisconnectOutlined,
  HistoryOutlined,
  HomeOutlined,
  InfoCircleOutlined,
  ReloadOutlined,
  TeamOutlined,
  WifiOutlined,
} from "@ant-design/icons";
import { deviceService } from "../../../services/api.services";
import { usePermissions } from "../../../hooks/usePermission";
import { getErrorMessage } from "../../../utils/errorMessage";
import toastService from "../../../utils/toastService";
import OverviewTab from "./OverviewTab";
import MachineActions from "./MachineActions";
import SendCommand from "./SendCommand";
import { ContactTab, EventsTab, PunchesTab } from "./MachineLogs";
import PeopleTab from "./PeopleTab";
import CopyPeopleTab from "./CopyPeopleTab";
import ResendPunchesTab from "./ResendPunchesTab";
import CommandHistory from "./CommandHistory";
import ConnectivityTab from "./ConnectivityTab";
import { MachineCommand, MachinePeople, somethingPending, STATE_TAG } from "./controlLogic";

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
  const canApprove = hasPermission("ATTENDANCE_DEVICE:APPROVE");

  const [detail, setDetail] = useState<any>(null);
  const [people, setPeople] = useState<MachinePeople | null>(null);
  const [commands, setCommands] = useState<MachineCommand[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState<string | null>(null);
  const [tab, setTab] = useState("overview");
  const [refreshKey, setRefreshKey] = useState(0);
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
      setRefreshKey((k) => k + 1);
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
              {d?.deviceNo != null && <Text type="secondary" style={{ fontSize: 16 }}>No {d.deviceNo}</Text>}{" "}
              {d && <Tag>{d.status}</Tag>}
              {state && <Tag color={state.color}>{state.text}</Tag>}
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
        <Space wrap>
          {waiting && (
            <Text type="secondary">
              <Badge status="processing" /> Waiting for the machine{openCommands ? ` (${openCommands} to go)` : ""}…
            </Text>
          )}
          {d && canApprove && <MachineActions device={d} act={act} />}
          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              load();
              setRefreshKey((k) => k + 1);
            }}
            loading={loading && !!d}
          >
            Refresh
          </Button>
        </Space>
      </Flex>

      {!d ? (
        <Card><Skeleton active /></Card>
      ) : (
        <>
          {d.ipChanged && (
            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 16 }}
              message={`This machine is now contacting us from ${d.lastSeenIp}, not ${d.knownIp}.`}
              description="Punches from the new address are held, not counted. The machine is sent nothing, and people or fingerprints from it are ignored. If you recognise the address, accept it to release the punches, then read the list of people again."
              action={
                canApprove ? (
                  <Button size="small" onClick={() => act(() => deviceService.acceptMachineAddress(d.deviceId, d.lastSeenIp), "New address accepted")}>
                    Accept new address
                  </Button>
                ) : undefined
              }
            />
          )}
          {d.status === "SUSPENDED" && (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
              message="Suspended: new punches are held and will be processed when the machine is resumed."
            />
          )}
          {d.clockDriftSeconds != null && Math.abs(d.clockDriftSeconds) > 120 && (
            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 16 }}
              message={`The machine clock is ${Math.abs(d.clockDriftSeconds)} seconds ${d.clockDriftSeconds > 0 ? "behind" : "ahead of"} the server.`}
              description="Fix the time on the machine so punch times are accurate. Punches more than 10 minutes out from the server clock are held for review."
            />
          )}

          {!usable && (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
              message="Only an approved or suspended machine can be sent anything."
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
                  key: "overview",
                  label: <span><InfoCircleOutlined /> Overview</span>,
                  children: <OverviewTab detail={detail} canApprove={canApprove} act={act} />,
                },
                // People can only be read, copied and resent on a machine that is in use.
                ...(usable ? [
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
                ] : []),
                {
                  key: "punches",
                  label: <span><ClockCircleOutlined /> Recent punches</span>,
                  children: <PunchesTab deviceId={deviceId} refreshKey={refreshKey} />,
                },
                {
                  key: "commands",
                  label: (
                    <span>
                      <CodeOutlined /> Commands{" "}
                      {openCommands > 0 && <Badge count={openCommands} size="small" color="blue" />}
                    </span>
                  ),
                  children: (
                    <>
                      {canUpdate && d.status === "APPROVED" && <SendCommand deviceId={d.deviceId} act={act} />}
                      <CommandHistory commands={commands} />
                    </>
                  ),
                },
                {
                  key: "contact",
                  label: <span><WifiOutlined /> Contact (24 h)</span>,
                  children: <ContactTab deviceId={deviceId} refreshKey={refreshKey} />,
                },
                {
                  key: "connectivity",
                  label: <span><DisconnectOutlined /> Online / offline</span>,
                  children: <ConnectivityTab deviceId={deviceId} refreshKey={refreshKey} />,
                },
                {
                  key: "history",
                  label: <span><HistoryOutlined /> History</span>,
                  children: <EventsTab deviceId={deviceId} refreshKey={refreshKey} />,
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
