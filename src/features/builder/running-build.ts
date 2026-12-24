import type { GenerationResult, Result, StoreRevision, StorefrontGateway } from "@/contract";

export interface BuildEnd {
  readonly result: Result<GenerationResult>;
  // The gateway answered and its snapshot passed the checks of this page.
  readonly accepted: boolean;
}

// A build belongs to the store, not to the page that asked for it: the user may look at the orders while it runs.
export interface RunningBuild {
  readonly prompt: string;
  // Epoch milliseconds.
  readonly startedAt: number;
  // The version as soon as it exists, before the store is read again. Null when the build gave none.
  readonly written: Promise<StoreRevision | null>;
  readonly done: Promise<BuildEnd>;
  // The editor that follows the build now. The last one to arrive is the one that tells the user how it ended.
  follower: symbol | null;
}

// Kept per gateway, so a build is only ever known to the session that started it.
const builds = new WeakMap<StorefrontGateway, Map<string, RunningBuild>>();

export function runningBuild(gateway: StorefrontGateway, storeId: string): RunningBuild | undefined {
  return builds.get(gateway)?.get(storeId);
}

export function startBuild(
  gateway: StorefrontGateway,
  storeId: string,
  prompt: string,
  run: (onWritten: (revision: StoreRevision) => void) => Promise<BuildEnd>,
): RunningBuild {
  const ofGateway = builds.get(gateway) ?? new Map<string, RunningBuild>();
  builds.set(gateway, ofGateway);

  let tell: (revision: StoreRevision | null) => void = () => {};
  const written = new Promise<StoreRevision | null>((resolve) => {
    tell = resolve;
  });
  const done = run(tell).finally(() => {
    tell(null);
    ofGateway.delete(storeId);
  });
  const build: RunningBuild = { prompt, startedAt: Date.now(), written, done, follower: null };
  ofGateway.set(storeId, build);
  return build;
}
