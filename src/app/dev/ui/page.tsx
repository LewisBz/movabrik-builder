import type { Metadata } from "next";
import { assertDevSamplesAvailable } from "../dev-guard";
import { UiSamples } from "./ui-samples";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "UI samples",
  robots: { index: false, follow: false },
};

export default function UiSamplesPage() {
  assertDevSamplesAvailable();
  return <UiSamples />;
}
