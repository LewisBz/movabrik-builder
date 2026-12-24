import { createContext, useContext } from "react";
import type { StorefrontGateway } from "@/contract";

export const GatewayContext = createContext<StorefrontGateway | null>(null);

export function useGateway(): StorefrontGateway {
  const gateway = useContext(GatewayContext);
  if (gateway === null) throw new Error("useGateway must be used inside GatewayProvider");
  return gateway;
}
