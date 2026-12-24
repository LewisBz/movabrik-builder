import { useCallback, useEffect, useRef, useState } from "react";
import type { GatewayError, Result, StorefrontGateway } from "@/contract";
import { useGateway } from "./gateway-context";

export type GatewayCall<T> = (gateway: StorefrontGateway) => Promise<Result<T>>;

export interface GatewayQuery<T> {
  readonly status: "loading" | "success" | "error";
  readonly data: T | undefined;
  readonly error: GatewayError | undefined;
  // True while a request for the current key is in flight, including a retry after an answer.
  readonly pending: boolean;
  readonly retry: () => void;
}

export interface GatewayAction<I, T> {
  readonly run: (input: I) => Promise<Result<T>>;
  readonly pending: boolean;
}

// A call that throws becomes UNKNOWN, so callers only ever handle Result values.
export async function settle<T>(call: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await call();
  } catch {
    return { ok: false, error: { code: "UNKNOWN" } };
  }
}

interface Answer<T> {
  readonly key: string;
  readonly attempt: number;
  readonly result: Result<T>;
}

// Loads through the gateway. `key` names the inputs: when it changes, the old answer is dropped.
// Only the newest request may write its answer, and nothing is written after unmount.
// `known` is the answer for the first key when the caller already has it, so it is not asked for again.
export function useGatewayQuery<T>(key: string, call: GatewayCall<T>, known?: T): GatewayQuery<T> {
  const gateway = useGateway();
  const callRef = useRef(call);
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<Answer<T> | null>(() =>
    known === undefined ? null : { key, attempt: 0, result: { ok: true, data: known } },
  );
  const knownKey = useRef(known === undefined ? null : key);

  useEffect(() => {
    callRef.current = call;
  });

  useEffect(() => {
    if (knownKey.current === key && attempt === 0) return;
    knownKey.current = null;
    let current = true;
    void settle(() => callRef.current(gateway)).then((result) => {
      if (current) setAnswer({ key, attempt, result });
    });
    return () => {
      current = false;
    };
  }, [gateway, key, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  const forKey = answer !== null && answer.key === key ? answer : null;
  const pending = !(answer !== null && answer.key === key && answer.attempt === attempt);
  if (forKey === null) return { status: "loading", data: undefined, error: undefined, pending, retry };
  if (forKey.result.ok) return { status: "success", data: forKey.result.data, error: undefined, pending, retry };
  return { status: "error", data: undefined, error: forKey.result.error, pending, retry };
}

// Runs one gateway operation at a time. A run started while another is pending returns that run's result.
export function useGatewayAction<I, T>(call: (gateway: StorefrontGateway, input: I) => Promise<Result<T>>): GatewayAction<I, T> {
  const gateway = useGateway();
  const callRef = useRef(call);
  const inFlight = useRef<Promise<Result<T>> | null>(null);
  const mounted = useRef(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    callRef.current = call;
  });

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = useCallback(
    (input: I): Promise<Result<T>> => {
      if (inFlight.current) return inFlight.current;
      const promise = settle(() => callRef.current(gateway, input)).finally(() => {
        inFlight.current = null;
        if (mounted.current) setPending(false);
      });
      inFlight.current = promise;
      setPending(true);
      return promise;
    },
    [gateway],
  );

  return { run, pending };
}
