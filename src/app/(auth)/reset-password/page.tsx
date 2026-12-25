import type { Metadata } from "next";
import { authMetadata } from "@/features/auth/page-metadata";
import { ResetPasswordScreen } from "@/features/auth/screens";

export const metadata: Metadata = { ...authMetadata("resetPassword", "en"), robots: { index: false } };

export default async function ResetPasswordPage({ searchParams }: Readonly<{ searchParams: Promise<{ token?: string | string[] }> }>) {
  const { token } = await searchParams;
  return <ResetPasswordScreen language="en" token={typeof token === "string" ? token : ""} />;
}
