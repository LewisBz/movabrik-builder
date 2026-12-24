import { LandingPage } from "@/features/marketing/landing-page";
import { landingMetadata } from "@/features/marketing/metadata";

export const metadata = landingMetadata("en");

export default function HomePage() {
  return <LandingPage language="en" />;
}
