import type { Metadata } from "next";
import { BuilderScreen } from "@/features/builder/builder-screen";

export const metadata: Metadata = { title: "Builder" };

export default function BuilderPage() {
  return <BuilderScreen />;
}
