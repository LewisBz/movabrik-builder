import type { Metadata } from "next";
import { authMetadata } from "@/features/auth/page-metadata";
import { ForgotPasswordScreen } from "@/features/auth/screens";

export const metadata: Metadata = authMetadata("forgotPassword", "es");

export default function ForgotPasswordPageEs() {
  return <ForgotPasswordScreen language="es" />;
}
