import type { ReactNode } from "react";

// Only the public store pages need the browser gateway, and only while the simulated source is in use.
// The client module is imported inside the branch, so a real source leaves it out of the bundle.
export default async function StoresLayout({ children }: Readonly<{ children: ReactNode }>) {
  // Written inline so the build can fold it for a real source. Same rule as isSimulatedSource().
  if ((process.env.NEXT_PUBLIC_GATEWAY_SOURCE ?? "simulated") !== "simulated") return children;
  const { GatewayProvider } = await import("@/features/gateway/provider");
  return <GatewayProvider>{children}</GatewayProvider>;
}
