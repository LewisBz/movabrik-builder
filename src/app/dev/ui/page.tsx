import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UiSamples } from "./ui-samples";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "UI samples",
  robots: { index: false, follow: false },
};

export default function UiSamplesPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_UI_SAMPLES !== "1") {
    notFound();
  }
  return <UiSamples />;
}
