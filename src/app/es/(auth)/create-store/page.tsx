import type { Metadata } from "next";
import { authMetadata } from "@/features/auth/page-metadata";
import { CreateStoreScreen } from "@/features/auth/screens";

// Private: the store of the account is not for search engines.
export const metadata: Metadata = { ...authMetadata("createStore", "es"), robots: { index: false, follow: false } };

export default function CreateStorePageEs() {
  return <CreateStoreScreen language="es" />;
}
