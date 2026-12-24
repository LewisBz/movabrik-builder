import type { ReactNode } from "react";
import { ToastProvider } from "@/components/ui";
import { AppFonts } from "../app-fonts";

export default function DevLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <AppFonts>
      <ToastProvider>{children}</ToastProvider>
    </AppFonts>
  );
}
