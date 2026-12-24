import { LandingPage } from "@/features/marketing/landing-page";
import { landingMetadata } from "@/features/marketing/metadata";

export const metadata = landingMetadata("es");

export default function HomePageEs() {
  return <LandingPage language="es" />;
}
