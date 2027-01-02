import React, { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import StintEditor from "./StintEditor";
import { StintRow, stintRows } from "../../../utils/stints";

beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false, media: query, onchange: null,
      addListener: () => {}, removeListener: () => {},
      addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
    }),
  });
});

const PUNCHES = [
  { inTime: "2027-01-01T05:37:20", outTime: "2027-01-01T21:02:05", minutes: 924 },
  { inTime: "2027-01-02T00:26:10", outTime: "2027-01-02T01:01:50", minutes: 35 },
];

const Harness = () => {
  const [rows, setRows] = useState<StintRow[]>(stintRows({ decision: "PENDING", sessions: PUNCHES }));
  return <StintEditor rows={rows} onChange={setRows} punches={PUNCHES} attendDate="2027-01-01"
                      breakMins={30} expectedMins={510} problem={null} />;
};

test("each stint has its own times, and unticking one leaves the other", () => {
  render(<Harness />);
  expect(screen.getByLabelText("Stint 1 punch out")).toHaveValue("01 Jan 09:02 PM");
  expect(screen.getByLabelText("Stint 2 punch out")).toHaveValue("02 Jan 01:01 AM");
  expect(screen.getByText("15h 30m")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("checkbox", { name: "Stint 2" }));
  expect(screen.getByText("Not counted")).toBeInTheDocument();
  expect(screen.getByText("14h 55m")).toBeInTheDocument();
  expect(screen.getByLabelText("Stint 1 punch out")).toHaveValue("01 Jan 09:02 PM");
});

test("a missing stint can be added and removed", () => {
  render(<Harness />);
  fireEvent.click(screen.getByRole("button", { name: /Add stint/ }));
  expect(screen.getByLabelText("Stint 3 punch in")).toHaveValue("");
  fireEvent.click(screen.getByRole("button", { name: "Remove stint 3" }));
  expect(screen.queryByLabelText("Stint 3 punch in")).not.toBeInTheDocument();
});
