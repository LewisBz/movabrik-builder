// Where the app's data comes from. next.config.ts chooses "amplify" when the build has a backend.
export const SIMULATED_SOURCE = "simulated";
export const AMPLIFY_SOURCE = "amplify";

export function selectedSource(): string {
  return process.env.NEXT_PUBLIC_GATEWAY_SOURCE ?? SIMULATED_SOURCE;
}

export function isSimulatedSource(): boolean {
  return selectedSource() === SIMULATED_SOURCE;
}

export function isAmplifySource(): boolean {
  return selectedSource() === AMPLIFY_SOURCE;
}

export function unavailableSource(): never {
  throw new Error(`No storefront gateway adapter exists for source "${selectedSource()}"`);
}
