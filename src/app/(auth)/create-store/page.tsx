import type { Metadata } from "next";
import { CreateStoreForm } from "@/features/auth/create-store-form";
import { RequireSession } from "@/features/auth/require-session";

export const metadata: Metadata = { title: "Name your store", robots: { index: false, follow: false } };

export default function CreateStorePage() {
  return (
    <RequireSession>
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <h1 className="font-display text-3xl font-semibold text-fg">Name your store</h1>
          <p className="text-fg-muted">We will load the supplier products into it so you can start the draft.</p>
        </div>
        <CreateStoreForm />
      </div>
    </RequireSession>
  );
}
