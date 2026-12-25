import type { Metadata } from "next";
import { authMetadata } from "@/features/auth/page-metadata";
import { ResetPasswordScreen } from "@/features/auth/screens";

export const metadata: Metadata = { ...authMetadata("resetPassword", "es"), robots: { index: false } };

export default async function ResetPasswordPageEs({ searchParams }: Readonly<{ searchParams: Promise<{ token?: string | string[] }> }>) {
  const { token } = await searchParams;
  return <ResetPasswordScreen language="es" token={typeof token === "string" ? token : ""} />;
}
