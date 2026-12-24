import type { ReactNode } from "react";
import { AuthFrame } from "@/features/auth/auth-frame";
import { AppFonts } from "../../app-fonts";

// One day. Without a time, Amplify Hosting answers a link with the whole HTML page (see navigation-data.test.ts).
export const revalidate = 86400;

export default function AuthLayoutEs({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <AppFonts>
      <AuthFrame language="es">{children}</AuthFrame>
    </AppFonts>
  );
}
