import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductsScreen } from "@/features/catalog/products-screen";

export const metadata: Metadata = { title: "Products" };

export default function ProductsPage() {
  return (
    <Suspense fallback={null}>
      <ProductsScreen />
    </Suspense>
  );
}
