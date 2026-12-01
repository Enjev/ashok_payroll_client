import { renderHook } from "@testing-library/react";
import { useAutoSelectSingleState } from "./useAutoSelectSingle";

describe("useAutoSelectSingleState", () => {
  it("picks the only option when nothing is chosen", () => {
    const set = jest.fn();
    renderHook(() => useAutoSelectSingleState([{ value: undefined, options: [{ value: 7 }], set }]));
    expect(set).toHaveBeenCalledWith(7);
  });

  it("leaves a choice the person already made, and lists with several options", () => {
    const chosen = jest.fn();
    const many = jest.fn();
    renderHook(() => useAutoSelectSingleState([
      { value: 3, options: [{ value: 7 }], set: chosen },
      { value: undefined, options: [{ value: 1 }, { value: 2 }], set: many },
    ]));
    expect(chosen).not.toHaveBeenCalled();
    expect(many).not.toHaveBeenCalled();
  });
});
