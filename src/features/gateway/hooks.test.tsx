import { act, render, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { Result, StorefrontGateway } from "@/contract";
import { GatewayProvider } from "./provider";
import { settle, useGatewayAction, useGatewayQuery } from "./hooks";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const gatewayStub = {} as StorefrontGateway;

function wrapper({ children }: { readonly children: ReactNode }) {
  return <GatewayProvider gateway={gatewayStub}>{children}</GatewayProvider>;
}

describe("settle", () => {
  it("turns a thrown error into UNKNOWN", async () => {
    const result = await settle(async () => {
      throw new Error("boom");
    });
    expect(result).toEqual({ ok: false, error: { code: "UNKNOWN" } });
  });

  it("passes a normal result through", async () => {
    expect(await settle(async () => ({ ok: true, data: 1 }) as Result<number>)).toEqual({ ok: true, data: 1 });
  });
});

describe("useGatewayQuery", () => {
  it("starts loading, then exposes the data", async () => {
    const { result } = renderHook(() => useGatewayQuery("a", async () => ({ ok: true, data: "value" }) as Result<string>), {
      wrapper,
    });
    expect(result.current.status).toBe("loading");
    await waitFor(() => expect(result.current.status).toBe("success"));
    expect(result.current.data).toBe("value");
    expect(result.current.pending).toBe(false);
  });

  it("exposes a gateway error", async () => {
    const { result } = renderHook(
      () => useGatewayQuery("a", async () => ({ ok: false, error: { code: "NOT_FOUND" } }) as Result<string>),
      { wrapper },
    );
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.error).toEqual({ code: "NOT_FOUND" });
  });

  it("turns a thrown error into UNKNOWN", async () => {
    const { result } = renderHook(
      () =>
        useGatewayQuery("a", async () => {
          throw new Error("network down");
        }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.error).toEqual({ code: "UNKNOWN" });
  });

  it("retries on demand and reports pending while the retry runs", async () => {
    const second = deferred<Result<number>>();
    const call = vi
      .fn<(gateway: StorefrontGateway) => Promise<Result<number>>>()
      .mockResolvedValueOnce({ ok: false, error: { code: "UNKNOWN" } })
      .mockReturnValueOnce(second.promise);
    const { result } = renderHook(() => useGatewayQuery("a", call), { wrapper });
    await waitFor(() => expect(result.current.status).toBe("error"));

    act(() => result.current.retry());
    expect(result.current.pending).toBe(true);
    await act(async () => second.resolve({ ok: true, data: 7 }));
    expect(result.current.status).toBe("success");
    expect(result.current.data).toBe(7);
    expect(call).toHaveBeenCalledTimes(2);
  });

  it("ignores an answer that arrives after a newer request started", async () => {
    const slow = deferred<Result<string>>();
    const fast = deferred<Result<string>>();
    const { result, rerender } = renderHook(
      ({ id }: { readonly id: string }) =>
        useGatewayQuery(id, () => (id === "slow" ? slow.promise : fast.promise)),
      { wrapper, initialProps: { id: "slow" } },
    );
    rerender({ id: "fast" });
    await act(async () => fast.resolve({ ok: true, data: "fast" }));
    await act(async () => slow.resolve({ ok: true, data: "slow" }));
    expect(result.current.data).toBe("fast");
  });

  it("drops the answer of a previous key while the new key loads", async () => {
    const next = deferred<Result<string>>();
    const { result, rerender } = renderHook(
      ({ id }: { readonly id: string }) =>
        useGatewayQuery(id, async () => (id === "one" ? ({ ok: true, data: "one" } as Result<string>) : next.promise)),
      { wrapper, initialProps: { id: "one" } },
    );
    await waitFor(() => expect(result.current.data).toBe("one"));
    rerender({ id: "two" });
    expect(result.current.status).toBe("loading");
    expect(result.current.data).toBeUndefined();
  });

  it("does not write after unmount", async () => {
    const pending = deferred<Result<string>>();
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { result, unmount } = renderHook(() => useGatewayQuery("a", () => pending.promise), { wrapper });
    unmount();
    await act(async () => pending.resolve({ ok: true, data: "late" }));
    expect(result.current.status).toBe("loading");
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});

describe("useGatewayAction", () => {
  it("runs the operation and returns its result", async () => {
    const { result } = renderHook(() => useGatewayAction(async (_gateway, input: number) => ({ ok: true, data: input * 2 }) as Result<number>), {
      wrapper,
    });
    const outcome = await result.current.run(21);
    expect(outcome).toEqual({ ok: true, data: 42 });
    expect(result.current.pending).toBe(false);
  });

  it("does not start a second run while one is pending", async () => {
    const first = deferred<Result<string>>();
    const call = vi.fn(() => first.promise);
    const { result } = renderHook(() => useGatewayAction(call), { wrapper });

    let a!: Promise<Result<string>>;
    let b!: Promise<Result<string>>;
    act(() => {
      a = result.current.run(undefined);
      b = result.current.run(undefined);
    });
    expect(result.current.pending).toBe(true);
    expect(call).toHaveBeenCalledTimes(1);
    await act(async () => first.resolve({ ok: true, data: "once" }));
    expect(await a).toEqual({ ok: true, data: "once" });
    expect(await b).toEqual({ ok: true, data: "once" });
  });

  it("turns a thrown error into UNKNOWN", async () => {
    const { result } = renderHook(
      () =>
        useGatewayAction(async () => {
          throw new Error("boom");
        }),
      { wrapper },
    );
    expect(await result.current.run(undefined)).toEqual({ ok: false, error: { code: "UNKNOWN" } });
  });

  it("does not update state after unmount", async () => {
    const pending = deferred<Result<string>>();
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { result, unmount } = renderHook(() => useGatewayAction(() => pending.promise), { wrapper });
    const run = result.current.run;
    act(() => {
      void run(undefined);
    });
    unmount();
    await act(async () => pending.resolve({ ok: true, data: "x" }));
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});

describe("GatewayProvider", () => {
  it("throws a clear error when a hook is used outside it", () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => renderHook(() => useGatewayQuery("a", async () => ({ ok: true, data: 1 }) as Result<number>))).toThrow(
      /inside GatewayProvider/,
    );
    errors.mockRestore();
  });

  it("renders its children", () => {
    const { getByText } = render(
      <GatewayProvider gateway={gatewayStub}>
        <p>inside</p>
      </GatewayProvider>,
    );
    expect(getByText("inside")).toBeInTheDocument();
  });
});
