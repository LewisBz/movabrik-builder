import type { Metadata } from "next";
import { authMetadata } from "@/features/auth/page-metadata";
import { ForgotPasswordScreen } from "@/features/auth/screens";

export const metadata: Metadata = authMetadata("forgotPassword", "en");

export default function ForgotPasswordPage() {
  return <ForgotPasswordScreen language="en" />;
}
