import { Tag } from "antd";
import dayjs from "dayjs";

export interface TravelPeriod {
  effectiveFrom?: string;
  effectiveTo?: string;
  status: string;
}

export const formatTravelDate = (value?: string) => (value ? dayjs(value).format("DD/MM/YYYY") : "—");

/** Where a travel period stands today, from its from / till dates. */
export const travelPeriodTag = ({ effectiveFrom, effectiveTo, status }: TravelPeriod) => {
  const today = dayjs().startOf("day");
  let color = "success";
  let label = "Active";
  if (status?.toUpperCase() !== "ACTIVE") {
    [color, label] = ["error", "Inactive"];
  } else if (effectiveTo && dayjs(effectiveTo).isBefore(today)) {
    [color, label] = ["default", "Ended"];
  } else if (effectiveFrom && dayjs(effectiveFrom).isAfter(today)) {
    [color, label] = ["processing", "Upcoming"];
  }
  return (
    <Tag color={color} style={{ fontWeight: 500 }}>
      {label}
    </Tag>
  );
};
