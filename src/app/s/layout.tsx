import type { ReactNode } from "react";
import { EarlyPressScript } from "@/features/early-press/early-press-script";

// The cart sends its order through the browser gateway. Each source has its own provider, imported inside its
// branch, so a real source leaves the simulated one out of the bundle.
export default async function StoresLayout({ children }: Readonly<{ children: ReactNode }>) {
  // Written inline so the build can fold it for a real source. Same rule as isSimulatedSource().
  if ((process.env.NEXT_PUBLIC_GATEWAY_SOURCE ?? "simulated") !== "simulated") {
    const { HttpGatewayProvider } = await import("@/features/gateway/http-provider");
    return (
      <>
        <EarlyPressScript />
        <HttpGatewayProvider>{children}</HttpGatewayProvider>
      </>
    );
  }
  const { GatewayProvider } = await import("@/features/gateway/provider");
  return (
    <>
      <EarlyPressScript />
      <GatewayProvider>{children}</GatewayProvider>
    </>
  );
}
