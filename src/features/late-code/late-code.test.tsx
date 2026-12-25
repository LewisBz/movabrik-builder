import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { lateCode, useLateCode } from "./late-code";

const CODE = { name: "panel" };

describe("code that is downloaded late", () => {
  it("is not asked for until it is wanted, and only once", async () => {
    const load = vi.fn(async () => CODE);
    const late = lateCode(load);
    const first = renderHook(({ wanted }) => useLateCode(late, wanted), { initialProps: { wanted: false } });
    expect(load).not.toHaveBeenCalled();

    first.rerender({ wanted: true });
    const second = renderHook(() => useLateCode(late, true));
    await waitFor(() => expect(first.result.current.code).toBe(CODE));
    expect(second.result.current.code).toBe(CODE);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("tells every place that it failed, and one retry serves all of them", async () => {
    const load = vi.fn(async () => CODE).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const late = lateCode(load);
    const [form, canvas] = [renderHook(() => useLateCode(late, true)), renderHook(() => useLateCode(late, true))];
    await waitFor(() => expect(form.result.current.failed && canvas.result.current.failed).toBe(true));

    act(() => late.ask());
    expect(canvas.result.current.failed).toBe(false);
    await waitFor(() => expect(form.result.current.code).toBe(CODE));
    expect(canvas.result.current.code).toBe(CODE);
  });

  it("tries again by itself when the connection is back", async () => {
    const load = vi.fn(async () => CODE).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const late = lateCode(load);
    const { result } = renderHook(() => useLateCode(late, true));
    await waitFor(() => expect(result.current.failed).toBe(true));
    act(() => void window.dispatchEvent(new Event("online")));
    await waitFor(() => expect(result.current.code).toBe(CODE));
  });
});
