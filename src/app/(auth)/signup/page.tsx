import type { Metadata } from "next";
import { authMetadata } from "@/features/auth/page-metadata";
import { SignUpScreen } from "@/features/auth/screens";

export const metadata: Metadata = authMetadata("signup", "en");

export default function SignUpPage() {
  return <SignUpScreen language="en" />;
}
