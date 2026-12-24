import type { Metadata } from "next";
import { authMetadata } from "@/features/auth/page-metadata";
import { safeNextPath } from "@/features/auth/safe-next";
import { LoginScreen } from "@/features/auth/screens";

export const metadata: Metadata = authMetadata("login", "es");

export default async function LoginPageEs({ searchParams }: Readonly<{ searchParams: Promise<{ next?: string | string[] }> }>) {
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : undefined);
  return <LoginScreen language="es" next={next} />;
}
