import { EmptyState } from "@/components/ui";

export function ProductsScreen() {
  return (
    <section aria-labelledby="products-title" className="flex flex-col gap-6">
      <h1 id="products-title" className="font-display text-3xl font-semibold text-fg">
        Products
      </h1>
      <EmptyState
        title="No product list on this screen"
        text="Supplier products are loaded into your store. Their prices are kept with it."
      />
    </section>
  );
}
