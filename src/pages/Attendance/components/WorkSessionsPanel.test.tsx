import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import WorkSessionsPanel from "./WorkSessionsPanel";

// antd reads matchMedia for responsive behaviour; jsdom does not provide it.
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

// Production, 26 September 2026.
const TWO_STINTS = [
  { inTime: "2026-09-26T08:26:29", outTime: "2026-09-26T17:37:47", minutes: 551 },
  { inTime: "2026-09-26T22:31:58", outTime: "2026-09-27T02:50:56", minutes: 258 },
];
const OPEN_THEN_NIGHT = [
  { inTime: "2026-09-26T05:44:20", outTime: null, minutes: 0 },
  { inTime: "2026-09-26T21:46:30", outTime: "2026-09-27T06:05:18", minutes: 498 },
];

describe("the work-sessions panel on the correction screen", () => {
  test("shows each stint and the gap between them, not counted (10535)", () => {
    render(<WorkSessionsPanel sessions={TWO_STINTS} spanMins={1104} breakMins={60} expectedWorkMins={480} />);

    expect(screen.getByText("Stint 1")).toBeInTheDocument();
    expect(screen.getByText("Stint 2")).toBeInTheDocument();
    expect(screen.getByText(/Gap 4h 54m — not counted/)).toBeInTheDocument();
    expect(screen.getByText("13h 29m")).toBeInTheDocument();          // at work
    expect(screen.getByText(/of a 18h 24m span/)).toBeInTheDocument();
  });

  test("the reviewer can take the figures, and they are the stints' (10535)", () => {
    const onApply = jest.fn();
    render(<WorkSessionsPanel sessions={TWO_STINTS} spanMins={1104} breakMins={60} expectedWorkMins={480} onApply={onApply} />);

    fireEvent.click(screen.getByRole("button", { name: /Use these figures/ }));
    // 551 + 258 = 809 at work - 60 break = 749; 749 - 480 = 269 OT — the engine's figure for these taps.
    expect(onApply).toHaveBeenCalledWith(749, 269);
  });

  test("a stint with no punch-out is shown open and counts nothing (13176)", () => {
    const onApply = jest.fn();
    render(<WorkSessionsPanel sessions={OPEN_THEN_NIGHT} spanMins={1461} breakMins={60} expectedWorkMins={480} onApply={onApply} />);

    expect(screen.getByText("No punch-out")).toBeInTheDocument();
    expect(screen.getByText(/counts nothing until you supply it/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Use these figures/ }));
    expect(onApply).toHaveBeenCalledWith(498 - 60, 0);
  });

  test("renders nothing for a day with no stints", () => {
    const { container } = render(<WorkSessionsPanel sessions={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
