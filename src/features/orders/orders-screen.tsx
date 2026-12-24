import { EmptyState } from "@/components/ui";

export function OrdersScreen() {
  return (
    <section aria-labelledby="orders-title" className="flex flex-col gap-6">
      <h1 id="orders-title" className="font-display text-3xl font-semibold text-fg">
        Orders
      </h1>
      <EmptyState
        title="No orders yet"
        text="Orders placed on your public store will appear here with the customer's details and the amount to collect."
      />
    </section>
  );
}
