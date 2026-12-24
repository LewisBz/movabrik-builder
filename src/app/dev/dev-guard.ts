import { notFound } from "next/navigation";

// Shared by every developer sample page. Production answers with 404 unless the sample flag is set.
export function assertDevSamplesAvailable(): void {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_UI_SAMPLES !== "1") {
    notFound();
  }
}
